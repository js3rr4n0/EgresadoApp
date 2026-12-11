// CF1 (specs/CIERRE_PROCESO.md): qué documentos firmados pide cada trabajo y cómo se muestran. Solo servidor.
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha, informesMensuales, integrantesProyecto, propuestas, supervisores, usuarios } from "@/lib/schema";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import {
  AYUDA_DOCUMENTO_CIERRE,
  estadoDocumentoCierre,
  firmantesCronograma,
  leerDocumentosCierre,
  NOMBRE_DOCUMENTO_CIERRE,
  type ClaveDocumentoCierre,
  type DocumentosCierre,
} from "@/lib/documentosCierre";
import type { DocumentoCierreVista } from "@/components/cierre/DocumentosCierre";

/**
 * Pasantía: el cronograma firmado, si la ficha tiene el anexo «Cronograma real» (el que lleva las firmas). La carta va
 * aparte, con sus propias columnas. Proyecto e investigación: el cronograma siempre. La carta de finalización ya es un
 * capítulo de su informe final en la ficha («Carta de finalización satisfactoria», PDF que aprueba el asesor), así que
 * aquí no se pide otra vez; la clave «carta» queda para cuando una ficha no la tenga.
 */
export async function requeridosCierre(prop: { id: number; tipo: string; empresaId: number | null }): Promise<ClaveDocumentoCierre[]> {
  if (prop.tipo === "pasantia") {
    const reglas = await reglasPasantiaDePropuesta(prop.id);
    return reglas.documentoFinal.anexos.some((a) => a.clave === "cronogramaReal" && a.activo) ? ["cronograma"] : [];
  }
  return ["cronograma"];
}

/** Integrantes (el egresado que propuso primero), asesor y supervisor de un trabajo, para las firmas. */
export async function personasDelTrabajo(prop: typeof propuestas.$inferSelect) {
  const nombre = async (id: number | null) => (id ? (await db.select({ n: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, id)))[0]?.n ?? "" : "");
  const otros = await db.select({ n: usuarios.nombreCompleto }).from(integrantesProyecto)
    .innerJoin(usuarios, eq(usuarios.id, integrantesProyecto.egresadoId))
    .where(and(eq(integrantesProyecto.propuestaId, prop.id), inArray(integrantesProyecto.estado, ["aceptado", "concluido"]), ))
    .orderBy(asc(integrantesProyecto.id));
  const lider = await nombre(prop.egresadoId);
  const integrantes = [lider, ...otros.map((o) => o.n).filter((n) => n && n !== lider)];
  const [sup] = prop.supervisorId ? await db.select().from(supervisores).where(eq(supervisores.id, prop.supervisorId)) : [];
  return { integrantes, asesor: (await nombre(prop.asesorId)) || null, supervisor: sup ? `${sup.nombres} ${sup.apellidos}` : null };
}

/** Documentos guardados del informe final del trabajo. */
export async function documentosCierreDe(prop: { id: number; tipo: string }): Promise<{ docs: DocumentosCierre; informeId: number | null }> {
  if (prop.tipo === "pasantia") {
    const reglas = await reglasPasantiaDePropuesta(prop.id);
    const [inf] = await db.select({ id: informesMensuales.id, d: informesMensuales.documentosCierre }).from(informesMensuales)
      .where(and(eq(informesMensuales.propuestaId, prop.id), eq(informesMensuales.numero, reglas.periodos)));
    return { docs: leerDocumentosCierre(inf?.d), informeId: inf?.id ?? null };
  }
  const [f] = await db.select({ d: informesFinalesFicha.documentosCierre }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, prop.id));
  return { docs: leerDocumentosCierre(f?.d), informeId: null };
}

/** Lo que muestra el componente DocumentosCierre para un trabajo. */
export async function vistaDocumentosCierre(propuestaId: number): Promise<{ documentos: DocumentoCierreVista[]; docs: DocumentosCierre; requeridos: ClaveDocumentoCierre[] }> {
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return { documentos: [], docs: {}, requeridos: [] };
  const requeridos = await requeridosCierre(prop);
  const { docs, informeId } = await documentosCierreDe(prop);
  const pasantia = prop.tipo === "pasantia";
  const personas = await personasDelTrabajo(prop);
  const firmantes = firmantesCronograma({ pasantia, integrantes: personas.integrantes, asesor: personas.asesor, supervisor: pasantia ? personas.supervisor : undefined })
    .map((f) => (f.nombre ? `${f.nombre} (${f.cargo.toLowerCase()})` : f.cargo.toLowerCase())).join(", ");
  const descarga = pasantia ? (informeId ? `/informes/${informeId}/imprimir?solo=cronograma` : undefined) : `/egresado/informe-final/cronograma?id=${prop.id}`;
  const documentos = requeridos.map((clave) => ({
    clave,
    nombre: NOMBRE_DOCUMENTO_CIERRE[clave],
    ayuda: AYUDA_DOCUMENTO_CIERRE[clave],
    estado: estadoDocumentoCierre(docs[clave]),
    paginas: docs[clave]?.paginas ?? [],
    ...(clave === "cronograma" ? { descarga, firmantes } : {}),
  }));
  return { documentos, docs, requeridos };
}
