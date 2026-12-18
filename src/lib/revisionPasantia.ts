// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19 y RF-20): revisión institucional del informe final de pasantía y versión
// del documento. Módulo puro: servidor y cliente.

export type EstadoRevisionPasantia = "pendiente" | "aprobada" | "rechazada";

/** Justificación del rechazo (RF-19, regla 3). */
export const MIN_JUSTIFICACION_PASANTIA = 20;
export const MAX_JUSTIFICACION_PASANTIA = 2000;
export const TAMANO_MAXIMO_DICTAMEN_PASANTIA = 5 * 1024 * 1024;
export const TIPOS_DICTAMEN_PASANTIA = ["application/pdf", "image/png", "image/jpeg"];

export interface DictamenPasantia {
  url: string;
  nombre: string;
  subidoEn: string;
  subidoPor: number;
}

export function leerDictamenPasantia(v: unknown): DictamenPasantia | null {
  const d = v as DictamenPasantia | null;
  return d && typeof d.url === "string" && typeof d.nombre === "string" ? d : null;
}

export const TEXTO_ESTADO_REVISION_PASANTIA: Record<EstadoRevisionPasantia, string> = {
  pendiente: "En revisión institucional",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
};

/**
 * RF-20: versión del documento generado. Cada revisión institucional es una versión (la primera es la 1); el documento
 * es «Definitiva» desde la finalización académica y «Borrador» antes.
 */
export interface VersionDocumento {
  numero: number;
  definitiva: boolean;
}

export function textoVersion(v: VersionDocumento): string {
  return `Versión ${v.numero} · ${v.definitiva ? "Definitiva" : "Borrador"}`;
}
