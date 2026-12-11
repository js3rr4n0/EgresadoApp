"use server";

// CF5 (specs/CIERRE_PROCESO.md): la coordinación (en pasantía, en nombre del decanato) autoriza la impresión del
// documento final y el proceso queda «finalizada». En proyecto e investigación también puede devolver la presentación
// pública con observaciones.

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { historialEstados, informesFinalesFicha, notificaciones, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import { leerPresentaciones } from "@/lib/presentaciones";
import { leerRegistro } from "@/lib/presentacionPublica";
import { DICTAMEN_MAX, DICTAMEN_MIN_PASANTIA, OBSERVACION_MIN } from "@/lib/impresionFinal";

type Resultado = { success: true } | { success: false; error: string };

async function contexto(propuestaId: number) {
  const session = await getSession();
  if (!session?.userId || !["coordinador", "admin", "decanato"].includes(session.rol)) return { error: "No autorizado" } as const;
  if (!(await puedeVerProceso(propuestaId))) return { error: "No tiene permisos sobre este proceso." } as const;
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) return { error: "Propuesta no encontrada." } as const;
  if (prop.impresionAutorizadaEn || prop.estado === "finalizada") return { error: "La impresión ya está autorizada." } as const;
  return { session, prop } as const;
}

function revalidar(propuestaId: number) {
  for (const r of [`/coordinador/seguimiento/${propuestaId}`, `/coordinador/asignadas/${propuestaId}`, `/asesor/informe-final/${propuestaId}`, "/egresado", "/egresado/informe-final", "/egresado/reportes"]) revalidatePath(r);
}

/** Autoriza la impresión: el documento final sale sin marca de agua y la propuesta pasa a «finalizada». */
export async function autorizarImpresion(propuestaId: number, dictamen: string): Promise<Resultado> {
  try {
    const c = await contexto(propuestaId);
    if ("error" in c) return { success: false, error: c.error! };
    const { session, prop } = c;
    const texto = dictamen.trim();
    if (texto.length > DICTAMEN_MAX) return { success: false, error: `El dictamen admite hasta ${DICTAMEN_MAX} caracteres.` };
    if (prop.tipo === "pasantia" && texto.length < DICTAMEN_MIN_PASANTIA) return { success: false, error: `Escriba el dictamen final (al menos ${DICTAMEN_MIN_PASANTIA} caracteres).` };
    const estado = await estadoImpresion(propuestaId);
    const faltan = estado.pasos.filter((p) => p.paso !== "autorizacion" && !p.hecho);
    if (faltan.length) return { success: false, error: `Falta: ${faltan.map((p) => p.texto.toLowerCase()).join("; ")}.` };
    if (prop.estado !== "en_ejecucion") return { success: false, error: "El trabajo no está en ejecución." };

    const ahora = new Date();
    await db.update(propuestas).set({ impresionAutorizadaEn: ahora, impresionAutorizadaPor: session.userId, impresionDictamen: texto || null, estado: "finalizada" }).where(eq(propuestas.id, propuestaId));
    await db.insert(historialEstados).values({ propuestaId, de: prop.estado, a: "finalizada", usuarioId: session.userId });
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol === "admin" ? "admin" : "coordinador", tipo: "impresion_autorizada",
      descripcion: `Autorizó la impresión del documento final${prop.tipo === "pasantia" ? " en nombre del decanato" : ""}. Proceso finalizado con éxito.`,
      detalle: texto || null, referencia: "cierre:impresion",
    });
    const mensaje = `Se autorizó la impresión del documento final de «${prop.titulo}». El proceso finalizó con éxito: ya puede imprimirlo sin marca de agua.`;
    await notificarEquipo(propuestaId, "cierre", mensaje);
    if (prop.asesorId) await db.insert(notificaciones).values({ usuarioId: prop.asesorId, tipo: "cierre", mensaje: `Se autorizó la impresión del documento final de «${prop.titulo}». El proceso finalizó con éxito.`, leida: false, creadoEn: ahora });
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("autorizarImpresion:", e);
    return { success: false, error: "No se pudo autorizar la impresión." };
  }
}

/** Proyecto e investigación: devuelve la presentación pública al equipo con observaciones (vuelve a ser editable). */
export async function devolverPresentacionPublica(propuestaId: number, observacion: string): Promise<Resultado> {
  try {
    const c = await contexto(propuestaId);
    if ("error" in c) return { success: false, error: c.error! };
    const { session, prop } = c;
    if (prop.tipo === "pasantia") return { success: false, error: "La pasantía no tiene presentación pública." };
    const texto = observacion.trim();
    if (texto.length < OBSERVACION_MIN) return { success: false, error: `Escriba qué debe corregir el equipo (al menos ${OBSERVACION_MIN} caracteres).` };
    if (texto.length > DICTAMEN_MAX) return { success: false, error: `Las observaciones admiten hasta ${DICTAMEN_MAX} caracteres.` };
    const [fila] = await db.select({ id: informesFinalesFicha.id, presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
    const p = leerPresentaciones(fila?.presentaciones);
    const registro = leerRegistro(p.registro);
    if (!fila || !registro?.enviadoEn) return { success: false, error: "El equipo todavía no envía la presentación pública." };
    await db.update(informesFinalesFicha).set({ presentaciones: { ...p, registro: { ...registro, enviadoEn: null, enviadoPor: null, observacion: texto } }, actualizadoEn: new Date() }).where(eq(informesFinalesFicha.id, fila.id));
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol === "admin" ? "admin" : "coordinador", tipo: "presentacion_publica_devuelta",
      descripcion: "Devolvió el registro de la presentación pública con observaciones.", detalle: texto, referencia: "presentacion:registro",
    });
    await notificarEquipo(propuestaId, "presentaciones", `La coordinación devolvió el registro de la presentación pública de «${prop.titulo}»: ${texto}`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("devolverPresentacionPublica:", e);
    return { success: false, error: "No se pudo devolver." };
  }
}
