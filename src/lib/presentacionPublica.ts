// CF4 (specs/CIERRE_PROCESO.md): registro de la presentación pública de proyecto e investigación. Lo llena el líder (o
// quien trabaja solo) cuando la presentación está programada; entra en los anexos del documento final. Se guarda en
// informes_finales_ficha.presentaciones.registro. Módulo puro: servidor y cliente.
import type { BloqueDocumento } from "@/lib/fichas/documentoInformeFinal";
import { textoCita } from "@/lib/presentaciones";

export interface ImagenRegistro {
  url: string;
  nombre: string;
}

export interface PreguntaRespuesta {
  pregunta: string;
  respuesta: string;
}

export interface RegistroPublica {
  fecha: string;
  hora: string;
  lugar: string;
  publico: string;
  descripcion: string;
  preguntas: PreguntaRespuesta[];
  fotos: ImagenRegistro[];
  asistencia: ImagenRegistro[];
  actualizadoEn: string | null;
  actualizadoPor: number | null;
  /** Enviada al asesor (CR4); mientras tanto se puede editar. El asesor la devuelve con observaciones o la aprueba. */
  enviadoEn: string | null;
  enviadoPor: number | null;
  /** CF5: observaciones de la coordinación al devolverla. */
  observacion: string | null;
}

export const FOTOS_MIN = 3;
export const FOTOS_MAX = 5;
export const ASISTENCIA_MAX = 3;
export const PREGUNTAS_MAX = 20;
export const DESCRIPCION_MIN = 80;
export const DESCRIPCION_MAX = 3000;
export const PUBLICO_MAX = 500;
export const TEXTO_PREGUNTA_MAX = 1000;
export const TAMANO_MAXIMO_IMAGEN = 5 * 1024 * 1024;
export const TIPOS_IMAGEN = ["image/png", "image/jpeg"];

export type ClaveImagenes = "fotos" | "asistencia";
export const MAX_IMAGENES: Record<ClaveImagenes, number> = { fotos: FOTOS_MAX, asistencia: ASISTENCIA_MAX };

export function registroVacio(cita?: { fecha: string; hora: string; lugar: string }): RegistroPublica {
  return {
    fecha: cita?.fecha ?? "", hora: cita?.hora ?? "", lugar: cita?.lugar ?? "", publico: "", descripcion: "", preguntas: [],
    fotos: [], asistencia: [], actualizadoEn: null, actualizadoPor: null, enviadoEn: null, enviadoPor: null, observacion: null,
  };
}

const texto = (v: unknown) => (typeof v === "string" ? v : "");
const imagenes = (v: unknown): ImagenRegistro[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x.url === "string").map((x) => ({ url: x.url, nombre: texto(x.nombre) })) : [];

export function leerRegistro(v: unknown): RegistroPublica | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return {
    fecha: texto(o.fecha), hora: texto(o.hora), lugar: texto(o.lugar), publico: texto(o.publico), descripcion: texto(o.descripcion),
    preguntas: Array.isArray(o.preguntas) ? o.preguntas.map((p) => ({ pregunta: texto(p?.pregunta), respuesta: texto(p?.respuesta) })) : [],
    fotos: imagenes(o.fotos), asistencia: imagenes(o.asistencia),
    actualizadoEn: texto(o.actualizadoEn) || null, actualizadoPor: typeof o.actualizadoPor === "number" ? o.actualizadoPor : null,
    enviadoEn: texto(o.enviadoEn) || null, enviadoPor: typeof o.enviadoPor === "number" ? o.enviadoPor : null,
    observacion: texto(o.observacion) || null,
  };
}

/** Los textos que se guardan desde el formulario. Devuelve el error o los textos limpios. */
export function limpiarTextos(d: { fecha: string; hora: string; lugar: string; publico: string; descripcion: string; preguntas: PreguntaRespuesta[] }):
  { ok: true; valor: Omit<typeof d, never> } | { ok: false; error: string } {
  if (d.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) return { ok: false, error: "La fecha no es válida." };
  if (d.hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) return { ok: false, error: "La hora no es válida." };
  if (d.lugar.length > 200) return { ok: false, error: "El lugar admite hasta 200 caracteres." };
  if (d.publico.length > PUBLICO_MAX) return { ok: false, error: `El público admite hasta ${PUBLICO_MAX} caracteres.` };
  if (d.descripcion.length > DESCRIPCION_MAX) return { ok: false, error: `La descripción admite hasta ${DESCRIPCION_MAX} caracteres.` };
  if (d.preguntas.length > PREGUNTAS_MAX) return { ok: false, error: `Se admiten hasta ${PREGUNTAS_MAX} preguntas.` };
  if (d.preguntas.some((p) => p.pregunta.length > TEXTO_PREGUNTA_MAX || p.respuesta.length > TEXTO_PREGUNTA_MAX)) {
    return { ok: false, error: `Cada pregunta y respuesta admite hasta ${TEXTO_PREGUNTA_MAX} caracteres.` };
  }
  return {
    ok: true,
    valor: {
      fecha: d.fecha, hora: d.hora, lugar: d.lugar.trim(), publico: d.publico.trim(), descripcion: d.descripcion.trim(),
      // Las filas vacías no se guardan
      preguntas: d.preguntas.map((p) => ({ pregunta: p.pregunta.trim(), respuesta: p.respuesta.trim() })).filter((p) => p.pregunta || p.respuesta),
    },
  };
}

/** Lo que falta para enviar el registro. `hoy`: la presentación ya debe haber ocurrido. */
export function faltantesRegistro(r: RegistroPublica, hoy: string): string[] {
  const f: string[] = [];
  if (!r.fecha || !r.hora || !r.lugar.trim()) f.push("La fecha, la hora y el lugar");
  else if (r.fecha > hoy) f.push("Que la presentación ya haya ocurrido (la fecha es posterior a hoy)");
  if (!r.publico.trim()) f.push("El público");
  if (r.descripcion.trim().length < DESCRIPCION_MIN) f.push(`La descripción de la presentación (al menos ${DESCRIPCION_MIN} caracteres)`);
  if (r.fotos.length < FOTOS_MIN) f.push(`Entre ${FOTOS_MIN} y ${FOTOS_MAX} fotografías (lleva ${r.fotos.length})`);
  if (r.preguntas.length === 0) f.push("Al menos una pregunta del público con su respuesta");
  else if (r.preguntas.some((p) => !p.pregunta || !p.respuesta)) f.push("La respuesta de cada pregunta (o la pregunta de cada respuesta)");
  if (r.asistencia.length === 0) f.push("La foto de la lista de asistencia");
  return f;
}

/** Bloques del anexo «Presentación pública» del documento final (los datos y la tabla de preguntas). */
export function bloquesRegistro(r: RegistroPublica): BloqueDocumento[] {
  const bloques: BloqueDocumento[] = [];
  if (r.fecha && r.hora && r.lugar) bloques.push({ tipo: "parrafos", parrafos: [`Fecha, hora y lugar: ${textoCita(r)}.`] });
  if (r.publico) bloques.push({ tipo: "parrafos", parrafos: [`Público: ${r.publico}`] });
  if (r.descripcion) bloques.push({ tipo: "subtitulo", texto: "Descripción de la presentación" }, { tipo: "parrafos", parrafos: r.descripcion.split(/\n+/).filter(Boolean) });
  if (r.preguntas.length) {
    bloques.push({ tipo: "subtitulo", texto: "Preguntas y respuestas" });
    bloques.push({ tipo: "tabla", columnas: ["N.º", "Pregunta del público", "Respuesta"], filas: r.preguntas.map((p, i) => [String(i + 1), p.pregunta, p.respuesta]) });
  }
  return bloques;
}
