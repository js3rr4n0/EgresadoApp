"use server";

// CF1 (specs/CIERRE_PROCESO.md): el egresado sube los documentos firmados del cierre del informe final y el asesor los
// verifica. Pasantía: en el informe final (informes_mensuales). Proyecto e investigación: en informes_finales_ficha.

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { informesFinalesFicha, informesMensuales, integrantesProyecto, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { trabajoHabilitado } from "@/lib/reglasCohorteServidor";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import {
  leerDocumentosCierre,
  MAX_PAGINAS_DOCUMENTO,
  NOMBRE_DOCUMENTO_CIERRE,
  TAMANO_MAXIMO_PAGINA,
  TIPOS_PAGINA,
  type ClaveDocumentoCierre,
  type DocumentosCierre,
} from "@/lib/documentosCierre";
import { requeridosCierre } from "@/lib/documentosCierreServidor";

type Resultado = { success: true } | { success: false; error: string };

interface Contexto {
  usuarioId: number;
  rol: "egresado" | "asesor";
  prop: typeof propuestas.$inferSelect;
  pasantia: boolean;
  /** Estado del informe final: pasantía (redactando | observado | enviado | aprobado) o ficha (redactando | entregado | aprobado). */
  estado: string;
  docs: DocumentosCierre;
  requeridos: ClaveDocumentoCierre[];
  guardar: (docs: DocumentosCierre) => Promise<void>;
  informeId: number | null;
}

async function contexto(propuestaId: number): Promise<Contexto | { error: string }> {
  const session = await getSession();
  if (!session?.userId) return { error: "No autorizado" };
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) return { error: "Propuesta no encontrada." };

  let rol: Contexto["rol"] | null = null;
  if (session.rol === "asesor" && prop.asesorId === session.userId) rol = "asesor";
  if (session.rol === "egresado") {
    if (prop.egresadoId === session.userId) rol = "egresado";
    else {
      const [m] = await db.select({ id: integrantesProyecto.id }).from(integrantesProyecto)
        .where(and(eq(integrantesProyecto.propuestaId, prop.id), eq(integrantesProyecto.egresadoId, session.userId), inArray(integrantesProyecto.estado, ["aceptado", "concluido"])));
      if (m) rol = "egresado";
    }
  }
  if (!rol) return { error: "No tiene permisos sobre este trabajo." };

  const pasantia = prop.tipo === "pasantia";
  const requeridos = await requeridosCierre(prop);
  if (pasantia) {
    const reglas = await reglasPasantiaDePropuesta(prop.id);
    const [informe] = await db.select().from(informesMensuales)
      .where(and(eq(informesMensuales.propuestaId, prop.id), eq(informesMensuales.numero, reglas.periodos))).limit(1);
    if (!informe) return { error: "El informe final todavía no existe." };
    return {
      usuarioId: session.userId, rol, prop, pasantia, estado: informe.estado, requeridos, informeId: informe.id,
      docs: leerDocumentosCierre(informe.documentosCierre),
      guardar: async (docs) => { await db.update(informesMensuales).set({ documentosCierre: docs, actualizadoEn: new Date() }).where(eq(informesMensuales.id, informe.id)); },
    };
  }
  const [fila] = await db.select().from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, prop.id)).limit(1);
  if (!fila) return { error: "El informe final todavía no existe." };
  return {
    usuarioId: session.userId, rol, prop, pasantia, estado: fila.estado, requeridos, informeId: null,
    docs: leerDocumentosCierre(fila.documentosCierre),
    guardar: async (docs) => { await db.update(informesFinalesFicha).set({ documentosCierre: docs, actualizadoEn: new Date() }).where(eq(informesFinalesFicha.id, fila.id)); },
  };
}

function revalidar(ctx: Contexto) {
  if (ctx.informeId) {
    revalidatePath(`/egresado/reportes/informe/${ctx.informeId}`);
    revalidatePath(`/asesor/seguimiento/${ctx.prop.id}/informe/${ctx.informeId}`);
    revalidatePath(`/informes/${ctx.informeId}/imprimir`);
  } else {
    revalidatePath("/egresado/informe-final");
    revalidatePath(`/asesor/informe-final/${ctx.prop.id}`);
  }
}

/** El egresado cambia los documentos mientras el informe final esté en redacción (o devuelto, en pasantía). */
const editablePorEgresado = (ctx: Contexto) => (ctx.pasantia ? ctx.estado === "redactando" || ctx.estado === "observado" : ctx.estado === "redactando");

const nombreMinuscula = (c: ClaveDocumentoCierre) => NOMBRE_DOCUMENTO_CIERRE[c].charAt(0).toLowerCase() + NOMBRE_DOCUMENTO_CIERRE[c].slice(1);

/** Sube (o reemplaza) un documento firmado: una imagen por página. La verificación del asesor se reinicia. */
export async function subirDocumentoCierre(propuestaId: number, clave: ClaveDocumentoCierre, formData: FormData): Promise<Resultado> {
  try {
    const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueo) return { success: false, error: bloqueo };
    const ctx = await contexto(propuestaId);
    if ("error" in ctx) return { success: false, error: ctx.error };
    if (ctx.rol !== "egresado") return { success: false, error: "Solo el egresado sube los documentos firmados." };
    if (!ctx.requeridos.includes(clave)) return { success: false, error: "Este trabajo no requiere ese documento." };
    if (!editablePorEgresado(ctx)) return { success: false, error: "El informe final ya se envió: no admite cambios salvo que el asesor lo devuelva." };

    const archivos = formData.getAll("archivos").filter((a): a is File => typeof a !== "string" && a.size > 0);
    if (archivos.length === 0) return { success: false, error: "Seleccione al menos una imagen." };
    if (archivos.length > MAX_PAGINAS_DOCUMENTO) return { success: false, error: `Se admiten hasta ${MAX_PAGINAS_DOCUMENTO} páginas (una imagen por página).` };
    for (const a of archivos) {
      if (!TIPOS_PAGINA.includes(a.type)) return { success: false, error: `«${a.name}» no es una imagen PNG o JPG.` };
      if (a.size > TAMANO_MAXIMO_PAGINA) return { success: false, error: `«${a.name}» excede el tamaño máximo de 5 MB.` };
    }
    const paginas = await Promise.all(archivos.map(async (a) => ({
      url: `data:${a.type};base64,${Buffer.from(await a.arrayBuffer()).toString("base64")}`,
      nombre: (a.name || "pagina").slice(0, 200),
    })));
    await ctx.guardar({ ...ctx.docs, [clave]: { paginas, subidoEn: new Date().toISOString(), subidoPor: ctx.usuarioId, verificadoEn: null, verificadoPor: null } });
    await registrarEvento({
      propuestaId: ctx.prop.id,
      actorId: ctx.usuarioId,
      actorRol: "egresado",
      tipo: "informe_final_elemento",
      descripcion: `Subió el ${nombreMinuscula(clave)} (${paginas.length} ${paginas.length === 1 ? "página" : "páginas"}).`,
      referencia: ctx.informeId ? `informe:${ctx.informeId}` : "informe_final",
    });
    revalidar(ctx);
    return { success: true };
  } catch (err) {
    console.error("Error al subir el documento de cierre:", err);
    return { success: false, error: err instanceof Error ? err.message : "No se pudo subir el documento." };
  }
}

export async function quitarDocumentoCierre(propuestaId: number, clave: ClaveDocumentoCierre): Promise<Resultado> {
  try {
    const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueo) return { success: false, error: bloqueo };
    const ctx = await contexto(propuestaId);
    if ("error" in ctx) return { success: false, error: ctx.error };
    if (ctx.rol !== "egresado") return { success: false, error: "Solo el egresado quita los documentos firmados." };
    if (!editablePorEgresado(ctx)) return { success: false, error: "El informe final ya se envió: no admite cambios salvo que el asesor lo devuelva." };
    const docs = { ...ctx.docs };
    delete docs[clave];
    await ctx.guardar(docs);
    revalidar(ctx);
    return { success: true };
  } catch (err) {
    console.error("Error al quitar el documento de cierre:", err);
    return { success: false, error: err instanceof Error ? err.message : "No se pudo quitar el documento." };
  }
}

/** El asesor verifica que el documento esté completo y firmado. Requisito para aprobar el informe final. */
export async function verificarDocumentoCierre(propuestaId: number, clave: ClaveDocumentoCierre): Promise<Resultado> {
  try {
    const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueo) return { success: false, error: bloqueo };
    const ctx = await contexto(propuestaId);
    if ("error" in ctx) return { success: false, error: ctx.error };
    if (ctx.rol !== "asesor") return { success: false, error: "Solo el asesor asignado verifica los documentos." };
    if (ctx.estado === "aprobado") return { success: false, error: "El informe final ya está aprobado." };
    if (ctx.pasantia && ctx.estado !== "enviado") return { success: false, error: "Los documentos se verifican cuando el informe final está en revisión." };
    const doc = ctx.docs[clave];
    if (!doc) return { success: false, error: `El egresado todavía no sube el ${nombreMinuscula(clave)}.` };
    await ctx.guardar({ ...ctx.docs, [clave]: { ...doc, verificadoEn: new Date().toISOString(), verificadoPor: ctx.usuarioId } });
    await registrarEvento({
      propuestaId: ctx.prop.id,
      actorId: ctx.usuarioId,
      actorRol: "asesor",
      tipo: "documento_cierre_verificado",
      descripcion: `Verificó el ${nombreMinuscula(clave)}.`,
      referencia: ctx.informeId ? `informe:${ctx.informeId}` : "informe_final",
    });
    revalidar(ctx);
    return { success: true };
  } catch (err) {
    console.error("Error al verificar el documento de cierre:", err);
    return { success: false, error: err instanceof Error ? err.message : "No se pudo verificar el documento." };
  }
}
