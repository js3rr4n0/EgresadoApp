// PS2 (specs/PASANTIA_PESTANAS.md): pestaña «Plan de trabajo» de la pasantía, de solo lectura. Sistema de diseño §7:
// granate solo en la identidad, tonos de estado con Etiqueta y Aviso.
import Link from "next/link";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";
import { rangoFechasTexto } from "@/lib/periodosPasantia";
import type { CambioActividad, PlanPasantia } from "@/lib/planPasantiaServidor";

const ESTADO_ACTIVIDAD: Record<string, { texto: string; tono: Tono }> = {
  aprobado: { texto: "Aprobada", tono: "hecho" },
  enviado: { texto: "Enviada", tono: "espera" },
  observado: { texto: "Con observaciones", tono: "accion" },
  guardado: { texto: "Borrador", tono: "espera" },
  pendiente: { texto: "Sin registrar", tono: "espera" },
};

const TEXTO_CAMBIO: Record<CambioActividad, string> = {
  agregada: "Agregada por un cambio",
  modificada: "Modificada por un cambio",
  pospuesta: "Pospuesta por un cambio",
  reubicada: "Reubicada por un cambio",
};

const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleDateString("es-SV", { timeZone: "America/El_Salvador", day: "numeric", month: "long", year: "numeric" });

export default function PlanPasantiaEgresado({ plan, ver, cambiosCronograma }: { plan: PlanPasantia; ver?: string; cambiosCronograma?: React.ReactNode }) {
  // CC8: «Actual / Original». El original solo existe si hubo cambios aprobados.
  const verOriginal = ver === "original" && !!plan.original;
  const periodosVista = verOriginal ? plan.original!.periodos : plan.periodos;
  const todas = plan.periodos.flatMap((p) => p.semanas.flatMap((s) => s.actividades));
  const aprobadas = todas.filter((a) => a.estado === "aprobado").length;
  const conCambio = todas.filter((a) => a.cambio).length;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-card-dark">Plan de trabajo</h1>
          <p className="text-sm text-muted mt-1">Pasantía como Trabajo de Graduación · {plan.titulo}</p>
        </div>
        {todas.length > 0 && (
          <a href={`/egresado/plan/gantt/${plan.propuestaId}`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
            Ver diagrama de Gantt
          </a>
        )}
      </div>

      {plan.aprobacion ? (
        <Aviso tono="hecho" titulo="Cronograma aprobado">
          {plan.aprobacion.quien ? `${plan.aprobacion.quien} aprobó` : "El asesor aprobó"} la propuesta y su cronograma el {fechaLarga(plan.aprobacion.fecha)}.
          {plan.estado === "finalizada"
            ? " La pasantía finalizó con éxito: este es el cronograma con el que se ejecutó."
            : plan.enEjecucion
            ? " Las actividades se registran en «Ejecución del trabajo». Los cambios al cronograma se piden aquí, debajo del cronograma, y los aprueba el asesor."
            : " La ejecución empieza después del primer contacto con la empresa."}
        </Aviso>
      ) : (
        <Aviso tono="espera" titulo="El cronograma se aprueba con la propuesta">
          El asesor revisa el cronograma junto con la propuesta. Cuando la apruebe, aquí verá el plan de trabajo con el que se ejecuta la pasantía.
        </Aviso>
      )}

      {todas.length === 0 ? (
        <p className="text-sm text-muted">Todavía no hay actividades en el cronograma.</p>
      ) : (
        <section aria-labelledby="cronograma" className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="cronograma" className="font-bold text-card-dark">Cronograma de actividades</h2>
              <p className="text-xs text-muted mt-0.5">
                {verOriginal
                  ? `El que aprobó el asesor · ${periodosVista.flatMap((p) => p.semanas.flatMap((s) => s.actividades)).length} actividades`
                  : `${plan.periodos.length} períodos · ${todas.length} actividades${conCambio > 0 ? ` · ${conCambio} con cambios aprobados` : ""}`}
              </p>
            </div>
            <span className="flex flex-wrap items-center gap-3">
              {plan.original && (
                <span role="tablist" aria-label="Cronograma" className="inline-flex bg-gray-100 rounded-lg p-1">
                  {(["actual", "original"] as const).map((v) => {
                    const activo = (v === "original") === verOriginal;
                    return (
                      <Link key={v} role="tab" aria-selected={activo} scroll={false} href={`/egresado/plan${v === "original" ? "?ver=original" : ""}`}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold ${activo ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                        {v === "actual" ? `Actual · ${plan.cambios.length} cambio${plan.cambios.length === 1 ? "" : "s"}` : "Original"}
                      </Link>
                    );
                  })}
                </span>
              )}
              {plan.enEjecucion && !verOriginal && <span className="text-xs font-semibold text-gray-700">{aprobadas} de {todas.length} actividades aprobadas</span>}
            </span>
          </div>

          {verOriginal && (
            <p className="text-xs text-gray-600">
              Este es el cronograma que se aprobó, antes de los cambios pedidos durante la ejecución. Se arma deshaciendo esos cambios, del último al primero.
              {plan.original!.sinDeshacer > 0 && ` ${plan.original!.sinDeshacer === 1 ? "Un cambio no se pudo deshacer" : `${plan.original!.sinDeshacer} cambios no se pudieron deshacer`} porque no guardó el lugar anterior de la actividad.`}
            </p>
          )}

          <div className="space-y-3">
            {periodosVista.map((p) => {
              const acts = p.semanas.flatMap((s) => s.actividades);
              const hechas = acts.filter((a) => a.estado === "aprobado").length;
              return (
                <details key={p.numero} className="rounded-lg border border-border" open={p.actual || (!plan.enEjecucion && p.numero === 1)}>
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-gray-900">Período {p.numero}</span>
                      <span className="text-xs text-muted">{p.nombre !== `Período ${p.numero}` ? p.nombre : ""}{p.inicio && p.fin ? ` · ${rangoFechasTexto(p.inicio, p.fin)}` : ""}</span>
                      {p.actual && !verOriginal && <Etiqueta tono="accion">Período actual</Etiqueta>}
                    </span>
                    <span className="text-xs text-gray-600">
                      {plan.enEjecucion && !verOriginal ? `${hechas} de ${acts.length} aprobadas` : `${acts.length} actividades`}
                    </span>
                  </summary>
                  <div className="divide-y divide-border border-t border-border">
                    {p.semanas.map((s) => (
                      <div key={s.semana} className="px-4 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
                          Subperíodo {s.semana}{s.inicio && s.fin ? ` · ${rangoFechasTexto(s.inicio, s.fin)}` : ""}
                        </p>
                        <ul className="mt-2 space-y-2">
                          {s.actividades.map((a) => {
                            const e = ESTADO_ACTIVIDAD[a.estado] ?? ESTADO_ACTIVIDAD.pendiente;
                            return (
                              <li key={a.codigo} className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 sm:gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm text-gray-900">
                                    <span className="font-mono text-xs text-gray-500 mr-1">{a.codigo}</span>
                                    <span className="font-semibold">{a.titulo}</span>
                                  </p>
                                  {a.descripcion && <p className="text-xs text-gray-600 mt-0.5">{a.descripcion}</p>}
                                </div>
                                <span className="flex flex-wrap gap-1 sm:justify-end">
                                  {a.cambio && <Etiqueta tono="cerrado">{TEXTO_CAMBIO[a.cambio]}</Etiqueta>}
                                  {plan.enEjecucion && !verOriginal && <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>}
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
          </div>
        </section>
      )}

      {cambiosCronograma ? (
        <div id="cambios-cronograma" className="scroll-mt-20">{cambiosCronograma}</div>
      ) : plan.cambios.length > 0 && (
        <section aria-labelledby="cambios" className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-2">
          <h2 id="cambios" className="font-bold text-card-dark">Cambios aprobados durante la ejecución</h2>
          <ul className="space-y-1.5">
            {plan.cambios.map((c, i) => (
              <li key={i} className="text-sm text-gray-800">
                <span className="text-xs text-muted mr-2">{fechaLarga(c.fecha)}</span>{c.texto}
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan.enEjecucion && (
        <div>
          <Link href="/egresado/reportes" className={clasesBoton("secundario")}>Ir a la ejecución del trabajo</Link>
        </div>
      )}
    </div>
  );
}
