import ProcesosFinalizados from "@/components/cierre/ProcesosFinalizados";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import EncabezadoCoordinacion from "@/components/coordinador/EncabezadoCoordinacion";
import Paginacion, { paginar } from "@/components/Paginacion";
import { NOMBRE_MODALIDAD, TAMANO_PAGINA, coincideTexto } from "@/lib/filtrosListado";
import { AYUDA_SEMAFORO, NOMBRE_RESPONSABLE, NOMBRE_SEMAFORO, TONO_SEMAFORO, type Responsable, type Semaforo } from "@/lib/seguimientoCoordinacion";
import { CLASES_TONO } from "@/lib/tonos";
import TarjetaSeguimiento from "@/components/coordinador/TarjetaSeguimiento";
import Etiqueta from "@/components/ui/Etiqueta";
import { seguimientoCoordinacion, type ProcesoSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { iniciarEjecucionesPendientes } from "@/lib/inicioEjecucionServidor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seguimiento de procesos | Coordinación" };

type Pestana = "propuesta" | "ejecucion" | "asesores";

interface FiltrosSeguimiento {
  etapa: Pestana;
  q: string;
  modalidad: string;
  carrera: string;
  asesor: string;
  semaforo: string;
  toca: string;
  cohorte: string;
  pagina: number;
}

const BASE = "/coordinador/seguimiento";
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function href(f: FiltrosSeguimiento, cambios: Partial<FiltrosSeguimiento> = {}): string {
  const g = { ...f, pagina: 1, ...cambios };
  const p = new URLSearchParams();
  p.set("etapa", g.etapa);
  for (const k of ["cohorte", "q", "modalidad", "carrera", "asesor", "semaforo", "toca"] as const) if (g[k]) p.set(k, g[k]);
  if (g.pagina > 1) p.set("pagina", String(g.pagina));
  return `${BASE}?${p.toString()}`;
}

/**
 * Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2): todos los procesos de sus carreras, de las
 * tres modalidades, en dos pestañas por etapa, con semáforo y a quién le toca moverlos.
 */
export default async function SeguimientoCoordinadorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  if (!session || (session.rol !== "coordinador" && session.rol !== "admin" && session.rol !== "decanato")) redirect("/login");

  // F3b: las ejecuciones a las que ya les toca iniciar, inician solas.
  await iniciarEjecucionesPendientes();
  const sp = await searchParams;
  const cohorteTexto = uno(sp.cohorte);
  const { cohortes, procesos, diasPlazo } = await seguimientoCoordinacion({ id: session.userId, rol: session.rol }, Number(cohorteTexto) || null);

  const antes = procesos.filter((p) => p.pestana === "propuesta");
  const ejecucion = procesos.filter((p) => p.pestana === "ejecucion");
  const pedida = uno(sp.etapa);
  // Sin pestaña pedida: la que tenga atrasados o fuera de proceso («Antes de la ejecución» primero, por los 21 días).
  const etapa: Pestana =
    pedida === "propuesta" || pedida === "ejecucion" || pedida === "asesores"
      ? pedida
      : antes.some((p) => p.semaforo === "atrasado" || p.semaforo === "fuera") || !ejecucion.length
        ? "propuesta"
        : "ejecucion";
  const f: FiltrosSeguimiento = {
    etapa,
    q: uno(sp.q).trim(),
    modalidad: uno(sp.modalidad),
    carrera: uno(sp.carrera),
    asesor: uno(sp.asesor),
    semaforo: uno(sp.semaforo),
    toca: uno(sp.toca),
    cohorte: cohorteTexto,
    pagina: Math.max(1, parseInt(uno(sp.pagina), 10) || 1),
  };

  const dePestana = etapa === "propuesta" ? antes : etapa === "ejecucion" ? ejecucion : [];
  const filtrados = dePestana.filter(
    (p) =>
      coincideTexto(f.q, p.titulo, p.egresados.join(" "), p.asesor, p.numero, p.carnet, p.empresa) &&
      (!f.modalidad || p.tipo === f.modalidad) &&
      (!f.carrera || p.carrera === f.carrera) &&
      (!f.asesor || String(p.asesorId) === f.asesor) &&
      (!f.semaforo || p.semaforo === f.semaforo) &&
      // «Le toca a»: lo que tiene pendiente, vencido o no (SC3)
      (!f.toca || p.turnos.some((t) => t.quien === f.toca) || p.atrasos.some((x) => x.quien === f.toca)),
  );
  const { items, paginaActual, totalPaginas } = paginar(filtrados, f.pagina, TAMANO_PAGINA);

  // G3: una fila por asesor con su carga y lo que tiene esperando. Los filtros de modalidad, carrera y cohorte se
  // aplican a sus procesos; la búsqueda, al nombre del asesor.
  const filasAsesor = resumenPorAsesor(
    procesos.filter(
      (p) =>
        coincideTexto(f.q, p.asesor) &&
        (!f.modalidad || p.tipo === f.modalidad) &&
        (!f.carrera || p.carrera === f.carrera) &&
        (!f.asesor || String(p.asesorId) === f.asesor),
    ),
    diasPlazo,
  );
  const todosAsesores = resumenPorAsesor(procesos, diasPlazo);
  const pagAsesores = paginar(filasAsesor, f.pagina, TAMANO_PAGINA);

  // SC2: los indicadores son los cuatro estados del trabajo de la pestaña; cada uno filtra la lista.
  const ORDEN_ESTADOS: Semaforo[] = ["a_tiempo", "riesgo", "atrasado", "fuera"];
  const porEstado = (s: Semaforo) => dePestana.filter((p) => p.semaforo === s).length;
  const conProblema = (lista: ProcesoSeguimiento[]) => lista.filter((p) => p.semaforo === "atrasado" || p.semaforo === "fuera").length;

  const carreras = [...new Set(procesos.map((p) => p.carrera))].sort((a, b) => a.localeCompare(b, "es"));
  const asesores = [...new Map(procesos.filter((p) => p.asesorId != null).map((p) => [p.asesorId!, p.asesor])).entries()].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const sinFiltros: FiltrosSeguimiento = { ...f, q: "", modalidad: "", carrera: "", asesor: "", semaforo: "", toca: "" };
  const hayFiltros = !!(f.q || f.modalidad || f.carrera || f.asesor || (etapa !== "asesores" && (f.semaforo || f.toca)));
  const select = "h-9 rounded-lg border border-border bg-white px-2.5 text-xs text-gray-800 focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20";

  return (
    <div className="space-y-6">
      <EncabezadoCoordinacion titulo="Seguimiento de procesos">
        Cómo van los procesos de tus carreras, de las tres modalidades: qué está atrasado o en riesgo y a quién le toca
        moverlo, el egresado o el asesor.
      </EncabezadoCoordinacion>

      {procesos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-white py-12 text-center text-sm text-gray-600">
          Todavía no hay procesos con asesor en tus carreras.
        </p>
      ) : (
        <>
          <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
            <nav className="flex border-b border-border" aria-label="Etapas">
              {(
                [
                  { clave: "propuesta", nombre: "Antes de la ejecución", total: antes.length, alerta: conProblema(antes), ayuda: "Atrasados o fuera de proceso" },
                  { clave: "ejecucion", nombre: "En ejecución", total: ejecucion.length, alerta: conProblema(ejecucion), ayuda: "Atrasados o fuera de proceso" },
                  { clave: "asesores", nombre: "Asesores", total: todosAsesores.length, alerta: todosAsesores.filter((a) => a.fuera > 0).length, ayuda: "Con revisiones fuera de plazo" },
                ] as const
              ).map(({ clave, nombre, total, alerta: atrasados, ayuda }) => {
                const activa = etapa === clave;
                return (
                  <Link
                    key={clave}
                    href={href(f, { etapa: clave, semaforo: "", toca: "" })}
                    aria-current={activa ? "page" : undefined}
                    className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-4 py-3 text-sm font-bold ${
                      activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {nombre}
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700">{total}</span>
                    {atrasados > 0 && (
                      <span className="rounded-full bg-estado-urgente-solido px-2 py-0.5 text-[11px] text-white" title={ayuda}>
                        {atrasados}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="space-y-4 p-5">
              {etapa !== "asesores" && dePestana.length > 0 && (
                <div aria-label="Estado del trabajo" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {ORDEN_ESTADOS.map((s) => (
                    <Indicador
                      key={s}
                      href={href(f, { semaforo: f.semaforo === s ? "" : s })}
                      numero={porEstado(s)}
                      semaforo={s}
                      activo={f.semaforo === s}
                    />
                  ))}
                </div>
              )}
              {/* key: el formulario se rehace al cambiar los filtros desde los indicadores, para que los desplegables los muestren */}
              <form key={href(f)} action={BASE} method="get" className="flex flex-wrap items-end gap-2" role="search">
                <input type="hidden" name="etapa" value={etapa} />
                <label className="min-w-[14rem] flex-1">
                  <span className="sr-only">Buscar</span>
                  <input
                    type="search"
                    name="q"
                    defaultValue={f.q}
                    placeholder={etapa === "asesores" ? "Buscar asesor" : "Buscar por egresado, título, asesor o empresa"}
                    className="h-9 w-full rounded-lg border border-border bg-white px-3 text-sm focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20"
                  />
                </label>
                {cohortes.length > 1 && (
                  <label>
                    <span className="sr-only">Cohorte</span>
                    <select name="cohorte" defaultValue={f.cohorte} className={select}>
                      <option value="">Todas las cohortes</option>
                      {cohortes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                    </select>
                  </label>
                )}
                <label>
                  <span className="sr-only">Modalidad</span>
                  <select name="modalidad" defaultValue={f.modalidad} className={select}>
                    <option value="">Todas las modalidades</option>
                    {Object.entries(NOMBRE_MODALIDAD).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                </label>
                {carreras.length > 1 && (
                  <label>
                    <span className="sr-only">Carrera</span>
                    <select name="carrera" defaultValue={f.carrera} className={select}>
                      <option value="">Todas las carreras</option>
                      {carreras.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                )}
                <label>
                  <span className="sr-only">Asesor</span>
                  <select name="asesor" defaultValue={f.asesor} className={select}>
                    <option value="">Todos los asesores</option>
                    {asesores.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                  </select>
                </label>
                {etapa !== "asesores" && (
                <>
                <label>
                  <span className="sr-only">Estado del trabajo</span>
                  <select name="semaforo" defaultValue={f.semaforo} className={select}>
                    <option value="">Estado del trabajo: todos</option>
                    {ORDEN_ESTADOS.map((s) => <option key={s} value={s}>{NOMBRE_SEMAFORO[s]}</option>)}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Le toca a</span>
                  <select name="toca" defaultValue={f.toca} className={select}>
                    <option value="">Le toca a: todos</option>
                    {(Object.keys(NOMBRE_RESPONSABLE) as Responsable[]).map((r) => <option key={r} value={r}>{NOMBRE_RESPONSABLE[r]}</option>)}
                  </select>
                </label>
                </>
                )}
                <button type="submit" className="h-9 rounded-lg bg-gray-900 px-4 text-xs font-bold text-white hover:bg-gray-800">
                  Filtrar
                </button>
                {hayFiltros && (
                  <Link href={href(sinFiltros)} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-bold text-gray-700 hover:bg-gray-50">
                    Limpiar
                  </Link>
                )}
              </form>

              {etapa === "asesores" ? (
                <>
                  <TablaAsesores filas={pagAsesores.items} diasPlazo={diasPlazo} hrefProcesos={(id, e) => href(sinFiltros, { etapa: e, asesor: String(id) })} />
                  <Paginacion
                    paginaActual={pagAsesores.paginaActual}
                    totalPaginas={pagAsesores.totalPaginas}
                    totalElementos={filasAsesor.length}
                    tamanoPagina={TAMANO_PAGINA}
                    construirHref={(n) => href(f, { pagina: n })}
                  />
                </>
              ) : dePestana.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-gray-50 py-10 text-center text-sm text-gray-600">
                  {etapa === "propuesta" ? "No hay procesos antes de la ejecución." : "No hay procesos en ejecución."}
                </p>
              ) : filtrados.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border bg-gray-50 py-10 text-center text-sm text-gray-600">Ningún proceso coincide con los filtros.</p>
              ) : (
                <ul className="space-y-3">
                  {items.map((p) => (
                    <li key={p.id}>
                      <TarjetaSeguimiento p={p} diasPlazo={diasPlazo} />
                    </li>
                  ))}
                </ul>
              )}

              {etapa !== "asesores" && (
                <Paginacion
                  paginaActual={paginaActual}
                  totalPaginas={totalPaginas}
                  totalElementos={filtrados.length}
                  tamanoPagina={TAMANO_PAGINA}
                  construirHref={(n) => href(f, { pagina: n })}
                />
              )}
            </div>
          </section>
        </>
      )}
      {/* CF5: los procesos que ya finalizaron con éxito */}
      <ProcesosFinalizados usuario={{ id: session.userId, rol: session.rol }} cohorteId={Number(cohorteTexto) || null} />
    </div>
  );
}

interface FilaAsesor {
  id: number;
  nombre: string;
  antes: number;
  ejecucion: number;
  atrasados: number;
  riesgo: number;
  /** SC2: procesos que ya no terminan en su cohorte. */
  fueraProceso: number;
  /** Entregas de la ejecución esperando su revisión. */
  porRevisar: number;
  masAntigua: number;
  fuera: number;
  /** Lo que le toca antes de la ejecución: revisar propuestas, dictámenes, primer contacto, plan enviado. */
  pendientesAntes: number;
  modalidades: string[];
}

function resumenPorAsesor(procesos: ProcesoSeguimiento[], diasPlazo: number): FilaAsesor[] {
  const m = new Map<number, FilaAsesor>();
  for (const p of procesos) {
    if (p.asesorId == null) continue;
    const a =
      m.get(p.asesorId) ??
      { id: p.asesorId, nombre: p.asesor, antes: 0, ejecucion: 0, atrasados: 0, riesgo: 0, fueraProceso: 0, porRevisar: 0, masAntigua: 0, fuera: 0, pendientesAntes: 0, modalidades: [] };
    if (p.pestana === "propuesta") {
      a.antes++;
      a.pendientesAntes += p.turnos.filter((t) => t.quien === "asesor").length + p.atrasos.filter((x) => x.quien === "asesor").length;
    } else {
      a.ejecucion++;
      a.porRevisar += p.pendientes.length;
      a.masAntigua = Math.max(a.masAntigua, ...p.pendientes.map((x) => x.dias));
      a.fuera += p.pendientes.filter((x) => x.dias > diasPlazo).length;
    }
    if (p.semaforo === "atrasado") a.atrasados++;
    if (p.semaforo === "riesgo") a.riesgo++;
    if (p.semaforo === "fuera") a.fueraProceso++;
    if (!a.modalidades.includes(p.tipo)) a.modalidades.push(p.tipo);
    m.set(p.asesorId, a);
  }
  // Primero quien tiene revisiones fuera de plazo, luego la espera más larga y lo que le toca antes de la ejecución.
  return [...m.values()].sort(
    (x, y) => y.fuera - x.fuera || y.masAntigua - x.masAntigua || y.pendientesAntes - x.pendientesAntes || x.nombre.localeCompare(y.nombre, "es"),
  );
}

function TablaAsesores({ filas, diasPlazo, hrefProcesos }: { filas: FilaAsesor[]; diasPlazo: number; hrefProcesos: (id: number, etapa: Pestana) => string }) {
  if (!filas.length) {
    return <p className="rounded-lg border border-dashed border-border bg-gray-50 py-10 text-center text-sm text-gray-600">Ningún asesor coincide con los filtros.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="border-b border-border bg-gray-50 text-[11px] uppercase tracking-wider text-gray-600">
          <tr>
            <th className="px-3 py-2.5">Asesor</th>
            <th className="px-3 py-2.5">Procesos</th>
            <th className="px-3 py-2.5">Estado de sus trabajos</th>
            <th className="px-3 py-2.5">Entregas por revisar</th>
            <th className="px-3 py-2.5">Antes de la ejecución</th>
            <th className="px-3 py-2.5 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filas.map((a) => (
            <tr key={a.id} className={`align-top hover:bg-gray-50/60 ${a.fuera > 0 ? "bg-estado-urgente-fondo" : ""}`}>
              <td className="px-3 py-3">
                <span className="block font-bold text-card-dark">{a.nombre}</span>
                <span className="block text-[11px] text-gray-500">{a.modalidades.map((t) => NOMBRE_MODALIDAD[t] ?? t).join(", ")}</span>
              </td>
              <td className="px-3 py-3 text-xs text-gray-800">
                <span className="block text-base font-extrabold text-card-dark">{a.antes + a.ejecucion}</span>
                <span className="block">
                  <Link href={hrefProcesos(a.id, "propuesta")} className="underline hover:text-identidad">{a.antes} antes de la ejecución</Link>
                </span>
                <span className="block">
                  <Link href={hrefProcesos(a.id, "ejecucion")} className="underline hover:text-identidad">{a.ejecucion} en ejecución</Link>
                </span>
              </td>
              <td className="px-3 py-3">
                <div className="flex flex-wrap gap-1">
                  {a.fueraProceso > 0 && <Etiqueta tono="cerrado">{a.fueraProceso} fuera de proceso</Etiqueta>}
                  {a.atrasados > 0 && <Etiqueta tono="urgente">{a.atrasados} atrasado{a.atrasados === 1 ? "" : "s"}</Etiqueta>}
                  {a.riesgo > 0 && <Etiqueta tono="atencion">{a.riesgo} en riesgo</Etiqueta>}
                  {a.atrasados + a.riesgo + a.fueraProceso === 0 && <Etiqueta tono="hecho">Todos a tiempo</Etiqueta>}
                </div>
              </td>
              <td className="px-3 py-3 text-xs">
                {a.porRevisar === 0 ? (
                  <span className="font-semibold text-estado-hecho">Nada por revisar</span>
                ) : (
                  <>
                    <span className="block font-bold text-gray-900">{a.porRevisar} por revisar</span>
                    <span className={`block ${a.masAntigua > diasPlazo ? "font-bold text-estado-urgente" : "text-gray-600"}`}>
                      La más antigua, {a.masAntigua === 0 ? "de hoy" : `hace ${a.masAntigua} día${a.masAntigua === 1 ? "" : "s"}`}
                    </span>
                    {a.fuera > 0 && <span className="block font-bold text-estado-urgente">{a.fuera} fuera del plazo de {diasPlazo} días</span>}
                  </>
                )}
              </td>
              <td className="px-3 py-3 text-xs text-gray-800">
                {a.pendientesAntes === 0 ? (
                  <span className="text-gray-500">Nada pendiente</span>
                ) : (
                  <span className="font-semibold">{a.pendientesAntes} pendiente{a.pendientesAntes === 1 ? "" : "s"} suyo{a.pendientesAntes === 1 ? "" : "s"}</span>
                )}
                <span className="block text-[11px] text-gray-500">Revisar propuestas, dictámenes, primer contacto o plan</span>
              </td>
              <td className="px-3 py-3">
                <div className="flex flex-col items-end gap-1.5">
                  <Link
                    href={hrefProcesos(a.id, a.porRevisar > 0 || a.ejecucion >= a.antes ? "ejecucion" : "propuesta")}
                    className="whitespace-nowrap rounded-lg bg-identidad px-3 py-1.5 text-xs font-bold text-white hover:bg-identidad-hover"
                  >
                    Ver sus procesos
                  </Link>
                  <Link href={`/coordinador/asesores/${a.id}`} className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-50">
                    Ficha del asesor
                  </Link>
                  <Link href={`/coordinador/seguimiento/asesor/${a.id}`} className="whitespace-nowrap text-[11px] font-bold text-gray-700 underline hover:text-identidad">
                    Bitácora
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** SC2: un estado del trabajo con su número; filtra la lista (otro clic quita el filtro). */
function Indicador({ href, numero, semaforo, activo }: { href: string; numero: number; semaforo: Semaforo; activo: boolean }) {
  const c = CLASES_TONO[TONO_SEMAFORO[semaforo]];
  // Solo lo atrasado late, y solo si hay alguno (specs/SISTEMA_DISENO.md)
  const late = semaforo === "atrasado" && numero > 0;
  return (
    <Link
      href={href}
      aria-current={activo ? "true" : undefined}
      title={activo ? "Quitar el filtro" : `Ver solo: ${NOMBRE_SEMAFORO[semaforo]}`}
      className={`block rounded-xl border border-l-4 bg-white p-4 shadow-sm transition-colors hover:bg-gray-50 ${numero > 0 ? c.franja.replace(late ? "" : " latido-franja", "") : "border-l-border"} ${activo ? "border-gray-900 ring-2 ring-gray-900/10" : "border-border"}`}
    >
      <span className={`block text-3xl font-extrabold ${numero > 0 ? c.texto : "text-gray-400"}`}>{numero}</span>
      <span className="mt-1 block text-sm font-bold text-gray-900">{NOMBRE_SEMAFORO[semaforo]}</span>
      <span className="block text-[11px] text-gray-600">{AYUDA_SEMAFORO[semaforo]}</span>
    </Link>
  );
}
