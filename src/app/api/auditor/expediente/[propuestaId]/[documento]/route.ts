// AU3 (specs/ROL_AUDITOR.md): la única descarga del auditor. Solo GET, solo los documentos del expediente (respuesta 6)
// y solo de un trabajo concluido en una cohorte cerrada. Siempre como archivo adjunto: el auditor no tiene visor.
// AU4: también los Word que se arman al descargar (propuesta original, primer contacto, informes de período, dictamen).
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { documentosPropuesta, informesMensuales, propuestas, usuarios } from "@/lib/schema";
import { ARCHIVOS_EXPEDIENTE, documentosExpediente, puedeVerExpediente } from "@/lib/expedienteAuditorServidor";
import { getInformeCompilado } from "@/app/actions/informeCompilado";
import { getDocumentoInformeFinal } from "@/app/actions/informeFinalFicha";
import { generarInformeWord, type InformeCompilado } from "@/lib/informeWord";
import { generarInformeFinalFichaWord } from "@/lib/informeFinalFichaWord";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import { generarDictamenFinalWord, generarInformePeriodoWord, generarPrimerContactoWord, propuestaWordExpediente } from "@/lib/expedienteWord";

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** «Dictamen de la propuesta» → «Dictamen_de_la_propuesta» (sin tildes ni espacios). */
const aNombreArchivo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");

function adjunto(datos: Uint8Array, tipo: string, nombre: string) {
  return new Response(datos as BodyInit, {
    headers: { "Content-Type": tipo, "Content-Disposition": `attachment; filename="${nombre}"`, "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ propuestaId: string; documento: string }> }) {
  const { propuestaId, documento } = await params;
  const id = Number(propuestaId);
  if (!Number.isInteger(id)) return new Response("Expediente no válido.", { status: 400 });
  if (!(await puedeVerExpediente(id))) return new Response("No tienes acceso a este expediente.", { status: 403 });

  // Solo lo que la lista del expediente ofrece como «disponible»
  const doc = (await documentosExpediente(id)).flatMap((g) => g.documentos).find((d) => d.clave === documento);
  if (!doc) return new Response("Documento no válido.", { status: 400 });
  if (doc.estado !== "disponible") return new Response("Este documento no se puede descargar.", { status: 404 });

  const [lider] = await db.select({ carnet: usuarios.carnet }).from(propuestas).innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId)).where(eq(propuestas.id, id));
  const sufijo = aNombreArchivo(lider?.carnet ?? String(id));

  // Archivos subidos (propuesta aceptada, dictámenes, plan firmado)
  if (ARCHIVOS_EXPEDIENTE[documento]) {
    const [fila] = await db
      .select({ url: documentosPropuesta.archivoUrl, nombre: documentosPropuesta.nombreArchivo })
      .from(documentosPropuesta)
      .where(and(eq(documentosPropuesta.propuestaId, id), eq(documentosPropuesta.tipo, documento)));
    if (!fila) return new Response("El documento no se ha subido.", { status: 404 });
    // Data URL (lo normal: data:application/pdf;base64,...; admite parámetros como ;filename=). Otra cosa, por ejemplo
    // la dirección de una página de la app, no es un archivo que se pueda entregar.
    const m = /^data:([^;,]+)?((?:;[^;,]*)*?)(;base64)?,([\s\S]*)$/.exec(fila.url);
    if (!m) return new Response("El archivo de este documento no está guardado en el sistema.", { status: 404 });
    const tipo = m[1] || "application/pdf";
    const datos = m[3] ? Buffer.from(m[4], "base64") : Buffer.from(decodeURIComponent(m[4]));
    const ext = fila.nombre?.includes(".") ? fila.nombre.split(".").pop()! : tipo === "application/pdf" ? "pdf" : tipo.split("/")[1] ?? "bin";
    return adjunto(new Uint8Array(datos), tipo, `${aNombreArchivo(ARCHIVOS_EXPEDIENTE[documento])}_${sufijo}.${ext}`);
  }

  // Pasantía: informes mensuales y el informe final (el último), en el Word que ya existe
  const mensual = /^informe:(\d+)$/.exec(documento);
  if (mensual) {
    const [fila] = await db.select({ id: informesMensuales.id }).from(informesMensuales).where(and(eq(informesMensuales.propuestaId, id), eq(informesMensuales.numero, Number(mensual[1]))));
    if (!fila) return new Response("El informe no existe.", { status: 404 });
    const res = await getInformeCompilado(fila.id);
    if (!res.success || !res.informe || !res.secciones) return new Response(res.error || "No se pudo generar el informe.", { status: 500 });
    // CF2: el informe final, con marca de agua hasta que la impresión se autorice.
    const marcaAgua = (res as InformeCompilado).esFinal ? !(await estadoImpresion(id)).autorizada : false;
    const archivo = await generarInformeWord(res as InformeCompilado, { origen: new URL(request.url).origin, marcaAgua });
    return adjunto(new Uint8Array(archivo), WORD, `${aNombreArchivo(doc.nombre)}_${sufijo}.docx`);
  }

  // Proyecto e investigación: informe final por capítulos
  if (documento === "informe_final") {
    const res = await getDocumentoInformeFinal(id);
    if (!res.success) return new Response(res.error, { status: 500 });
    const archivo = await generarInformeFinalFichaWord(res.documento, { marcaAgua: !(await estadoImpresion(id)).autorizada });
    return adjunto(new Uint8Array(archivo), WORD, `Informe_final_${sufijo}.docx`);
  }

  // AU4: los Word que se arman al descargar
  if (documento === "propuesta_original") {
    const archivo = await propuestaWordExpediente(id);
    if (!archivo) return new Response("No se pudo generar la propuesta.", { status: 500 });
    return adjunto(new Uint8Array(archivo), WORD, `Propuesta_original_${sufijo}.docx`);
  }
  if (documento === "primer_contacto") {
    const archivo = await generarPrimerContactoWord(id);
    if (!archivo) return new Response("No se pudo generar el informe de primer contacto.", { status: 500 });
    return adjunto(new Uint8Array(archivo), WORD, `Informe_de_primer_contacto_${sufijo}.docx`);
  }
  if (documento === "dictamen_final") {
    const archivo = await generarDictamenFinalWord(id);
    if (!archivo) return new Response("No se pudo generar el dictamen.", { status: 500 });
    return adjunto(new Uint8Array(archivo), WORD, `Dictamen_del_informe_final_${sufijo}.docx`);
  }
  const periodo = /^periodo:(\d+)$/.exec(documento);
  if (periodo) {
    const res = await generarInformePeriodoWord(id, Number(periodo[1]));
    if ("error" in res) return new Response(res.error, { status: 500 });
    return adjunto(new Uint8Array(res.archivo), WORD, `Informe_del_periodo_${periodo[1]}_${sufijo}.docx`);
  }

  return new Response("Este documento no se puede descargar.", { status: 404 });
}
