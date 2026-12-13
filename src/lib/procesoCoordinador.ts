// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): partes puras de «Ver proceso» del coordinador (pestañas, filtros del
// histórico y qué informes de pasantía se listan). Módulo puro.

import type { EtapaTrabajo } from "@/lib/seguimientoCoordinacion";
import { leerComentarios } from "@/lib/comentariosAsesor";
import type { Tono } from "@/lib/tonos";

export const PESTANAS_PROCESO = [
  // VA1 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): «Documentos» se llama «Expediente» y «Detalles y objetivos», «Detalles».
  // VA2: «Actores» se pasó a «Detalles».
  { id: "expediente", nombre: "Expediente" },
  { id: "detalles", nombre: "Detalles" },
  // VA3: el informe de primer contacto, como lo ve el asesor (solo lectura, ya enviado).
  { id: "primer_contacto", nombre: "Primer contacto" },
  // VA4: la visita del asesor, en las tres modalidades.
  { id: "visita", nombre: "Visita del asesor" },
  { id: "comentarios", nombre: "Comentarios del asesor" },
  { id: "cronograma", nombre: "Cronograma y plan" },
  { id: "avance", nombre: "Avance" },
  { id: "historico", nombre: "Histórico" },
] as const;

export type PestanaProceso = (typeof PESTANAS_PROCESO)[number]["id"];

/** Nombres viejos de pestañas que siguen llegando en enlaces guardados. */
const PESTANAS_ANTERIORES: Record<string, PestanaProceso> = { documentos: "expediente", actores: "detalles" };

/** La pestaña pedida en ?pestana=…; si no existe, «Expediente». */
export function leerPestana(v?: string): PestanaProceso {
  if (v && PESTANAS_ANTERIORES[v]) return PESTANAS_ANTERIORES[v];
  return PESTANAS_PROCESO.some((p) => p.id === v) ? (v as PestanaProceso) : "expediente";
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
 * Informes mensuales de una pasantía que se listan en el Expediente: los que existen y los que faltan según las etapas del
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

// ───────────── Propuesta sin proceso que mostrar (VA8) ─────────────

const ANTES_DE_ENVIAR = ["redactando", "pend_empresa_nueva", "pend_revision_datos", "empresa_aprobada", "empresa_rechazada", "datos_aprobados", "datos_rechazados"];

/**
 * VA8: lo que ve la coordinación en «Ver proceso» de una propuesta que no tiene proceso que mostrar. Reemplaza la vista
 * vieja de la propuesta (respuesta 8 del 13-dic-2026). Solo el estado: el título no se muestra, porque la propuesta
 * puede no ser de su coordinación.
 */
export function avisoPropuestaSinProceso(estado: string | null, conAsesor: boolean): { tono: Tono; titulo: string; texto: string } {
  if (!estado) return { tono: "cerrado", titulo: "No se encontró la propuesta", texto: "El número no corresponde a ninguna propuesta." };
  if (estado === "rechazada") return { tono: "cerrado", titulo: "La propuesta fue rechazada", texto: "Ya no sigue en proceso." };
  if (estado === "anulada") return { tono: "cerrado", titulo: "La propuesta fue anulada", texto: "Ya no sigue en proceso." };
  if (ANTES_DE_ENVIAR.includes(estado))
    return {
      tono: "espera",
      titulo: "Esta propuesta todavía no ha sido enviada a coordinación",
      texto: "El egresado aún la está preparando. Aparecerá en «Por revisar y asignar» cuando la envíe.",
    };
  if (conAsesor) return { tono: "espera", titulo: "Este proceso no es de tu coordinación", texto: "Solo lo ven su coordinador y la administración." };
  return { tono: "espera", titulo: "Esta propuesta no tiene un proceso que mostrar", texto: "Todavía no tiene asesor ni está por asignar." };
}

// ───────────── Comentarios del asesor (SC5) ─────────────

export type EtapaComentario = "propuesta" | "plan" | "ejecucion" | "informe_final";
// VA5: las respuestas de los informes ya no son comentarios generales (tienen su sección) y las notas semanales no se
// muestran; «nota» queda para registros viejos.
export type ResultadoComentario = "observado" | "aprobado" | "nota";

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
  // VA5 (respuesta 5 del 13-dic-2026): las notas de seguimiento semanales no van: son borradores de las respuestas del
  // informe del período.
  capitulo_aprobado: "informe_final",
  capitulo_observado: "informe_final",
  informe_final_aprobado: "informe_final",
  informe_final_devuelto: "informe_final",
};

// ───────────── Respuestas de los informes (VA5) ─────────────

export interface RespuestaPregunta {
  titulo: string;
  pregunta: string;
  texto: string;
}

/** VA5: las respuestas del asesor al final de un informe de período, solo para la coordinación y la administración. */
export interface RespuestasInforme {
  id: string;
  /** «Informe mensual #5», «Informe del período 2 de Ana». */
  sobre: string;
  /** ISO: cuándo se aprobó el informe. */
  fecha: string;
  respuestas: RespuestaPregunta[];
  general: string | null;
}

/**
 * Las respuestas guardadas (`comentarios_decanato`) en el orden de las preguntas de la modalidad, sin las vacías. null si
 * no hay ninguna respuesta ni comentario general.
 */
export function respuestasDeInforme(valor: unknown, categorias: readonly { id: string; titulo: string; pregunta: string }[]): Pick<RespuestasInforme, "respuestas" | "general"> | null {
  const c = leerComentarios(valor);
  const respuestas = categorias
    .map((cat) => ({ titulo: cat.titulo, pregunta: cat.pregunta, texto: (c.respuestas as Record<string, string | undefined>)[cat.id]?.trim() ?? "" }))
    .filter((r) => r.texto);
  const general = c.general?.trim() || null;
  return respuestas.length || general ? { respuestas, general } : null;
}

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
