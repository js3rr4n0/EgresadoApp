"use server";
// CR7 (specs/CIERRE_DECANO_ASISTENCIA.md, respuesta 10): el Decano de la facultad aprueba o rechaza la baja que pide
// el asesor. Aprobar anula el proceso. El superadministrador puede resolverla si la facultad no tiene Decano.
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bajasResueltas, historialEstados, notificaciones, propuestas, solicitudesBaja } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { esDecanoDe } from "@/lib/presentacionRevisionServidor";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { registrarEvento } from "@/lib/bitacora";
import { MAX_RESPUESTA_BAJA, MIN_JUSTIFICACION_BAJA } from "@/lib/bajaDecano";

export async function resolverBajaDecano(
  solicitudId: number,
  decision: "aprobada" | "rechazada",
  respuesta: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await getSession();
  if (!session) return { success: false, error: "Su sesión terminó. Vuelva a ingresar." };
  const [sol] = await db.select().from(solicitudesBaja).where(eq(solicitudesBaja.id, solicitudId));
  if (!sol) return { success: false, error: "La solicitud no existe." };
  const decano = session.rol === "decano" && (await esDecanoDe(session.userId, sol.propuestaId));
  if (!decano && session.rol !== "admin") return { success: false, error: "Las bajas las resuelve el Decano de la facultad." };
  if (decision !== "aprobada" && decision !== "rechazada") return { success: false, error: "Decisión no válida." };

  const texto = respuesta.trim();
  if (decision === "rechazada" && texto.length < MIN_JUSTIFICACION_BAJA)
    return { success: false, error: `Explique por qué rechaza la baja (al menos ${MIN_JUSTIFICACION_BAJA} caracteres).` };
  if (texto.length > MAX_RESPUESTA_BAJA) return { success: false, error: `La respuesta admite hasta ${MAX_RESPUESTA_BAJA} caracteres.` };

  // La primera respuesta vale: solo se actualiza si sigue pendiente.
  const [hecha] = await db
    .update(solicitudesBaja)
    .set({ estado: decision, respuestaCoordinador: texto || null, respondidoEn: new Date() })
    .where(and(eq(solicitudesBaja.id, solicitudId), eq(solicitudesBaja.estado, "pendiente")))
    .returning({ id: solicitudesBaja.id });
  if (!hecha) return { success: false, error: "La solicitud ya fue atendida." };
  await db.insert(bajasResueltas).values({ solicitudBajaId: solicitudId, resueltoPor: session.userId }).onConflictDoNothing();

  const [prop] = await db.select({ titulo: propuestas.titulo, estado: propuestas.estado, coordinadorId: propuestas.coordinadorId }).from(propuestas).where(eq(propuestas.id, sol.propuestaId));
  const titulo = prop?.titulo ?? `Propuesta ${sol.propuestaId}`;

  if (decision === "aprobada") {
    await db.update(propuestas).set({ estado: "anulada" }).where(eq(propuestas.id, sol.propuestaId));
    await db.insert(historialEstados).values({ propuestaId: sol.propuestaId, de: prop?.estado ?? "en_ejecucion", a: "anulada", usuarioId: session.userId });
    await notificarEquipo(sol.propuestaId, "proyecto_anulado", `Se aprobó la baja de «${titulo}»: el proceso quedó anulado.${texto ? ` Nota: ${texto}` : ""}`);
  }

  const mensaje =
    decision === "aprobada"
      ? `${decano ? "El Decano" : "La administración"} aprobó la baja de «${titulo}»: el proceso quedó anulado.`
      : `${decano ? "El Decano" : "La administración"} rechazó la baja de «${titulo}»: el proceso sigue. Motivo: ${texto}`;
  const avisar = [...new Set([sol.asesorId, prop?.coordinadorId ?? sol.coordinadorId].filter((x): x is number => !!x && x !== session.userId))];
  if (avisar.length)
    await db.insert(notificaciones).values(avisar.map((usuarioId) => ({ usuarioId, tipo: decision === "aprobada" ? "solicitud_baja_aprobada" : "solicitud_baja_rechazada", mensaje, leida: false, creadoEn: new Date() })));

  await registrarEvento({
    propuestaId: sol.propuestaId,
    actorId: session.userId,
    actorRol: session.rol,
    tipo: decision === "aprobada" ? "baja_aprobada" : "baja_rechazada",
    descripcion: decision === "aprobada" ? "Aprobó la baja: el proceso quedó anulado." : "Rechazó la baja: el proceso sigue.",
    detalle: texto || null,
    referencia: `baja-${solicitudId}`,
  });

  revalidatePath("/decano", "layout");
  revalidatePath("/coordinador", "layout");
  revalidatePath("/admin", "layout");
  return { success: true };
}
