"use client";

// Cohortes y sus fechas críticas (specs/FECHAS_CRITICAS_COHORTE.md, F1), con el sistema de diseño
// (specs/SISTEMA_DISENO.md §7): granate solo para la identidad y un botón principal; los estados con su tono.
// CH1 (specs/COHORTES_AJUSTES.md): pestañas Abiertas y Cerradas (cerrada = con el botón o con el cierre administrativo
// pasado), 9 por página, sin eliminar, cerrar/abrir con ventana de confirmación y franja granate de identidad.
// CH2: participantes de cada cohorte y, en las abiertas que aún no inician, qué falta configurar.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ParticipantesCohorte } from "@/lib/configCohorteServidor";
import { createPeriodo, updatePeriodo, togglePeriodoActivo, type PeriodoData } from "@/app/actions/periodos";
import {
  FORMA_COMUN,
  NOMBRE_FECHA,
  fechasMaximasInformes,
  revisarFechasCohorte,
  sumarDiasFecha,
  diasEntreFechas,
  type FechasCriticas,
} from "@/lib/fechasCohorte";
import { faseCohorte, NOMBRE_FASE, type FaseCohorte } from "@/lib/seguimientoCohortes";
import { MINIMO_JUSTIFICACION } from "@/lib/configCohorte";
import { fechaCortaSV } from "@/lib/fechasTexto";
import type { Tono } from "@/lib/tonos";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import Boton from "@/components/ui/Boton";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import PaginadorCliente, { paginarLista } from "@/components/ui/PaginadorCliente";

const POR_PAGINA = 9;
type Pestana = "abiertas" | "cerradas";

type Periodo = FechasCriticas & {
  id: number;
  nombre: string;
  activo: boolean;
  maxInformeFinal: string;
};

/** Tono de cada fase en la tarjeta: lo único que pide algo al administrador es el informe de cierre. */
const TONO_FASE: Record<FaseCohorte, Tono> = {
  por_iniciar: "espera",
  recepcion: "accion",
  pre_ejecucion: "espera",
  ejecucion: "espera",
  ultimo_mes: "atencion",
  cierre: "atencion",
  informe_cierre: "accion",
  finalizada: "hecho",
};

/** Qué hace cada fecha, en una línea, debajo de su campo. */
const AYUDA: Record<keyof FechasCriticas, string> = {
  inicioRecepcion: "Antes de esta fecha no se reciben propuestas.",
  finRecepcion: "Después de esta fecha no se reciben propuestas nuevas.",
  maxAprobacionPropuesta: "Pasada esta fecha no se aprueba ninguna propuesta, salvo un caso especial que autorice el administrador.",
  maxInicioProceso: "Antes de esta fecha ningún trabajo pasa a ejecución, aunque haya cumplido los 21 días y los requisitos.",
  maxAprobacionFinal: "Fecha máxima para terminar el período técnico de cada trabajo, con su informe final aprobado. Pasarla es retraso técnico.",
  finPeriodoAdministrativo: "Cierre de la cohorte. Al llegar, los trabajos sin autorización para continuar quedan fuera de proceso.",
};

const vacio = (): PeriodoData => ({
  nombre: "",
  inicioRecepcion: "",
  finRecepcion: "",
  maxAprobacionPropuesta: "",
  maxInicioProceso: "",
  maxAprobacionFinal: "",
  finPeriodoAdministrativo: "",
});

const corta = (iso: string | null | undefined) => (iso ? fechaCortaSV(String(iso).slice(0, 10)) : "—");

/** Cerrada con el botón o porque ya pasó su cierre administrativo (respuesta 1). */
const estaCerrada = (p: Periodo, hoy: string) => !p.activo || hoy > p.finPeriodoAdministrativo;

export default function PeriodosManager({
  initialPeriodos,
  hoy,
  participantes,
}: {
  initialPeriodos: Periodo[];
  hoy: string;
  participantes: Record<number, ParticipantesCohorte>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [editando, setEditando] = useState<Periodo | null>(null);
  const [form, setForm] = useState<PeriodoData>(vacio());
  const [justificacion, setJustificacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [avisosGuardado, setAvisosGuardado] = useState<{ nombre: string; avisos: string[] } | null>(null);
  const [pestana, setPestana] = useState<Pestana>("abiertas");
  const [pagina, setPagina] = useState(1);
  const [alternando, setAlternando] = useState<Periodo | null>(null);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const router = useRouter();

  // Abiertas: de la que inicia más tarde a la más antigua. Cerradas: de la que cerró más tarde a la más antigua.
  const grupos = useMemo(() => {
    const abiertas = initialPeriodos.filter((p) => !estaCerrada(p, hoy)).sort((a, b) => b.inicioRecepcion.localeCompare(a.inicioRecepcion));
    const cerradas = initialPeriodos.filter((p) => estaCerrada(p, hoy)).sort((a, b) => b.finPeriodoAdministrativo.localeCompare(a.finPeriodoAdministrativo));
    return { abiertas, cerradas };
  }, [initialPeriodos, hoy]);
  const pendiente = (p: Periodo) => (participantes[p.id]?.pendientes?.length ?? 0) > 0;
  const conPendientes = grupos.abiertas.filter(pendiente).sort((a, b) => a.inicioRecepcion.localeCompare(b.inicioRecepcion));
  const lista = pestana === "abiertas" && soloPendientes ? grupos.abiertas.filter(pendiente) : grupos[pestana];
  const pag = paginarLista(lista, pagina, POR_PAGINA);
  const cambiarPestana = (t: Pestana) => { setPestana(t); setPagina(1); };

  // La recepción de la cohorte que se edita ya inició: el cambio pide justificación y queda en la bitácora.
  const pideJustificacion = !!editando && hoy >= editando.inicioRecepcion;
  const revision = useMemo(() => revisarFechasCohorte(form), [form]);
  const completas = !revision.errores.some((e) => e.startsWith("Falta"));
  const informes = form.maxAprobacionFinal ? fechasMaximasInformes(form.maxAprobacionFinal, FORMA_COMUN) : [];

  const cerrar = () => {
    setAbierto(false);
    setEditando(null);
    setForm(vacio());
    setJustificacion("");
    setError(null);
  };

  const nuevo = () => {
    cerrar();
    setAbierto(true);
  };

  const editar = (p: Periodo) => {
    setForm({
      nombre: p.nombre,
      inicioRecepcion: p.inicioRecepcion,
      finRecepcion: p.finRecepcion,
      maxAprobacionPropuesta: p.maxAprobacionPropuesta,
      maxInicioProceso: p.maxInicioProceso,
      maxAprobacionFinal: p.maxAprobacionFinal,
      finPeriodoAdministrativo: p.finPeriodoAdministrativo,
    });
    setEditando(p);
    setJustificacion("");
    setError(null);
    setAbierto(true);
  };

  const cambiar = (campo: keyof PeriodoData, valor: string) => setForm((f) => ({ ...f, [campo]: valor }));

  /** Propuesta de fechas a partir del fin de recepción: 21 días para aprobar e iniciar, 180 de período técnico y 15 de cierre. */
  const sugerir = () => {
    if (!form.finRecepcion) return setError("Escribe primero el fin de recepción.");
    const aprobacion = sumarDiasFecha(form.finRecepcion, 21);
    const finTecnico = sumarDiasFecha(aprobacion, 180);
    setError(null);
    setForm((f) => ({
      ...f,
      maxAprobacionPropuesta: aprobacion,
      maxInicioProceso: aprobacion,
      maxAprobacionFinal: finTecnico,
      finPeriodoAdministrativo: sumarDiasFecha(finTecnico, 15),
    }));
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (revision.errores.length) return setError(revision.errores.join(" "));
    if (pideJustificacion && justificacion.trim().length < MINIMO_JUSTIFICACION) {
      return setError(`La recepción de esta cohorte ya inició: justifica el cambio (al menos ${MINIMO_JUSTIFICACION} caracteres).`);
    }
    setGuardando(true);
    setError(null);
    const res = editando ? await updatePeriodo(editando.id, form, justificacion) : await createPeriodo(form);
    setGuardando(false);
    if (!res.success) return setError(res.error);
    setAvisosGuardado(res.avisos.length ? { nombre: form.nombre, avisos: res.avisos } : null);
    cerrar();
  };

  const alternar = async (p: Periodo): Promise<string | null> => {
    const res = await togglePeriodoActivo(p.id, p.activo);
    if (!res.success) return res.error ?? "No se pudo cambiar la cohorte.";
    router.refresh();
    return null;
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Configuración de Cohortes</h2>
          <p className="mt-1 text-sm text-gray-500">
            Cada cohorte fija las fechas críticas de las tres modalidades: recepción, aprobación, inicio de la ejecución y cierre.
          </p>
        </div>
        <Boton variante="principal" onClick={nuevo}>
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Nuevo ciclo
        </Boton>
      </div>

      {avisosGuardado && (
        <div className="mb-5">
          <Aviso tono="atencion" titulo={`Cohorte ${avisosGuardado.nombre} guardada`} etiqueta="Revisa estas fechas" accion={<Boton variante="enlace" onClick={() => setAvisosGuardado(null)}>Entendido</Boton>}>
            <ul className="list-disc space-y-0.5 pl-4">{avisosGuardado.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          </Aviso>
        </div>
      )}

      {conPendientes.length > 0 && (
        <div className="mb-5">
          <Aviso
            tono="atencion"
            titulo={`${conPendientes.length} ${conPendientes.length === 1 ? "cohorte por iniciar tiene" : "cohortes por iniciar tienen"} participantes pendientes`}
            etiqueta="Configúralos antes del inicio de la recepción"
          >
            <ul className="space-y-0.5">
              {conPendientes.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/periodos/${p.id}/configuracion`} className="font-bold text-gray-800 underline-offset-2 hover:underline">{p.nombre}</Link>
                  {" "}inicia el {corta(p.inicioRecepcion)}: {participantes[p.id].pendientes!.length} {participantes[p.id].pendientes!.length === 1 ? "facultad pendiente" : "facultades pendientes"}.
                </li>
              ))}
            </ul>
          </Aviso>
        </div>
      )}

      <div role="tablist" aria-label="Cohortes" className="mb-4 flex gap-1 border-b border-border">
        {(["abiertas", "cerradas"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={pestana === t}
            onClick={() => cambiarPestana(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-bold ${pestana === t ? "border-identidad text-identidad" : "border-transparent text-gray-500 hover:text-gray-800"}`}
          >
            {t === "abiertas" ? "Abiertas" : "Cerradas"}
            <span className="ml-1.5 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] text-gray-700">{grupos[t].length}</span>
          </button>
        ))}
        {pestana === "abiertas" && conPendientes.length > 0 && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 self-center text-xs font-semibold text-gray-700">
            <input type="checkbox" checked={soloPendientes} onChange={(e) => { setSoloPendientes(e.target.checked); setPagina(1); }} className="h-4 w-4 accent-identidad" />
            Solo con participantes pendientes
          </label>
        )}
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {pag.items.map((p) => {
          const fase = faseCohorte(p, hoy);
          return (
            <article key={p.id} className="flex flex-col rounded-xl border border-gray-200 border-t-[3px] border-t-identidad bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-bold text-gray-800">{p.nombre}</h3>
                  <div className="mt-1">
                    {!p.activo ? (
                      <Etiqueta tono="espera">Ciclo cerrado</Etiqueta>
                    ) : fase === "finalizada" ? (
                      <Etiqueta tono="atencion" title="Ya pasó su cierre administrativo, pero el ciclo sigue abierto">Finalizada, sin cerrar</Etiqueta>
                    ) : (
                      <Etiqueta tono={TONO_FASE[fase]}>{NOMBRE_FASE[fase]}</Etiqueta>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => editar(p)} title="Editar fechas" aria-label={`Editar ${p.nombre}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                  </button>
                </div>
              </div>

              <dl className="mt-4 flex-1 space-y-1.5 text-sm">
                <Fila etiqueta="Recepción" valor={`${corta(p.inicioRecepcion)} a ${corta(p.finRecepcion)}`} />
                <Fila etiqueta="Aprobación hasta" valor={corta(p.maxAprobacionPropuesta)} />
                <Fila etiqueta="Ejecución desde" valor={corta(p.maxInicioProceso)} />
                <Fila etiqueta="Fin técnico" valor={corta(p.maxAprobacionFinal)} />
                <Fila etiqueta="Cierre administrativo" valor={corta(p.finPeriodoAdministrativo)} />
              </dl>
              <Participantes datos={participantes[p.id]} />

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
                <Boton href={`/admin/periodos/${p.id}/configuracion`}>Configurar participantes</Boton>
                <Boton variante="enlace" onClick={() => setAlternando(p)}>{p.activo ? "Cerrar ciclo" : "Abrir ciclo"}</Boton>
              </div>
            </article>
          );
        })}

        {pag.items.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-gray-300 bg-gray-50 py-12 text-center">
            <p className="text-gray-500">{pestana === "abiertas" ? "No hay cohortes abiertas." : "No hay cohortes cerradas."}</p>
          </div>
        )}
      </div>
      {lista.length > 0 && (
        <div className="mt-5">
          <PaginadorCliente actual={pag.actual} paginas={pag.paginas} total={lista.length} porPagina={POR_PAGINA} nombre="cohortes" onCambiar={setPagina} />
        </div>
      )}

      {alternando && (
        <DialogoConfirmar
          titulo={`${alternando.activo ? "Cerrar" : "Abrir"} la cohorte ${alternando.nombre}`}
          subtitulo={`Recepción del ${corta(alternando.inicioRecepcion)}; cierre administrativo el ${corta(alternando.finPeriodoAdministrativo)}.`}
          textoConfirmar={alternando.activo ? "Cerrar ciclo" : "Abrir ciclo"}
          onConfirmar={() => alternar(alternando)}
          onCerrar={() => setAlternando(null)}
        >
          {alternando.activo ? (
            <ul className="list-disc space-y-1 pl-4">
              <li>Deja de contarse como cohorte activa: una propuesta nueva ya no se asocia a esta cohorte y el seguimiento de cohortes activas no la incluye.</li>
              <li>No se borra nada: fechas, participantes, propuestas y bitácora se conservan.</li>
              <li>Pasa a la pestaña «Cerradas» y se puede volver a abrir.</li>
            </ul>
          ) : (
            <ul className="list-disc space-y-1 pl-4">
              <li>Vuelve a contarse como cohorte activa para las propuestas y el seguimiento.</li>
              {hoy > alternando.finPeriodoAdministrativo && <li>Su cierre administrativo ya pasó: seguirá en «Cerradas» hasta que cambies sus fechas.</li>}
            </ul>
          )}
        </DialogoConfirmar>
      )}

      {abierto && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-cohorte">
          <div className="relative my-8 w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
              <h3 id="titulo-cohorte" className="text-xl font-bold text-gray-800">{editando ? `Editar cohorte ${editando.nombre}` : "Nueva cohorte"}</h3>
              <button type="button" onClick={cerrar} aria-label="Cerrar" className="text-gray-400 hover:text-gray-600">
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <form onSubmit={guardar} className="space-y-6 p-6">
              <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label htmlFor="ciclo-nombre" className="mb-1 block text-sm font-bold text-gray-700">Nombre de la cohorte</label>
                  <input id="ciclo-nombre" type="text" required placeholder="Ej. C2-2025" className={CAMPO} value={form.nombre} onChange={(e) => cambiar("nombre", e.target.value)} />
                  <p className="mt-1 text-xs text-gray-500">Es la cohorte de los egresados (carga masiva y usuarios) y la que se marca al habilitar una ficha.</p>
                </div>
                <Boton onClick={sugerir} title="Llena las fechas 3 a 6 a partir del fin de recepción">Sugerir fechas desde el fin de recepción</Boton>
              </div>

              <Seccion titulo="Recepción de propuestas">
                <CampoFecha clave="inicioRecepcion" numero={1} form={form} cambiar={cambiar} />
                <CampoFecha clave="finRecepcion" numero={2} form={form} cambiar={cambiar} />
              </Seccion>

              <Seccion titulo="Aprobación e inicio de la ejecución">
                <CampoFecha clave="maxAprobacionPropuesta" numero={3} form={form} cambiar={cambiar} />
                <CampoFecha clave="maxInicioProceso" numero={4} form={form} cambiar={cambiar} />
              </Seccion>

              <Seccion titulo="Cierre de la cohorte" nota={form.maxAprobacionFinal && form.finPeriodoAdministrativo && form.finPeriodoAdministrativo > form.maxAprobacionFinal ? `${diasEntreFechas(form.maxAprobacionFinal, form.finPeriodoAdministrativo)} días entre los dos cierres; lo normal es de 10 a 15.` : "El período administrativo suele cerrar de 10 a 15 días después del técnico."}>
                <CampoFecha clave="maxAprobacionFinal" numero={5} form={form} cambiar={cambiar} />
                <CampoFecha clave="finPeriodoAdministrativo" numero={6} form={form} cambiar={cambiar} />
              </Seccion>

              <section>
                <h4 className="border-b border-gray-200 pb-2 font-bold text-gray-800">7. Fechas máximas de aprobación de los informes</h4>
                <p className="mt-2 text-xs text-gray-500">
                  Las calcula el sistema hacia atrás desde la finalización del período técnico, para las tres modalidades. Aquí se muestran con la
                  forma más común: {FORMA_COMUN.periodos} informes, uno cada {FORMA_COMUN.diasPorPeriodo} días; el último es el
                  informe final, en las tres modalidades. Una ficha con otra cantidad de informes u otra duración tiene sus propias fechas, con la misma regla.
                </p>
                {informes.length ? (
                  <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                    {informes.map((i) => (
                      <li key={i.numero} className="rounded-lg border border-gray-200 px-3 py-2">
                        <span className="block text-[11px] font-semibold text-gray-500">{i.final ? "Informe final" : `Período ${i.numero}`}</span>
                        <span className="text-sm font-bold text-gray-800">{corta(i.limite)}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-gray-500">Escribe la finalización del período técnico para verlas.</p>
                )}
              </section>

              {completas && revision.errores.length > 0 && (
                <Aviso tono="urgente" titulo="Revisa el orden de las fechas">
                  <ul className="list-disc space-y-0.5 pl-4">{revision.errores.map((e) => <li key={e}>{e}</li>)}</ul>
                </Aviso>
              )}
              {revision.avisos.length > 0 && (
                <Aviso tono="atencion" titulo="Se puede guardar, pero conviene revisar">
                  <ul className="list-disc space-y-0.5 pl-4">{revision.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
                </Aviso>
              )}

              {pideJustificacion && (
                <div>
                  <label htmlFor="ciclo-justificacion" className="mb-1 block text-sm font-bold text-gray-700">Justificación del cambio</label>
                  <textarea
                    id="ciclo-justificacion"
                    rows={2}
                    className={CAMPO}
                    value={justificacion}
                    onChange={(e) => setJustificacion(e.target.value)}
                    placeholder={`La recepción inició el ${corta(editando!.inicioRecepcion)}: explica por qué cambian las fechas (al menos ${MINIMO_JUSTIFICACION} caracteres).`}
                  />
                  <p className="mt-1 text-xs text-gray-500">Queda en la bitácora de la cohorte, en Configurar participantes.</p>
                </div>
              )}

              {error && <Aviso tono="urgente" titulo="No se guardó">{error}</Aviso>}

              <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                <Boton onClick={cerrar} disabled={guardando}>Cancelar</Boton>
                <button type="submit" disabled={guardando} className="inline-flex items-center gap-1 rounded-lg bg-identidad px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-identidad-hover disabled:opacity-50">
                  {guardando ? "Guardando..." : "Guardar cohorte"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const CAMPO = "w-full rounded-lg border border-gray-300 p-2.5 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-1 focus:ring-identidad";

/** CH2: «Participantes: 2 de 5 facultades» y, si la cohorte aún no inicia, qué falta o que está lista. */
function Participantes({ datos }: { datos?: ParticipantesCohorte }) {
  if (!datos) return null;
  const pend = datos.pendientes;
  return (
    <div className="mt-3 space-y-1.5 rounded-lg bg-gray-50 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-gray-600">Participantes: <b className="text-gray-800">{datos.configuradas} de {datos.total}</b> facultades</span>
        {pend && (pend.length ? <Etiqueta tono="atencion">Faltan participantes</Etiqueta> : <Etiqueta tono="hecho">Participantes listos</Etiqueta>)}
      </div>
      {pend && pend.length > 0 && (
        <ul className="space-y-0.5 text-[11px] text-gray-600">
          {pend.slice(0, 3).map((f) => <li key={f.facultad}><span className="font-semibold text-gray-800">{f.facultad.replace(/^Facultad (de |Multidisciplinaria de )?/, "")}</span>: {f.motivos.join(", ")}</li>)}
          {pend.length > 3 && <li>y {pend.length - 3} más</li>}
        </ul>
      )}
    </div>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-gray-500">{etiqueta}</dt>
      <dd className="text-right font-semibold text-gray-800">{valor}</dd>
    </div>
  );
}

function Seccion({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="border-b border-gray-200 pb-2 font-bold text-gray-800">{titulo}</h4>
      {nota && <p className="mt-2 text-xs text-gray-500">{nota}</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function CampoFecha({ clave, numero, form, cambiar }: { clave: keyof FechasCriticas; numero: number; form: PeriodoData; cambiar: (c: keyof PeriodoData, v: string) => void }) {
  const id = `ciclo-${clave}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-bold text-gray-700">{numero}. {NOMBRE_FECHA[clave]}</label>
      <input id={id} type="date" required className={CAMPO} value={form[clave]} onChange={(e) => cambiar(clave, e.target.value)} aria-describedby={`${id}-ayuda`} />
      <p id={`${id}-ayuda`} className="mt-1 text-xs text-gray-500">{AYUDA[clave]}</p>
    </div>
  );
}
