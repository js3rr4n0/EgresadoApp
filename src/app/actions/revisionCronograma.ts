"use server";
// Revisión del cronograma de pasantía por actividad (notas del 3-dic-2026, llevadas a pasantía el 4-dic): el asesor
// marca una actividad por su código y escribe su corrección (borrador automático); al solicitar ajustes se envían todas
// con el comentario general. Usa la misma solicitud de siempre (estado, historial, aviso) y guarda además los
// comentarios por actividad con la huella de cada una.
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { actividades, borradoresRevisionFicha, propuestas } from "@/lib/schema";
import { comentariosVacios, leerComentariosRevision, problemasComentarios, resumenComentariosRevision, SECCION_GENERAL, type ComentariosRevision } from "@/lib/revision/comentarios";
import {
  actividadesCambiadas, AMBITO_CRONOGRAMA, CLAVE_CRONOGRAMA, comentariosPorActividad, etiquetasCronograma, leerRevisionCronograma,
  leerVersionCronograma, seccionActividad, seccionesCronograma, versionCronograma,
} from "@/lib/revision/revisionCronograma";

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string };

/** Estados en que la propuesta ya no espera la revisión del asesor (los mismos de la revisión por paso). */
const ESTADOS_SIN_REVISION = ["aprobada", "primer_contacto_completado", "completada", "finalizada", "en_ejecucion", "rechazada", "anulada", "redactando"];

export interface RevisionCronograma {
  /** Lo que lleva comentado el asesor (código de actividad → texto) y su comentario general. */
  borrador: Record<string, string>;
  general: string;
  /** Comentarios de la revisión anterior, por código, y el general. */
  anteriores: Record<string, string>;
  generalAnterior: string | null;
  /** Actividades nuevas o modificadas desde la revisión anterior. */
  cambiadas: string[];
  puedeRevisar: boolean;
}

async function contexto(propuestaId: number) {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return null;
  const [p] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!p || p.asesorId !== session.userId || p.tipo !== "pasantia") return null;
  const acts = await db.select().from(actividades)
    .where(and(eq(actividades.propuestaId, propuestaId), eq(actividades.eliminada, false)))
    .orderBy(asc(actividades.periodo), asc(actividades.semana), asc(actividades.numero));
  return { session, p, acts, puedeRevisar: !ESTADOS_SIN_REVISION.includes(p.estado) };
}

async function leerBorrador(propuestaId: number): Promise<ComentariosRevision> {
  const [fila] = await db.select({ datos: borradoresRevisionFicha.datos }).from(borradoresRevisionFicha)
    .where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, AMBITO_CRONOGRAMA)));
  const c = (fila?.datos as { comentarios?: Record<string, unknown> } | undefined)?.comentarios?.[CLAVE_CRONOGRAMA];
  return c ? leerComentariosRevision(c) : comentariosVacios();
}

export async function getRevisionCronograma(propuestaId: number): Promise<Resultado<{ revision: RevisionCronograma }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  const anterior = leerRevisionCronograma(ctx.p.comentariosRevision);
  const borrador = ctx.puedeRevisar ? await leerBorrador(propuestaId) : comentariosVacios();
  return {
    success: true,
    revision: {
      borrador: comentariosPorActividad(borrador),
      general: borrador.secciones[SECCION_GENERAL] ?? "",
      anteriores: comentariosPorActividad(anterior),
      generalAnterior: anterior?.secciones[SECCION_GENERAL] ?? null,
      cambiadas: ctx.puedeRevisar ? [...actividadesCambiadas(leerVersionCronograma(ctx.p.comentariosRevision), ctx.acts)] : [],
      puedeRevisar: ctx.puedeRevisar,
    },
  };
}

/** Guarda en el borrador la corrección de una actividad («act:<código>») o el comentario general. */
export async function guardarComentarioCronograma(propuestaId: number, seccion: string, texto: string): Promise<Resultado<{ guardadoEn: string }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  if (!ctx.puedeRevisar) return { success: false, error: "La propuesta no está pendiente de revisión." };
  if (!seccionesCronograma(ctx.acts).includes(seccion)) return { success: false, error: "Actividad no válida." };
  const c = await leerBorrador(propuestaId);
  const limpio = texto.trim().slice(0, 4000);
  if (limpio) c.secciones[seccion] = limpio;
  else delete c.secciones[seccion];
  const ahora = new Date();
  const datos = { comentarios: { [CLAVE_CRONOGRAMA]: c }, vistas: [] };
  await db.insert(borradoresRevisionFicha)
    .values({ propuestaId, ambito: AMBITO_CRONOGRAMA, asesorId: ctx.session.userId, datos, actualizadoEn: ahora })
    .onConflictDoUpdate({ target: [borradoresRevisionFicha.propuestaId, borradoresRevisionFicha.ambito], set: { datos, asesorId: ctx.session.userId, actualizadoEn: ahora } });
  return { success: true, guardadoEn: ahora.toISOString() };
}

/**
 * Pide ajustes con las correcciones por actividad y el comentario general. Lo que muestra la pantalla gana sobre el
 * borrador (puede faltar el último guardado automático); una actividad seleccionada sin texto no se envía.
 */
export async function solicitarAjustesCronograma(propuestaId: number, general: string, porActividadCliente: Record<string, string> = {}): Promise<Resultado<{ message: string }>> {
  const ctx = await contexto(propuestaId);
  if (!ctx) return { success: false, error: "No autorizado" };
  if (!ctx.puedeRevisar) return { success: false, error: "La propuesta no está pendiente de revisión." };
  const borrador = await leerBorrador(propuestaId);
  const cliente = Object.fromEntries(
    Object.entries(porActividadCliente ?? {}).filter(([, v]) => typeof v === "string").map(([cod, v]) => [seccionActividad(cod), v.slice(0, 4000)])
  );
  const c = leerComentariosRevision(
    { secciones: { ...borrador.secciones, ...cliente, [SECCION_GENERAL]: (general ?? "").trim() }, marcas: [], estandar: [] },
    { secciones: seccionesCronograma(ctx.acts) }
  );
  const porActividad = Object.keys(c.secciones).filter((k) => k !== SECCION_GENERAL).length;
  const problemas = problemasComentarios(c);
  if (problemas.length) return { success: false, error: problemas[0] };
  if (!porActividad && (c.secciones[SECCION_GENERAL] ?? "").length < 10) {
    return { success: false, error: "Escribe la corrección de las actividades que el egresado debe ajustar o un comentario general (al menos 10 caracteres)." };
  }
  // El general primero; luego las actividades en el orden del cronograma.
  const orden = seccionesCronograma(ctx.acts);
  const ordenado: ComentariosRevision = { ...c, secciones: Object.fromEntries(orden.filter((k) => c.secciones[k]).map((k) => [k, c.secciones[k]])) };
  const texto = resumenComentariosRevision(ordenado, etiquetasCronograma(ctx.acts), []);

  const { solicitarAjustesPropuestaAsesor } = await import("./asesor");
  const r = await solicitarAjustesPropuestaAsesor(propuestaId, texto);
  if (!r.success) return { success: false, error: r.error ?? "No se pudo solicitar los ajustes." };
  await db.update(propuestas).set({ comentariosRevision: { ...ordenado, version: versionCronograma(ctx.acts) } }).where(eq(propuestas.id, propuestaId));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, AMBITO_CRONOGRAMA)));
  revalidatePath(`/asesor/propuestas/${propuestaId}`);
  revalidatePath("/egresado/redactar");
  return { success: true, message: r.message ?? `Se enviaron ${porActividad ? `${porActividad} corrección(es) por actividad` : "los ajustes"} al egresado.` };
}

