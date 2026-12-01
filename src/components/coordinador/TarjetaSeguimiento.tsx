// Tarjeta de un proceso en el seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2). La usan la lista
// del seguimiento y, arriba, la página de cada proceso («Ver proceso»).

import Link from "next/link";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { NOMBRE_ETAPA } from "@/lib/procesosAsesor";
import { NOMBRE_RESPONSABLE, NOMBRE_SEMAFORO, textoRecordatorio, type Responsable, type Semaforo } from "@/lib/seguimientoCoordinacion";
import type { ProcesoSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import EnviarRecordatorio from "@/components/coordinador/EnviarRecordatorio";

const ESTILO_SEMAFORO: Record<Semaforo, string> = {
  atrasado: "border-red-300 bg-red-50 text-red-800",
  riesgo: "border-amber-300 bg-amber-50 text-amber-900",
  a_tiempo: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

const BORDE_SEMAFORO: Record<Semaforo, string> = {
  atrasado: "border-l-red-600",
  riesgo: "border-l-amber-500",
  a_tiempo: "border-l-emerald-500",
};

const ESTILO_RESPONSABLE: Record<Responsable, string> = {
  egresado: "border-sky-200 bg-sky-50 text-sky-900",
  asesor: "border-violet-200 bg-violet-50 text-violet-900",
  coordinacion: "border-red-200 bg-red-50 text-brand-red",
};

const ESTADO_INFORME: Record<string, { label: string; clase: string }> = {
  redactando: { label: "Borrador", clase: "border-gray-300 bg-white text-gray-500" },
  enviado: { label: "Enviado, en revisión", clase: "border-blue-300 bg-blue-50 text-blue-800" },
  observado: { label: "Con correcciones", clase: "border-amber-300 bg-amber-50 text-amber-900" },
  aprobado: { label: "Aprobado", clase: "border-emerald-700 bg-emerald-600 text-white" },
};


export default function TarjetaSeguimiento({ p, diasPlazo, enDetalle = false }: { p: ProcesoSeguimiento; diasPlazo: number; /** En la página del proceso: sin «Ver proceso». */ enDetalle?: boolean }) {
  const porQuien = (["egresado", "asesor", "coordinacion"] as Responsable[])
    .map((q) => ({ q, turnos: p.turnos.filter((t) => t.quien === q) }))
    .filter((x) => x.turnos.length);
  return (
    <article className={`rounded-xl border border-l-4 border-border bg-white p-4 shadow-sm ${BORDE_SEMAFORO[p.semaforo]}`}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto]">
        {/* Quién y qué */}
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${ESTILO_SEMAFORO[p.semaforo]}`}>{NOMBRE_SEMAFORO[p.semaforo]}</span>
            <span className="text-[11px] font-semibold text-gray-700">{p.motivo}</span>
          </div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
            {NOMBRE_MODALIDAD[p.tipo] ?? p.tipo} · N.º {p.numero} · Cohorte {p.cohorte}
          </p>
          <h3 className="text-base font-bold leading-snug text-card-dark">{p.egresados.join(", ")}</h3>
          <p className="text-xs text-gray-700">{p.titulo}</p>
          <p className="text-[11px] text-muted">{[p.carrera, p.empresa].filter(Boolean).join(" · ")}</p>
          <p className="text-xs text-gray-800">
            <span className="font-semibold text-gray-500">Asesor:</span> {p.asesor}
          </p>
        </div>

        {/* Estado y a quién le toca */}
        <div className="min-w-0 space-y-3">
          {p.pestana === "propuesta" ? (
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-gray-700">{NOMBRE_ETAPA[p.etapa]}</p>
              {p.dias && (
                <Barra
                  valor={Math.min(100, Math.round((p.dias.transcurridos / p.dias.total) * 100))}
                  texto={`Día ${p.dias.transcurridos} de ${p.dias.total}`}
                  color={p.semaforo === "atrasado" ? "bg-red-600" : p.semaforo === "riesgo" ? "bg-amber-500" : "bg-emerald-600"}
                  etiqueta="Días desde la presentación"
                />
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {p.avance !== null ? (
                <Barra valor={p.avance} texto={`${p.avance}%`} color="bg-brand-red" etiqueta="Avance del cronograma" antes={p.periodoTexto ?? "Cronograma"} />
              ) : (
                <p className="text-[11px] text-gray-500">El cronograma todavía no tiene datos.</p>
              )}
              {p.informes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-gray-600">Informes:</span>
                  {p.informes.map((im) => {
                    const e = ESTADO_INFORME[im.estado] ?? ESTADO_INFORME.redactando;
                    return (
                      <Link
                        key={im.numero}
                        href={`/informes/${im.id}/imprimir`}
                        target="_blank"
                        title={`Informe #${im.numero}: ${e.label}${im.cerrado ? " (fecha límite vencida)" : ""}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold ${e.clase} ${im.cerrado && im.estado === "redactando" ? "ring-2 ring-red-300" : ""}`}
                      >
                        {im.numero}
                      </Link>
                    );
                  })}
                  {p.visitaCompletada && (
                    <Link href={`/informes/visita/${p.id}`} target="_blank" className="text-[11px] font-bold text-gray-700 underline hover:text-brand-red">
                      Informe de visita
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {porQuien.length === 0 ? (
            <p className="text-xs font-semibold text-emerald-700">Nada pendiente por ahora.</p>
          ) : (
            <div className="space-y-2">
              {porQuien.map(({ q, turnos }) => (
                <div key={q} className={`rounded-lg border px-3 py-2 ${ESTILO_RESPONSABLE[q]}`}>
                  <p className="text-[10px] font-bold uppercase tracking-wide">Le toca: {NOMBRE_RESPONSABLE[q]}</p>
                  <ul className="mt-0.5 space-y-0.5">
                    {turnos.map((t, i) => (
                      <li key={i} className="text-xs">
                        {t.texto}
                        {t.dias !== undefined && (
                          <span className={t.dias > diasPlazo ? "font-bold text-red-700" : ""}>
                            {" "}· la más antigua, {t.dias === 0 ? "de hoy" : `hace ${t.dias} día${t.dias === 1 ? "" : "s"}`}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  {q === "asesor" && p.pendientes.length > 0 && (
                    <details className="mt-1">
                      <summary className="cursor-pointer text-[11px] font-bold underline">Ver entregas</summary>
                      <ul className="mt-1 space-y-0.5">
                        {p.pendientes.map((x) => (
                          <li key={x.clave} className="flex justify-between gap-3 text-[11px]">
                            <span className="min-w-0 truncate">{x.titulo}</span>
                            <span className={`shrink-0 ${x.dias > diasPlazo ? "font-bold text-red-700" : ""}`}>
                              {x.dias === 0 ? "hoy" : `${x.dias} día${x.dias === 1 ? "" : "s"}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="flex flex-row flex-wrap gap-2 lg:flex-col">
          {!enDetalle && (
            <Link href={`/coordinador/seguimiento/${p.id}`} className="whitespace-nowrap rounded-lg bg-brand-red px-3 py-1.5 text-center text-xs font-bold text-white hover:bg-brand-red-hover">
              Ver proceso
            </Link>
          )}
          <Link href={`/coordinador/seguimiento/bitacora/${p.id}`} className="whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-center text-xs font-bold text-gray-800 hover:bg-gray-50">
            Bitácora
          </Link>
          {/* G5: recordatorio en procesos atrasados o en riesgo */}
          {p.semaforo !== "a_tiempo" && (
            <EnviarRecordatorio
              propuestaId={p.id}
              proceso={`${NOMBRE_MODALIDAD[p.tipo] ?? p.tipo} N.º ${p.numero} · ${p.egresados.join(", ")}`}
              motivo={p.motivo}
              textos={{ egresado: textoRecordatorio(p, "egresado", diasPlazo), asesor: textoRecordatorio(p, "asesor", diasPlazo) }}
              sugerido={(p.turnos.find((t) => t.texto === p.motivo) ?? p.turnos.find((t) => t.quien !== "coordinacion"))?.quien === "asesor" ? "asesor" : "egresado"}
              equipo={p.egresados.length > 1}
              asesor={p.asesor}
            />
          )}
          {p.recordatorios.ultimo && (
            <span className="max-w-[9rem] text-[10px] leading-tight text-gray-500" title={`${p.recordatorios.total} recordatorio(s) enviados`}>
              Último recordatorio {p.recordatorios.ultimo.dias === 0 ? "hoy" : `hace ${p.recordatorios.ultimo.dias} día${p.recordatorios.ultimo.dias === 1 ? "" : "s"}`}, {p.recordatorios.ultimo.destinatario === "asesor" ? "al asesor" : p.egresados.length > 1 ? "al equipo" : "al egresado"}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function Barra({ valor, texto, color, etiqueta, antes }: { valor: number; texto: string; color: string; etiqueta: string; antes?: string }) {
  return (
    <div className="flex items-center gap-2">
      {antes && <span className="shrink-0 text-[11px] text-gray-600">{antes}</span>}
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${valor}%` }} />
      </div>
      <span className="shrink-0 text-[11px] font-bold text-gray-700">{texto}</span>
    </div>
  );
}
