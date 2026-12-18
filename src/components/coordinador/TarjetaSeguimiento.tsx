// Tarjeta de un proceso en el seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2;
// SEGUIMIENTO_COORDINADOR_AJUSTES.md, SC2 y SC3). La usan la lista del seguimiento y, arriba, la página de cada proceso.
//
// Sistema de diseño (specs/SISTEMA_DISENO.md):
//   - la franja y la etiqueta dicen el estado del trabajo (si termina en su cohorte);
//   - «Atrasos» dice quién está atrasado, con su rol y su nombre: rojo con latido lo vencido, ámbar lo por vencer;
//   - «Le toca» es lo pendiente que todavía está a tiempo, más discreto;
//   - un solo botón principal (granate): «Ver proceso».

import Link from "next/link";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { NOMBRE_ETAPA } from "@/lib/procesosAsesor";
import { NOMBRE_RESPONSABLE, NOMBRE_SEMAFORO, TONO_SEMAFORO, recordatoriosAutomaticos, textoRecordatorio, type Atraso, type Responsable } from "@/lib/seguimientoCoordinacion";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import RecordatoriosProceso from "@/components/coordinador/RecordatoriosProceso";
import type { ProcesoSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { CLASES_TONO, type Tono } from "@/lib/tonos";
import EnviarRecordatorio from "@/components/coordinador/EnviarRecordatorio";
import Etiqueta from "@/components/ui/Etiqueta";
import Boton from "@/components/ui/Boton";

/** Estado de cada informe de pasantía con su tono: borrador en espera, enviado te toca (al asesor), etc. */
const ESTADO_INFORME: Record<string, { label: string; tono: Tono }> = {
  redactando: { label: "Borrador", tono: "espera" },
  enviado: { label: "Enviado, en revisión", tono: "accion" },
  observado: { label: "Con correcciones", tono: "atencion" },
  aprobado: { label: "Aprobado", tono: "hecho" },
};

const ORDEN_QUIEN: Responsable[] = ["asesor", "egresado", "coordinacion"];

/** Agrupa los atrasos por persona (rol y nombre), en el orden en que llegan (lo vencido primero). */
function porPersona(atrasos: Atraso[]) {
  const m = new Map<string, { rol: string; nombre: string; quien: Responsable; items: Atraso[] }>();
  for (const a of atrasos) {
    const k = `${a.rol}|${a.nombre}`;
    const g = m.get(k) ?? { rol: a.rol, nombre: a.nombre, quien: a.quien, items: [] };
    g.items.push(a);
    m.set(k, g);
  }
  return [...m.values()];
}

export default function TarjetaSeguimiento({ p, diasPlazo, enDetalle = false }: { p: ProcesoSeguimiento; diasPlazo: number; /** En la página del proceso: sin «Ver proceso». */ enDetalle?: boolean }) {
  // CF5: un proceso finalizado ya no tiene semáforo: se muestra como hecho.
  const tono = p.finalizado ? "hecho" : TONO_SEMAFORO[p.semaforo];
  const personas = porPersona(p.atrasos);
  const turnos = ORDEN_QUIEN.map((q) => ({ q, turnos: p.turnos.filter((t) => t.quien === q) })).filter((x) => x.turnos.length);
  const nada = personas.length === 0 && turnos.length === 0;
  // A quién sugerir el recordatorio: a quien tiene el primer atraso; si no hay, a quien le toca primero.
  const primero = p.atrasos.find((a) => a.quien !== "coordinacion")?.quien ?? p.turnos.find((t) => t.quien !== "coordinacion")?.quien;
  // SC1: el último recordatorio adicional, en una línea bajo el enlace a la ventana
  const ultimo = p.recordatorios[0];
  const ultimoTexto = ultimo
    ? `Último ${ultimo.dias === 0 ? "hoy" : `hace ${ultimo.dias} día${ultimo.dias === 1 ? "" : "s"}`}, ${ultimo.destinatario === "asesor" ? "al asesor" : p.egresados.length > 1 ? "al equipo" : "al egresado"}`
    : null;
  const nombreProceso = `${NOMBRE_MODALIDAD[p.tipo] ?? p.tipo} N.º ${p.id} · ${p.egresados.join(", ")}`;

  return (
    <article className={`rounded-xl border border-l-4 border-border bg-white p-4 shadow-sm ${CLASES_TONO[tono].franja}`}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto]">
        {/* Estado del trabajo y de quién es el proceso */}
        <div className="min-w-0 space-y-1.5">
          <div className="space-y-1">
            <Etiqueta tono={tono}>{p.finalizado ? "Finalización académica" : NOMBRE_SEMAFORO[p.semaforo]}</Etiqueta>
            <p className={`text-xs font-semibold ${p.finalizado || p.semaforo === "a_tiempo" ? "text-gray-700" : CLASES_TONO[tono].texto}`}>{p.finalizado ? "Impresión del documento final habilitada" : p.motivo}</p>
          </div>
          <p className="pt-1 text-[11px] font-bold uppercase tracking-wide text-gray-500">
            {NOMBRE_MODALIDAD[p.tipo] ?? p.tipo} · N.º {p.id} · Cohorte {p.cohorte}
          </p>
          <h3 className="text-base font-bold leading-snug text-card-dark">{p.egresados.join(", ")}</h3>
          <p className="text-xs text-gray-700">{p.titulo}</p>
          <p className="text-[11px] text-gray-500">{[p.carrera, p.empresa].filter(Boolean).join(" · ")}</p>
          <p className="text-xs text-gray-800">
            <span className="font-semibold text-gray-500">Asesor:</span> {p.asesor}
          </p>
        </div>

        {/* Avance, quién está atrasado y a quién le toca */}
        <div className="min-w-0 space-y-3">
          {p.pestana === "propuesta" ? (
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-gray-700">{NOMBRE_ETAPA[p.etapa]}</p>
              {p.dias && (
                <Barra
                  valor={Math.min(100, Math.round((p.dias.transcurridos / p.dias.total) * 100))}
                  texto={`Día ${p.dias.transcurridos} de ${p.dias.total}`}
                  color={p.dias.retraso > 0 ? CLASES_TONO.urgente.solido : "bg-slate-600"}
                  etiqueta="Días desde la aprobación"
                />
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {p.avance !== null ? (
                <Barra
                  valor={p.avance}
                  texto={p.avanceEsperado !== null ? `${p.avance}% de ${p.avanceEsperado}% esperado` : `${p.avance}%`}
                  color={p.avance >= 100 ? CLASES_TONO.hecho.solido : "bg-slate-600"}
                  etiqueta="Avance del cronograma"
                  antes={p.periodoTexto ?? "Cronograma"}
                />
              ) : (
                <p className="text-[11px] text-gray-500">El cronograma todavía no tiene datos.</p>
              )}
              {p.informes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-gray-600">Informes:</span>
                  {p.informes.map((im) => {
                    const e = ESTADO_INFORME[im.estado] ?? ESTADO_INFORME.redactando;
                    const vencido = im.cerrado && im.estado === "redactando";
                    const c = CLASES_TONO[vencido ? "urgente" : e.tono];
                    return (
                      <Link
                        key={im.numero}
                        href={`/informes/${im.id}/imprimir`}
                        target="_blank"
                        title={`Informe #${im.numero}: ${e.label}${vencido ? " (fecha límite vencida)" : ""}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold ${c.texto} ${c.fondo} ${c.borde}`}
                      >
                        {im.numero}
                      </Link>
                    );
                  })}
                  {p.visitaCompletada && (
                    <Link href={`/informes/visita/${p.id}`} target="_blank" className="text-[11px] font-bold text-gray-700 underline hover:text-identidad">
                      Informe de visita
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {personas.length > 0 && (
            <section aria-label="Atrasos" className="space-y-1.5">
              <h4 className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Atrasos</h4>
              {personas.map((g) => (
                <div key={`${g.rol}|${g.nombre}`} className="rounded-lg border border-border bg-white px-3 py-2">
                  <p className="text-xs font-bold text-gray-900">
                    {g.rol}
                    {g.nombre && <span className="font-semibold text-gray-700"> · {g.nombre}</span>}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {g.items.map((a) => (
                      <li key={a.clave} className="flex items-start justify-between gap-2 text-xs text-gray-800">
                        <span className="min-w-0">{a.texto}</span>
                        <Etiqueta tono={a.tono}>{a.tono === "urgente" ? "Vencido" : "Por vencer"}</Etiqueta>
                      </li>
                    ))}
                  </ul>
                  {g.quien === "asesor" && p.pendientes.length > 0 && <EntregasAsesor p={p} diasPlazo={diasPlazo} />}
                </div>
              ))}
            </section>
          )}

          {turnos.length > 0 && (
            <section aria-label="Le toca" className="space-y-1">
              <h4 className="text-[10px] font-bold uppercase tracking-wide text-gray-500">Le toca</h4>
              <ul className="space-y-0.5">
                {turnos.flatMap(({ q, turnos: ts }) =>
                  ts.map((t, i) => (
                    <li key={`${q}-${i}`} className="text-xs text-gray-700">
                      <span className="font-semibold text-gray-900">{NOMBRE_RESPONSABLE[q]}:</span> {t.texto}
                      {t.dias !== undefined && <span className="text-gray-500"> · la más antigua, {t.dias === 0 ? "de hoy" : `hace ${t.dias} día${t.dias === 1 ? "" : "s"}`}</span>}
                    </li>
                  )),
                )}
              </ul>
              {/* Sin atrasos del asesor, sus entregas se ven aquí */}
              {!personas.some((g) => g.quien === "asesor") && p.pendientes.length > 0 && <EntregasAsesor p={p} diasPlazo={diasPlazo} />}
            </section>
          )}

          {nada && <p className={`text-xs font-semibold ${CLASES_TONO.hecho.texto}`}>Nada pendiente por ahora.</p>}
        </div>

        {/* Acciones */}
        <div className="flex flex-row flex-wrap items-start gap-2 lg:flex-col lg:items-stretch">
          {!enDetalle && (
            <Boton variante="principal" href={`/coordinador/seguimiento/${p.id}`}>
              <span className="w-full text-center">Ver proceso</span>
            </Boton>
          )}
          <Boton href={`/coordinador/seguimiento/${p.id}?pestana=historico`}>
            <span className="w-full text-center">Bitácora</span>
          </Boton>
          {/* SC1: el recordatorio adicional se puede enviar en cualquier proceso (CF5: salvo en uno finalizado) */}
          {!p.finalizado && <EnviarRecordatorio
            propuestaId={p.id}
            proceso={nombreProceso}
            motivo={p.motivo}
            textos={{ egresado: textoRecordatorio({ ...p, numero: p.id }, "egresado", diasPlazo), asesor: textoRecordatorio({ ...p, numero: p.id }, "asesor", diasPlazo) }}
            sugerido={primero === "asesor" ? "asesor" : "egresado"}
            equipo={p.egresados.length > 1}
            asesor={p.asesor}
          />}
          <RecordatoriosProceso
            propuestaId={p.id}
            proceso={nombreProceso}
            enviados={p.recordatorios}
            automaticos={recordatoriosAutomaticos(p.etapas, hoyISOElSalvador())}
            asesor={p.asesor}
            egresados={p.egresados}
            ultimoTexto={ultimoTexto}
          />
        </div>
      </div>
    </article>
  );
}

/** Las entregas que esperan la revisión del asesor, con sus días. */
function EntregasAsesor({ p, diasPlazo }: { p: ProcesoSeguimiento; diasPlazo: number }) {
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-[11px] font-bold text-gray-700 underline">Ver entregas por revisar ({p.pendientes.length})</summary>
      <ul className="mt-1 space-y-0.5">
        {p.pendientes.map((x) => (
          <li key={x.clave} className="flex justify-between gap-3 text-[11px] text-gray-700">
            <span className="min-w-0 truncate">{x.titulo}</span>
            <span className={`shrink-0 ${x.dias > diasPlazo ? `font-bold ${CLASES_TONO.urgente.texto}` : ""}`}>
              {x.dias === 0 ? "hoy" : `${x.dias} día${x.dias === 1 ? "" : "s"}`}
            </span>
          </li>
        ))}
      </ul>
    </details>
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
