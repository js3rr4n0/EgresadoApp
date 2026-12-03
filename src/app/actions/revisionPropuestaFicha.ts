"use server";
// Revisión de la propuesta con fichas (R7, specs/fichas/REVISION_ASESOR.md): comentarios del asesor por paso de la
// propuesta, con borrador automático, y la solicitud de ajustes que los envía al equipo. Solo proyecto e investigación;
// la pasantía sigue con su revisión por actividad.
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { borradoresRevisionFicha, detallesProyecto, propuestas, respuestasEspacios } from "@/lib/schema";
import { espaciosPropuesta, fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { comentariosVacios, leerComentariosRevision, problemasComentarios, resumenComentariosRevision, SECCION_GENERAL, type ComentariosRevision } from "@/lib/revision/comentarios";
import {
  AMBITO_PROPUESTA, CLAVE_PROPUESTA, contenidoPaso, leerRevisionPropuesta, leerVersionPropuesta, pasosCambiados, versionPropuesta, type DatosPasos,
} from "@/lib/revision/revisionPropuesta";
import type { Espacio } from "@/lib/fichas/tipos";

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string };

/** Estados en que la propuesta ya no espera la revisión del asesor (los mismos de la pantalla del asesor). */
const ESTADOS_SIN_REVISION = ["aprobada", "primer_contacto_completado", "completada", "finalizada", "en_ejecucion", "rechazada", "anulada", "redactando"];

export interface PasoRevision {
  id: string;
  titulo: string;
  descripcion: string;
  /** Lo escrito en el paso, si se puede leer aquí (si no, se ve en el PDF). */
  texto: string | null;
  cambio: boolean;
  /** Comentario de la revisión anterior. */
  anterior: string | null;
}

export interface RevisionPropuestaFicha {
  pasos: PasoRevision[];
  /** Lo que lleva comentado el asesor (sección → texto). */
  borrador: Record<string, string>;
  generalAnterior: string | null;
  puedeRevisar: boolean;
}

async function contexto(propuestaId: number) {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return null;
  const [p] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!p || p.asesorId !== session.userId || p.tipo === "pasantia") return null;
  const ficha = await fichaDePropuesta(propuestaId);
  const espacios: Espacio[] = ficha ? espaciosPropuesta(ficha.definicion) : [];
  const [det] = await db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId)).limit(1);
  const filas = await db.select({ id: respuestasEspacios.espacioId, contenido: respuestasEspacios.contenido }).from(respuestasEspacios).where(eq(respuestasEspacios.propuestaId, propuestaId));
  const datos: DatosPasos = { detalles: det ?? null, respuestas: Object.fromEntries(filas.map((f) => [f.id, f.contenido ?? ""])) };
  return { session, p, espacios, datos, puedeRevisar: !ESTADOS_SIN_REVISION.includes(p.estado) };
}

async function leerBorrador(propuestaId: number): Promise<ComentariosRevision> {
  const [fila] = await db.select({ datos: borradoresRevisionFicha.datos }).from(borradoresRevisionFicha)
    .where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, AMBITO_PROPUESTA)));
  const c = (fila?.datos as { comentarios?: Record<string, unknown> } | undefined)?.comentarios?.[CLAVE_PROPUESTA];
  return c ? leerComentariosRevision(c) : comentariosVacios();
}

export async function getRevisionPropuestaFicha(propuestaId: number): Promise<Resultado<{ revision: RevisionPropuestaFicha }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  const anterior = leerRevisionPropuesta(ctx.p.comentariosRevision);
  const cambiados = ctx.puedeRevisar ? pasosCambiados(leerVersionPropuesta(ctx.p.comentariosRevision), ctx.espacios, ctx.datos) : new Set<string>();
  return {
    success: true,
    revision: {
      pasos: ctx.espacios.map((e) => ({
        id: e.id,
        titulo: e.titulo,
        descripcion: e.descripcion ?? "",
        texto: contenidoPaso(e, ctx.datos).texto,
        cambio: cambiados.has(e.id),
        anterior: anterior?.secciones[e.id] ?? null,
      })),
      borrador: ctx.puedeRevisar ? (await leerBorrador(propuestaId)).secciones : {},
      generalAnterior: anterior?.secciones[SECCION_GENERAL] ?? null,
      puedeRevisar: ctx.puedeRevisar,
    },
  };
}

/** Guarda en el borrador el comentario de un paso (id del espacio) o el general. */
export async function guardarComentarioPropuesta(propuestaId: number, seccion: string, texto: string): Promise<Resultado<{ guardadoEn: string }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  if (!ctx.puedeRevisar) return { success: false, error: "La propuesta no está pendiente de revisión." };
  if (seccion !== SECCION_GENERAL && !ctx.espacios.some((e) => e.id === seccion)) return { success: false, error: "Paso no válido." };
  const c = await leerBorrador(propuestaId);
  const limpio = texto.trim().slice(0, 4000);
  if (limpio) c.secciones[seccion] = limpio;
  else delete c.secciones[seccion];
  const ahora = new Date();
  const datos = { comentarios: { [CLAVE_PROPUESTA]: c }, vistas: [] };
  await db.insert(borradoresRevisionFicha)
    .values({ propuestaId, ambito: AMBITO_PROPUESTA, asesorId: ctx.session.userId, datos, actualizadoEn: ahora })
    .onConflictDoUpdate({ target: [borradoresRevisionFicha.propuestaId, borradoresRevisionFicha.ambito], set: { datos, asesorId: ctx.session.userId, actualizadoEn: ahora } });
  return { success: true, guardadoEn: ahora.toISOString() };
}

/**
 * Pide ajustes con los comentarios del borrador (por paso) y el general. Usa la misma solicitud de siempre (estado,
 * historial, objetivos anteriores, aviso al equipo) y guarda además los comentarios por paso con su huella.
 */
export async function solicitarAjustesPropuestaFicha(propuestaId: number, general: string, porPasoCliente: Record<string, string> = {}): Promise<Resultado<{ message: string }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  if (!ctx.puedeRevisar) return { success: false, error: "La propuesta no está pendiente de revisión." };
  // Lo que muestra la pantalla gana sobre el borrador (puede faltar el último guardado automático).
  const borrador = await leerBorrador(propuestaId);
  const cliente = Object.fromEntries(Object.entries(porPasoCliente ?? {}).filter(([k, v]) => typeof k === "string" && typeof v === "string").map(([k, v]) => [k, v.slice(0, 4000)]));
  const c = leerComentariosRevision(
    { secciones: { ...borrador.secciones, ...cliente, [SECCION_GENERAL]: general.trim() }, marcas: [], estandar: [] },
    { secciones: ctx.espacios.map((e) => e.id) }
  );
  const porPaso = Object.keys(c.secciones).filter((k) => k !== SECCION_GENERAL).length;
  const problemas = problemasComentarios(c);
  if (problemas.length) return { success: false, error: problemas[0] };
  if (!porPaso && (c.secciones[SECCION_GENERAL] ?? "").length < 10) {
    return { success: false, error: "Comenta los pasos que el equipo debe ajustar o escribe un comentario general (al menos 10 caracteres)." };
  }
  // El general primero; luego los pasos en el orden de la propuesta.
  const orden = [SECCION_GENERAL, ...ctx.espacios.map((e) => e.id)];
  const ordenado: ComentariosRevision = { ...c, secciones: Object.fromEntries(orden.filter((k) => c.secciones[k]).map((k) => [k, c.secciones[k]])) };
  const etiquetas = Object.fromEntries(ctx.espacios.map((e) => [e.id, `Paso «${e.titulo}»`]));
  const texto = resumenComentariosRevision(ordenado, etiquetas, []);

  const { solicitarAjustesPropuestaAsesor } = await import("./asesor");
  const r = await solicitarAjustesPropuestaAsesor(propuestaId, texto);
  if (!r.success) return { success: false, error: r.error ?? "No se pudo solicitar los ajustes." };
  await db.update(propuestas).set({ comentariosRevision: { ...ordenado, version: versionPropuesta(ctx.espacios, ctx.datos) } }).where(eq(propuestas.id, propuestaId));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, AMBITO_PROPUESTA)));
  revalidatePath(`/asesor/propuestas/${propuestaId}`);
  return { success: true, message: r.message ?? "Se enviaron los ajustes al equipo." };
}
