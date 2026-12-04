// Revisión del cronograma de pasantía (notas del 3-dic-2026, llevadas a pasantía el 4-dic): el asesor comenta cada
// actividad por su código (período.semana.número) y el egresado ve marcadas las que debe ajustar. Los comentarios se
// guardan en propuestas.comentarios_revision con la huella de cada actividad, para marcar las que cambiaron al volver.
// Lógica pura: la usan las acciones, las pantallas y las pruebas.
import { huellaTexto } from "./revisionPlan";
import { leerComentariosRevision, SECCION_GENERAL, type ComentariosRevision } from "./comentarios";

export const AMBITO_CRONOGRAMA = "cronograma";
export const CLAVE_CRONOGRAMA = "cronograma";
const PREFIJO = "act:";

export interface ActividadCronograma {
  periodo: number;
  semana: number;
  numero: number;
  titulo?: string | null;
  descripcion?: string | null;
}

/** Código visible de la actividad (el mismo del formulario del egresado): «2.3.1». */
export const codigoActividad = (a: Pick<ActividadCronograma, "periodo" | "semana" | "numero">) => `${a.periodo}.${a.semana}.${a.numero}`;
export const seccionActividad = (codigo: string) => `${PREFIJO}${codigo}`;
export const codigoDeSeccion = (seccion: string) => (seccion.startsWith(PREFIJO) ? seccion.slice(PREFIJO.length) : null);

const huellaActividad = (a: ActividadCronograma) => huellaTexto(`${(a.titulo ?? "").trim()}\n${(a.descripcion ?? "").trim()}`);

export interface VersionCronograma {
  actividades: Record<string, string>;
}

export function versionCronograma(acts: ActividadCronograma[]): VersionCronograma {
  return { actividades: Object.fromEntries(acts.map((a) => [codigoActividad(a), huellaActividad(a)])) };
}

export function leerVersionCronograma(v: unknown): VersionCronograma | null {
  const x = (v && typeof v === "object" ? (v as { version?: unknown }).version : null) as { actividades?: unknown } | null;
  if (!x || typeof x !== "object" || !x.actividades || typeof x.actividades !== "object") return null;
  return { actividades: Object.fromEntries(Object.entries(x.actividades).filter(([, h]) => typeof h === "string")) as Record<string, string> };
}

/** Comentarios de la última revisión del cronograma (null si la propuesta no tiene). */
export function leerRevisionCronograma(v: unknown): ComentariosRevision | null {
  if (!leerVersionCronograma(v)) return null;
  return leerComentariosRevision(v);
}

/** Actividades nuevas o modificadas desde la revisión anterior (por código). */
export function actividadesCambiadas(version: VersionCronograma | null, acts: ActividadCronograma[]): Set<string> {
  const r = new Set<string>();
  if (!version) return r;
  for (const a of acts) if (version.actividades[codigoActividad(a)] !== huellaActividad(a)) r.add(codigoActividad(a));
  return r;
}

/** Comentario por código de actividad. */
export function comentariosPorActividad(c: ComentariosRevision | null): Record<string, string> {
  if (!c) return {};
  return Object.fromEntries(Object.entries(c.secciones).flatMap(([k, t]) => { const cod = codigoDeSeccion(k); return cod && t.trim() ? [[cod, t]] : []; }));
}

/** Secciones válidas del cronograma: el comentario general y una por actividad. */
export const seccionesCronograma = (acts: ActividadCronograma[]) => [SECCION_GENERAL, ...acts.map((a) => seccionActividad(codigoActividad(a)))];

/** Etiqueta de una actividad para el resumen que lee el egresado: «Mes 2, semana 3, actividad 1 (Capacitación)». */
export function etiquetasCronograma(acts: ActividadCronograma[]): Record<string, string> {
  return Object.fromEntries(acts.map((a) => {
    const nombre = (a.titulo || a.descripcion || "").trim();
    return [seccionActividad(codigoActividad(a)), `Actividad ${codigoActividad(a)}${nombre ? ` (${nombre.slice(0, 80)})` : ""}`];
  }));
}
