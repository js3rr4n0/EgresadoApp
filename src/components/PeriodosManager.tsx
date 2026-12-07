"use client";

// Cohortes y sus fechas críticas (specs/FECHAS_CRITICAS_COHORTE.md, F1), con el sistema de diseño
// (specs/SISTEMA_DISENO.md §7): granate solo para la identidad y un botón principal; los estados con su tono.

import { useMemo, useState } from "react";
import { createPeriodo, updatePeriodo, deletePeriodo, togglePeriodoActivo, type PeriodoData } from "@/app/actions/periodos";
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

export default function PeriodosManager({ initialPeriodos, hoy }: { initialPeriodos: Periodo[]; hoy: string }) {
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [editando, setEditando] = useState<Periodo | null>(null);
  const [form, setForm] = useState<PeriodoData>(vacio());
  const [justificacion, setJustificacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [avisosGuardado, setAvisosGuardado] = useState<{ nombre: string; avisos: string[] } | null>(null);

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

  const eliminar = async (p: Periodo) => {
    if (!confirm(`¿Eliminar la cohorte ${p.nombre}? No se puede deshacer.`)) return;
    const res = await deletePeriodo(p.id);
    if (!res.success) alert(res.error);
  };

  const alternar = async (p: Periodo) => {
    if (!confirm(`¿${p.activo ? "Cerrar" : "Abrir"} la cohorte ${p.nombre}?`)) return;
    const res = await togglePeriodoActivo(p.id, p.activo);
    if (!res.success) alert(res.error);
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

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {initialPeriodos.map((p) => {
          const fase = faseCohorte(p, hoy);
          return (
            <article key={p.id} className={`flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm ${p.activo ? "" : "opacity-75"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-bold text-gray-800">{p.nombre}</h3>
                  <div className="mt-1">
                    {p.activo ? <Etiqueta tono={TONO_FASE[fase]}>{NOMBRE_FASE[fase]}</Etiqueta> : <Etiqueta tono="espera">Ciclo cerrado</Etiqueta>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => editar(p)} title="Editar fechas" aria-label={`Editar ${p.nombre}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                  </button>
                  <button type="button" onClick={() => eliminar(p)} title="Eliminar" aria-label={`Eliminar ${p.nombre}`} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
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

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
                <Boton href={`/admin/periodos/${p.id}/configuracion`}>Configurar participantes</Boton>
                <Boton variante="enlace" onClick={() => alternar(p)}>{p.activo ? "Cerrar ciclo" : "Abrir ciclo"}</Boton>
              </div>
            </article>
          );
        })}

        {initialPeriodos.length === 0 && (
          <div className="col-span-full rounded-xl border border-dashed border-gray-300 bg-gray-50 py-12 text-center">
            <p className="text-gray-500">Todavía no hay cohortes.</p>
          </div>
        )}
      </div>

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
