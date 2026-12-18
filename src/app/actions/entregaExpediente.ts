"use server";

// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-14 a RF-18 y RN-11): Asistencia Académica recibe el expediente físico de
// un proceso con finalización académica. Al marcarlo como entregado se genera la constancia de recepción con número y
// el proceso queda «Finalizado exitosamente» (cierre administrativo). También envía recordatorios de entrega
// (respuesta 13: con un botón, por proceso o a todos los pendientes). El correo queda para el módulo de correo: por
// ahora el recordatorio es un aviso dentro del sistema y queda registrado.

import { and, eq, gte, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { entregasExpediente, notificaciones, propuestas, recordatoriosSeguimiento } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { datosParaEntrega, expedientes, siguienteCorrelativo } from "@/lib/entregaExpedienteServidor";
import { MAX_ENTREGADO_POR, MAX_OBSERVACIONES_ENTREGA, numeroConstancia } from "@/lib/entregaExpediente";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";

async function sesionAsistencia() {
  const session = await getSession();
  return session?.userId && session.rol === "asistencia_academica" ? session : null;
}

function revalidar(propuestaId?: number) {
  revalidatePath("/asistencia", "layout");
  revalidatePath("/egresado");
  if (propuestaId) {
    for (const r of [`/asistencia/constancia/${propuestaId}`, `/admin/propuestas/${propuestaId}`, `/coordinador/propuestas/${propuestaId}`, `/coordinador/seguimiento/${propuestaId}`]) revalidatePath(r);
  }
}

/** Marca el expediente como entregado y genera la constancia. Devuelve el número de constancia. */
export async function marcarEntregado(propuestaId: number, datos: { entregadoPor: string; observaciones?: string }): Promise<{ success: true; numero: string } | { success: false; error: string }> {
  try {
    const session = await sesionAsistencia();
    if (!session) return { success: false, error: "Solo Asistencia Académica registra la entrega del expediente." };
    const entregadoPor = datos.entregadoPor.trim();
    const observaciones = (datos.observaciones ?? "").trim();
    if (entregadoPor.length < 3) return { success: false, error: "Escriba quién entrega el expediente." };
    if (entregadoPor.length > MAX_ENTREGADO_POR) return { success: false, error: `El nombre admite hasta ${MAX_ENTREGADO_POR} caracteres.` };
    if (observaciones.length > MAX_OBSERVACIONES_ENTREGA) return { success: false, error: `Las observaciones admiten hasta ${MAX_OBSERVACIONES_ENTREGA} caracteres.` };
    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
    if (!prop || prop.estado !== "finalizada" || !prop.impresionAutorizadaEn) return { success: false, error: "El proceso todavía no tiene la finalización académica." };
    const [ya] = await db.select({ numero: entregasExpediente.numeroConstancia }).from(entregasExpediente).where(eq(entregasExpediente.propuestaId, propuestaId));
    if (ya) return { success: false, error: `El expediente ya se recibió (constancia ${ya.numero}).` };
    const copia = await datosParaEntrega(propuestaId);
    if (!copia) return { success: false, error: "No se encontró el proceso." };

    const ahora = new Date();
    const anio = Number(ahora.toLocaleDateString("en-CA", { timeZone: "America/El_Salvador" }).slice(0, 4));
    let numero = "";
    // El número es correlativo por año; si otra entrega tomó el mismo número al mismo tiempo, se toma el siguiente.
    for (let i = 0; i < 5 && !numero; i++) {
      const candidato = numeroConstancia(anio, (await siguienteCorrelativo(anio)) + i);
      const r = await db.insert(entregasExpediente).values({ propuestaId, numeroConstancia: candidato, recibidoPor: session.userId, recibidoEn: ahora, entregadoPor, datos: copia, observaciones: observaciones || null })
        .onConflictDoNothing().returning({ numero: entregasExpediente.numeroConstancia });
      if (r.length) numero = r[0].numero;
      else {
        const [otra] = await db.select({ id: entregasExpediente.id }).from(entregasExpediente).where(eq(entregasExpediente.propuestaId, propuestaId));
        if (otra) return { success: false, error: "El expediente ya se recibió." };
      }
    }
    if (!numero) return { success: false, error: "No se pudo generar el número de constancia. Intente de nuevo." };

    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: "asistencia_academica", tipo: "expediente_entregado",
      descripcion: `Recibió el expediente físico (constancia ${numero}). Proceso finalizado exitosamente.`,
      detalle: [`Entregó: ${entregadoPor}`, observaciones].filter(Boolean).join("\n"), referencia: `entrega:${numero}`,
    });
    const titulo = prop.titulo ?? "Sin título";
    await notificarEquipo(propuestaId, "cierre", `Asistencia Académica recibió el expediente de «${titulo}» (constancia ${numero}). Su proceso finalizó exitosamente.`);
    const otros = [prop.asesorId, prop.coordinadorId].filter((x): x is number => !!x);
    if (otros.length) await db.insert(notificaciones).values(otros.map((usuarioId) => ({ usuarioId, tipo: "cierre", mensaje: `Asistencia Académica recibió el expediente de «${titulo}». El proceso finalizó exitosamente.`, leida: false, creadoEn: ahora })));
    revalidar(propuestaId);
    return { success: true, numero };
  } catch (e) {
    console.error("marcarEntregado:", e);
    return { success: false, error: "No se pudo registrar la entrega." };
  }
}

/**
 * Recordatorio de entrega a los egresados de los procesos indicados que siguen pendientes. No repite el recordatorio a
 * un proceso el mismo día.
 */
export async function recordarEntrega(propuestaIds: number[]): Promise<{ success: true; enviados: number; omitidos: number } | { success: false; error: string }> {
  try {
    const session = await sesionAsistencia();
    if (!session) return { success: false, error: "Solo Asistencia Académica envía recordatorios de entrega." };
    const ids = [...new Set(propuestaIds.filter(Number.isInteger))];
    if (!ids.length) return { success: false, error: "No hay procesos para recordar." };
    const pendientes = (await expedientes()).filter((f) => ids.includes(f.propuestaId) && !f.entrega);
    const inicioDia = new Date(`${new Date().toLocaleDateString("en-CA", { timeZone: "America/El_Salvador" })}T00:00:00-06:00`);
    const hoy = await db.select({ propuestaId: recordatoriosSeguimiento.propuestaId }).from(recordatoriosSeguimiento)
      .where(and(inArray(recordatoriosSeguimiento.propuestaId, ids), eq(recordatoriosSeguimiento.rolRemitente, "asistencia_academica"), gte(recordatoriosSeguimiento.creadoEn, inicioDia)));
    const yaHoy = new Set(hoy.map((h) => h.propuestaId));
    let enviados = 0;
    for (const f of pendientes) {
      if (yaHoy.has(f.propuestaId)) continue;
      const limite = f.fechaLimite ? ` La fecha límite es el ${fechaCorta(f.fechaLimite)}.` : "";
      const mensaje = `Recuerde entregar en Asistencia Académica el expediente físico de «${f.titulo}» (documento final impreso).${limite} Con la entrega, su proceso queda finalizado exitosamente.`;
      await notificarEquipo(f.propuestaId, "entrega_expediente", mensaje);
      await db.insert(recordatoriosSeguimiento).values({ propuestaId: f.propuestaId, destinatario: "egresado", enviadoPor: session.userId, rolRemitente: "asistencia_academica", motivo: "Entrega del expediente físico", mensaje });
      await registrarEvento({ propuestaId: f.propuestaId, actorId: session.userId, actorRol: "asistencia_academica", tipo: "recordatorio_entrega", descripcion: "Envió un recordatorio de entrega del expediente físico.", detalle: mensaje });
      enviados++;
    }
    revalidar();
    return { success: true, enviados, omitidos: ids.length - enviados };
  } catch (e) {
    console.error("recordarEntrega:", e);
    return { success: false, error: "No se pudieron enviar los recordatorios." };
  }
}
