// CF3 (specs/CIERRE_PROCESO.md): agenda de presentaciones de proyecto e investigación, después de que el asesor aprueba el
// informe final. El coordinador fija la presentación de revisión; el asesor sube el dictamen de finalización y programa
// la presentación pública. Se guarda en informes_finales_ficha.presentaciones. Módulo puro: servidor y cliente.

export interface CitaPresentacion {
  /** YYYY-MM-DD */
  fecha: string;
  /** HH:MM, 24 horas */
  hora: string;
  lugar: string;
  fijadaEn: string;
  fijadaPor: number;
  /** CR4 (RF-06): a quién va dirigida la presentación pública. */
  publico?: string;
}

export interface DictamenFinalizacion {
  url: string;
  nombre: string;
  subidoEn: string;
  subidoPor: number;
}

export interface Presentaciones {
  revision?: CitaPresentacion;
  dictamen?: DictamenFinalizacion;
  publica?: CitaPresentacion;
  /** CF4: registro de la presentación pública (lib/presentacionPublica.ts). Se lee con leerRegistro. */
  registro?: unknown;
}

export const TAMANO_MAXIMO_DICTAMEN = 5 * 1024 * 1024;
export const TIPOS_DICTAMEN = ["application/pdf", "image/png", "image/jpeg"];
export const MAX_LUGAR = 200;
/** CR4: público objetivo de la presentación pública. */
export const MIN_PUBLICO_OBJETIVO = 5;
export const MAX_PUBLICO_OBJETIVO = 300;

function esCita(v: unknown): v is CitaPresentacion {
  const c = v as CitaPresentacion;
  return !!c && typeof c.fecha === "string" && typeof c.hora === "string" && typeof c.lugar === "string";
}

export function leerPresentaciones(v: unknown): Presentaciones {
  if (!v || typeof v !== "object") return {};
  const o = v as Record<string, unknown>;
  const d = o.dictamen as DictamenFinalizacion | undefined;
  return {
    ...(esCita(o.revision) ? { revision: o.revision } : {}),
    ...(d && typeof d.url === "string" ? { dictamen: d } : {}),
    ...(esCita(o.publica) ? { publica: o.publica } : {}),
    ...(o.registro && typeof o.registro === "object" ? { registro: o.registro } : {}),
  };
}

/** Valida fecha, hora y lugar de una cita. `desde`: la fecha mínima (YYYY-MM-DD). Devuelve el error o null. */
export function validarCita(c: { fecha: string; hora: string; lugar: string }, desde: string, nombreDesde = "hoy"): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha) || Number.isNaN(Date.parse(`${c.fecha}T00:00:00Z`))) return "Indique la fecha.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.hora)) return "Indique la hora.";
  const lugar = c.lugar.trim();
  if (!lugar) return "Indique el lugar.";
  if (lugar.length > MAX_LUGAR) return `El lugar admite hasta ${MAX_LUGAR} caracteres.`;
  if (c.fecha < desde) return `La fecha no puede ser anterior a ${nombreDesde}.`;
  return null;
}

/** Qué sigue en la agenda, para mostrarlo a cada parte. */
export type PasoPresentaciones = "sin_aprobar" | "revision" | "asesor" | "publica_programada";

export function pasoPresentaciones(aprobado: boolean, p: Presentaciones): PasoPresentaciones {
  if (!aprobado) return "sin_aprobar";
  if (!p.revision) return "revision";
  if (!p.dictamen || !p.publica) return "asesor";
  return "publica_programada";
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** «15 de diciembre de 2026, 9:30 a. m., en el Auditorio 2». */
export function textoCita(c: Pick<CitaPresentacion, "fecha" | "hora" | "lugar">): string {
  const [a, m, d] = c.fecha.split("-").map(Number);
  const [h, min] = c.hora.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d} de ${MESES[m - 1]} de ${a}, ${h12}:${String(min).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}, en ${c.lugar}`;
}
