// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): partes puras de «Ver proceso» del coordinador (pestañas, filtros del
// histórico y qué informes de pasantía se listan). Módulo puro.

import type { EtapaTrabajo } from "@/lib/seguimientoCoordinacion";

export const PESTANAS_PROCESO = [
  { id: "documentos", nombre: "Documentos" },
  { id: "detalles", nombre: "Detalles y objetivos" },
  { id: "comentarios", nombre: "Comentarios del asesor" },
  { id: "cronograma", nombre: "Cronograma y plan" },
  { id: "avance", nombre: "Avance" },
  { id: "actores", nombre: "Actores" },
  { id: "historico", nombre: "Histórico" },
] as const;

export type PestanaProceso = (typeof PESTANAS_PROCESO)[number]["id"];

/** La pestaña pedida en ?pestana=…; si no existe, «Documentos». */
export function leerPestana(v?: string): PestanaProceso {
  return PESTANAS_PROCESO.some((p) => p.id === v) ? (v as PestanaProceso) : "documentos";
}

export type TipoHistorico = "estado" | "bitacora" | "recordatorio";

export const FILTROS_HISTORICO: { id: "todo" | TipoHistorico; label: string }[] = [
  { id: "todo", label: "Todo" },
  { id: "estado", label: "Estados" },
  { id: "bitacora", label: "Bitácora" },
  { id: "recordatorio", label: "Recordatorios" },
];

/** El filtro pedido en ?ver=…; si no existe, «Todo». */
export function leerFiltroHistorico(v?: string): "todo" | TipoHistorico {
  return FILTROS_HISTORICO.some((f) => f.id === v) ? (v as TipoHistorico) : "todo";
}

/**
 * Informes mensuales de una pasantía que se listan en Documentos: los que existen y los que faltan según las etapas del
 * semáforo (SC2), donde los informes se llaman «Informe #n» y el último «Informe final». El final es el que sigue al
 * último «Informe #n»; si el proceso ya terminó (sin etapas), el de número mayor.
 */
export function informesPasantia(etapas: Pick<EtapaTrabajo, "nombre">[], existentes: number[]): { numeros: number[]; final: number | null } {
  const delSemaforo = etapas.map((e) => /^Informe #(\d+)$/.exec(e.nombre)).filter((m) => !!m).map((m) => Number(m[1]));
  const final = etapas.some((e) => e.nombre === "Informe final")
    ? Math.max(0, ...delSemaforo) + 1
    : !etapas.length && existentes.length
      ? Math.max(...existentes)
      : null;
  const numeros = [...new Set([...existentes, ...delSemaforo, ...(final ? [final] : [])])].sort((a, b) => a - b);
  return { numeros, final };
}

// ───────────── Comentarios del asesor (SC5) ─────────────

export type EtapaComentario = "propuesta" | "plan" | "ejecucion" | "informe_final";
export type ResultadoComentario = "observado" | "aprobado" | "nota" | "decanato";

export interface ComentarioAsesor {
  id: string;
  etapa: EtapaComentario;
  /** ISO. */
  fecha: string;
  /** Sobre qué es («Registro de 1.2.1.1…», «Ajustes a la propuesta»). */
  sobre: string;
  resultado: ResultadoComentario;
  texto: string;
}

export const NOMBRE_ETAPA_COMENTARIO: Record<EtapaComentario, string> = {
  propuesta: "Propuesta",
  plan: "Plan de trabajo",
  ejecucion: "Ejecución",
  informe_final: "Informe final",
};

/** Eventos de la bitácora del asesor que llevan su comentario en «detalle», con su etapa. */
export const EVENTOS_COMENTARIO: Record<string, EtapaComentario> = {
  plan_aprobado: "plan",
  plan_observado: "plan",
  objetivo_ajustado: "plan",
  actividad_aprobada: "ejecucion",
  actividad_observada: "ejecucion",
  semana_aprobada: "ejecucion",
  semana_observada: "ejecucion",
  registro_aprobado: "ejecucion",
  registro_observado: "ejecucion",
  objetivo_aprobado: "ejecucion",
  objetivo_observado: "ejecucion",
  informe_aprobado: "ejecucion",
  informe_observado: "ejecucion",
  nota_seguimiento: "ejecucion",
  capitulo_aprobado: "informe_final",
  capitulo_observado: "informe_final",
  informe_final_aprobado: "informe_final",
  informe_final_devuelto: "informe_final",
};

/** Resultado de un evento de la bitácora del asesor. */
export const resultadoComentario = (tipo: string): ResultadoComentario =>
  tipo === "nota_seguimiento" ? "nota" : /observad|devuelto/.test(tipo) ? "observado" : "aprobado";

/**
 * Texto de una solicitud de ajustes a la propuesta, desde el aviso que recibe el líder («Tu asesor designado ha
 * solicitado ajustes en tu propuesta #N: …»). null si el aviso es de otra propuesta.
 */
export function textoAjustesPropuesta(mensaje: string, ...numeros: number[]): string | null {
  // Desde el 12-dic-2026 el aviso usa el número de la propuesta (su id); los avisos anteriores, el número interno del
  // egresado. Se aceptan los dos.
  for (const numero of numeros) {
    const prefijo = `Tu asesor designado ha solicitado ajustes en tu propuesta #${numero}: `;
    if (mensaje.startsWith(prefijo)) return mensaje.slice(prefijo.length).trim() || null;
  }
  return null;
}
