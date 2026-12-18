// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-14 a RF-18): bandeja de Asistencia Académica. Procesos de toda la
// universidad con finalización académica (respuesta 3), divididos en «Pendientes de entrega» (vista principal) y
// «Entregados». Búsqueda por carnet o nombre, filtros por carrera, modalidad y cohorte, indicadores, fecha límite
// (fin del período administrativo de la cohorte), «Próximos a vencer» y recordatorios. Sistema de diseño §7.
import Link from "next/link";
import { expedientes, type FilaExpediente } from "@/lib/entregaExpedienteServidor";
import { DIAS_PROXIMO_A_VENCER, porcentaje } from "@/lib/entregaExpediente";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";
import { fechaCortaSV } from "@/lib/fechasTexto";
import type { Tono } from "@/lib/tonos";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import { MarcarEntregado, RecordarEntrega } from "@/components/asistencia/AccionesEntrega";

type Vista = "pendientes" | "proximos" | "entregados";
const VISTAS: { id: Vista; nombre: string }[] = [
  { id: "pendientes", nombre: "Pendientes de entrega" },
  { id: "proximos", nombre: "Próximos a vencer" },
  { id: "entregados", nombre: "Entregados" },
];

function situacion(f: FilaExpediente): { texto: string; tono: Tono } {
  if (f.situacion === "entregado") return { texto: "Entregado", tono: "hecho" };
  if (f.situacion === "vencido") return { texto: `Vencido hace ${f.dias} ${f.dias === 1 ? "día" : "días"}`, tono: "urgente" };
  if (f.situacion === "proximo") return { texto: f.dias === 0 ? "Vence hoy" : `Vence en ${f.dias} ${f.dias === 1 ? "día" : "días"}`, tono: "atencion" };
  if (f.situacion === "sin_fecha") return { texto: "Sin fecha límite", tono: "espera" };
  return { texto: "Pendiente", tono: "espera" };
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default async function AsistenciaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const vista: Vista = VISTAS.some((v) => v.id === sp.vista) ? (sp.vista as Vista) : "pendientes";
  const q = (sp.q ?? "").trim();
  const todos = await expedientes();

  // Opciones de los filtros, de los procesos que existen.
  const carreras = [...new Map(todos.filter((f) => f.carreraId).map((f) => [f.carreraId!, f.carrera ?? "—"])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const cohortes = [...new Map(todos.filter((f) => f.periodoId).map((f) => [f.periodoId!, f.cohorte ?? "—"])).entries()].sort((a, b) => b[1].localeCompare(a[1]));
  const modalidades = [...new Set(todos.map((f) => f.modalidad))];

  const filtrados = todos.filter((f) =>
    (!sp.carrera || String(f.carreraId) === sp.carrera) && (!sp.modalidad || f.modalidad === sp.modalidad) && (!sp.periodo || String(f.periodoId) === sp.periodo));
  const entregados = filtrados.filter((f) => f.entrega).length;
  const pendientes = filtrados.length - entregados;
  const proximos = filtrados.filter((f) => f.situacion === "proximo" || f.situacion === "vencido");

  const nq = normalizar(q);
  const coincide = (f: FilaExpediente) => !nq || f.egresados.some((e) => normalizar(e.nombre).includes(nq) || normalizar(e.carnet ?? "").includes(nq));
  const lista = filtrados
    .filter((f) => (vista === "entregados" ? !!f.entrega : vista === "proximos" ? f.situacion === "proximo" || f.situacion === "vencido" : !f.entrega))
    .filter(coincide)
    .sort((a, b) => vista === "entregados"
      ? b.entrega!.recibidoEn.localeCompare(a.entrega!.recibidoEn)
      : Number(b.situacion === "vencido") - Number(a.situacion === "vencido") || (a.fechaLimite ?? "9999").localeCompare(b.fechaLimite ?? "9999"));

  const enlace = (cambios: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...cambios })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/asistencia?${s}` : "/asistencia";
  };
  const indicadores = [
    { titulo: "Procesos finalizados", valor: String(filtrados.length), nota: "Con finalización académica" },
    { titulo: "Expedientes entregados", valor: String(entregados), nota: `${porcentaje(entregados, filtrados.length)} % del total` },
    { titulo: "Pendientes de entrega", valor: String(pendientes), nota: `${proximos.length} vencen en ${DIAS_PROXIMO_A_VENCER} días o ya vencieron` },
  ];
  const campo = "mt-1 block w-full rounded-lg border border-border bg-white px-2 py-1.5 text-sm text-gray-900";
  const pendientesVisibles = lista.filter((f) => !f.entrega).map((f) => f.propuestaId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Expedientes de graduación</h1>
        <p className="mt-1 text-sm text-gray-600">
          Procesos de toda la universidad que llegaron a la finalización académica. Registre la entrega del expediente físico para emitir la
          constancia de recepción y dar el proceso por finalizado exitosamente.
        </p>
      </div>

      <form method="get" action="/asistencia" className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input type="hidden" name="vista" value={vista} />
        <label className="block text-xs font-bold text-gray-700 lg:col-span-2">
          Buscar por carnet o nombre
          <input type="search" name="q" defaultValue={q} className={campo} placeholder="Por ejemplo: 2021ML502 o Andrea" />
        </label>
        <label className="block text-xs font-bold text-gray-700">
          Carrera
          <select name="carrera" defaultValue={sp.carrera ?? ""} className={campo}>
            <option value="">Todas</option>
            {carreras.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        </label>
        <label className="block text-xs font-bold text-gray-700">
          Modalidad
          <select name="modalidad" defaultValue={sp.modalidad ?? ""} className={campo}>
            <option value="">Todas</option>
            {modalidades.map((m) => <option key={m} value={m}>{NOMBRE_MODALIDAD[m] ?? m}</option>)}
          </select>
        </label>
        <label className="block text-xs font-bold text-gray-700">
          Cohorte
          <select name="periodo" defaultValue={sp.periodo ?? ""} className={campo}>
            <option value="">Todas</option>
            {cohortes.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
          <button type="submit" className={clasesBoton("principal")}>Aplicar</button>
          {(q || sp.carrera || sp.modalidad || sp.periodo) && <Link href={vista === "pendientes" ? "/asistencia" : `/asistencia?vista=${vista}`} className={clasesBoton("secundario")}>Quitar filtros</Link>}
        </div>
      </form>

      <ul className="grid gap-3 sm:grid-cols-3">
        {indicadores.map((i) => (
          <li key={i.titulo} className="rounded-xl border border-border bg-white p-4">
            <p className="text-xs font-medium text-gray-600">{i.titulo}</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{i.valor}</p>
            <p className="text-xs text-gray-500">{i.nota}</p>
          </li>
        ))}
      </ul>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border">
          <nav aria-label="Vistas" className="flex flex-wrap gap-1">
            {VISTAS.map((v) => {
              const n = v.id === "entregados" ? entregados : v.id === "proximos" ? proximos.length : pendientes;
              const activa = v.id === vista;
              return (
                <Link key={v.id} href={enlace({ vista: v.id === "pendientes" ? undefined : v.id })} aria-current={activa ? "page" : undefined}
                  className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${activa ? "border-unicaes text-gray-900" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
                  {v.nombre} <span className="text-xs font-normal text-gray-500">({n})</span>
                </Link>
              );
            })}
          </nav>
          {vista !== "entregados" && pendientesVisibles.length > 1 && (
            <div className="pb-2"><RecordarEntrega propuestaIds={pendientesVisibles} texto={`Recordar a los ${pendientesVisibles.length} de la lista`} /></div>
          )}
        </div>

        {lista.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-white py-10 text-center text-sm text-gray-600">
            {q ? `Ningún proceso coincide con «${q}».` : vista === "entregados" ? "Todavía no se ha recibido ningún expediente." : vista === "proximos" ? "Ningún expediente vence pronto." : "No hay expedientes pendientes de entrega."}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Egresados y contacto</th>
                  <th className="px-3 py-2 font-semibold">Trabajo</th>
                  <th className="px-3 py-2 font-semibold">Finalización académica</th>
                  <th className="px-3 py-2 font-semibold">{vista === "entregados" ? "Entrega" : "Fecha límite"}</th>
                  <th className="px-3 py-2 font-semibold"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lista.map((f) => {
                  const s = situacion(f);
                  return (
                    <tr key={f.propuestaId} className="align-top">
                      <td className="px-3 py-2">
                        {f.egresados.map((e) => (
                          <div key={e.id} className="mb-1">
                            <p className="text-gray-900">{e.nombre} <span className="text-xs text-gray-500">{e.carnet ?? ""}</span></p>
                            <a href={`mailto:${e.correo}`} className="text-xs text-gray-600 underline">{e.correo}</a>
                          </div>
                        ))}
                      </td>
                      <td className="max-w-xs px-3 py-2">
                        <p className="text-gray-900">{f.titulo}</p>
                        <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[f.modalidad] ?? f.modalidad} · {f.carrera ?? "—"}</p>
                        <p className="text-xs text-gray-500">Propuesta {f.propuestaId}{f.cohorte ? ` · Cohorte ${f.cohorte}` : ""}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-700">{fechaCortaSV(f.finalizacionAcademica)}</td>
                      <td className="px-3 py-2 text-xs text-gray-700">
                        {f.entrega ? (
                          <>
                            <Etiqueta tono="hecho">Finalizado exitosamente</Etiqueta>
                            <p className="mt-1">Constancia {f.entrega.numero}</p>
                            <p className="text-gray-500">{fechaCortaSV(f.entrega.recibidoEn)} · recibió {f.entrega.recibidoPor}</p>
                          </>
                        ) : (
                          <>
                            <Etiqueta tono={s.tono}>{s.texto}</Etiqueta>
                            {f.fechaLimite && <p className="mt-1">Hasta el {fechaCorta(f.fechaLimite)}</p>}
                            {f.ultimoRecordatorio && <p className="text-gray-500">Recordado el {fechaCortaSV(f.ultimoRecordatorio)}</p>}
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-end gap-2">
                          {f.entrega ? (
                            <Link href={`/asistencia/constancia/${f.propuestaId}`} className={clasesBoton("secundario")}>Ver constancia</Link>
                          ) : (
                            <>
                              <MarcarEntregado propuestaId={f.propuestaId} titulo={f.titulo} egresados={f.egresados.map((e) => e.nombre)} />
                              <RecordarEntrega propuestaIds={[f.propuestaId]} texto="Enviar recordatorio" variante="enlace" />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
