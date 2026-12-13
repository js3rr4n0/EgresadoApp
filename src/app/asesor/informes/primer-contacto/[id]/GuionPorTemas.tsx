"use client";
// PC2 (specs/PRIMER_CONTACTO_AJUSTES.md): paso 2 del informe de primer contacto como guion de siete temas obligatorios.
// Cada tema va en su tarjeta, con sus opciones y la decisión tomada. Arriba, cuántos temas faltan. Las reglas de qué
// completa cada tema están en src/lib/acuerdosPrimerContacto.ts.

import Link from "next/link";
import Etiqueta from "@/components/ui/Etiqueta";
import {
  AVALES,
  MAX_MOTIVO,
  textoNoAceptadas,
  DESTINATARIOS,
  FORMAS_COPIA,
  FORMAS_MODIFICACION,
  MEDIOS_ACORDADOS,
  MEDIOS_CONSULTAS,
  TEMAS,
  faltaTema,
  temasCompletos,
  type AcuerdosPrimerContacto,
  type ActividadNoAceptada,
  type ClaveTema,
  type DatosFueraDeAcuerdos,
} from "@/lib/acuerdosPrimerContacto";

export interface SugerenciasFechas {
  /** Inicio de la ejecución (AAAA-MM-DD), si ya se conoce. */
  inicio: string | null;
  /** El inicio todavía no es seguro: es lo más pronto que puede iniciar la ejecución. */
  inicioPrevisto: boolean;
  periodos: number;
  periodoCarta: number;
  fechaCarta: string | null;
  fechaVisita: string | null;
}

interface Actividad {
  id: number;
  periodo: number;
  semana: number;
  titulo?: string | null;
  descripcion?: string | null;
}

const RESULTADOS = [
  { id: "aprobada" as const, titulo: "Aprobado", texto: "El supervisor está de acuerdo con el plan. El trabajo avanza." },
  { id: "con_modificaciones" as const, titulo: "Con modificaciones", texto: "Parcialmente de acuerdo. Se abren correcciones para el egresado." },
  { id: "rechazada" as const, titulo: "Rechazado", texto: "El supervisor no acepta el plan. El trabajo queda en suspensión." },
];

const campo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20 disabled:bg-gray-50";

const fechaCorta = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "short", year: "numeric" });

const Opcion = ({ activa, disabled, onClick, children }: { activa: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-pressed={activa}
    className={`rounded-lg border px-3 py-2 text-left text-xs font-bold disabled:cursor-not-allowed ${activa ? "border-identidad bg-white text-identidad ring-1 ring-identidad" : "border-border bg-white text-gray-700 hover:bg-gray-50"}`}
  >
    {children}
  </button>
);

const Casilla = ({ marcada, disabled, onChange, children }: { marcada: boolean; disabled: boolean; onChange: () => void; children: React.ReactNode }) => (
  <label className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-gray-800">
    <input type="checkbox" disabled={disabled} checked={marcada} onChange={onChange} className="h-4 w-4 accent-identidad" />
    {children}
  </label>
);

const Etiquetado = ({ texto, children }: { texto: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-bold text-gray-700">{texto}</p>
    {children}
  </div>
);

function Decision({ valor, onChange, disabled, placeholder, opcional = false, titulo = "Decisión tomada" }: { valor: string; onChange: (t: string) => void; disabled: boolean; placeholder: string; opcional?: boolean; titulo?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-gray-700">
        {titulo} {opcional ? <span className="font-normal text-gray-500">(opcional)</span> : <span className="font-normal text-gray-500">(obligatorio)</span>}
      </span>
      <textarea rows={2} disabled={disabled} value={valor} maxLength={1500} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`mt-1 ${campo}`} />
    </label>
  );
}

/** PC3: el cronograma de pasantía por período; cada actividad se puede marcar «No está de acuerdo», con su motivo. */
function ActividadesDelPlan({ actividades, marcadas, bloqueado, onChange }: { actividades: Actividad[]; marcadas: ActividadNoAceptada[]; bloqueado: boolean; onChange: (l: ActividadNoAceptada[]) => void }) {
  const periodos = [...new Set(actividades.map((a) => a.periodo))].sort((a, b) => a - b);
  const marcada = (id: number) => marcadas.find((m) => m.actividadId === id);
  const alternar = (a: Actividad) =>
    onChange(marcada(a.id) ? marcadas.filter((m) => m.actividadId !== a.id) : [...marcadas, { actividadId: a.id, periodo: a.periodo, semana: a.semana, titulo: a.titulo || "Actividad", motivo: "" }]);
  const motivo = (id: number, t: string) => onChange(marcadas.map((m) => (m.actividadId === id ? { ...m, motivo: t } : m)));
  // Las marcadas de actividades que ya no están en el cronograma se muestran aparte, para no perderlas.
  const huerfanas = marcadas.filter((m) => !actividades.some((a) => a.id === m.actividadId));

  // PC5: en un informe enviado solo se muestran las observaciones.
  if (bloqueado) {
    return marcadas.length ? (
      <div className="space-y-1">
        <p className="text-xs font-bold text-gray-700">Actividades con las que el supervisor no está de acuerdo ({marcadas.length})</p>
        <ul className="divide-y divide-border rounded-lg border border-border px-3">
          {marcadas.map((m) => (
            <li key={m.actividadId} className="py-2 text-xs text-gray-800">
              <p>
                <span className="font-semibold">Período {m.periodo}, semana {m.semana}:</span> {m.titulo}
              </p>
              <p className="text-gray-600">Motivo: {m.motivo}</p>
            </li>
          ))}
        </ul>
      </div>
    ) : (
      <p className="text-xs text-gray-600">El supervisor no marcó actividades del cronograma.</p>
    );
  }
  if (!actividades.length && !huerfanas.length) return <p className="text-xs italic text-gray-500">El cronograma no tiene actividades.</p>;
  return (
    <div className="space-y-2">
      <p className="text-xs font-bold text-gray-700">
        Actividades del cronograma ({actividades.length}){" "}
        <span className="font-normal text-gray-500">· marca las que el supervisor no acepta; quedan como observaciones del informe</span>
      </p>
      <div className="max-h-[28rem] space-y-3 overflow-y-auto rounded-lg border border-border px-3 py-2">
        {periodos.map((p) => (
          <div key={p}>
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Período {p}</p>
            <ul className="mt-1 divide-y divide-border">
              {actividades
                .filter((a) => a.periodo === p)
                .sort((a, b) => a.semana - b.semana)
                .map((a) => {
                  const m = marcada(a.id);
                  return (
                    <li key={a.id} className="py-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 text-xs text-gray-800">
                          <span className="font-semibold">Semana {a.semana}:</span> {a.titulo}
                          {a.descripcion ? <span className="text-gray-500"> ({a.descripcion})</span> : null}
                        </p>
                        <label className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-gray-700">
                          <input type="checkbox" disabled={bloqueado} checked={!!m} onChange={() => alternar(a)} className="h-3.5 w-3.5 accent-identidad" />
                          No está de acuerdo
                        </label>
                      </div>
                      {m && (
                        <label className="mt-1.5 block">
                          <span className="text-[11px] font-bold text-gray-700">Motivo <span className="font-normal text-gray-500">(obligatorio)</span></span>
                          <textarea rows={2} disabled={bloqueado} value={m.motivo} maxLength={MAX_MOTIVO} onChange={(e) => motivo(a.id, e.target.value)}
                            placeholder="Qué no acepta el supervisor de esta actividad." className={`mt-1 ${campo}`} />
                        </label>
                      )}
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
        {huerfanas.length > 0 && (
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Actividades que ya no están en el cronograma</p>
            <ul className="mt-1 space-y-1 text-xs text-gray-800">
              {huerfanas.map((m) => (
                <li key={m.actividadId}>
                  <span className="font-semibold">Período {m.periodo}, semana {m.semana}:</span> {m.titulo}. {m.motivo}
                  {!bloqueado && (
                    <button type="button" onClick={() => onChange(marcadas.filter((x) => x.actividadId !== m.actividadId))} className="ml-2 font-bold text-identidad hover:underline">
                      Quitar
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {marcadas.length > 0 && (
        <p className="text-[11px] text-gray-600">
          {marcadas.length} {marcadas.length === 1 ? "actividad marcada" : "actividades marcadas"}. Son observaciones: el resultado lo decides tú.
        </p>
      )}
    </div>
  );
}

export default function GuionPorTemas({
  acuerdos,
  setAcuerdos,
  fuera,
  setMecanismos,
  setResultado,
  setJustificacion,
  setAceptaInformes,
  bloqueado,
  conFicha,
  propuestaId,
  rutaPlan,
  actividades,
  sugerencias,
  informesDeAvance,
}: {
  acuerdos: AcuerdosPrimerContacto;
  setAcuerdos: (f: (a: AcuerdosPrimerContacto) => AcuerdosPrimerContacto) => void;
  fuera: DatosFueraDeAcuerdos;
  setMecanismos: (l: string[]) => void;
  setResultado: (r: "aprobada" | "con_modificaciones" | "rechazada") => void;
  setJustificacion: (t: string) => void;
  setAceptaInformes: (v: boolean) => void;
  bloqueado: boolean;
  conFicha: boolean;
  propuestaId: number;
  /** VA3: a dónde lleva «Plan de trabajo» (la coordinación tiene su propia pestaña). */
  rutaPlan?: string;
  actividades: Actividad[];
  sugerencias: SugerenciasFechas | null;
  /** «los informes mensuales» o «los informes de período». */
  informesDeAvance: string;
}) {
  const completos = temasCompletos(acuerdos, fuera);
  const alternar = (lista: string[], v: string) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
  const poner = <K extends ClaveTema>(clave: K, cambio: Partial<AcuerdosPrimerContacto[K]>) => setAcuerdos((a) => ({ ...a, [clave]: { ...a[clave], ...cambio } }));

  const tarjeta = (clave: ClaveTema, contenido: React.ReactNode) => {
    const t = TEMAS.find((x) => x.clave === clave)!;
    const falta = faltaTema(clave, acuerdos, fuera);
    return (
      <section key={clave} aria-labelledby={`tema-${clave}`} className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border px-5 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Tema {t.numero} de {TEMAS.length}</p>
            <h2 id={`tema-${clave}`} className="text-sm font-bold text-card-dark">{t.titulo}</h2>
            <p className="text-xs text-muted">{t.queSeHabla}</p>
          </div>
          {falta ? <span className="text-[11px] font-semibold text-gray-500">Falta: {falta}</span> : <Etiqueta tono="hecho">Con decisión</Etiqueta>}
        </header>
        <div className="space-y-4 px-5 py-4">{contenido}</div>
      </section>
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-white px-5 py-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-gray-800">
            {completos} de {TEMAS.length} temas con decisión
          </p>
          {!bloqueado && <p className="text-[11px] text-muted">Los siete son obligatorios para enviar el informe.</p>}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={TEMAS.length} aria-valuenow={completos} aria-label="Temas con decisión">
          <div className="h-full rounded-full bg-estado-hecho-solido" style={{ width: `${(completos / TEMAS.length) * 100}%` }} />
        </div>
      </div>

      {tarjeta(
        "medios",
        <>
          <Etiquetado texto="Medios acordados (al menos uno)">
            <div className="flex flex-wrap gap-2">
              {MEDIOS_ACORDADOS.map((m) => (
                <Casilla key={m} marcada={fuera.mecanismosComunicacion.includes(m)} disabled={bloqueado} onChange={() => setMecanismos(alternar(fuera.mecanismosComunicacion, m))}>
                  {m}
                </Casilla>
              ))}
            </div>
          </Etiquetado>
          <Decision opcional titulo="Detalles" valor={acuerdos.medios.decision} onChange={(t) => poner("medios", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: WhatsApp para lo urgente, en horario de oficina; correo para enviar documentos." />
        </>,
      )}

      {tarjeta(
        "plan",
        <>
          <Etiquetado texto="¿El plan cuenta con el aval del supervisor?">
            <div className="flex flex-wrap gap-2">
              {AVALES.map((a) => (
                <Opcion key={a.id} activa={acuerdos.plan.aval === a.id} disabled={bloqueado} onClick={() => poner("plan", { aval: a.id })}>
                  {a.nombre}
                </Opcion>
              ))}
            </div>
          </Etiquetado>
          {conFicha ? (
            <p className="text-xs text-gray-700">
              El plan del equipo está en la pestaña{" "}
              <Link href={rutaPlan ?? `/asesor/propuestas/${propuestaId}?pestana=plan`} className="font-bold text-identidad hover:underline">
                Plan de trabajo
              </Link>
              . Revísalo con el supervisor; lo que comente va en el comentario general.
            </p>
          ) : (
            <ActividadesDelPlan actividades={actividades} marcadas={acuerdos.plan.noAceptadas} bloqueado={bloqueado} onChange={(l) => poner("plan", { noAceptadas: l })} />
          )}
          <Etiquetado texto={!conFicha && acuerdos.plan.noAceptadas.length ? `Resultado (lo decides tú; hay ${acuerdos.plan.noAceptadas.length} ${acuerdos.plan.noAceptadas.length === 1 ? "observación" : "observaciones"})` : "Resultado (lo decides tú)"}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {RESULTADOS.map((r) => (
                <Opcion key={r.id} activa={fuera.resultadoValidacion === r.id} disabled={bloqueado} onClick={() => setResultado(r.id)}>
                  <span className="block text-sm">{r.titulo}</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-gray-600">{r.texto}</span>
                </Opcion>
              ))}
            </div>
          </Etiquetado>
          {fuera.resultadoValidacion && fuera.resultadoValidacion !== "aprobada" && (
            <label className="block">
              <span className="text-xs font-bold text-gray-700">
                {fuera.resultadoValidacion === "con_modificaciones" ? "Modificaciones que pide el supervisor" : "Motivo del rechazo"} <span className="font-normal text-gray-500">(obligatorio)</span>
              </span>
              <textarea rows={3} disabled={bloqueado} value={fuera.justificacionResultado} onChange={(e) => setJustificacion(e.target.value)}
                placeholder="Las observaciones o razones que dio el supervisor. Llegan al egresado." className={`mt-1 ${campo}`} />
            </label>
          )}
          {!bloqueado && fuera.resultadoValidacion === "con_modificaciones" && acuerdos.plan.noAceptadas.length > 0 && !fuera.justificacionResultado.includes(textoNoAceptadas(acuerdos.plan.noAceptadas)) && (
            <button type="button" onClick={() => setJustificacion([fuera.justificacionResultado.trim(), textoNoAceptadas(acuerdos.plan.noAceptadas)].filter(Boolean).join("\n"))} className="text-xs font-bold text-identidad hover:underline">
              {acuerdos.plan.noAceptadas.length === 1
                ? "Agregar la actividad marcada a las modificaciones"
                : `Agregar las ${acuerdos.plan.noAceptadas.length} actividades marcadas a las modificaciones`}
            </button>
          )}
          {acuerdos.plan.aval === "no" && fuera.resultadoValidacion === "aprobada" && (
            <p className="text-[11px] text-estado-atencion">El supervisor no ha dado su aval al plan: revisa si corresponde «Aprobado».</p>
          )}
          <Decision titulo="Comentario general" valor={acuerdos.plan.decision} onChange={(t) => poner("plan", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: el supervisor conoce el plan y está de acuerdo con los tiempos." />
        </>,
      )}

      {tarjeta(
        "consultas",
        <>
          <Etiquetado texto="Por qué medio (al menos uno)">
            <div className="flex flex-wrap gap-2">
              {MEDIOS_CONSULTAS.map((m) => (
                <Casilla key={m} marcada={acuerdos.consultas.medios.includes(m)} disabled={bloqueado} onChange={() => poner("consultas", { medios: alternar(acuerdos.consultas.medios, m) })}>
                  {m}
                </Casilla>
              ))}
            </div>
          </Etiquetado>
          <Etiquetado texto="A quién se dirigen">
            <div className="flex flex-wrap gap-2">
              {DESTINATARIOS.map((d) => (
                <Opcion key={d.id} activa={acuerdos.consultas.destinatario === d.id} disabled={bloqueado} onClick={() => poner("consultas", { destinatario: d.id })}>
                  {d.nombre}
                </Opcion>
              ))}
            </div>
          </Etiquetado>
          <Decision valor={acuerdos.consultas.decision} onChange={(t) => poner("consultas", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: las consultas llegan por correo al asesor, que responde en dos días hábiles." />
        </>,
      )}

      {tarjeta(
        "modificaciones",
        <>
          <Etiquetado texto="Cómo se pedirán los cambios al plan">
            <div className="flex flex-wrap gap-2">
              {FORMAS_MODIFICACION.map((f) => (
                <Opcion key={f.id} activa={acuerdos.modificaciones.forma === f.id} disabled={bloqueado} onClick={() => poner("modificaciones", { forma: f.id })}>
                  {f.nombre}
                </Opcion>
              ))}
            </div>
          </Etiquetado>
          {acuerdos.modificaciones.forma === "otro" && (
            <label className="block max-w-sm">
              <span className="text-xs font-bold text-gray-700">¿Cuál? <span className="font-normal text-gray-500">(obligatorio)</span></span>
              <input type="text" disabled={bloqueado} value={acuerdos.modificaciones.otro} maxLength={80} onChange={(e) => poner("modificaciones", { otro: e.target.value })} className={`mt-1 ${campo}`} />
            </label>
          )}
          <Decision valor={acuerdos.modificaciones.decision} onChange={(t) => poner("modificaciones", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: el egresado propone el cambio, el supervisor firma la nota y el asesor lo aprueba en el sistema." />
        </>,
      )}

      {tarjeta(
        "informes",
        <>
          <Etiquetado texto={`¿El supervisor está de acuerdo con ${informesDeAvance}?`}>
            <div className="flex flex-wrap gap-2">
              <Opcion activa={fuera.aceptaInformesMensuales === true} disabled={bloqueado} onClick={() => setAceptaInformes(true)}>Sí, está de acuerdo</Opcion>
              <Opcion activa={fuera.aceptaInformesMensuales === false} disabled={bloqueado} onClick={() => setAceptaInformes(false)}>No está de acuerdo</Opcion>
            </div>
            {fuera.aceptaInformesMensuales === false && <p className="text-[11px] text-estado-atencion">Se avisa a la coordinación.</p>}
          </Etiquetado>
          <Etiquetado texto="Cómo recibe su copia">
            <div className="flex flex-wrap gap-2">
              {FORMAS_COPIA.map((f) => (
                <Opcion key={f.id} activa={acuerdos.informes.copia === f.id} disabled={bloqueado} onClick={() => poner("informes", { copia: f.id })}>
                  {f.nombre}
                </Opcion>
              ))}
            </div>
          </Etiquetado>
          <Decision valor={acuerdos.informes.decision} onChange={(t) => poner("informes", { decision: t })} disabled={bloqueado}
            placeholder="Qué espera el supervisor de los informes; por ejemplo, que detallen las horas por actividad." />
        </>,
      )}

      {tarjeta(
        "visita",
        <>
          <label className="block max-w-xs">
            <span className="text-xs font-bold text-gray-700">Fecha aproximada de la visita <span className="font-normal text-gray-500">(obligatorio)</span></span>
            <input type="date" disabled={bloqueado} value={acuerdos.visita.fecha} onChange={(e) => poner("visita", { fecha: e.target.value })} className={`mt-1 ${campo}`} />
          </label>
          {sugerencias?.fechaVisita && (
            <p className="text-[11px] text-muted">
              El tercer período empieza el {fechaCorta(sugerencias.fechaVisita)}
              {sugerencias.inicioPrevisto ? ", si la ejecución inicia en la fecha prevista" : ""}.
            </p>
          )}
          <Decision valor={acuerdos.visita.decision} onChange={(t) => poner("visita", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: se confirma la fecha por correo un mes antes; la visita es presencial en la empresa." />
        </>,
      )}

      {tarjeta(
        "carta",
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block max-w-xs">
              <span className="text-xs font-bold text-gray-700">Fecha en que la empresa empieza la carta <span className="font-normal text-gray-500">(obligatorio)</span></span>
              <input type="date" disabled={bloqueado} value={acuerdos.carta.fecha} onChange={(e) => poner("carta", { fecha: e.target.value })} className={`mt-1 ${campo}`} />
            </label>
            {!bloqueado && sugerencias?.fechaCarta && acuerdos.carta.fecha !== sugerencias.fechaCarta && (
              <button type="button" onClick={() => poner("carta", { fecha: sugerencias.fechaCarta! })} className="text-xs font-bold text-identidad hover:underline">
                Usar la sugerida ({fechaCorta(sugerencias.fechaCarta)})
              </button>
            )}
          </div>
          {sugerencias && (
            <p className="text-[11px] text-muted">
              {sugerencias.fechaCarta
                ? `Se sugiere el inicio del período ${sugerencias.periodoCarta} de ${sugerencias.periodos}, para que la carta esté lista al terminar${sugerencias.inicioPrevisto ? ` (contado desde el inicio previsto de la ejecución, el ${fechaCorta(sugerencias.inicio!)})` : ""}.`
                : `Se sugiere el inicio del período ${sugerencias.periodoCarta} de ${sugerencias.periodos}; la fecha se calcula cuando se conozca el inicio de la ejecución.`}
            </p>
          )}
          <Decision valor={acuerdos.carta.decision} onChange={(t) => poner("carta", { decision: t })} disabled={bloqueado}
            placeholder="Por ejemplo: la empresa redacta la carta durante el quinto período y la entrega al terminar el último." />
        </>,
      )}
    </div>
  );
}
