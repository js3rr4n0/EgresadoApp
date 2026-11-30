// Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2): reglas puras del semáforo de cada proceso y
// de a quién le toca moverlo. Sirve en cliente y servidor.

import { esHojaPlan, aplanar, periodosPlanificados, type NodoPlan } from "@/lib/fichas/planTrabajo";
import type { EtapaProceso, RequisitoProceso } from "@/lib/procesosAsesor";

export type Semaforo = "atrasado" | "riesgo" | "a_tiempo";

export const NOMBRE_SEMAFORO: Record<Semaforo, string> = {
  atrasado: "Atrasado",
  riesgo: "En riesgo",
  a_tiempo: "A tiempo",
};

/** Orden de la lista: atrasados primero. */
export const PESO_SEMAFORO: Record<Semaforo, number> = { atrasado: 0, riesgo: 1, a_tiempo: 2 };

export type Responsable = "egresado" | "asesor" | "coordinacion";

export const NOMBRE_RESPONSABLE: Record<Responsable, string> = {
  egresado: "Egresado o equipo",
  asesor: "Asesor",
  coordinacion: "Coordinación",
};

/** Algo que alguien tiene que hacer para que el proceso avance. */
export interface Turno {
  quien: Responsable;
  texto: string;
  /** Días que lleva esperando, si se sabe. */
  dias?: number;
}

/** Días desde la presentación en que un proceso antes de la ejecución pasa a «en riesgo» (respuesta 1, por analogía). */
export const DIA_RIESGO_PREEJECUCION = 15;
/** Días antes del cierre de un período en que una actividad sin terminar pasa a «en riesgo» (respuesta 1). */
export const DIAS_RIESGO_CRONOGRAMA = 7;

// ───────────── Antes de la ejecución ─────────────

export function semaforoAntes(
  etapa: EtapaProceso,
  dias: { transcurridos: number; restantes: number; retraso: number } | null,
  requisitos: RequisitoProceso[],
): { semaforo: Semaforo; motivo: string; turnos: Turno[] } {
  const turnos: Turno[] = [];
  if (etapa === "revision") turnos.push({ quien: "asesor", texto: "Revisar la propuesta: aprobarla o pedir ajustes." });
  else if (etapa === "ajustes") turnos.push({ quien: "egresado", texto: "Corregir la propuesta con las observaciones del asesor." });
  else {
    const faltan = requisitos.filter((r) => r.estado === null);
    for (const r of faltan) turnos.push({ quien: r.responsable === "asesor" ? "asesor" : "egresado", texto: `${r.nombre}: ${r.accion}` });
    if (!faltan.length) turnos.push({ quien: "coordinacion", texto: "Requisitos completos: dar inicio a la ejecución." });
  }
  if (!dias) return { semaforo: "a_tiempo", motivo: "Sin fecha de presentación", turnos };
  if (dias.retraso > 0) {
    return { semaforo: "atrasado", motivo: `Pasa de los 21 días por ${dias.retraso} día${dias.retraso === 1 ? "" : "s"}`, turnos };
  }
  if (dias.transcurridos >= DIA_RIESGO_PREEJECUCION) {
    return { semaforo: "riesgo", motivo: `Faltan ${dias.restantes} día${dias.restantes === 1 ? "" : "s"} para los 21`, turnos };
  }
  return { semaforo: "a_tiempo", motivo: `Día ${dias.transcurridos} de 21`, turnos };
}

// ───────────── Cronograma de proyecto e investigación ─────────────

export interface RegistroCronograma {
  nodoId: string;
  periodo: number;
  avance: number | null;
  estado: string;
}

export interface ActividadVencida {
  codigo: string;
  titulo: string;
  /** Último período en que estaba planificada. */
  periodo: number;
}

/**
 * Una actividad está terminada, del lado del equipo, si su último registro enviado (o aprobado) llega al 100 % o, si la
 * ficha no pide avance, si hay registro en su último período planificado. Un registro enviado y sin revisar ya no es
 * atraso del equipo: queda como pendiente del asesor.
 */
function terminada(n: NodoPlan, ultimoPeriodo: number, registros: RegistroCronograma[]): boolean {
  const regs = registros
    .filter((r) => r.nodoId === n.id && (r.estado === "enviado" || r.estado === "aprobado"))
    .sort((a, b) => b.periodo - a.periodo);
  const u = regs[0];
  if (!u) return false;
  return u.avance === null ? u.periodo >= ultimoPeriodo : u.avance >= 100;
}

/**
 * Respuesta 1: «atrasado» si hay actividades cuyo último período planificado ya cerró y no están terminadas; «en riesgo»
 * si alguna termina su último período dentro de los próximos 7 días y todavía no lo está.
 */
export function vencimientosCronograma(entrada: {
  arbol: NodoPlan;
  columnas: { periodo: number }[];
  registros: RegistroCronograma[];
  periodoActual: number;
  /** Días que faltan para que cierre el período actual (null si no hay fechas). */
  diasParaCierre: number | null;
}): { vencidas: ActividadVencida[]; porVencer: ActividadVencida[] } {
  const vencidas: ActividadVencida[] = [];
  const porVencer: ActividadVencida[] = [];
  for (const n of aplanar(entrada.arbol)) {
    if (!esHojaPlan(n)) continue;
    const planes = periodosPlanificados(n, entrada.columnas);
    if (!planes.length) continue;
    const ultimo = planes[planes.length - 1];
    if (ultimo > entrada.periodoActual) continue;
    if (terminada(n, ultimo, entrada.registros)) continue;
    const act = { codigo: n.codigo, titulo: n.titulo || "Sin título", periodo: ultimo };
    if (ultimo < entrada.periodoActual) vencidas.push(act);
    else if (entrada.diasParaCierre !== null && entrada.diasParaCierre <= DIAS_RIESGO_CRONOGRAMA) porVencer.push(act);
  }
  return { vencidas, porVencer };
}

// ───────────── En ejecución ─────────────

export interface DatosEjecucionSeguimiento {
  /** Entregas que esperan al asesor: cuántas y la más antigua. */
  pendientesAsesor: number;
  masAntiguaAsesor: number;
  /** Lo que el equipo debía entregar y no entregó. */
  atrasos: string[];
  /** Lo que vence pronto. */
  porVencer: string[];
}

export function semaforoEjecucion(d: DatosEjecucionSeguimiento, diasPlazo: number): { semaforo: Semaforo; motivo: string; turnos: Turno[] } {
  const turnos: Turno[] = [];
  if (d.pendientesAsesor > 0) {
    turnos.push({
      quien: "asesor",
      texto: `${d.pendientesAsesor} entrega${d.pendientesAsesor === 1 ? "" : "s"} por revisar`,
      dias: d.masAntiguaAsesor,
    });
  }
  for (const a of d.atrasos) turnos.push({ quien: "egresado", texto: a });
  for (const a of d.porVencer) turnos.push({ quien: "egresado", texto: a });

  if (d.atrasos.length) return { semaforo: "atrasado", motivo: d.atrasos[0], turnos };
  if (d.porVencer.length) return { semaforo: "riesgo", motivo: d.porVencer[0], turnos };
  if (d.pendientesAsesor > 0 && d.masAntiguaAsesor > diasPlazo) {
    return { semaforo: "riesgo", motivo: `El asesor tiene entregas esperando ${d.masAntiguaAsesor} días`, turnos };
  }
  return { semaforo: "a_tiempo", motivo: d.pendientesAsesor ? "Entregas en revisión dentro del plazo" : "Al día", turnos };
}

// ───────────── Recordatorios (G5) ─────────────

const NOMBRE_MOD: Record<string, string> = { pasantia: "pasantía", proyecto: "proyecto", investigacion: "investigación" };

/** Texto sugerido del recordatorio, con lo que le toca a cada uno. Se puede editar antes de enviar. */
export function textoRecordatorio(
  p: { tipo: string; numero: number; egresados: string[]; turnos: Turno[] },
  destinatario: "egresado" | "asesor",
  diasPlazo: number,
): string {
  const proceso = `${NOMBRE_MOD[p.tipo] ?? p.tipo} N.º ${p.numero}`;
  const suyos = p.turnos.filter((t) => t.quien === destinatario);
  const lista = suyos.map((t) => `- ${t.texto}${t.dias !== undefined ? ` (la más antigua, hace ${t.dias} día${t.dias === 1 ? "" : "s"})` : ""}`).join("\n");
  if (destinatario === "asesor") {
    return [
      `Hola. En el proceso de ${p.egresados.join(", ")} (${proceso}) hay pendientes que dependen de ti:`,
      lista || "- Revisa el avance del proceso.",
      `Por favor, atiéndelos lo antes posible; el plazo recomendado de revisión es de ${diasPlazo} días.`,
    ].join("\n");
  }
  return [
    `Hola. Tu proceso (${proceso}) tiene pendientes:`,
    lista || "- Revisa el avance de tu proceso.",
    "Por favor, ponte al día. Si tienes algún inconveniente, coméntalo con tu asesor.",
  ].join("\n");
}

/** Texto corto de una lista de actividades: «2 actividades vencidas (1.1.1, 1.2.1)». */
export function textoActividades(lista: ActividadVencida[], singular: string, plural: string): string | null {
  if (!lista.length) return null;
  const codigos = lista.slice(0, 3).map((a) => a.codigo).join(", ");
  return `${lista.length} actividad${lista.length === 1 ? ` ${singular}` : `es ${plural}`} (${codigos}${lista.length > 3 ? "…" : ""})`;
}
