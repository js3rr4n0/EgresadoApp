// SC5 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): pestañas «Comentarios del asesor», «Cronograma y plan» y «Avance» de
// «Ver proceso» del coordinador. Solo se leen. Sistema de diseño: estados con sus tonos; barras en gris que se ponen
// verdes al completarse.

import Link from "next/link";
import {
  avanceDelProceso,
  comentariosDelProceso,
  cronogramaDelProceso,
  respuestasInformesDelProceso,
  type Medida,
  type Modificacion,
  type VersionPlan,
} from "@/lib/procesoPestanasServidor";
import { NOMBRE_ETAPA_COMENTARIO, type EtapaComentario, type RespuestasInforme, type ResultadoComentario } from "@/lib/procesoCoordinador";
import type { ProcesoSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { DIAS_PLAZO_REVISION } from "@/lib/seguimientoCoordinacionServidor";
import { fechaCortaSV } from "@/lib/fechasTexto";
import type { Tono } from "@/lib/tonos";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import GanttProyecto from "@/components/proyecto/GanttProyecto";

// ───────────── Comentarios del asesor ─────────────

const RESULTADO: Record<ResultadoComentario, { texto: string; tono: Tono }> = {
  observado: { texto: "Con observaciones", tono: "atencion" },
  aprobado: { texto: "Aprobado", tono: "hecho" },
  nota: { texto: "Nota de seguimiento", tono: "espera" },
};

const ETAPAS: EtapaComentario[] = ["propuesta", "plan", "ejecucion", "informe_final"];

/**
 * VA5 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): dos secciones en la misma pestaña. «Informes»: las respuestas del
 * asesor al final de cada informe de período, solo para la coordinación y la administración. «General»: los comentarios
 * de cada revisión, con el filtro por etapa.
 */
export async function Comentarios({ propuestaId, base, ver }: { propuestaId: number; base: string; ver?: string }) {
  const [informes, todos] = await Promise.all([respuestasInformesDelProceso(propuestaId), comentariosDelProceso(propuestaId)]);
  return (
    <div className="space-y-8">
      <RespuestasInformes informes={informes} />
      <section aria-labelledby="com-general" className="space-y-4">
        <h3 id="com-general" className="text-base font-bold text-gray-900">General</h3>
        <ComentariosGenerales todos={todos} base={base} ver={ver} />
      </section>
    </div>
  );
}

function RespuestasInformes({ informes }: { informes: RespuestasInforme[] }) {
  return (
    <section aria-labelledby="com-informes" className="space-y-3">
      <h3 id="com-informes" className="text-base font-bold text-gray-900">Informes</h3>
      <p className="text-sm text-gray-700">
        Las respuestas del asesor al final de cada informe de período. Solo las ven la coordinación y la administración: no van
        en el informe del egresado. Salen cuando el informe está aprobado.
      </p>
      {informes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">Todavía no hay informes aprobados con respuestas del asesor.</p>
      ) : (
        <div className="space-y-2">
          {informes.map((inf, i) => (
            <details key={inf.id} open={i === 0} className="group rounded-lg border border-border">
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span className="text-sm font-bold text-gray-900">{inf.sobre}</span>
                <span className="text-xs text-gray-600">Aprobado el {fechaCortaSV(inf.fecha)}</span>
              </summary>
              <dl className="divide-y divide-border border-t border-border">
                {inf.respuestas.map((r) => (
                  <div key={r.titulo} className="space-y-1 px-4 py-3">
                    <dt>
                      <span className="block text-sm font-semibold text-gray-900">{r.titulo}</span>
                      <span className="block text-xs text-gray-600">{r.pregunta}</span>
                    </dt>
                    <dd className="whitespace-pre-line text-sm leading-relaxed text-gray-800">{r.texto}</dd>
                  </div>
                ))}
                {inf.general && (
                  <div className="space-y-1 px-4 py-3">
                    <dt className="text-sm font-semibold text-gray-900">Comentario general</dt>
                    <dd className="whitespace-pre-line text-sm leading-relaxed text-gray-800">{inf.general}</dd>
                  </div>
                )}
              </dl>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

function ComentariosGenerales({ todos, base, ver }: { todos: Awaited<ReturnType<typeof comentariosDelProceso>>; base: string; ver?: string }) {
  const filtro = ETAPAS.includes(ver as EtapaComentario) ? (ver as EtapaComentario) : null;
  const href = (e: EtapaComentario | null) => `${base}?pestana=comentarios${e ? `&ver=${e}` : ""}`;
  const etapas = ETAPAS.filter((e) => (filtro ? e === filtro : true));
  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-700">
        Lo que el asesor comentó en cada revisión, agrupado por etapa y de lo más reciente a lo más antiguo. Solo se lee: la
        coordinación no comenta aquí.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por etapa">
        {[null, ...ETAPAS].map((e) => {
          const activo = e === filtro;
          const n = e ? todos.filter((c) => c.etapa === e).length : todos.length;
          return (
            <Link
              key={e ?? "todo"}
              href={href(e)}
              scroll={false}
              aria-current={activo ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-bold ${activo ? "border-identidad bg-identidad-suave text-identidad" : "border-border text-gray-700 hover:bg-gray-50"}`}
            >
              {e ? NOMBRE_ETAPA_COMENTARIO[e] : "Todo"} <span className="font-semibold text-gray-500">{n}</span>
            </Link>
          );
        })}
      </div>
      {todos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">El asesor todavía no ha dejado comentarios en este proceso.</p>
      ) : (
        etapas.map((e) => {
          const lista = todos.filter((c) => c.etapa === e);
          if (!lista.length) return filtro ? <p key={e} className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">Sin comentarios en esta etapa.</p> : null;
          return (
            <section key={e} aria-labelledby={`com-${e}`} className="space-y-2">
              <h4 id={`com-${e}`} className="text-sm font-bold uppercase tracking-wide text-gray-600">
                {NOMBRE_ETAPA_COMENTARIO[e]} <span className="font-semibold text-gray-500">· {lista.length}</span>
              </h4>
              <ol className="divide-y divide-border rounded-lg border border-border">
                {lista.map((c) => (
                  <li key={c.id} className="space-y-1 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-gray-900">{c.sobre}</p>
                      <span className="flex items-center gap-2 text-xs text-gray-600">
                        <Etiqueta tono={RESULTADO[c.resultado].tono}>{RESULTADO[c.resultado].texto}</Etiqueta>
                        {fechaCortaSV(c.fecha)}
                      </span>
                    </div>
                    <p className="whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-800">{c.texto}</p>
                  </li>
                ))}
              </ol>
            </section>
          );
        })
      )}
    </div>
  );
}

// ───────────── Cronograma y plan ─────────────

const ESTADO_ACTIVIDAD: Record<string, { texto: string; tono: Tono }> = {
  aprobado: { texto: "Aprobada", tono: "hecho" },
  enviado: { texto: "Enviada", tono: "accion" },
  observado: { texto: "Con correcciones", tono: "atencion" },
  guardado: { texto: "En borrador", tono: "espera" },
  pendiente: { texto: "Sin registrar", tono: "espera" },
};

const ESTADO_MODIFICACION: Record<string, { texto: string; tono: Tono }> = {
  aprobada: { texto: "Aprobada", tono: "hecho" },
  aceptada: { texto: "Aceptada por el asesor", tono: "hecho" },
  rechazada: { texto: "Rechazada", tono: "cerrado" },
  pendiente: { texto: "Por resolver", tono: "accion" },
  registrada: { texto: "Registrada, en revisión", tono: "accion" },
};

export async function Cronograma({ propuestaId, base, ver }: { propuestaId: number; base?: string; ver?: string }) {
  const c = await cronogramaDelProceso(propuestaId);
  // CC7: con cambios aprobados, el coordinador elige entre el cronograma actual y el original (?ver=original).
  const verOriginal = c.tipo === "plan" && !!c.filasOriginal && ver === "original";
  if (c.tipo === "sin_plan") return <Aviso tono="espera" titulo="Todavía no hay cronograma">{c.motivo}</Aviso>;
  return (
    <div className="space-y-6">
      {c.tipo === "pasantia" ? (
        <section className="space-y-3" aria-labelledby="crono">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="crono" className="text-sm font-bold uppercase tracking-wide text-gray-600">Cronograma: planificado y registrado</h3>
            <a href={`/coordinador/propuestas/${propuestaId}/imprimir?ganttOnly=true`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
              Ver el Gantt
            </a>
          </div>
          {c.periodos.map((p) => {
            const todas = p.semanas.flatMap((s) => s.actividades);
            const aprobadas = todas.filter((a) => a.estado === "aprobado").length;
            return (
              <details key={p.numero} className="rounded-lg border border-border" open={aprobadas < todas.length}>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <span className="text-sm font-bold text-gray-900">Período {p.numero}</span>
                  <span className="text-xs text-gray-600">{aprobadas} de {todas.length} actividades aprobadas</span>
                </summary>
                <div className="divide-y divide-border border-t border-border">
                  {p.semanas.map((s) => (
                    <div key={s.semana} className="px-4 py-2">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Subperíodo {s.semana}</p>
                      <ul className="mt-1 space-y-1">
                        {s.actividades.map((a) => {
                          const e = ESTADO_ACTIVIDAD[a.estado] ?? ESTADO_ACTIVIDAD.pendiente;
                          return (
                            <li key={a.codigo} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                              <span className="min-w-0 text-gray-800"><span className="font-mono text-xs text-gray-500">{a.codigo}</span> {a.titulo}</span>
                              <span className="flex items-center gap-2 text-xs text-gray-600">
                                {a.fecha && fechaCortaSV(a.fecha)}
                                <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            );
          })}
        </section>
      ) : (
        <section className="space-y-3" aria-labelledby="crono">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="crono" className="text-sm font-bold uppercase tracking-wide text-gray-600">Cronograma: planificado y registrado</h3>
            <span className="flex flex-wrap items-center gap-3">
              {c.filasOriginal && base && (
                <span role="tablist" aria-label="Cronograma" className="inline-flex bg-gray-100 rounded-lg p-1">
                  {(["actual", "original"] as const).map((v) => {
                    const activo = (v === "original") === verOriginal;
                    return (
                      <Link key={v} role="tab" aria-selected={activo} scroll={false} href={`${base}?pestana=cronograma${v === "original" ? "&ver=original" : ""}`}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold ${activo ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                        {v === "actual" ? `Actual · ${c.cambiosNodo.length} cambio${c.cambiosNodo.length === 1 ? "" : "s"}` : "Original"}
                      </Link>
                    );
                  })}
                </span>
              )}
              <span className="text-xs text-gray-600">Plan versión {c.version}{c.enEjecucion ? ` · período ${c.periodoActual} de ${c.periodos}` : ""}</span>
            </span>
          </div>
          <p className="text-xs text-gray-600">
            La barra gris es lo planificado; el número es el avance acumulado al cierre de cada período.
            {!c.enEjecucion && " La ejecución todavía no empieza: solo se ve lo planificado."}
            {verOriginal && " Este es el cronograma que se aprobó con el plan, antes de los cambios autorizados por el asesor."}
          </p>
          <GanttProyecto filas={verOriginal ? c.filasOriginal! : c.filas} periodos={c.periodos} periodoActual={c.periodoActual} conProductos={new Set(c.conProductos)} />
          {!verOriginal && c.cambiosNodo.length > 0 && (
            <details className="rounded-lg border border-border">
              <summary className="cursor-pointer px-4 py-2 text-xs font-bold text-gray-700">Qué cambió frente al original · {c.cambiosNodo.length}</summary>
              <ul className="divide-y divide-border border-t border-border">
                {c.cambiosNodo.map((n) => (
                  <li key={n.codigo} className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-sm">
                    <span className="min-w-0 text-gray-800"><span className="font-mono text-xs text-gray-500">{n.codigo}</span> {n.titulo}</span>
                    <Etiqueta tono={n.cambio.startsWith("Quitad") ? "cerrado" : "espera"}>{n.cambio}</Etiqueta>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <section className="space-y-2" aria-labelledby="mods">
        <h3 id="mods" className="text-sm font-bold uppercase tracking-wide text-gray-600">
          Modificaciones al plan <span className="font-semibold text-gray-500">· {c.modificaciones.length}</span>
        </h3>
        <p className="text-xs text-gray-600">
          {c.tipo === "pasantia"
            ? "Cambios de actividad que pidió el egresado y cómo los resolvió el asesor."
            : "Cambios al cronograma que pidió el equipo y cómo los resolvió el asesor, y los cambios y acontecimientos registrados en la bitácora (tiempo, recursos, alcance, metodología…), que el asesor acepta al aprobar el registro."}
        </p>
        {c.modificaciones.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">No hubo cambios al plan.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {c.modificaciones.map((m) => <FilaModificacion key={m.id} m={m} />)}
          </ul>
        )}
      </section>

      <Versiones versiones={c.versiones} />
    </div>
  );
}

function FilaModificacion({ m }: { m: Modificacion }) {
  const e = ESTADO_MODIFICACION[m.estado] ?? { texto: m.estado, tono: "espera" as Tono };
  return (
    <li className="space-y-1 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-gray-900">
          {m.tipo} <span className="font-normal text-gray-700">· {m.sobre}</span>
        </p>
        <span className="flex items-center gap-2 text-xs text-gray-600">
          <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
          {m.fecha && fechaCortaSV(m.fecha)}
        </span>
      </div>
      {m.texto && <p className="text-sm text-gray-800"><span className="font-semibold">Motivo:</span> {m.texto}</p>}
      <p className="text-xs text-gray-600">
        {[m.pidio && `${m.estado === "registrada" || m.estado === "aceptada" ? "Lo registró" : "Lo pidió"} ${m.pidio}`, m.resolvio && `${m.estado === "rechazada" ? "Lo rechazó" : "Lo aprobó"} ${m.resolvio}`].filter(Boolean).join(" · ")}
      </p>
      {m.respuesta && <p className="text-xs text-gray-800"><span className="font-semibold">Respuesta del asesor:</span> {m.respuesta}</p>}
    </li>
  );
}

function Versiones({ versiones }: { versiones: VersionPlan[] }) {
  return (
    <section className="space-y-2" aria-labelledby="versiones">
      <h3 id="versiones" className="text-sm font-bold uppercase tracking-wide text-gray-600">Correcciones y versiones del plan</h3>
      {versiones.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">No hay envíos ni correcciones del plan registrados.</p>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {versiones.map((v, i) => (
            <li key={i} className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[7rem_1fr] sm:gap-4">
              <span className="text-xs font-semibold text-gray-700">{fechaCortaSV(v.fecha)}</span>
              <div className="min-w-0">
                <p className="text-sm text-gray-900">{v.evento}{v.quien && <span className="text-gray-600"> · {v.quien}</span>}</p>
                {v.detalle && (
                  <details>
                    <summary className="cursor-pointer text-xs font-bold text-gray-700 underline">Ver el detalle</summary>
                    <p className="mt-1 whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-800">{v.detalle}</p>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// ───────────── Avance ─────────────

export async function Avance({ proceso }: { proceso: ProcesoSeguimiento }) {
  const a = await avanceDelProceso(proceso.id, proceso.etapas, proceso.pendientes, DIAS_PLAZO_REVISION);
  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-700">Cómo va el llenado de cada uno. Las barras están en gris y se ponen verdes al completarse.</p>
      {a.egresado.map((g) => (
        <section key={g.titulo} className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-gray-600">{g.titulo}</h3>
          <ul className="space-y-3 rounded-lg border border-border px-4 py-3">
            {g.medidas.map((m) => <FilaMedida key={m.nombre} m={m} />)}
          </ul>
        </section>
      ))}
      <section className="space-y-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-gray-600">Asesor · {proceso.asesor}</h3>
        {a.pendientesAsesor.total > 0 && (
          <Aviso
            tono={a.pendientesAsesor.fueraDePlazo > 0 ? "urgente" : "accion"}
            titulo={`${a.pendientesAsesor.total} entrega${a.pendientesAsesor.total === 1 ? "" : "s"} por revisar`}
            etiqueta={a.pendientesAsesor.fueraDePlazo > 0 ? `${a.pendientesAsesor.fueraDePlazo} fuera de plazo (${DIAS_PLAZO_REVISION} días)` : "dentro del plazo"}
          />
        )}
        <ul className="space-y-3 rounded-lg border border-border px-4 py-3">
          {a.asesor.map((m) => <FilaMedida key={m.nombre} m={m} />)}
        </ul>
      </section>
    </div>
  );
}

function FilaMedida({ m }: { m: Medida }) {
  const valor = m.total > 0 ? Math.round((m.hechos / m.total) * 100) : 0;
  const completo = m.total > 0 && m.hechos >= m.total;
  return (
    <li className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-gray-800">{m.nombre}{m.detalle && <span className="text-xs text-gray-500"> · {m.detalle}</span>}</span>
        <span className={`text-xs font-bold ${completo ? "text-estado-hecho" : "text-gray-700"}`}>{m.texto ?? (m.total > 0 ? `${m.hechos} de ${m.total}` : "Sin datos todavía")}</span>
      </div>
      {!m.texto && (
        <div className="h-2 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={m.nombre}>
          <div className={`h-full rounded-full ${completo ? "bg-estado-hecho-solido" : "bg-gray-500"}`} style={{ width: `${valor}%` }} />
        </div>
      )}
    </li>
  );
}
