// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): presentación de revisión de proyecto e investigación. Cuando el asesor
// aprueba el informe final se crea un intento «solicitada» que llega a la bandeja del Decano; el Decano programa la
// convocatoria y cada participante la acepta o la rechaza. Con todas aceptadas queda «confirmada». Si alguien rechaza,
// el Decano la reprograma: la convocatoria anterior queda en el historial. Módulo puro: servidor y cliente.
import { MAX_LUGAR, textoCita } from "@/lib/presentaciones";

export type EstadoIntento = "solicitada" | "programada" | "confirmada" | "realizada" | "aprobada" | "rechazada" | "cancelada";
export type Papel = "decano" | "administrador" | "coordinador" | "asesor" | "egresado";
export type Respuesta = "pendiente" | "aceptada" | "rechazada";
export type Modalidad = "presencial" | "virtual";

export const NOMBRE_PAPEL: Record<Papel, string> = {
  decano: "Decano",
  administrador: "Administración",
  coordinador: "Coordinación",
  asesor: "Asesor",
  egresado: "Egresado",
};

export const NOMBRE_ESTADO_INTENTO: Record<EstadoIntento, string> = {
  solicitada: "Pendiente de programación",
  programada: "Convocatoria enviada",
  confirmada: "Convocatoria confirmada",
  realizada: "Pendiente de autorización",
  aprobada: "Revisión aprobada",
  rechazada: "Revisión rechazada",
  cancelada: "Cancelada",
};

export const MAX_OBSERVACIONES = 1000;
export const MIN_MOTIVO_RECHAZO = 10;
export const MIN_NOTA_CONFIRMACION = 15;

// CR3: evidencias del asesor (respuesta 12: al menos 1 imagen, sin plazo nuevo) y resolución.
export const EVIDENCIAS_MIN = 1;
export const EVIDENCIAS_MAX = 5;
export const TAMANO_MAXIMO_EVIDENCIA = 5 * 1024 * 1024;
export const TIPOS_EVIDENCIA = ["image/png", "image/jpeg"];
/** Las acciones del servidor reciben hasta 15 MB (next.config.ts): las imágenes juntas no pasan de 14 MB. */
export const TAMANO_MAXIMO_TOTAL_EVIDENCIAS = 14 * 1024 * 1024;
export const MIN_JUSTIFICACION = 20;

/**
 * Valida las evidencias que envía el asesor. `hoy` y `desde` (el día en que se solicitó el intento) en YYYY-MM-DD.
 * Devuelve el error o null.
 */
export function validarEvidencias(d: { realizadaEl: string; imagenes: number; observaciones: string }, hoy: string, desde: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.realizadaEl) || Number.isNaN(Date.parse(`${d.realizadaEl}T00:00:00Z`))) return "Indique la fecha en que se realizó la presentación.";
  if (d.realizadaEl > hoy) return "La fecha de realización no puede ser posterior a hoy.";
  if (d.realizadaEl < desde) return "La fecha de realización no puede ser anterior a la solicitud de la presentación.";
  if (d.imagenes < EVIDENCIAS_MIN) return "Agregue al menos una foto o captura de la presentación.";
  if (d.imagenes > EVIDENCIAS_MAX) return `Se admiten hasta ${EVIDENCIAS_MAX} imágenes.`;
  if (d.observaciones.length > MAX_OBSERVACIONES) return `Las observaciones admiten hasta ${MAX_OBSERVACIONES} caracteres.`;
  return null;
}

export interface DatosConvocatoria {
  fecha: string;
  hora: string;
  modalidad: Modalidad;
  lugar: string;
  observaciones: string;
}

/** Valida la convocatoria que programa el Decano. `hoy`: YYYY-MM-DD en El Salvador. Devuelve el error o null. */
export function validarConvocatoria(d: DatosConvocatoria, hoy: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) || Number.isNaN(Date.parse(`${d.fecha}T00:00:00Z`))) return "Indique la fecha.";
  if (d.fecha < hoy) return "La fecha no puede ser anterior a hoy.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) return "Indique la hora de inicio.";
  if (d.modalidad !== "presencial" && d.modalidad !== "virtual") return "Elija la modalidad.";
  const lugar = d.lugar.trim();
  if (!lugar) return d.modalidad === "virtual" ? "Indique el enlace o la plataforma de la reunión." : "Indique el lugar.";
  if (lugar.length > MAX_LUGAR) return `El lugar admite hasta ${MAX_LUGAR} caracteres.`;
  if (d.observaciones.length > MAX_OBSERVACIONES) return `Las observaciones admiten hasta ${MAX_OBSERVACIONES} caracteres.`;
  return null;
}

export interface ResumenRespuestas {
  total: number;
  aceptadas: number;
  rechazadas: number;
  pendientes: number;
}

export function resumirRespuestas(rs: { respuesta: string }[]): ResumenRespuestas {
  const cuenta = (r: Respuesta) => rs.filter((x) => x.respuesta === r).length;
  return { total: rs.length, aceptadas: cuenta("aceptada"), rechazadas: cuenta("rechazada"), pendientes: cuenta("pendiente") };
}

/** Todos aceptaron: la convocatoria queda confirmada. */
export const todosAceptaron = (r: ResumenRespuestas) => r.total > 0 && r.aceptadas === r.total;

/** Lo que le toca al Decano con el intento, para su bandeja. null: nada (le toca a otro o ya pasó la etapa). */
export function accionDecano(estado: EstadoIntento, r: ResumenRespuestas | null): string | null {
  if (estado === "solicitada") return "Programar la presentación";
  if (estado === "programada" && r && r.rechazadas > 0) return "Reprogramar: alguien rechazó";
  if (estado === "realizada") return "Aprobar o rechazar la revisión";
  return null;
}

/** Texto del estado para cualquier pantalla, con el detalle de las respuestas cuando hay convocatoria. */
export function textoEstado(estado: EstadoIntento, r: ResumenRespuestas | null): string {
  if (estado === "programada" && r) {
    if (r.rechazadas > 0) return `Convocatoria rechazada por ${r.rechazadas} de ${r.total}`;
    return `Convocatoria enviada: ${r.aceptadas} de ${r.total} aceptaron`;
  }
  return NOMBRE_ESTADO_INTENTO[estado];
}

/** «Auditorio 2» (presencial) o «reunión virtual (enlace de Teams)». Va después de «en». */
export const textoLugar = (modalidad: string, lugar: string) => (modalidad === "virtual" ? `reunión virtual (${lugar})` : lugar);

/** «15 de diciembre de 2026, 9:30 a. m., en Auditorio 2». */
export const textoConvocatoria = (c: { fecha: string; hora: string; modalidad: string; lugar: string }) =>
  textoCita({ fecha: c.fecha, hora: c.hora, lugar: textoLugar(c.modalidad, c.lugar) });
