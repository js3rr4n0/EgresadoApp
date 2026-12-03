// Revisión del asesor desde la ficha (R1, specs/fichas/REVISION_ASESOR.md). Módulo puro.
//   - Casillas de la rúbrica (observaciones estándar): las mismas en las tres modalidades (Q1) y se definen en la ficha.
//   - Límite de revisión (Q2): semana por semana, dos subperíodos (15 días) o el período completo (30 días).

import { OBSERVACIONES_ESTANDAR } from "../comentariosRevision";

export interface ObservacionRubrica {
  id: string;
  /** Lo que marca el asesor: «La redacción no es la adecuada». */
  label: string;
  /** Lo que lee el egresado: qué debe corregir. */
  detalle: string;
  /** Cómo aparece en la rúbrica del informe: «Redacción acorde al nivel del egresado». */
  criterio: string;
}

export type LimiteRevision = "semana" | "quincena" | "periodo";

export const NOMBRE_LIMITE: Record<LimiteRevision, string> = {
  semana: "Semana por semana (cada subperíodo)",
  quincena: "Dos subperíodos juntos (15 días)",
  periodo: "El período completo (30 días)",
};

export interface ConfigRevision {
  observaciones: ObservacionRubrica[];
  /** R3: casillas propias de la revisión de los productos de cada objetivo. */
  observacionesProductos: ObservacionRubrica[];
  /** R4f: casillas que el asesor marca al revisar el informe de período (proyecto e investigación). */
  observacionesInforme: ObservacionRubrica[];
  /** R4: casillas que el asesor marca al revisar el informe final (lo que el sistema no puede comprobar). */
  observacionesFinal: ObservacionRubrica[];
  limite: LimiteRevision;
}

/** Casillas por defecto del informe final (R4, rúbrica de pasantía del 2-dic-2026). Los ids ocupan su lugar en la rúbrica. */
export const OBSERVACIONES_INFORME_FINAL: ObservacionRubrica[] = [
  { id: "agradecimientos", label: "Los agradecimientos no son adecuados", detalle: "Revise el lenguaje y la tónica de los agradecimientos: deben estar a la altura del grado académico y limpios de elementos contrarios a la filosofía institucional.", criterio: "Agradecimientos adecuados" },
  { id: "introduccion", label: "La introducción no introduce el trabajo", detalle: "La introducción debe presentar el trabajo realizado e instruir al lector, no ser una oda a los procesos de graduación.", criterio: "Introducción adecuada" },
  { id: "gramatica", label: "Hay errores gramaticales", detalle: "Revise la gramática del documento (concordancia, tiempos verbales, puntuación).", criterio: "Gramática general" },
  { id: "diccion", label: "La dicción y el vocabulario no son acordes al grado académico", detalle: "Evite el lenguaje coloquial y las muletillas; use el vocabulario técnico de la carrera.", criterio: "Dicción y vocabulario" },
  { id: "conclusiones", label: "Las conclusiones son generalistas", detalle: "Las conclusiones deben desarrollarse de los elementos de valor generados por las actividades en las que participó.", criterio: "Conclusiones desarrolladas de las actividades" },
  { id: "cronograma_firmado", label: "El cronograma no está firmado", detalle: "El cronograma real debe llevar las firmas del pasante, el supervisor empresarial y el asesor designado.", criterio: "Cronograma firmado" },
];

/**
 * Casillas por defecto del informe de período de proyecto e investigación (rúbrica del 2-dic-2026). Cada una completa un
 * punto mixto de la rúbrica; la de metodología es solo de investigación.
 */
export const OBSERVACIONES_INFORME_PERIODO: ObservacionRubrica[] = [
  { id: "secuencia", label: "La secuencia de lo reportado no es lógica", detalle: "Ordene lo reportado de modo que se vea el avance del período: qué se hizo primero, qué se logró y qué sigue.", criterio: "Secuenciación lógica y avance" },
  { id: "metodologia", label: "La metodología no es la adecuada o no hay evidencia de los instrumentos", detalle: "Muestre cómo se aplicó la metodología y adjunte la evidencia de los instrumentos utilizados (formatos, guías, bases de datos).", criterio: "Metodología e instrumentos verificables" },
  { id: "bitacora", label: "Hubo cambios que no se reportaron en el apartado de modificaciones", detalle: "Reporte en la bitácora los cambios de recursos, tiempo o alcance, los inconvenientes y el trabajo adicional del período.", criterio: "Uso efectivo del apartado de modificaciones" },
  { id: "graficos", label: "Los gráficos, tablas o ilustraciones no son claros", detalle: "Los gráficos, tablas e ilustraciones deben leerse con claridad y contribuir al tema expuesto.", criterio: "Gráficos, tablas e ilustraciones claros" },
  { id: "sin_citar", label: "Hay contenido que no es propio y no está citado", detalle: "Todo lo que no sea de su producción debe citarse en APA 7 con su fuente.", criterio: "Producción propia o citada" },
];

/** Casillas por defecto del informe final de proyecto e investigación (rúbrica del 2-dic-2026). */
export function observacionesInformeFinalFicha(modalidad: string): ObservacionRubrica[] {
  const de = (id: string) => OBSERVACIONES_INFORME_FINAL.find((o) => o.id === id)!;
  return [
    de("agradecimientos"),
    de("introduccion"),
    { id: "redaccion_informe", label: "La redacción no es clara, objetiva o veraz", detalle: "Redacte el informe con claridad, objetividad y apego a lo que realmente se hizo y se obtuvo.", criterio: "Redacción clara, objetiva y veraz" },
    de("gramatica"),
    de("diccion"),
    { id: "resultados", label: "Los resultados no están bien planteados", detalle: "Los resultados deben presentarse por objetivo, sustentados en los productos y las evidencias, y responder a lo planteado.", criterio: "Resultados y su planteamiento" },
    // La rúbrica solo define el balance de investigación (por fases); en proyecto lo juzga el asesor.
    ...(modalidad === "proyecto" ? [{ id: "balance", label: "El documento no está balanceado", detalle: "Dé a cada parte del documento la extensión que le corresponde según su importancia.", criterio: "Balance del documento" }] : []),
    { ...de("cronograma_firmado"), detalle: "El cronograma real debe llevar las firmas del equipo y del asesor designado." },
  ];
}

/** Casillas por defecto para los productos de un objetivo (R3). */
export const OBSERVACIONES_PRODUCTOS: ObservacionRubrica[] = [
  {
    id: "producto_no_corresponde",
    label: "El producto no corresponde al objetivo",
    detalle: "Lo entregado no es el producto que se prometió en el plan para este objetivo. Adjunte el producto correcto.",
    criterio: "Productos acordes a los objetivos del plan",
  },
  {
    id: "producto_incompleto",
    label: "El producto está incompleto o no se puede abrir",
    detalle: "Revise que el archivo o el enlace abra y que contenga el producto completo.",
    criterio: "Productos completos y accesibles",
  },
  {
    id: "conclusion_sin_sustento",
    label: "La conclusión no se sustenta en los productos",
    detalle: "La conclusión debe referirse a lo que muestran los productos entregados y decir si el objetivo se cumplió.",
    criterio: "Conclusiones sustentadas en los productos",
  },
];

/** Criterio de la rúbrica de cada observación de la fase 1 (verificarRubrica). */
const CRITERIOS_FASE1: Record<string, string> = {
  redaccion: "Redacción acorde al nivel del egresado",
  involucramiento: "Involucramiento del egresado en las actividades",
  no_reportable: "Actividades reportables con valor para el egresado",
};

export const OBSERVACIONES_FASE1: ObservacionRubrica[] = OBSERVACIONES_ESTANDAR.map((o) => ({
  id: o.id, label: o.label, detalle: o.detalle, criterio: CRITERIOS_FASE1[o.id] ?? o.label,
}));

/** Sin configuración: las casillas de la fase 1; pasantía revisa por semana y las fichas por período (como hoy). */
export function configRevisionPorDefecto(modalidad: string): ConfigRevision {
  return {
    observaciones: OBSERVACIONES_FASE1.map((o) => ({ ...o })),
    observacionesProductos: OBSERVACIONES_PRODUCTOS.map((o) => ({ ...o })),
    observacionesInforme: modalidad === "pasantia" ? [] : OBSERVACIONES_INFORME_PERIODO.filter((o) => o.id !== "metodologia" || modalidad === "investigacion").map((o) => ({ ...o })),
    observacionesFinal: (modalidad === "pasantia" ? OBSERVACIONES_INFORME_FINAL : observacionesInformeFinalFicha(modalidad)).map((o) => ({ ...o })),
    limite: modalidad === "pasantia" ? "semana" : "periodo",
  };
}

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function leerConfigRevision(v: unknown, modalidad: string): ConfigRevision {
  const base = configRevisionPorDefecto(modalidad);
  if (!v || typeof v !== "object") return base;
  const c = v as Partial<ConfigRevision>;
  const lista = (l: unknown, porDefecto: ObservacionRubrica[]) =>
    Array.isArray(l)
      ? (l as Partial<ObservacionRubrica>[])
          .map((o) => ({ id: texto(o?.id), label: texto(o?.label), detalle: texto(o?.detalle), criterio: texto(o?.criterio) }))
          .filter((o, i, todas) => o.id && o.label && todas.findIndex((x) => x.id === o.id) === i)
          .map((o) => ({ ...o, detalle: o.detalle || o.label, criterio: o.criterio || o.label }))
      : porDefecto;
  const limite = c.limite === "semana" || c.limite === "quincena" || c.limite === "periodo" ? c.limite : base.limite;
  return {
    observaciones: lista(c.observaciones, base.observaciones),
    observacionesProductos: lista(c.observacionesProductos, base.observacionesProductos),
    observacionesInforme: lista(c.observacionesInforme, base.observacionesInforme),
    observacionesFinal: lista(c.observacionesFinal, base.observacionesFinal),
    limite,
  };
}

/** Configuración de revisión de una ficha: la de su primera etapa de ejecución. */
export function configRevisionDe(def: { modalidad: string; etapas?: unknown[] } | null | undefined, modalidad = def?.modalidad ?? "proyecto"): ConfigRevision {
  const ejec = (def?.etapas ?? []).find((e) => (e as { tipo?: string }).tipo === "ejecucion") as { revisionAsesor?: unknown } | undefined;
  return leerConfigRevision(ejec?.revisionAsesor, modalidad);
}

export function problemasConfigRevision(c: ConfigRevision): string[] {
  const p: string[] = [];
  const ids = new Set<string>();
  for (const o of [...c.observaciones, ...c.observacionesProductos, ...c.observacionesInforme, ...c.observacionesFinal]) {
    if (!o.label.trim()) p.push("hay una casilla de la rúbrica sin texto.");
    if (ids.has(o.id)) p.push("hay dos casillas de la rúbrica con el mismo identificador.");
    ids.add(o.id);
  }
  return p;
}

/** Cuántos subperíodos revisa el asesor juntos según el límite (el período completo: todos los del período). */
export function subperiodosPorRevision(limite: LimiteRevision, subperiodosDelPeriodo: number): number {
  if (limite === "semana") return 1;
  if (limite === "quincena") return Math.min(2, Math.max(1, subperiodosDelPeriodo));
  return Math.max(1, subperiodosDelPeriodo);
}

/** Grupo de revisión de un subperíodo: los subperíodos 1 y 2 van juntos en «quincena», etc. (1-based). */
export function grupoDeRevision(limite: LimiteRevision, subperiodo: number, subperiodosDelPeriodo: number): number {
  return Math.ceil(subperiodo / subperiodosPorRevision(limite, subperiodosDelPeriodo));
}
