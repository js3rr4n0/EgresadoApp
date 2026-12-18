// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): textos y reglas de la preaprobación institucional. Módulo puro.
export type EstadoPreaprobacion = "pendiente" | "consejo" | "aprobada" | "rechazada";
export type DecisionPreaprobacion = "aprobada" | "rechazada" | "consejo";

export const MIN_JUSTIFICACION_PREAPROBACION = 20;
export const MAX_TEXTO_PREAPROBACION = 2000;

export const TEXTO_ESTADO_PREAPROBACION: Record<EstadoPreaprobacion, string> = {
  pendiente: "Pendiente de preaprobación",
  consejo: "Remitida al Consejo Directivo",
  aprobada: "Preaprobada",
  rechazada: "Rechazada",
};

/** Lo que espera una acción del Decano: decidir (pendiente) o registrar la resolución del Consejo (consejo). */
export function accionPreaprobacion(estado: EstadoPreaprobacion): string | null {
  if (estado === "pendiente") return "Preaprobar, rechazar o remitir al Consejo";
  if (estado === "consejo") return "Registrar la resolución del Consejo";
  return null;
}

/** Valida el texto según la decisión: rechazar exige justificación; remitir, una nota; aprobar, nada. */
export function validarTextoPreaprobacion(decision: DecisionPreaprobacion, texto: string): string | null {
  const t = texto.trim();
  if (t.length > MAX_TEXTO_PREAPROBACION) return `El texto admite hasta ${MAX_TEXTO_PREAPROBACION} caracteres.`;
  if (decision === "rechazada" && t.length < MIN_JUSTIFICACION_PREAPROBACION)
    return `Explique por qué la rechaza (al menos ${MIN_JUSTIFICACION_PREAPROBACION} caracteres).`;
  if (decision === "consejo" && t.length < MIN_JUSTIFICACION_PREAPROBACION)
    return `Anote qué se remite al Consejo Directivo (al menos ${MIN_JUSTIFICACION_PREAPROBACION} caracteres).`;
  return null;
}

/** ¿Puede la administración asignar la propuesta? Solo sin preaprobación pendiente: la última debe estar aprobada. */
export function bloqueaAsignacion(estado: EstadoPreaprobacion | null): boolean {
  return estado !== null && estado !== "aprobada";
}
