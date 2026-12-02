// Rúbricas de la pasantía (R4, specs/fichas/REVISION_ASESOR.md §5): informe de período (11 puntos) e informe final
// (16 puntos), con la redacción y el orden que entregó el usuario el 2-dic-2026. Módulo puro.
//
// El sistema comprueba solo lo que puede, porque todo se redacta dentro de él. Lo que no puede comprobar lo marca el
// asesor en casillas: las de las actividades (redacción, involucramiento, valor) al revisar cada subperíodo, y las del
// informe final (agradecimientos, introducción, gramática, dicción, conclusiones, cronograma firmado) al revisar el
// informe final. Unas y otras se definen en la ficha (Revisión del asesor).

import { lineasComponentes, type ContenidoEstimable } from "../metricaPaginas";
import type { ObservacionRubrica } from "./configRevision";

/** De dónde sale cada punto: el sistema, las casillas de las actividades, las del informe final o ambos. */
export type OrigenPunto = "automatico" | "actividades" | "informe" | "mixto";

export interface PuntoRubrica {
  id: string;
  numero: number;
  titulo: string;
  estado: "cumple" | "pendiente" | "revisar";
  detalle: string;
  origen: OrigenPunto;
  /** Puntos mixtos: lo que comprobó el sistema, para recalcular el punto cuando el asesor marca la casilla. */
  auto?: { problemas: string[]; ok: string };
}

/** El punto según las casillas del informe final marcadas (lo usa la pantalla al marcar una casilla). */
export function conCasillas(p: PuntoRubrica, opciones: ObservacionRubrica[], marcadas: string[]): PuntoRubrica {
  const o = opciones.find((x) => x.id === p.id);
  if (!o || (p.origen !== "informe" && p.origen !== "mixto") || p.id === "carta") return p;
  const m = marcadas.includes(p.id);
  if (p.origen === "informe") return { ...p, estado: m ? "revisar" : "cumple", detalle: m ? `${o.label}. ${o.detalle}` : "Sin observaciones del asesor." };
  const todo = [...(p.auto?.problemas ?? []), ...(m ? [`${o.label}.`] : [])];
  return { ...p, estado: todo.length ? "revisar" : "cumple", detalle: todo.length ? todo.join(" ") : p.auto?.ok ?? p.detalle };
}

export const NOMBRE_ORIGEN: Record<OrigenPunto, string> = {
  automatico: "Automático",
  actividades: "Revisión de actividades",
  informe: "Revisión del informe final",
  mixto: "Automático y revisión del asesor",
};

// ─────────────── Balance del contenido ───────────────

/** Proporción esperada: 40 % descripción de las actividades, 30 % marco teórico y 30 % elementos de soporte. */
export const BALANCE_OBJETIVO = { descripcion: 40, marco: 30, soporte: 30 } as const;
/** Puntos porcentuales que puede apartarse cada parte de lo esperado. */
export const TOLERANCIA_BALANCE = 10;

export interface Balance {
  descripcion: number;
  marco: number;
  soporte: number;
}

/** Porcentaje de cada parte en el documento, medido en líneas (sin encabezados ni subtítulos). */
export function balanceDe(registros: ContenidoEstimable[]): Balance | null {
  const t = registros.reduce(
    (a, r) => {
      const c = lineasComponentes(r);
      return { descripcion: a.descripcion + c.descripcion, marco: a.marco + c.marco, soporte: a.soporte + c.soporte };
    },
    { descripcion: 0, marco: 0, soporte: 0 }
  );
  const total = t.descripcion + t.marco + t.soporte;
  if (total <= 0) return null;
  const pct = (x: number) => Math.round((x / total) * 100);
  return { descripcion: pct(t.descripcion), marco: pct(t.marco), soporte: pct(t.soporte) };
}

export function balanceAdecuado(b: Balance | null): boolean {
  if (!b) return false;
  return (Object.keys(BALANCE_OBJETIVO) as (keyof Balance)[]).every((k) => Math.abs(b[k] - BALANCE_OBJETIVO[k]) <= TOLERANCIA_BALANCE);
}

export function textoBalance(b: Balance | null): string {
  if (!b) return "Aún no hay contenido para medir.";
  const fuera = (Object.keys(BALANCE_OBJETIVO) as (keyof Balance)[]).filter((k) => Math.abs(b[k] - BALANCE_OBJETIVO[k]) > TOLERANCIA_BALANCE);
  const nombres: Record<keyof Balance, string> = { descripcion: "descripción", marco: "marco teórico", soporte: "soporte" };
  return `Descripción ${b.descripcion} %, marco teórico ${b.marco} %, soporte ${b.soporte} % (esperado 40/30/30, ±${TOLERANCIA_BALANCE}).`
    + (fuera.length ? ` Fuera de proporción: ${fuera.map((k) => nombres[k]).join(", ")}.` : "");
}

// ─────────────── Piezas comunes ───────────────

const estado = (cumple: boolean | null): PuntoRubrica["estado"] => (cumple === null ? "pendiente" : cumple ? "cumple" : "revisar");

function aTiempo(cumplimiento: string | null): Omit<PuntoRubrica, "numero"> {
  return {
    id: "a_tiempo", titulo: "Informe fue entregado a tiempo", origen: "automatico",
    estado: estado(cumplimiento ? cumplimiento === "a_tiempo" : null),
    detalle: cumplimiento ? (cumplimiento === "a_tiempo" ? "Enviado dentro del plazo." : "Enviado fuera del plazo.") : "Aún no se ha enviado.",
  };
}

function ortografia(titulo: string, dudosas: string[]): Omit<PuntoRubrica, "numero"> {
  return {
    id: "ortografia", titulo, origen: "automatico", estado: estado(dudosas.length === 0),
    detalle: dudosas.length === 0
      ? "Sin palabras desconocidas."
      : `Revise: ${dudosas.slice(0, 8).join(", ")}${dudosas.length > 8 ? "..." : ""} (pueden ser errores o palabras en otro idioma).`,
  };
}

/** Punto que sale de una casilla de las actividades: cumple si ninguna actividad la tiene marcada. */
function deActividades(id: string, titulo: string, codigos: string[] | undefined): Omit<PuntoRubrica, "numero"> {
  const c = codigos ?? [];
  return { id, titulo, origen: "actividades", estado: estado(c.length === 0), detalle: c.length === 0 ? "Sin observaciones en la revisión de las actividades." : `Observado en: ${c.join(", ")}.` };
}

const numerar = (puntos: (Omit<PuntoRubrica, "numero"> | null)[]): PuntoRubrica[] =>
  puntos.filter((p): p is Omit<PuntoRubrica, "numero"> => p !== null).map((p, i) => ({ ...p, numero: i + 1 }));

/** Casillas de la ficha que no ocupan un lugar fijo de la rúbrica: se agregan al final con su criterio. */
function casillasPropias(observaciones: ObservacionRubrica[], fijas: string[], observadas: Record<string, string[]>) {
  return observaciones.filter((o) => !fijas.includes(o.id)).map((o) => deActividades(o.id, o.criterio, observadas[o.id]));
}

// ─────────────── Informe de período ───────────────

export interface DatosRubricaPeriodo {
  cumplimiento: string | null;
  paginas: number;
  paginasMinimas: number;
  balance: Balance | null;
  dudosas: string[];
  sinAprobar: number;
  /** Cambios al cronograma aprobados que tocan el período (posponer, reemplazar…). */
  cambiosAprobados: number;
  sinDeclaracion: number;
  /** Casilla de las actividades → códigos de las actividades del período que la tienen marcada. */
  observadas: Record<string, string[]>;
  observaciones: ObservacionRubrica[];
}

const FIJAS_ACTIVIDADES = ["redaccion", "involucramiento", "no_reportable"];

export function rubricaPeriodo(d: DatosRubricaPeriodo): PuntoRubrica[] {
  const tiene = (id: string) => d.observaciones.some((o) => o.id === id);
  return numerar([
    aTiempo(d.cumplimiento),
    {
      id: "metrica", titulo: "Métrica del informe es adecuada para el período presentado", origen: "automatico",
      estado: estado(d.paginas >= d.paginasMinimas),
      detalle: `Extensión estimada: ${Math.round(d.paginas)} páginas (mínimo ${d.paginasMinimas}).`,
    },
    {
      id: "balance", titulo: "La proporción de la distribución del contenido es adecuada (40 % descripción, 30 % marco teórico, 30 % soporte)",
      origen: "automatico", estado: estado(balanceAdecuado(d.balance)), detalle: textoBalance(d.balance),
    },
    tiene("redaccion") ? deActividades("redaccion", "La redacción de las actividades es acorde al grado académico", d.observadas.redaccion) : null,
    ortografia("El documento no posee errores ortográficos", d.dudosas),
    {
      id: "cronograma", titulo: "Las actividades reportadas no difieren de las establecidas en el cronograma y plan de trabajo", origen: "automatico",
      estado: estado(d.sinAprobar === 0),
      detalle: (d.sinAprobar === 0 ? "Son las actividades del cronograma, todas aprobadas." : `${d.sinAprobar} actividad(es) sin aprobar.`)
        + (d.cambiosAprobados ? ` Incluye ${d.cambiosAprobados} cambio(s) al cronograma aprobados.` : ""),
    },
    {
      id: "soporte", titulo: "Los tamaños de las fotografías y elementos de soporte son adecuados", origen: "automatico", estado: "cumple",
      detalle: "El sistema ajusta cada imagen de soporte a 5 × 5 cm, con su pie y su fuente.",
    },
    { id: "formato", titulo: "Cumple con márgenes y elementos de edición adecuados", origen: "automatico", estado: "cumple", detalle: "Lo aplica el sistema al generar el documento." },
    {
      id: "produccion_propia", titulo: "Todos los elementos del documento son de producción propia del alumno", origen: "automatico",
      estado: estado(d.sinDeclaracion === 0),
      detalle: d.sinDeclaracion === 0 ? "Declarada al enviar cada subperíodo." : `${d.sinDeclaracion} actividad(es) sin declaración de autoría.`,
    },
    tiene("involucramiento") ? deActividades("involucramiento", "Las actividades reportadas reflejan el involucramiento del alumno", d.observadas.involucramiento) : null,
    tiene("no_reportable") ? deActividades("no_reportable", "Las actividades reportadas reflejan valor para el alumno", d.observadas.no_reportable) : null,
    ...casillasPropias(d.observaciones, FIJAS_ACTIVIDADES, d.observadas),
  ]);
}

// ─────────────── Informe final ───────────────

export interface DatosRubricaFinal {
  cumplimiento: string | null;
  /** Lo que falta en la estructura del documento (capítulos y anexos que pide la ficha). */
  faltantesEstructura: string[];
  /** null: la ficha no pide agradecimientos. */
  agradecimientos: { texto: string; problemas: string[] } | null;
  /** null: la ficha no pide introducción. */
  introduccion: { completa: boolean; problemas: string[] } | null;
  /** Casillas de las actividades marcadas en cualquier período. */
  observadas: Record<string, string[]>;
  observaciones: ObservacionRubrica[];
  /** Casillas del informe final y las que marcó el asesor. */
  casillasFinal: ObservacionRubrica[];
  marcadasFinal: string[];
  dudosas: string[];
  /** Páginas de todas las actividades y mínimo del documento (páginas por período × períodos). */
  paginas: number;
  paginasMinimas: number;
  /** Balance de todas las actividades juntas (informativo). */
  balance: Balance | null;
  /**
   * Métrica y balance de cada período: si cada informe de período cumple sus páginas y su balance, el final también
   * (el documento final es la suma de las actividades de los períodos, sin contar agradecimientos, introducción ni anexos).
   */
  porPeriodo: { numero: number; paginas: number; balance: Balance | null }[];
  paginasMinimasPeriodo: number;
  actividades: { total: number; sinAprobar: number; periodos: number; dias: number };
  carta: { activa: boolean; adjunta: boolean; verificada: boolean };
}

export const FIJAS_FINAL = ["agradecimientos", "introduccion", "gramatica", "diccion", "conclusiones", "cronograma_firmado"];

export function rubricaFinal(d: DatosRubricaFinal): PuntoRubrica[] {
  const casilla = (id: string) => d.casillasFinal.find((o) => o.id === id);
  const marcada = (id: string) => d.marcadasFinal.includes(id);
  /** Punto que marca el asesor al revisar el informe final. */
  const delInforme = (id: string, titulo: string): Omit<PuntoRubrica, "numero"> | null => {
    const c = casilla(id);
    if (!c) return null;
    return { id, titulo, origen: "informe", estado: marcada(id) ? "revisar" : "cumple", detalle: marcada(id) ? `${c.label}. ${c.detalle}` : "Sin observaciones del asesor." };
  };
  /** Punto con una parte automática y otra que marca el asesor. */
  const mixto = (id: string, titulo: string, problemas: string[], okAuto: string): Omit<PuntoRubrica, "numero"> => {
    const c = casilla(id);
    const obs = c && marcada(id) ? [`${c.label}.`] : [];
    const todo = [...problemas, ...obs];
    return { id, titulo, origen: c ? "mixto" : "automatico", estado: todo.length ? "revisar" : "cumple", detalle: todo.length ? todo.join(" ") : okAuto, auto: { problemas, ok: okAuto } };
  };
  const tiene = (id: string) => d.observaciones.some((o) => o.id === id);
  const a = d.actividades;

  return numerar([
    aTiempo(d.cumplimiento),
    {
      id: "estructura", titulo: "Estructura del documento", origen: "automatico", estado: estado(d.faltantesEstructura.length === 0),
      detalle: d.faltantesEstructura.length === 0 ? "Tiene todos los capítulos y anexos que pide la ficha, en su orden." : `Falta: ${d.faltantesEstructura.join("; ")}.`,
    },
    d.agradecimientos
      ? d.agradecimientos.texto.trim()
        ? mixto("agradecimientos", "Agradecimientos: lenguaje adecuado al grado académico, no superan una página y están limpios de elementos contrarios a la filosofía institucional",
          d.agradecimientos.problemas, "Caben en una página; sin observaciones del asesor.")
        : { id: "agradecimientos", titulo: "Agradecimientos", origen: "automatico", estado: "cumple", detalle: "No incluye agradecimientos (son opcionales)." }
      : null,
    d.introduccion
      ? mixto("introduccion", "Introducción: estructura adecuada, introduce el trabajo presentado e instruye al lector",
        d.introduccion.completa ? d.introduccion.problemas : ["La introducción no tiene sus cuatro párrafos.", ...d.introduccion.problemas], "Tiene sus cuatro párrafos completos; sin observaciones del asesor.")
      : null,
    tiene("redaccion") ? deActividades("redaccion", "Existe la redacción adecuada de las actividades", d.observadas.redaccion) : null,
    {
      id: "aprovechamiento", titulo: "Se identifica el aprovechamiento del tiempo (compatible con los días de pasantía y el cronograma)", origen: "automatico",
      estado: estado(a.sinAprobar === 0 && d.paginas >= d.paginasMinimas),
      detalle: `${a.total} actividades en ${a.periodos} períodos (${a.dias} días)${a.sinAprobar ? `; ${a.sinAprobar} sin aprobar` : ", todas aprobadas"}; ${Math.round(d.paginas)} páginas de actividades.`,
    },
    tiene("no_reportable") ? deActividades("no_reportable", "Se identifica que las actividades desarrolladas hayan sido de valor", d.observadas.no_reportable) : null,
    delInforme("gramatica", "Gramática general"),
    ortografia("Ortografía general", d.dudosas),
    delInforme("diccion", "Dicción y vocabulario empleado acorde al grado académico"),
    metricaFinal(d),
    balanceFinal(d),
    delInforme("conclusiones", "Conclusiones: no son generalistas y se desarrollan de los elementos de valor de las actividades"),
    delInforme("cronograma_firmado", "Cronograma firmado"),
    {
      id: "coincidencia", titulo: "Existe coincidencia entre las actividades del cronograma y las descritas en el informe final", origen: "automatico",
      estado: estado(a.sinAprobar === 0),
      detalle: a.sinAprobar === 0 ? "El informe se arma con las actividades del cronograma, todas aprobadas." : `${a.sinAprobar} actividad(es) del cronograma sin aprobar.`,
    },
    d.carta.activa
      ? {
          id: "carta", titulo: "Carta de finalización satisfactoria emitida por la empresa", origen: "informe",
          estado: d.carta.verificada ? "cumple" : d.carta.adjunta ? "pendiente" : "revisar",
          detalle: d.carta.verificada ? "Verificada por el asesor." : d.carta.adjunta ? "Adjunta; falta que usted la verifique." : "El egresado aún no la adjunta.",
        }
      : null,
    ...casillasPropias(d.observaciones, [...FIJAS_ACTIVIDADES], d.observadas).filter((p) => p.id !== "involucramiento"),
    ...d.casillasFinal.filter((o) => !FIJAS_FINAL.includes(o.id)).map((o) => delInforme(o.id, o.criterio)),
  ]);
}

/** Métrica del informe final: se cumple cuando cada informe de período alcanzó sus páginas. */
function metricaFinal(d: DatosRubricaFinal): Omit<PuntoRubrica, "numero"> {
  const cortos = d.porPeriodo.filter((p) => p.paginas < d.paginasMinimasPeriodo);
  const faltanPeriodos = d.porPeriodo.length < d.actividades.periodos;
  const ok = cortos.length === 0 && !faltanPeriodos && d.paginas >= d.paginasMinimas;
  return {
    id: "metrica", titulo: `Métrica mínima alcanzada (${d.paginasMinimas} páginas)`, origen: "automatico", estado: estado(ok),
    detalle: (ok
      ? `Los ${d.porPeriodo.length} informes de período cumplen sus ${d.paginasMinimasPeriodo} páginas`
      : cortos.length
        ? `No alcanzan ${d.paginasMinimasPeriodo} páginas: ${cortos.map((p) => `Período ${p.numero} (${Math.round(p.paginas)})`).join(", ")}`
        : "Faltan períodos por medir")
      + `; en total, ${Math.round(d.paginas)} páginas de actividades.`,
  };
}

/** Balance del informe final: se cumple cuando cada informe de período tiene su proporción 40/30/30. */
function balanceFinal(d: DatosRubricaFinal): Omit<PuntoRubrica, "numero"> {
  const fuera = d.porPeriodo.filter((p) => !balanceAdecuado(p.balance));
  const ok = fuera.length === 0 && d.porPeriodo.length >= d.actividades.periodos;
  return {
    id: "balance", titulo: "Balance del documento (40 % descripción de las actividades, 30 % marco teórico, 30 % soporte)", origen: "automatico", estado: estado(ok),
    detalle: (fuera.length ? `Fuera de proporción: ${fuera.map((p) => `Período ${p.numero}`).join(", ")}. ` : ok ? "Todos los informes de período tienen la proporción. " : "")
      + `Documento completo: ${textoBalance(d.balance)}`,
  };
}
