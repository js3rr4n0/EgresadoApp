// Comentarios del asesor sobre cualquier elemento que revisa (R1, specs/fichas/REVISION_ASESOR.md). Módulo puro.
// Generaliza el modelo de la revisión semanal de pasantía (comentariosRevision.ts): los apartados no son fijos, salen
// de lo que la ficha pide en cada registro, producto, informe o capítulo.
//   - un comentario por apartado y uno general;
//   - comentarios sobre frases (como en Word);
//   - casillas de la rúbrica (observaciones estándar de la ficha).

import type { ObservacionRubrica } from "./configRevision";

export const SECCION_GENERAL = "general";
export const MIN_CARACTERES_COMENTARIO = 5;
export const MAX_CARACTERES_FRAGMENTO = 500;

export interface MarcaRevision {
  id: string;
  seccion: string;
  fragmento: string;
  texto: string;
}

export interface ComentariosRevision {
  /** Comentario por apartado (id del apartado → texto); el general va en "general". */
  secciones: Record<string, string>;
  marcas: MarcaRevision[];
  /** Casillas de la rúbrica marcadas (ids de la ficha). */
  estandar: string[];
}

export const comentariosVacios = (): ComentariosRevision => ({ secciones: {}, marcas: [], estandar: [] });

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Lee lo guardado y descarta lo vacío o lo que ya no existe (apartados u observaciones que la ficha no tiene). */
export function leerComentariosRevision(v: unknown, opciones: { secciones?: string[]; observaciones?: string[] } = {}): ComentariosRevision {
  const r = comentariosVacios();
  if (!v || typeof v !== "object") return r;
  const c = v as Partial<ComentariosRevision>;
  const seccionValida = (id: string) => id === SECCION_GENERAL || !opciones.secciones || opciones.secciones.includes(id);
  for (const [id, t] of Object.entries(c.secciones ?? {})) {
    if (seccionValida(id) && texto(t)) r.secciones[id] = texto(t);
  }
  for (const [i, m] of (Array.isArray(c.marcas) ? c.marcas : []).entries()) {
    if (!m || !texto(m.fragmento) || !texto(m.texto) || !seccionValida(texto(m.seccion))) continue;
    r.marcas.push({ id: texto(m.id) || `m${i}`, seccion: texto(m.seccion), fragmento: texto(m.fragmento).slice(0, MAX_CARACTERES_FRAGMENTO), texto: texto(m.texto) });
  }
  const ids = opciones.observaciones;
  r.estandar = [...new Set((Array.isArray(c.estandar) ? c.estandar : []).map(texto).filter((id) => id && (!ids || ids.includes(id))))];
  return r;
}

export function contarComentariosRevision(c: ComentariosRevision): number {
  return Object.values(c.secciones).filter((t) => t.trim()).length + c.marcas.length + c.estandar.length;
}

/** Problemas antes de enviar: comentarios demasiado cortos. */
export function problemasComentarios(c: ComentariosRevision): string[] {
  const cortos = [...Object.values(c.secciones), ...c.marcas.map((m) => m.texto)].filter((t) => t.trim() && t.trim().length < MIN_CARACTERES_COMENTARIO);
  return cortos.length ? [`Hay ${cortos.length} comentario(s) de menos de ${MIN_CARACTERES_COMENTARIO} caracteres.`] : [];
}

/** Texto plano de todos los comentarios, para la notificación, la bitácora y las vistas de un solo texto. */
export function resumenComentariosRevision(c: ComentariosRevision, etiquetas: Record<string, string>, observaciones: ObservacionRubrica[]): string {
  const nombre = (id: string) => (id === SECCION_GENERAL ? "Comentario general" : etiquetas[id] ?? id);
  return [
    ...observaciones.filter((o) => c.estandar.includes(o.id)).map((o) => `${o.label}. ${o.detalle}`),
    ...Object.entries(c.secciones).filter(([, t]) => t.trim()).map(([id, t]) => `${nombre(id)}: ${t.trim()}`),
    ...c.marcas.map((m) => `${nombre(m.seccion)} — «${m.fragmento}»: ${m.texto}`),
  ].join("\n");
}
