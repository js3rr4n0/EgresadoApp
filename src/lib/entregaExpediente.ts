// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md): entrega del expediente físico a Asistencia Académica. Módulo puro: servidor y
// cliente.

/** «Próximos a vencer»: la fecha límite llega dentro de estos días (RF-17). */
export const DIAS_PROXIMO_A_VENCER = 15;
export const MAX_ENTREGADO_POR = 200;
export const MAX_OBSERVACIONES_ENTREGA = 1000;

export type SituacionEntrega = "entregado" | "pendiente" | "proximo" | "vencido" | "sin_fecha";

/** Días entre dos fechas YYYY-MM-DD (b − a). */
function dias(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** Situación de un expediente según la entrega y la fecha límite (fin del período administrativo de la cohorte). */
export function situacionEntrega(entregado: boolean, fechaLimite: string | null, hoy: string): { situacion: SituacionEntrega; dias: number | null } {
  if (entregado) return { situacion: "entregado", dias: null };
  if (!fechaLimite) return { situacion: "sin_fecha", dias: null };
  const d = dias(hoy, fechaLimite);
  if (d < 0) return { situacion: "vencido", dias: -d };
  if (d <= DIAS_PROXIMO_A_VENCER) return { situacion: "proximo", dias: d };
  return { situacion: "pendiente", dias: d };
}

/** Número de constancia: «CR-2026-0007». */
export function numeroConstancia(anio: number, correlativo: number): string {
  return `CR-${anio}-${String(correlativo).padStart(4, "0")}`;
}

/** Copia de lo entregado que se guarda con la entrega (RN-11). */
export interface DatosEntrega {
  egresados: { id: number; nombre: string; carnet: string | null }[];
  titulo: string;
  modalidad: string;
  carrera: string | null;
  facultad: string | null;
  cohorte: string | null;
  finalizacionAcademica: string | null;
}

export function leerDatosEntrega(v: unknown): DatosEntrega | null {
  const d = v as DatosEntrega | null;
  return d && Array.isArray(d.egresados) && typeof d.titulo === "string" ? d : null;
}

/** Porcentaje entero de entregados (0 si no hay finalizados). */
export const porcentaje = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);
