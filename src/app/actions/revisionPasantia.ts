"use server";

// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19): revisión institucional del informe final de pasantía.
// - El Decano de la facultad o la administración (respuesta 1) aprueba el informe final o lo rechaza con justificación.
// - Rechazado: el informe vuelve al egresado con la justificación (estado «observado») y el asesor decide qué reabre
//   (respuesta 15). Cuando el asesor lo vuelve a aprobar, se abre el intento siguiente (versión siguiente, RF-20).
// - Aprobado: el asesor carga el dictamen final firmado y con eso se llega a la finalización académica: el documento
//   sale sin marca de agua y la propuesta pasa a «finalizada» (respuesta 7: sin otra autorización).

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { historialEstados, informesMensuales, notificaciones, propuestas, revisionesPasantia } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { avisarUsuarios, puedeResolverRevision } from "@/lib/presentacionRevisionServidor";
import {
  MAX_JUSTIFICACION_PASANTIA,
  MIN_JUSTIFICACION_PASANTIA,
  TAMANO_MAXIMO_DICTAMEN_PASANTIA,
  TIPOS_DICTAMEN_PASANTIA,
} from "@/lib/revisionPasantia";

type Resultado = { success: true } | { success: false; error: string };

async function ultimo(propuestaId: number) {
  const [u] = await db.select().from(revisionesPasantia).where(eq(revisionesPasantia.propuestaId, propuestaId)).orderBy(desc(revisionesPasantia.intento)).limit(1);
  return u ?? null;
}

function revalidar(propuestaId: number, informeId?: number) {
  for (const r of [
    `/decano/pasantias`, `/decano/pasantia/${propuestaId}`, `/admin/propuestas/${propuestaId}`, `/coordinador/propuestas/${propuestaId}`,
    `/coordinador/seguimiento/${propuestaId}`, `/asesor/seguimiento/${propuestaId}`, "/egresado", "/egresado/informe-final", "/egresado/reportes",
  ]) revalidatePath(r);
  revalidatePath("/decano", "layout");
  if (informeId) revalidatePath(`/asesor/seguimiento/${propuestaId}/informe/${informeId}`);
}

/** Decano o administración: aprueba el informe final, o lo rechaza con justificación. */
export async function resolverRevisionPasantia(propuestaId: number, aprobar: boolean, justificacion: string): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId || !(await puedeResolverRevision(propuestaId))) return { success: false, error: "Solo el Decano o la administración resuelve la revisión institucional." };
    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
    if (!prop || prop.tipo !== "pasantia") return { success: false, error: "La revisión institucional es de la pasantía." };
    if (prop.impresionAutorizadaEn) return { success: false, error: "El proceso ya llegó a la finalización académica." };
    const intento = await ultimo(propuestaId);
    if (!intento || intento.estado !== "pendiente") return { success: false, error: "No hay un informe final por revisar." };
    const texto = justificacion.trim();
    if (!aprobar && texto.length < MIN_JUSTIFICACION_PASANTIA) return { success: false, error: `Justifique el rechazo (al menos ${MIN_JUSTIFICACION_PASANTIA} caracteres).` };
    if (texto.length > MAX_JUSTIFICACION_PASANTIA) return { success: false, error: `La justificación admite hasta ${MAX_JUSTIFICACION_PASANTIA} caracteres.` };

    const ahora = new Date();
    await db.update(revisionesPasantia).set({ estado: aprobar ? "aprobada" : "rechazada", resueltaPor: session.userId, resueltaEn: ahora, justificacion: texto || null, actualizadoEn: ahora })
      .where(eq(revisionesPasantia.id, intento.id));
    if (!aprobar) {
      // Vuelve al egresado con la justificación; el asesor decide qué elementos reabre (respuesta 15).
      await db.update(informesMensuales).set({ estado: "observado", comentarioAsesor: `Revisión institucional rechazada: ${texto}`, actualizadoEn: ahora })
        .where(eq(informesMensuales.id, intento.informeId));
    }
    const quien = session.rol === "decano" ? "El Decano" : "La administración";
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol, tipo: aprobar ? "revision_pasantia_aprobada" : "revision_pasantia_rechazada",
      descripcion: aprobar
        ? `${quien} aprobó el informe final en la revisión institucional (versión ${intento.intento}). El asesor ya puede cargar el dictamen final.`
        : `${quien} rechazó el informe final en la revisión institucional (versión ${intento.intento}). Vuelve al egresado para corregirlo.`,
      detalle: texto || null, referencia: `revision_pasantia:${intento.id}`,
    });
    const titulo = prop.titulo ?? "Sin título";
    if (aprobar) {
      await notificarEquipo(propuestaId, "revision_pasantia", `${quien} aprobó su informe final de «${titulo}». Falta el dictamen final de su asesor.`);
      if (prop.asesorId) await avisarUsuarios([prop.asesorId], `${quien} aprobó el informe final de «${titulo}». Cargue el dictamen final firmado para llegar a la finalización académica.`);
    } else {
      await notificarEquipo(propuestaId, "revision_pasantia", `${quien} rechazó su informe final de «${titulo}»: ${texto} Corrija lo indicado y vuelva a enviarlo a su asesor.`);
      if (prop.asesorId) await avisarUsuarios([prop.asesorId], `${quien} rechazó el informe final de «${titulo}»: ${texto} Volvió al egresado para corregirlo.`);
    }
    if (prop.coordinadorId) await avisarUsuarios([prop.coordinadorId], `${quien} ${aprobar ? "aprobó" : "rechazó"} el informe final de pasantía de «${titulo}».`);
    revalidar(propuestaId, intento.informeId);
    return { success: true };
  } catch (e) {
    console.error("resolverRevisionPasantia:", e);
    return { success: false, error: "No se pudo guardar la resolución." };
  }
}

/** Asesor: carga el dictamen final firmado. Con eso se llega a la finalización académica. */
export async function cargarDictamenFinalPasantia(propuestaId: number, formData: FormData): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId) return { success: false, error: "No autorizado" };
    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
    if (!prop || prop.tipo !== "pasantia") return { success: false, error: "El dictamen final de pasantía es de la pasantía." };
    if (session.rol !== "asesor" || prop.asesorId !== session.userId) return { success: false, error: "Solo el asesor del trabajo carga el dictamen final." };
    if (prop.impresionAutorizadaEn || prop.estado === "finalizada") return { success: false, error: "El proceso ya llegó a la finalización académica." };
    if (prop.estado !== "en_ejecucion") return { success: false, error: "El trabajo no está en ejecución." };
    const intento = await ultimo(propuestaId);
    if (!intento || intento.estado !== "aprobada") return { success: false, error: "El dictamen final se carga cuando el Decano o la administración aprueba el informe final." };
    const archivo = formData.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return { success: false, error: "Elija el archivo del dictamen final." };
    if (!TIPOS_DICTAMEN_PASANTIA.includes(archivo.type)) return { success: false, error: "El dictamen debe ser PDF, PNG o JPG." };
    if (archivo.size > TAMANO_MAXIMO_DICTAMEN_PASANTIA) return { success: false, error: "El archivo pasa de 5 MB." };

    const ahora = new Date();
    const url = `data:${archivo.type};base64,${Buffer.from(await archivo.arrayBuffer()).toString("base64")}`;
    await db.update(revisionesPasantia).set({ dictamen: { url, nombre: archivo.name, subidoEn: ahora.toISOString(), subidoPor: session.userId }, actualizadoEn: ahora })
      .where(eq(revisionesPasantia.id, intento.id));
    await db.update(propuestas).set({ impresionAutorizadaEn: ahora, impresionAutorizadaPor: session.userId, impresionDictamen: null, estado: "finalizada" }).where(eq(propuestas.id, propuestaId));
    await db.insert(historialEstados).values({ propuestaId, de: prop.estado, a: "finalizada", usuarioId: session.userId });
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: "asesor", tipo: "dictamen_final_pasantia",
      descripcion: `Cargó el dictamen final (${archivo.name}). Finalización académica: se habilita la impresión del documento final.`,
      referencia: `revision_pasantia:${intento.id}`,
    });
    const titulo = prop.titulo ?? "Sin título";
    await notificarEquipo(propuestaId, "cierre", `Su asesor cargó el dictamen final de «${titulo}». Finalización académica: ya puede imprimir el documento final sin marca de agua.`);
    if (prop.coordinadorId) await db.insert(notificaciones).values({ usuarioId: prop.coordinadorId, tipo: "cierre", mensaje: `El asesor cargó el dictamen final de «${titulo}». La pasantía llegó a la finalización académica.`, leida: false, creadoEn: ahora });
    revalidar(propuestaId, intento.informeId);
    return { success: true };
  } catch (e) {
    console.error("cargarDictamenFinalPasantia:", e);
    return { success: false, error: "No se pudo cargar el dictamen final." };
  }
}
