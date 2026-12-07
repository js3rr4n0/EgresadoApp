// PC2 (specs/PRIMER_CONTACTO_AJUSTES.md): el paso 2 del informe de primer contacto como guion de siete temas
// obligatorios, en el orden de las notas del 7-dic-2026. De cada tema queda la decisión tomada. Se guarda en
// `informes_primer_contacto.acuerdos` (JSON). Tres temas usan además columnas que ya existían y que otros leen:
// medios (`mecanismos_comunicacion`), plan (`resultado_validacion` y `justificacion_resultado`) e informes
// (`acepta_informes_mensuales`). Módulo puro: lo usan el formulario, el envío y el Word del expediente.

export type ClaveTema = "medios" | "plan" | "consultas" | "modificaciones" | "informes" | "visita" | "carta";

export interface AcuerdosPrimerContacto {
  medios: { decision: string };
  /**
   * PC3: el aval del supervisor y, en pasantía, las actividades del cronograma con las que no está de acuerdo. Son
   * observaciones del informe: el asesor decide el resultado (respuesta 3). Con fichas no se marcan elementos (respuesta 2).
   */
  plan: { aval: "" | AvalPlan; noAceptadas: ActividadNoAceptada[]; decision: string };
  consultas: { medios: string[]; destinatario: "" | "asesor" | "asesor_coordinacion"; decision: string };
  modificaciones: { forma: "" | "nota" | "correo" | "otro"; otro: string; decision: string };
  informes: { copia: "" | "correo" | "impresa" | "otro"; decision: string };
  /** PC4: `hechaEn` (AAAA-MM-DD) cuando el asesor marca la fecha acordada como hecha en su panel. */
  visita: { fecha: string; decision: string; hechaEn: string };
  carta: { fecha: string; decision: string; hechaEn: string };
}

export type AvalPlan = "elaborado" | "aceptado" | "no";

/** Una actividad del cronograma que el supervisor no acepta; se guarda con su título por si el cronograma cambia. */
export interface ActividadNoAceptada {
  actividadId: number;
  periodo: number;
  semana: number;
  titulo: string;
  motivo: string;
}

export const AVALES: { id: AvalPlan; nombre: string }[] = [
  { id: "elaborado", nombre: "Sí, lo elaboró junto con el egresado" },
  { id: "aceptado", nombre: "Sí, lo revisó y lo aceptó" },
  { id: "no", nombre: "No lo conocía o no lo ha aceptado" },
];

/** Máximo de actividades marcadas y largo máximo del motivo. */
export const MAX_NO_ACEPTADAS = 200;
export const MAX_MOTIVO = 500;

/** Lo que vive en columnas propias del informe. */
export interface DatosFueraDeAcuerdos {
  mecanismosComunicacion: string[];
  resultadoValidacion: string | null;
  justificacionResultado: string;
  aceptaInformesMensuales: boolean | null;
}

export const TEMAS: { clave: ClaveTema; numero: number; titulo: string; queSeHabla: string }[] = [
  { clave: "medios", numero: 1, titulo: "Medios de comunicación acordados", queSeHabla: "Lo primero: por qué medios se comunicarán el supervisor y el asesor." },
  { clave: "plan", numero: 2, titulo: "Consenso del plan de trabajo", queSeHabla: "Si el supervisor está de acuerdo con el plan de trabajo." },
  { clave: "consultas", numero: 3, titulo: "Consultas y notificaciones de la empresa", queSeHabla: "Cómo hará llegar la empresa sus consultas o avisos al asesor." },
  { clave: "modificaciones", numero: 4, titulo: "Certificación o modificaciones al plan de trabajo", queSeHabla: "Cómo se pedirán los cambios al plan y cómo se aprueban." },
  { clave: "informes", numero: 5, titulo: "Expectativas para los informes", queSeHabla: "El supervisor recibe una copia de cada informe: qué espera de ellos y cómo le llega." },
  { clave: "visita", numero: 6, titulo: "Visita del asesor", queSeHabla: "Cómo y cuándo será la visita del asesor, en el tercer período." },
  { clave: "carta", numero: 7, titulo: "Carta de finalización satisfactoria", queSeHabla: "Cuándo empieza la empresa a preparar la carta, para tenerla lista al terminar." },
];

export const MEDIOS_ACORDADOS = ["WhatsApp", "Correo electrónico", "Llamadas telefónicas"] as const;
export const MEDIOS_CONSULTAS = ["WhatsApp", "Correo", "Llamada"] as const;
export const DESTINATARIOS: { id: AcuerdosPrimerContacto["consultas"]["destinatario"] & string; nombre: string }[] = [
  { id: "asesor", nombre: "Al asesor" },
  { id: "asesor_coordinacion", nombre: "Al asesor, con copia a la coordinación" },
];
export const FORMAS_MODIFICACION: { id: Exclude<AcuerdosPrimerContacto["modificaciones"]["forma"], "">; nombre: string }[] = [
  { id: "nota", nombre: "Nota de autorización firmada por el supervisor" },
  { id: "correo", nombre: "Correo del supervisor" },
  { id: "otro", nombre: "Otro" },
];
export const FORMAS_COPIA: { id: Exclude<AcuerdosPrimerContacto["informes"]["copia"], "">; nombre: string }[] = [
  { id: "correo", nombre: "Por correo" },
  { id: "impresa", nombre: "Impresa" },
  { id: "otro", nombre: "Otro" },
];

/** Largo mínimo de una decisión escrita. */
export const MIN_DECISION = 5;

export function acuerdosVacios(): AcuerdosPrimerContacto {
  return {
    medios: { decision: "" },
    plan: { aval: "", noAceptadas: [], decision: "" },
    consultas: { medios: [], destinatario: "", decision: "" },
    modificaciones: { forma: "", otro: "", decision: "" },
    informes: { copia: "", decision: "" },
    visita: { fecha: "", decision: "", hechaEn: "" },
    carta: { fecha: "", decision: "", hechaEn: "" },
  };
}

const texto = (v: unknown) => (typeof v === "string" ? v : "");
const deLista = <T extends string>(v: unknown, permitidos: readonly T[]): T | "" => (typeof v === "string" && (permitidos as readonly string[]).includes(v) ? (v as T) : "");
const esFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

const entero = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : Number.NaN);

function leerNoAceptadas(v: unknown): ActividadNoAceptada[] {
  if (!Array.isArray(v)) return [];
  const vistas = new Set<number>();
  const lista: ActividadNoAceptada[] = [];
  for (const x of v as Record<string, unknown>[]) {
    const id = entero(x?.actividadId);
    if (!Number.isFinite(id) || vistas.has(id)) continue;
    vistas.add(id);
    lista.push({
      actividadId: id,
      periodo: Number.isFinite(entero(x.periodo)) ? entero(x.periodo) : 0,
      semana: Number.isFinite(entero(x.semana)) ? entero(x.semana) : 0,
      titulo: texto(x.titulo).slice(0, 300),
      motivo: texto(x.motivo).slice(0, MAX_MOTIVO),
    });
    if (lista.length >= MAX_NO_ACEPTADAS) break;
  }
  return lista;
}

/** Texto de las observaciones, para llevarlas a «Modificaciones que pide el supervisor» si el asesor lo decide. */
export function textoNoAceptadas(lista: ActividadNoAceptada[]): string {
  return lista.map((x) => `Período ${x.periodo}, semana ${x.semana}, «${x.titulo}»: ${x.motivo.trim()}`).join("\n");
}

/** Lee lo guardado (o null) y completa lo que falte. */
export function leerAcuerdos(valor: unknown): AcuerdosPrimerContacto {
  const a = acuerdosVacios();
  if (!valor || typeof valor !== "object") return a;
  const v = valor as Record<string, Record<string, unknown> | undefined>;
  a.medios.decision = texto(v.medios?.decision);
  a.plan = {
    aval: deLista(v.plan?.aval, ["elaborado", "aceptado", "no"] as const),
    noAceptadas: leerNoAceptadas(v.plan?.noAceptadas),
    decision: texto(v.plan?.decision),
  };
  a.consultas = {
    medios: Array.isArray(v.consultas?.medios) ? (v.consultas!.medios as unknown[]).filter((m): m is string => typeof m === "string" && (MEDIOS_CONSULTAS as readonly string[]).includes(m)) : [],
    destinatario: deLista(v.consultas?.destinatario, ["asesor", "asesor_coordinacion"] as const),
    decision: texto(v.consultas?.decision),
  };
  a.modificaciones = { forma: deLista(v.modificaciones?.forma, ["nota", "correo", "otro"] as const), otro: texto(v.modificaciones?.otro), decision: texto(v.modificaciones?.decision) };
  a.informes = { copia: deLista(v.informes?.copia, ["correo", "impresa", "otro"] as const), decision: texto(v.informes?.decision) };
  a.visita = { fecha: texto(v.visita?.fecha).slice(0, 10), decision: texto(v.visita?.decision), hechaEn: texto(v.visita?.hechaEn).slice(0, 10) };
  a.carta = { fecha: texto(v.carta?.fecha).slice(0, 10), decision: texto(v.carta?.decision), hechaEn: texto(v.carta?.hechaEn).slice(0, 10) };
  return a;
}

const escrita = (t: string) => t.trim().length >= MIN_DECISION;

/** Qué le falta a un tema para estar completo, o null si ya lo está. */
export function faltaTema(clave: ClaveTema, a: AcuerdosPrimerContacto, f: DatosFueraDeAcuerdos): string | null {
  switch (clave) {
    case "medios":
      return f.mecanismosComunicacion.length ? null : "marca al menos un medio";
    case "plan":
      if (!a.plan.aval) return "responde si el plan cuenta con el aval del supervisor";
      {
        const sinMotivo = a.plan.noAceptadas.find((x) => !escrita(x.motivo));
        if (sinMotivo) return `escribe el motivo de «${sinMotivo.titulo || "la actividad marcada"}»`;
      }
      if (!f.resultadoValidacion) return "elige el resultado del plan";
      if (f.resultadoValidacion !== "aprobada" && !escrita(f.justificacionResultado)) return "escribe las modificaciones o el motivo del rechazo";
      return escrita(a.plan.decision) ? null : "escribe el comentario general";
    case "consultas":
      if (!a.consultas.medios.length) return "marca por qué medio";
      if (!a.consultas.destinatario) return "elige a quién se dirigen";
      return escrita(a.consultas.decision) ? null : "escribe la decisión tomada";
    case "modificaciones":
      if (!a.modificaciones.forma) return "elige cómo se pedirán los cambios";
      if (a.modificaciones.forma === "otro" && a.modificaciones.otro.trim().length < 3) return "escribe cuál es la otra forma";
      return escrita(a.modificaciones.decision) ? null : "escribe la decisión tomada";
    case "informes":
      if (f.aceptaInformesMensuales === null) return "responde si el supervisor está de acuerdo";
      if (!a.informes.copia) return "elige cómo recibe la copia";
      return escrita(a.informes.decision) ? null : "escribe la decisión tomada";
    case "visita":
      if (!esFecha(a.visita.fecha)) return "pon la fecha aproximada";
      return escrita(a.visita.decision) ? null : "escribe la decisión tomada";
    case "carta":
      if (!esFecha(a.carta.fecha)) return "pon la fecha en que la empresa empieza la carta";
      return escrita(a.carta.decision) ? null : "escribe la decisión tomada";
  }
}

export const temasCompletos = (a: AcuerdosPrimerContacto, f: DatosFueraDeAcuerdos) => TEMAS.filter((t) => faltaTema(t.clave, a, f) === null).length;

/** Error del envío (el primer tema incompleto), o null si los siete están. */
export function errorAcuerdos(a: AcuerdosPrimerContacto, f: DatosFueraDeAcuerdos): string | null {
  for (const t of TEMAS) {
    const falta = faltaTema(t.clave, a, f);
    if (falta) return `Tema ${t.numero} (${t.titulo}): ${falta}.`;
  }
  return null;
}

/**
 * Inicio del período en que se sugiere que la empresa empiece la carta (respuesta 4): el quinto; si la ejecución tiene
 * menos de cinco períodos, el penúltimo.
 */
export function periodoCarta(periodos: number): number {
  const n = Math.max(1, Math.floor(periodos));
  return n >= 5 ? 5 : Math.max(1, n - 1);
}

/** Fecha de inicio de un período, contada desde el inicio de la ejecución (AAAA-MM-DD). */
export function inicioPeriodo(inicio: string, periodo: number, diasPorPeriodo: number): string {
  const d = new Date(`${inicio.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + (Math.max(1, periodo) - 1) * Math.max(1, diasPorPeriodo));
  return d.toISOString().slice(0, 10);
}

// PC4: fechas acordadas (temas 6 y 7) como pendientes del asesor. Solo en su panel y en «Ver proceso» del coordinador;
// sin notificación y el egresado no las ve (respuesta 6). Se leen del informe enviado.

export type ClaveFechaAcordada = "visita" | "carta";

export const NOMBRE_FECHA_ACORDADA: Record<ClaveFechaAcordada, string> = {
  visita: "Visita del asesor a la empresa",
  carta: "La empresa empieza la carta de finalización",
};

/** Días antes de la fecha en que pasa a «Por vencer». */
export const DIAS_AVISO_FECHA_ACORDADA = 7;

export interface FechaAcordada {
  clave: ClaveFechaAcordada;
  nombre: string;
  fecha: string;
  decision: string;
  hechaEn: string | null;
}

/** Las fechas acordadas de un informe (las que tienen fecha válida), en orden de fecha. */
export function fechasAcordadas(a: AcuerdosPrimerContacto): FechaAcordada[] {
  return (["visita", "carta"] as const)
    .filter((c) => esFecha(a[c].fecha))
    .map((c) => ({ clave: c, nombre: NOMBRE_FECHA_ACORDADA[c], fecha: a[c].fecha, decision: a[c].decision, hechaEn: a[c].hechaEn || null }))
    .sort((x, y) => x.fecha.localeCompare(y.fecha));
}

const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);

/** Estado de una fecha acordada respecto de hoy (AAAA-MM-DD), con el tono del sistema de diseño. */
export function estadoFechaAcordada(f: { fecha: string; hechaEn: string | null }, hoy: string): { estado: string; tono: "hecho" | "urgente" | "atencion" | "espera"; dias: number } {
  const dias = diasEntre(hoy, f.fecha);
  if (f.hechaEn) return { estado: "Hecha", tono: "hecho", dias };
  if (dias < 0) return { estado: `Pasó hace ${-dias} ${dias === -1 ? "día" : "días"}`, tono: "urgente", dias };
  if (dias === 0) return { estado: "Es hoy", tono: "atencion", dias };
  if (dias <= DIAS_AVISO_FECHA_ACORDADA) return { estado: `En ${dias} ${dias === 1 ? "día" : "días"}`, tono: "atencion", dias };
  return { estado: `En ${dias} días`, tono: "espera", dias };
}

// PC5: lo acordado en cada tema, como texto, para el Word del expediente y las vistas de consulta.

const RESULTADO_PLAN: Record<string, string> = { aprobada: "Aprobado", con_modificaciones: "Con modificaciones", rechazada: "Rechazado" };

export interface ResumenTema {
  numero: number;
  titulo: string;
  /** Pares «dato: valor» del tema. */
  datos: [string, string][];
  /** Texto largo del tema, además de la decisión (lo que pide el supervisor o el motivo del rechazo). */
  detalle?: { titulo: string; texto: string };
  /** Tema 2 en pasantía: las actividades que el supervisor no acepta. */
  observaciones?: ActividadNoAceptada[];
  decision: string;
  tituloDecision: string;
}

const fechaLarga = (iso: string) => (esFecha(iso) ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "—");
const nombreDe = <T extends { id: string; nombre: string }>(lista: T[], id: string) => lista.find((x) => x.id === id)?.nombre ?? "—";

export function resumenTemas(a: AcuerdosPrimerContacto, f: DatosFueraDeAcuerdos, informesDeAvance = "los informes"): ResumenTema[] {
  const t = (clave: ClaveTema) => TEMAS.find((x) => x.clave === clave)!;
  const tema = (clave: ClaveTema, resto: Omit<ResumenTema, "numero" | "titulo" | "tituloDecision"> & { tituloDecision?: string }): ResumenTema => ({
    numero: t(clave).numero,
    titulo: t(clave).titulo,
    tituloDecision: resto.tituloDecision ?? "Decisión tomada",
    ...resto,
  });
  return [
    tema("medios", { datos: [["Medios acordados", f.mecanismosComunicacion.join(", ") || "—"]], decision: a.medios.decision, tituloDecision: "Detalles" }),
    tema("plan", {
      datos: [
        ["Aval del supervisor", nombreDe(AVALES, a.plan.aval)],
        ["Resultado", RESULTADO_PLAN[f.resultadoValidacion ?? ""] ?? "—"],
      ],
      detalle:
        f.resultadoValidacion && f.resultadoValidacion !== "aprobada" && f.justificacionResultado.trim()
          ? { titulo: f.resultadoValidacion === "con_modificaciones" ? "Modificaciones que pide el supervisor" : "Motivo del rechazo", texto: f.justificacionResultado }
          : undefined,
      observaciones: a.plan.noAceptadas.length ? a.plan.noAceptadas : undefined,
      decision: a.plan.decision,
      tituloDecision: "Comentario general",
    }),
    tema("consultas", {
      datos: [
        ["Medios", a.consultas.medios.join(", ") || "—"],
        ["A quién se dirigen", nombreDe(DESTINATARIOS, a.consultas.destinatario)],
      ],
      decision: a.consultas.decision,
    }),
    tema("modificaciones", {
      datos: [["Cómo se piden los cambios", a.modificaciones.forma === "otro" ? `Otro: ${a.modificaciones.otro.trim() || "—"}` : nombreDe(FORMAS_MODIFICACION, a.modificaciones.forma)]],
      decision: a.modificaciones.decision,
    }),
    tema("informes", {
      datos: [
        [`De acuerdo con ${informesDeAvance}`, f.aceptaInformesMensuales === null ? "—" : f.aceptaInformesMensuales ? "Sí" : "No"],
        ["Cómo recibe su copia", nombreDe(FORMAS_COPIA, a.informes.copia)],
      ],
      decision: a.informes.decision,
    }),
    tema("visita", {
      datos: [["Fecha aproximada", fechaLarga(a.visita.fecha)], ...(a.visita.hechaEn ? ([["Hecha", fechaLarga(a.visita.hechaEn)]] as [string, string][]) : [])],
      decision: a.visita.decision,
    }),
    tema("carta", {
      datos: [["La empresa empieza la carta", fechaLarga(a.carta.fecha)], ...(a.carta.hechaEn ? ([["Hecha", fechaLarga(a.carta.hechaEn)]] as [string, string][]) : [])],
      decision: a.carta.decision,
    }),
  ];
}
