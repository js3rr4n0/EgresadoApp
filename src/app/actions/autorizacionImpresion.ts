"use server";

// CF5 (specs/CIERRE_PROCESO.md): la coordinación (en pasantía, en nombre del decanato) autoriza la impresión del
// documento final y el proceso queda «finalizada». En proyecto e investigación también puede devolver la presentación
// pública con observaciones.
//
// CR4 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-08 y RN-07): en proyecto e investigación ya no autoriza la coordinación. El
// equipo envía el registro de la presentación pública al ASESOR, que lo aprueba o lo devuelve con observaciones. Al
// aprobarlo se llega a la finalización académica: el documento sale sin marca de agua y la propuesta pasa a
// «finalizada» (respuesta 5: sin otra autorización).
//
// CR5: en pasantía tampoco autoriza la coordinación. El Decano o la administración hace la revisión institucional y el
// asesor carga el dictamen final (actions/revisionPasantia.ts). Lo de pasantía que queda aquí solo se usaba antes de CR5.

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { historialEstados, informesFinalesFicha, notificaciones, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import { leerPresentaciones } from "@/lib/presentaciones";
import { leerRegistro } from "@/lib/presentacionPublica";
import { DICTAMEN_MAX, DICTAMEN_MIN_PASANTIA, OBSERVACION_MIN } from "@/lib/impresionFinal";

type Resultado = { success: true } | { success: false; error: string };

async function contexto(propuestaId: number) {
  const session = await getSession();
  if (!session?.userId) return { error: "No autorizado" } as const;
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) return { error: "Propuesta no encontrada." } as const;
  if (prop.tipo === "pasantia") {
    return { error: "En pasantía, la finalización académica llega cuando el asesor carga el dictamen final, después de la revisión institucional del Decano." } as const;
  } else if (session.rol !== "asesor" || prop.asesorId !== session.userId) {
    return { error: "En proyecto e investigación, la presentación pública la aprueba o la devuelve el asesor del trabajo." } as const;
  }
  if (prop.impresionAutorizadaEn || prop.estado === "finalizada") return { error: "La impresión ya está autorizada." } as const;
  return { session, prop } as const;
}

function revalidar(propuestaId: number) {
  for (const r of [`/admin/propuestas/${propuestaId}`, `/coordinador/propuestas/${propuestaId}`, `/coordinador/seguimiento/${propuestaId}`, `/coordinador/asignadas/${propuestaId}`, `/asesor/informe-final/${propuestaId}`, "/egresado", "/egresado/informe-final", "/egresado/reportes"]) revalidatePath(r);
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
    if (prop.tipo !== "pasantia") {
      const [f] = await db.select({ presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
      if (!leerRegistro(leerPresentaciones(f?.presentaciones).registro)?.enviadoEn) return { success: false, error: "El equipo todavía no envía el registro de la presentación pública." };
    }
    const estado = await estadoImpresion(propuestaId);
    const faltan = estado.pasos.filter((p) => p.paso !== "autorizacion" && !p.hecho);
    if (faltan.length) return { success: false, error: `Falta: ${faltan.map((p) => p.texto.toLowerCase()).join("; ")}.` };
    if (prop.estado !== "en_ejecucion") return { success: false, error: "El trabajo no está en ejecución." };

    const ahora = new Date();
    await db.update(propuestas).set({ impresionAutorizadaEn: ahora, impresionAutorizadaPor: session.userId, impresionDictamen: texto || null, estado: "finalizada" }).where(eq(propuestas.id, propuestaId));
    await db.insert(historialEstados).values({ propuestaId, de: prop.estado, a: "finalizada", usuarioId: session.userId });
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol === "asesor" ? "asesor" : session.rol === "admin" ? "admin" : "coordinador", tipo: "impresion_autorizada",
      descripcion: prop.tipo === "pasantia"
        ? "Autorizó la impresión del documento final en nombre del decanato. Proceso finalizado con éxito."
        : "Aprobó la presentación pública. Finalización académica: se habilita la impresión del documento final.",
      detalle: texto || null, referencia: "cierre:impresion",
    });
    if (prop.tipo === "pasantia") {
      const mensaje = `Se autorizó la impresión del documento final de «${prop.titulo}». El proceso finalizó con éxito: ya puede imprimirlo sin marca de agua.`;
      await notificarEquipo(propuestaId, "cierre", mensaje);
      if (prop.asesorId) await db.insert(notificaciones).values({ usuarioId: prop.asesorId, tipo: "cierre", mensaje: `Se autorizó la impresión del documento final de «${prop.titulo}». El proceso finalizó con éxito.`, leida: false, creadoEn: ahora });
    } else {
      await notificarEquipo(propuestaId, "cierre", `El asesor aprobó la presentación pública de «${prop.titulo}». Finalización académica: ya puede imprimir el documento final sin marca de agua.`);
      if (prop.coordinadorId) await db.insert(notificaciones).values({ usuarioId: prop.coordinadorId, tipo: "cierre", mensaje: `El asesor aprobó la presentación pública de «${prop.titulo}». El proceso llegó a la finalización académica.`, leida: false, creadoEn: ahora });
    }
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
      propuestaId, actorId: session.userId, actorRol: "asesor", tipo: "presentacion_publica_devuelta",
      descripcion: "Devolvió el registro de la presentación pública con observaciones.", detalle: texto, referencia: "presentacion:registro",
    });
    await notificarEquipo(propuestaId, "presentaciones", `El asesor devolvió el registro de la presentación pública de «${prop.titulo}»: ${texto}`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("devolverPresentacionPublica:", e);
    return { success: false, error: "No se pudo devolver." };
  }
}
