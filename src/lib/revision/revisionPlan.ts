// Revisión del plan de trabajo y del protocolo (R6, specs/fichas/REVISION_ASESOR.md). Módulo puro.
// En lugar de un solo dictamen, el asesor comenta cada elemento del plan (objetivo, macroactividad, actividad,
// subactividad o elemento del proceso de investigación) y cada capítulo del protocolo, más un comentario general.
// Los comentarios usan el modelo común (lib/revision/comentarios.ts): la sección es el id del nodo o "cap:<id>".
// Se guarda también una huella de lo revisado para marcar qué cambió cuando el equipo reenvía.
import { leerComentariosRevision, type ComentariosRevision } from "./comentarios";
import type { NodoPlan } from "../fichas/planTrabajo";

export const AMBITO_PLAN = "plan";
export const CLAVE_PLAN = "plan";
export const seccionCapitulo = (espacioId: string) => `cap:${espacioId}`;

/** Huella corta de un texto (no criptográfica): basta para saber si cambió. */
export function huellaTexto(t: string): string {
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return `${t.length}:${(h >>> 0).toString(36)}`;
}

/** Lo que el asesor revisa de un nodo (sin sus hijos ni su código, que cambia al renumerar). */
export function huellaNodo(n: NodoPlan): string {
  const { hijos: _hijos, codigo: _codigo, ...resto } = n;
  void _hijos;
  void _codigo;
  return huellaTexto(JSON.stringify(resto));
}

export interface VersionPlan {
  nodos: Record<string, string>;
  capitulos: Record<string, string>;
}

export function versionPlan(arbol: NodoPlan, capitulos: Record<string, string>): VersionPlan {
  const nodos: Record<string, string> = {};
  const recorrer = (n: NodoPlan) => { nodos[n.id] = huellaNodo(n); n.hijos.forEach(recorrer); };
  recorrer(arbol);
  return { nodos, capitulos: Object.fromEntries(Object.entries(capitulos).map(([id, t]) => [id, huellaTexto(t ?? "")])) };
}

export function leerVersionPlan(v: unknown): VersionPlan | null {
  const x = (v && typeof v === "object" ? (v as { version?: unknown }).version : null) as Partial<VersionPlan> | null;
  if (!x || typeof x !== "object") return null;
  const mapa = (m: unknown) => (m && typeof m === "object" ? Object.fromEntries(Object.entries(m).filter(([, h]) => typeof h === "string")) as Record<string, string> : {});
  return { nodos: mapa(x.nodos), capitulos: mapa(x.capitulos) };
}

/** Comentarios guardados en el plan (sin la huella). */
export function leerRevisionPlan(v: unknown): ComentariosRevision | null {
  if (!v || typeof v !== "object") return null;
  const c = leerComentariosRevision(v);
  return Object.keys(c.secciones).length || c.marcas.length ? c : null;
}

/** Nodos nuevos o modificados desde la revisión anterior. */
export function nodosCambiados(version: VersionPlan | null, arbol: NodoPlan): Set<string> {
  const r = new Set<string>();
  if (!version) return r;
  const recorrer = (n: NodoPlan) => { if (version.nodos[n.id] !== huellaNodo(n)) r.add(n.id); n.hijos.forEach(recorrer); };
  recorrer(arbol);
  return r;
}

/** Capítulos del protocolo modificados desde la revisión anterior. */
export function capitulosCambiados(version: VersionPlan | null, capitulos: Record<string, string>): Set<string> {
  const r = new Set<string>();
  if (!version) return r;
  for (const [id, t] of Object.entries(capitulos)) if ((version.capitulos[id] ?? huellaTexto("")) !== huellaTexto(t ?? "")) r.add(id);
  return r;
}

/** Texto de cada capítulo del protocolo (con sus campos adicionales, que van en "<id>#extra"). */
export function textosCapitulos(ids: string[], respuestas: Record<string, string>): Record<string, string> {
  return Object.fromEntries(ids.map((id) => [id, `${respuestas[id] ?? ""}\n${respuestas[`${id}#extra`] ?? ""}`]));
}

const NOMBRE_NIVEL = ["", "Objetivo general", "Objetivo específico", "Macroactividad", "Actividad", "Subactividad"];

/** Nombre de cada sección comentable, para el resumen en texto. */
export function etiquetasPlan(arbol: NodoPlan, capitulos: { id: string; titulo: string }[]): Record<string, string> {
  const r: Record<string, string> = {};
  const recorrer = (n: NodoPlan) => {
    const t = n.titulo.trim();
    r[n.id] = `${NOMBRE_NIVEL[n.nivel]} ${n.codigo}${t ? ` (${t.length > 60 ? `${t.slice(0, 57)}…` : t})` : ""}`;
    n.hijos.forEach(recorrer);
  };
  recorrer(arbol);
  for (const c of capitulos) r[seccionCapitulo(c.id)] = `Protocolo, ${c.titulo}`;
  return r;
}

/** Secciones válidas: los nodos del árbol, los capítulos y el general. */
export function seccionesPlan(arbol: NodoPlan, capitulos: string[]): string[] {
  const r: string[] = [];
  const recorrer = (n: NodoPlan) => { r.push(n.id); n.hijos.forEach(recorrer); };
  recorrer(arbol);
  return [...r, ...capitulos.map(seccionCapitulo)];
}
