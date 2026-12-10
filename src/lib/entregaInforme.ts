// Fecha de entrega del informe de cada período (decisión del 10-dic-2026). Módulo puro: servidor y cliente.
//
// El informe solo se puede enviar cuando el asesor aprobó todas las actividades del período, y la última termina el
// último día del período: si la entrega venciera ese mismo día, casi nunca se podría cumplir. Por eso hay un margen
// después del cierre: los 3 días que tiene el asesor para revisar más 2 para enviar. Vale para las tres modalidades.
// El límite de la cohorte sigue siendo el máximo: el margen nunca lo pasa.

/** Días después del último día del período en que el informe todavía cuenta como entregado a tiempo. */
export const MARGEN_ENTREGA_INFORME = 5;

const sumarDias = (iso: string, dias: number) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/** Fecha de entrega (AAAA-MM-DD): fin del período más el margen, sin pasar el límite de la cohorte si se conoce. */
export function fechaEntregaInforme(finPeriodo: string, limiteCohorte?: string | null): string {
  const conMargen = sumarDias(finPeriodo, MARGEN_ENTREGA_INFORME);
  const limite = limiteCohorte ? String(limiteCohorte).slice(0, 10) : null;
  return limite && limite < conMargen ? (limite < finPeriodo.slice(0, 10) ? finPeriodo.slice(0, 10) : limite) : conMargen;
}

/** Texto de la regla, para las pantallas. */
export const TEXTO_ENTREGA_INFORME = `La fecha de entrega es ${MARGEN_ENTREGA_INFORME} días después del cierre del período, para que el asesor alcance a aprobar las últimas actividades: hasta ese día cuenta como entregado a tiempo.`;
