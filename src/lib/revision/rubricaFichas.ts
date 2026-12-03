// Rúbricas de proyecto e investigación (rúbricas del usuario del 2-dic-2026, specs/fichas/REVISION_ASESOR.md §6). Módulo
// puro. Las dos modalidades usan la misma rúbrica, con algunos puntos propios de investigación, y reutilizan las piezas
// de la de pasantía: el sistema comprueba lo que puede porque todo se hace dentro de él; lo demás sale de las casillas
// que el asesor marca al revisar las actividades (R2) y el informe (de período o final).
import type { ObservacionRubrica } from "./configRevision";
import type { PuntoRubrica } from "./rubricaPasantia";

type Punto = Omit<PuntoRubrica, "numero">;
const estado = (cumple: boolean | null): PuntoRubrica["estado"] => (cumple === null ? "pendiente" : cumple ? "cumple" : "revisar");
const lista = (codigos: string[], max = 8) => `${codigos.slice(0, max).join(", ")}${codigos.length > max ? "…" : ""}`;
const numerar = (puntos: (Punto | null)[]): PuntoRubrica[] =>
  puntos.filter((p): p is Punto => p !== null).map((p, i) => ({ ...p, numero: i + 1 }));

function aTiempo(cumplimiento: "a_tiempo" | "tarde" | null): Punto {
  return {
    id: "a_tiempo", titulo: "Informe fue entregado a tiempo", origen: "automatico", estado: estado(cumplimiento ? cumplimiento === "a_tiempo" : null),
    detalle: cumplimiento ? (cumplimiento === "a_tiempo" ? "Enviado dentro del plazo." : "Enviado fuera del plazo.") : "Aún no se ha enviado.",
  };
}

function ortografia(titulo: string, dudosas: string[]): Punto {
  return {
    id: "ortografia", titulo, origen: "automatico", estado: estado(dudosas.length === 0),
    detalle: dudosas.length === 0 ? "Sin palabras desconocidas." : `Revise: ${lista(dudosas)} (pueden ser errores o palabras en otro idioma).`,
  };
}

/** Punto de una casilla de las actividades: cumple si ninguna actividad la tiene marcada (null si la ficha no la tiene). */
function deActividades(id: string, titulo: string, d: { observaciones: ObservacionRubrica[]; observadas: Record<string, string[]> }): Punto | null {
  if (!d.observaciones.some((o) => o.id === id)) return null;
  const c = d.observadas[id] ?? [];
  return { id, titulo, origen: "actividades", estado: estado(c.length === 0), detalle: c.length === 0 ? "Sin observaciones en la revisión de las actividades." : `Observado en: ${lista(c)}.` };
}

/** Casillas de las actividades que la ficha agrega: van al final con su criterio. */
function propiasActividades(fijas: string[], d: { observaciones: ObservacionRubrica[]; observadas: Record<string, string[]> }): Punto[] {
  return d.observaciones.filter((o) => !fijas.includes(o.id)).map((o) => deActividades(o.id, o.criterio, d)!);
}

/** Casillas del informe que la ficha agrega: van al final con su criterio. */
function propiasInforme(fijas: string[], casillas: ObservacionRubrica[], marcadas: string[]): Punto[] {
  return casillas.filter((o) => !fijas.includes(o.id)).map((o) => soloCasilla(o.id, o.criterio, casillas, marcadas)!);
}

/** Punto que marca el asesor en el informe (null si la ficha no tiene esa casilla). */
function soloCasilla(id: string, titulo: string, casillas: ObservacionRubrica[], marcadas: string[]): Punto | null {
  const c = casillas.find((o) => o.id === id);
  if (!c) return null;
  const m = marcadas.includes(id);
  return { id, titulo, origen: "informe", estado: m ? "revisar" : "cumple", detalle: m ? `${c.label}. ${c.detalle}` : "Sin observaciones del asesor." };
}

/** Punto con una parte que comprueba el sistema y una casilla del asesor (sin la casilla en la ficha, solo automático). */
function mixto(id: string, titulo: string, problemas: string[], ok: string, casillas: ObservacionRubrica[], marcadas: string[]): Punto {
  const c = casillas.find((o) => o.id === id);
  const todo = [...problemas, ...(c && marcadas.includes(id) ? [`${c.label}.`] : [])];
  return { id, titulo, origen: c ? "mixto" : "automatico", estado: todo.length ? "revisar" : "cumple", detalle: todo.length ? todo.join(" ") : ok, auto: { problemas, ok } };
}

// ─────────────── Informe de período (14 puntos) ───────────────

export interface DatosRubricaPeriodoFicha {
  investigacion: boolean;
  cumplimiento: "a_tiempo" | "tarde" | null;
  /** Actividades planificadas en el período sin registro enviado (códigos). */
  sinRegistro: string[];
  /** Registros del período sin avance indicado (códigos). */
  sinAvance: string[];
  /** Avance del trabajo al cierre del período (%). */
  avanceTrabajo: number;
  /** Presupuesto ejecutado en el período (null si la ficha no lleva presupuesto). */
  presupuestoEjecutado: number | null;
  /** Registros del período sin evidencia adjunta (códigos). */
  sinEvidencia: string[];
  /** Registros del período sin resultado (códigos). */
  sinResultado: string[];
  /** Investigación: conclusiones preliminares y métodos de recolección registrados en el período. */
  conclusionesParciales: number;
  metodos: number;
  /** Productos de objetivos enviados en el período. */
  productos: number;
  /** Entradas de la bitácora del período. */
  bitacora: number;
  dudosas: string[];
  /** Actividades que vienen incompletas de otro período (códigos). */
  arrastradas: string[];
  /** Registros sin declaración de autoría (códigos). */
  sinDeclaracion: string[];
  /** Casillas de las actividades y en qué actividades se marcaron. */
  observaciones: ObservacionRubrica[];
  observadas: Record<string, string[]>;
  /** Casillas del informe de período y las que marcó el asesor. */
  casillas: ObservacionRubrica[];
  marcadas: string[];
}

const FIJAS_PERIODO_ACT = ["redaccion", "involucramiento", "no_reportable"];
export const FIJAS_PERIODO_INFORME = ["secuencia", "metodologia", "bitacora", "graficos", "sin_citar"];

export function rubricaPeriodoFicha(d: DatosRubricaPeriodoFicha): PuntoRubrica[] {
  const { casillas: cs, marcadas: ms } = d;
  const dinero = (v: number) => `$${v.toLocaleString("es-SV")}`;
  const avance = [
    ...(d.sinRegistro.length ? [`Sin registro enviado: ${lista(d.sinRegistro)}.`] : []),
    ...(d.sinAvance.length ? [`Sin avance indicado: ${lista(d.sinAvance)}.`] : []),
  ];
  const resultados = d.sinResultado.length ? [`Sin resultado registrado: ${lista(d.sinResultado)}.`] : [];
  return numerar([
    aTiempo(d.cumplimiento),
    { id: "forma", titulo: "Informe cumple en forma con el tipo de informe entregado como ejemplo", origen: "automatico", estado: "cumple", detalle: "El sistema lo arma con la plantilla del informe de la ficha." },
    mixto("secuencia", "El informe presenta la secuenciación lógica debida y evidencia el avance en inversión de recursos y concreción de actividades", avance,
      `Avance del trabajo al cierre del período: ${d.avanceTrabajo} %${d.presupuestoEjecutado !== null ? `; presupuesto ejecutado en el período: ${dinero(d.presupuestoEjecutado)}` : ""}.`, cs, ms),
    mixto("metodologia", d.investigacion
      ? "Los avances y resultados son verificables; la metodología es la adecuada y hay evidencia de los instrumentos"
      : "Los avances y resultados obtenidos son claramente verificables en el informe",
      d.sinEvidencia.length ? [`Sin evidencia adjunta: ${lista(d.sinEvidencia)}.`] : [], "Cada actividad registrada tiene su evidencia.",
      d.investigacion ? cs : [], ms),
    {
      id: "resultados", titulo: d.investigacion
        ? "Se presentan los resultados o conclusiones parciales y los métodos de recolección utilizados"
        : "Se presenta el apartado de resultados con sus anexos correspondientes",
      origen: "automatico", estado: estado(resultados.length === 0),
      detalle: resultados.length ? resultados.join(" ")
        : d.investigacion
          ? `Resultados en todas las actividades; ${d.conclusionesParciales} conclusión(es) parcial(es) y ${d.metodos} registro(s) de metodología en el período.`
          : `Cada actividad tiene su resultado y su anexo${d.productos ? `; ${d.productos} entrega(s) de productos en el período` : ""}.`,
    },
    mixto("bitacora", "Se utiliza de forma efectiva el apartado de modificaciones, variaciones e imprevistos", [],
      d.bitacora ? `${d.bitacora} entrada(s) en la bitácora del período.` : "Sin cambios reportados en el período.", cs, ms),
    deActividades("redaccion", "La redacción de las actividades es acorde al grado académico", d),
    ortografia("El documento no posee errores ortográficos", d.dudosas),
    {
      id: "cronograma", titulo: "Las actividades reportadas no difieren de las establecidas en el cronograma y plan de trabajo", origen: "automatico", estado: "cumple",
      detalle: `Son las actividades del plan de trabajo${d.arrastradas.length ? `; vienen incompletas de otro período: ${lista(d.arrastradas)}` : ""}.`,
    },
    mixto("graficos", "Los tamaños de las fotografías y elementos de soporte son adecuados; los gráficos, tablas e ilustraciones son claros", [],
      "El sistema ajusta el tamaño de las imágenes y numera las figuras.", cs, ms),
    { id: "formato", titulo: "Cumple con márgenes y elementos de edición adecuados", origen: "automatico", estado: "cumple", detalle: "Los aplica el sistema al generar el documento." },
    mixto("sin_citar", "Los elementos del documento son de producción propia o están citados correctamente",
      d.sinDeclaracion.length ? [`Sin declaración de autoría: ${lista(d.sinDeclaracion)}.`] : [], "Declarada al enviar cada actividad.", cs, ms),
    deActividades("involucramiento", "Los avances y resultados reportados reflejan el involucramiento del alumno", d),
    deActividades("no_reportable", "Las actividades reportadas reflejan valor para el alumno", d),
    ...propiasActividades(FIJAS_PERIODO_ACT, d),
    ...propiasInforme(FIJAS_PERIODO_INFORME, cs, ms),
  ]);
}

// ─────────────── Balance de investigación por fases ───────────────

export type FaseInvestigacion = "planteamiento" | "pruebas" | "resultados" | "conclusiones";

/** Peso esperado de cada fase (recomendación aceptada por el usuario el 2-dic-2026) y tolerancia en puntos. */
export const BALANCE_FASES: Record<FaseInvestigacion, number> = { planteamiento: 40, pruebas: 20, resultados: 30, conclusiones: 10 };
export const TOLERANCIA_FASES = 10;
export const NOMBRE_FASE: Record<FaseInvestigacion, string> = {
  planteamiento: "desarrollo o planteamiento",
  pruebas: "pruebas o experimentación",
  resultados: "resultados o comprobación",
  conclusiones: "conclusiones",
};

/** Fase de cada capítulo del informe final de investigación, según su apartado o elemento (los demás no cuentan). */
export const FASE_DE_CAPITULO: Record<string, FaseInvestigacion> = {
  generalidades: "planteamiento",
  problematica: "planteamiento",
  justificacion: "planteamiento",
  objetivos_informe: "planteamiento",
  marco_teorico: "planteamiento",
  metodologia_informe: "planteamiento",
  resultados_objetivos: "pruebas",
  analisis_informe: "pruebas",
  resultados: "resultados",
  comprobacion_hipotesis: "resultados",
  discusion: "resultados",
  conclusiones: "conclusiones",
};

export type BalanceFases = Record<FaseInvestigacion, number>;

/** Porcentaje de cada fase a partir de la extensión (palabras) de sus capítulos. */
export function balanceFases(extension: Partial<Record<FaseInvestigacion, number>>): BalanceFases | null {
  const fases = Object.keys(BALANCE_FASES) as FaseInvestigacion[];
  const total = fases.reduce((t, f) => t + (extension[f] ?? 0), 0);
  if (total <= 0) return null;
  return Object.fromEntries(fases.map((f) => [f, Math.round(((extension[f] ?? 0) / total) * 100)])) as BalanceFases;
}

export function fasesFuera(b: BalanceFases | null): FaseInvestigacion[] {
  if (!b) return [];
  return (Object.keys(BALANCE_FASES) as FaseInvestigacion[]).filter((f) => Math.abs(b[f] - BALANCE_FASES[f]) > TOLERANCIA_FASES);
}

export function textoBalanceFases(b: BalanceFases | null): string {
  if (!b) return "Aún no hay contenido para medir.";
  const fases = Object.keys(BALANCE_FASES) as FaseInvestigacion[];
  const fuera = fasesFuera(b);
  return `${fases.map((f) => `${NOMBRE_FASE[f]} ${b[f]} %`).join(", ")} (esperado ${fases.map((f) => BALANCE_FASES[f]).join("/")}, ±${TOLERANCIA_FASES}).`
    .replace(/^./, (c) => c.toUpperCase())
    + (fuera.length ? ` Fuera de proporción: ${fuera.map((f) => NOMBRE_FASE[f]).join(", ")}.` : "");
}

// ─────────────── Informe final (16 puntos) ───────────────

export interface DatosRubricaFinalFicha {
  investigacion: boolean;
  cumplimiento: "a_tiempo" | "tarde" | null;
  /** Capítulos obligatorios sin contenido o sin aprobar. */
  faltantesEstructura: string[];
  agradecimientos: { texto: string; problemas: string[] } | null;
  introduccion: { completa: boolean; problemas: string[] } | null;
  observaciones: ObservacionRubrica[];
  observadas: Record<string, string[]>;
  casillas: ObservacionRubrica[];
  marcadas: string[];
  dudosas: string[];
  /** Actividades del plan que no llegaron al 100 % o no están aprobadas (códigos). */
  sinTerminar: string[];
  periodos: number;
  /** Lo que falta aprobar de cada objetivo: sus productos y conclusión o, en investigación, la validación de sus elementos. */
  objetivosSinAprobar: string[];
  /** Investigación: extensión (palabras) de cada fase. */
  balance: BalanceFases | null;
  /** null: la ficha no tiene ese capítulo. */
  carta: { adjunta: boolean; aprobada: boolean } | null;
  cartaPresentacion: { adjunta: boolean; aprobada: boolean } | null;
}

const FIJAS_FINAL_FICHA = ["agradecimientos", "introduccion", "redaccion_informe", "gramatica", "diccion", "resultados", "balance", "cronograma_firmado"];

function cartaPunto(id: string, titulo: string, c: { adjunta: boolean; aprobada: boolean } | null): Punto | null {
  if (!c) return null;
  return {
    id, titulo, origen: "automatico", estado: c.adjunta ? (c.aprobada ? "cumple" : "pendiente") : "revisar",
    detalle: !c.adjunta ? "No se ha adjuntado." : c.aprobada ? "Adjunta y aprobada por el asesor." : "Adjunta; falta que el asesor apruebe el capítulo.",
  };
}

export function rubricaFinalFicha(d: DatosRubricaFinalFicha): PuntoRubrica[] {
  const { casillas: cs, marcadas: ms } = d;
  const fuera = fasesFuera(d.balance);
  return numerar([
    aTiempo(d.cumplimiento),
    {
      id: "estructura", titulo: "Estructura del documento", origen: "automatico", estado: estado(d.faltantesEstructura.length === 0),
      detalle: d.faltantesEstructura.length === 0 ? "Tiene todos los capítulos que pide la ficha, con su contenido y aprobados." : `Falta o sin aprobar: ${lista(d.faltantesEstructura)}.`,
    },
    d.agradecimientos
      ? d.agradecimientos.texto.trim()
        ? mixto("agradecimientos", "Agradecimientos: lenguaje adecuado al grado académico, no superan una página y acordes a la filosofía institucional",
          d.agradecimientos.problemas, "Caben en una página; sin observaciones del asesor.", cs, ms)
        : { id: "agradecimientos", titulo: "Agradecimientos", origen: "automatico", estado: "cumple", detalle: "No incluye agradecimientos (son opcionales)." }
      : null,
    d.introduccion
      ? mixto("introduccion", "Introducción: estructura adecuada, introduce el trabajo presentado e instruye al lector",
        d.introduccion.completa ? d.introduccion.problemas : ["La introducción no tiene sus cuatro párrafos.", ...d.introduccion.problemas],
        "Tiene sus cuatro párrafos completos; sin observaciones del asesor.", cs, ms)
      : null,
    soloCasilla("redaccion_informe", "Existe una redacción clara, objetiva y veraz del informe", cs, ms),
    {
      id: "aprovechamiento", titulo: "Se identifica el aprovechamiento del tiempo", origen: "automatico", estado: estado(d.sinTerminar.length === 0),
      detalle: d.sinTerminar.length === 0
        ? `Todas las actividades del plan se completaron y aprobaron en los ${d.periodos} períodos (cronograma original y ejecutado en el informe).`
        : `Sin completar o sin aprobar: ${lista(d.sinTerminar)}.`,
    },
    deActividades("no_reportable", "Se identifica que las actividades desarrolladas hayan sido de valor", d),
    soloCasilla("gramatica", "Gramática general", cs, ms),
    ortografia("Ortografía general", d.dudosas),
    soloCasilla("diccion", "Dicción y vocabulario empleado acorde al grado académico", cs, ms),
    mixto("resultados", "Resultados y su planteamiento",
      d.objetivosSinAprobar.length ? [`Pendiente de aprobar: ${lista(d.objetivosSinAprobar)}.`] : [],
      "Los productos y la conclusión de cada objetivo están aprobados; los resultados se presentan por objetivo.", cs, ms),
    d.investigacion
      ? {
          id: "balance", titulo: "Balance del documento: importancia de cada fase (planteamiento, pruebas, resultados y conclusiones)", origen: "automatico",
          estado: estado(d.balance ? fuera.length === 0 : null), detalle: textoBalanceFases(d.balance),
        }
      : soloCasilla("balance", "Balance del documento", cs, ms),
    soloCasilla("cronograma_firmado", "Cronograma firmado", cs, ms),
    {
      id: "coincidencia", titulo: "Existe coincidencia entre las actividades del cronograma y las descritas en el informe final", origen: "automatico",
      estado: estado(d.sinTerminar.length === 0),
      detalle: d.sinTerminar.length === 0 ? "El desarrollo se arma con las actividades del plan, todas aprobadas." : `${d.sinTerminar.length} actividad(es) del plan sin completar o sin aprobar.`,
    },
    cartaPunto("carta", "Carta de finalización", d.carta),
    cartaPunto("carta_presentacion", "Fecha de programación de la presentación de resultados (carta del decanato con fecha, hora y lugar)", d.cartaPresentacion),
    ...propiasActividades(["redaccion", "involucramiento", "no_reportable"], d),
    ...propiasInforme(FIJAS_FINAL_FICHA, cs, ms),
  ]);
}
