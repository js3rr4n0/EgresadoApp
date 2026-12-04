// Sistema de diseño (specs/SISTEMA_DISENO.md, SD1): tonos de estado y la regla «lo urgente sube por tiempo».
// Módulo puro: lo usan los componentes de src/components/ui y cualquier pantalla que decida un estado.

/** Cada tono tiene un solo significado. El granate de identidad no es un tono: nunca comunica un estado. */
export type Tono = "accion" | "atencion" | "urgente" | "espera" | "hecho" | "cerrado";

export const NOMBRE_TONO: Record<Tono, string> = {
  accion: "Te toca",
  atencion: "Por vencer",
  urgente: "Vencido",
  espera: "En espera",
  hecho: "Hecho",
  cerrado: "Fuera de proceso",
};

/**
 * Clases de Tailwind por tono: texto, fondo suave, borde y color sólido (franjas, puntos). La franja «urgente» late
 * (latido-franja en globals.css): es el único tono con movimiento.
 */
export const CLASES_TONO: Record<Tono, { texto: string; fondo: string; borde: string; solido: string; franja: string }> = {
  accion: { texto: "text-estado-accion", fondo: "bg-estado-accion-fondo", borde: "border-estado-accion-borde", solido: "bg-estado-accion-solido", franja: "border-l-estado-accion-solido" },
  atencion: { texto: "text-estado-atencion", fondo: "bg-estado-atencion-fondo", borde: "border-estado-atencion-borde", solido: "bg-estado-atencion-solido", franja: "border-l-estado-atencion-solido" },
  urgente: { texto: "text-estado-urgente", fondo: "bg-estado-urgente-fondo", borde: "border-estado-urgente-borde", solido: "bg-estado-urgente-solido", franja: "border-l-estado-urgente-solido latido-franja" },
  espera: { texto: "text-estado-espera", fondo: "bg-estado-espera-fondo", borde: "border-estado-espera-borde", solido: "bg-estado-espera-solido", franja: "border-l-estado-espera-solido" },
  hecho: { texto: "text-estado-hecho", fondo: "bg-estado-hecho-fondo", borde: "border-estado-hecho-borde", solido: "bg-estado-hecho-solido", franja: "border-l-estado-hecho-solido" },
  // SC2: «fuera de proceso». Oscuro neutro: grave, pero ya no se resuelve con prisa, por eso no late.
  cerrado: { texto: "text-estado-cerrado", fondo: "bg-estado-cerrado-fondo", borde: "border-estado-cerrado-borde", solido: "bg-estado-cerrado-solido", franja: "border-l-estado-cerrado-solido" },
};

/** Orden de importancia: para elegir el tono más fuerte de una tarjeta con varios estados. */
const PESO: Record<Tono, number> = { cerrado: 5, urgente: 4, atencion: 3, accion: 2, espera: 1, hecho: 0 };

export function tonoMasFuerte(tonos: Tono[]): Tono | null {
  return tonos.length ? tonos.reduce((a, b) => (PESO[b] > PESO[a] ? b : a)) : null;
}

/**
 * Algo que espera la revisión de alguien: «te toca» mientras quedan días del plazo, «por vencer» el último día y
 * «vencido» al pasarlo. Ejemplo con plazo de 3 días: 0–2 → accion, 3 → atencion, 4 o más → urgente.
 */
export function tonoPorEspera(diasEsperando: number, plazo: number): Tono {
  if (diasEsperando > plazo) return "urgente";
  if (diasEsperando >= plazo) return "atencion";
  return "accion";
}

/**
 * Un plazo que corre (por ejemplo, los 21 días): sin color mientras hay margen, «por vencer» cuando quedan pocos días y
 * «vencido» con retraso. null = neutro.
 */
export function tonoPorRestantes(restantes: number, retraso: number, umbral = 5): Tono | null {
  if (retraso > 0) return "urgente";
  if (restantes <= umbral) return "atencion";
  return null;
}
