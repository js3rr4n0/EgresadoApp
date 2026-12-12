"use server";
// G5 (specs/SEGUIMIENTO_COORDINADOR.md): la coordinación (o la administración) envía un recordatorio al egresado o
// equipo, o al asesor, de un proceso de su seguimiento. Llega como notificación dentro del sistema (respuesta 3), queda
// guardado y aparece en la bitácora del proceso.

import { and, desc, eq, gte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { notificaciones, propuestas, recordatoriosSeguimiento } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { registrarEvento } from "@/lib/bitacora";
import { idsEnSeguimiento } from "@/lib/seguimientoCoordinacionServidor";

/** No se manda otro recordatorio a la misma persona del mismo proceso antes de este lapso. */
const HORAS_ENTRE_RECORDATORIOS = 24;

export async function enviarRecordatorio(
  propuestaId: number,
  destinatario: "egresado" | "asesor",
  mensaje: string,
  motivo: string,
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const session = await getSession();
    if (!session || !["coordinador", "admin", "decanato"].includes(session.rol)) return { success: false, error: "No autorizado" };
    if (destinatario !== "egresado" && destinatario !== "asesor") return { success: false, error: "Elige a quién enviar el recordatorio." };
    if (!(await idsEnSeguimiento({ id: session.userId, rol: session.rol })).has(propuestaId)) {
      return { success: false, error: "Este proceso no está en tu seguimiento." };
    }
    const texto = mensaje.trim().slice(0, 2000);
    if (texto.length < 10) return { success: false, error: "Escribe el recordatorio (al menos 10 caracteres)." };

    const [prop] = await db
      .select({ id: propuestas.id, numero: propuestas.numero, tipo: propuestas.tipo, asesorId: propuestas.asesorId })
      .from(propuestas)
      .where(eq(propuestas.id, propuestaId));
    if (!prop) return { success: false, error: "La propuesta no existe." };

    const desde = new Date(Date.now() - HORAS_ENTRE_RECORDATORIOS * 3_600_000);
    const [reciente] = await db
      .select({ id: recordatoriosSeguimiento.id })
      .from(recordatoriosSeguimiento)
      .where(and(eq(recordatoriosSeguimiento.propuestaId, propuestaId), eq(recordatoriosSeguimiento.destinatario, destinatario), gte(recordatoriosSeguimiento.creadoEn, desde)))
      .orderBy(desc(recordatoriosSeguimiento.creadoEn))
      .limit(1);
    if (reciente) return { success: false, error: `Ya se envió un recordatorio ${destinatario === "asesor" ? "al asesor" : "al egresado"} de este proceso en las últimas 24 horas.` };

    const para = destinatario === "asesor" ? (prop.asesorId ? [prop.asesorId] : []) : await destinatariosPropuesta(propuestaId);
    if (!para.length) return { success: false, error: destinatario === "asesor" ? "El proceso no tiene asesor." : "El proceso no tiene egresados." };

    const rol = session.rol === "coordinador" ? "coordinador" : "admin";
    const quien = rol === "coordinador" ? "la coordinación" : "la administración";
    await db.insert(notificaciones).values(
      para.map((usuarioId) => ({ usuarioId, tipo: "recordatorio_seguimiento", mensaje: `Recordatorio de ${quien} sobre la propuesta #${prop.id}: ${texto}` })),
    );
    await db.insert(recordatoriosSeguimiento).values({ propuestaId, destinatario, enviadoPor: session.userId, rolRemitente: session.rol, motivo: motivo.trim().slice(0, 200) || null, mensaje: texto });
    await registrarEvento({
      propuestaId,
      actorId: session.userId,
      actorRol: rol,
      tipo: "recordatorio",
      descripcion: `Envió un recordatorio ${destinatario === "asesor" ? "al asesor" : para.length > 1 ? "al equipo" : "al egresado"}.${motivo.trim() ? ` Motivo: ${motivo.trim()}` : ""}`,
      detalle: texto,
    });
    revalidatePath("/coordinador/seguimiento");
    return { success: true };
  } catch (err) {
    console.error("Error en enviarRecordatorio:", err);
    return { success: false, error: "No se pudo enviar el recordatorio." };
  }
}
