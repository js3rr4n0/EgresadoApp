// Revisión de la propuesta con fichas (R7, specs/fichas/REVISION_ASESOR.md). Módulo puro.
// El asesor comenta cada paso de la propuesta (los espacios de la etapa «Propuesta» de la ficha) más un comentario
// general. Se guarda la huella de cada paso para marcar lo que cambió cuando el equipo reenvía.
import { leerComentariosRevision, type ComentariosRevision } from "./comentarios";
import { huellaTexto } from "./revisionPlan";
import type { Espacio } from "../fichas/tipos";

export const AMBITO_PROPUESTA = "propuesta";
export const CLAVE_PROPUESTA = "propuesta";

export interface DatosPasos {
  detalles: {
    descripcionProblema?: string | null;
    justificacion?: string | null;
    alcance?: string | null;
    objetivoGeneral?: string | null;
    objetivosEspecificos?: unknown;
    actorPatrocinador?: string | null;
    actorBeneficiario?: string | null;
    actorEjecutor?: string | null;
    actorFinancista?: string | null;
  } | null;
  respuestas: Record<string, string>;
}

export interface ContenidoPaso {
  /** Lo que el asesor puede leer en la pantalla de revisión (null: se ve en el documento). */
  texto: string | null;
  /** Lo que se compara para saber si el paso cambió (null: no se compara). */
  huella: string | null;
}

const ORIGEN_DETALLE: Record<string, "descripcionProblema" | "justificacion" | "alcance"> = {
  "detalles_proyecto.descripcion_problema": "descripcionProblema",
  "detalles_proyecto.justificacion": "justificacion",
  "detalles_proyecto.alcance": "alcance",
};

function textoObjetivos(d: DatosPasos["detalles"]): string {
  const lista = (Array.isArray(d?.objetivosEspecificos) ? d.objetivosEspecificos : []) as { titulo?: string; descripcion?: string }[];
  return [
    `Objetivo general: ${d?.objetivoGeneral?.trim() || "(sin redactar)"}`,
    ...lista.map((o, i) => `${i + 1}. ${String(o?.titulo ?? "").trim()}${o?.descripcion?.trim() && o.descripcion.trim() !== o.titulo?.trim() ? ` — ${o.descripcion.trim()}` : ""}`),
  ].join("\n");
}

/** Contenido de un paso de la propuesta, para leerlo y para su huella. */
export function contenidoPaso(e: Espacio, d: DatosPasos): ContenidoPaso {
  const extra = d.respuestas[`${e.id}#extra`] ?? "";
  const con = (texto: string | null, base: string) => ({ texto, huella: huellaTexto(`${base}\n${extra}`) });
  if (e.elemento === "texto") {
    const campo = e.origenFase1 ? ORIGEN_DETALLE[e.origenFase1] : undefined;
    if (e.origenFase1 && !campo) return { texto: null, huella: null };
    const t = (campo ? d.detalles?.[campo] : d.respuestas[e.id]) ?? "";
    return con(t.trim() || null, t);
  }
  if (e.elemento === "objetivos") { const t = textoObjetivos(d.detalles); return con(t, t); }
  if (e.elemento === "actores") {
    const a = d.detalles;
    const t = [["Patrocinador", a?.actorPatrocinador], ["Beneficiario", a?.actorBeneficiario], ["Ejecutor", a?.actorEjecutor], ["Financista", a?.actorFinancista]]
      .filter(([, v]) => v?.trim()).map(([k, v]) => `${k}: ${v!.trim()}`).join("\n");
    return con(t || null, t);
  }
  if (["imagen", "archivo", "enlace", "lista", "propio"].includes(e.elemento)) return con(null, d.respuestas[e.id] ?? "");
  return { texto: null, huella: null };
}

export interface VersionPropuesta { pasos: Record<string, string> }

export function versionPropuesta(espacios: Espacio[], d: DatosPasos): VersionPropuesta {
  const pasos: Record<string, string> = {};
  for (const e of espacios) { const h = contenidoPaso(e, d).huella; if (h) pasos[e.id] = h; }
  return { pasos };
}

export function leerVersionPropuesta(v: unknown): VersionPropuesta | null {
  const x = v && typeof v === "object" ? (v as { version?: { pasos?: unknown } }).version : null;
  if (!x || typeof x !== "object" || !x.pasos || typeof x.pasos !== "object") return null;
  return { pasos: Object.fromEntries(Object.entries(x.pasos).filter(([, h]) => typeof h === "string")) as Record<string, string> };
}

/** Comentarios guardados en la propuesta (sin la huella); null si no hay. */
export function leerRevisionPropuesta(v: unknown): ComentariosRevision | null {
  if (!v || typeof v !== "object") return null;
  const c = leerComentariosRevision(v);
  return Object.keys(c.secciones).length ? c : null;
}

/** Pasos que cambiaron desde la revisión anterior (solo los que se pueden comparar). */
export function pasosCambiados(version: VersionPropuesta | null, espacios: Espacio[], d: DatosPasos): Set<string> {
  const r = new Set<string>();
  if (!version) return r;
  for (const e of espacios) {
    const h = contenidoPaso(e, d).huella;
    if (h && version.pasos[e.id] !== undefined && version.pasos[e.id] !== h) r.add(e.id);
  }
  return r;
}

/** Pasos con comentario del asesor (sin el general). */
export function pasosComentados(c: ComentariosRevision | null): string[] {
  return c ? Object.keys(c.secciones).filter((k) => k !== "general" && c.secciones[k].trim()) : [];
}
