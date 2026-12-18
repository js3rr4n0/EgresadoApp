import "server-only";
// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19 y RF-20): revisión institucional del informe final de pasantía. Solo
// servidor. Las acciones están en app/actions/revisionPasantia.ts.
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, informesMensuales, propuestas, revisionesPasantia, usuarios } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { avisarUsuarios, puedeResolverRevision, resolutoresRevision } from "@/lib/presentacionRevisionServidor";
import { leerDictamenPasantia, type EstadoRevisionPasantia, type VersionDocumento } from "@/lib/revisionPasantia";
import { NOMBRE_ROL } from "@/lib/rolesNombres";

/** Informe final (el del último período) de una pasantía, o null. */
export async function informeFinalPasantia(propuestaId: number) {
  const { periodos } = await reglasPasantiaDePropuesta(propuestaId);
  const [inf] = await db
    .select({ id: informesMensuales.id, estado: informesMensuales.estado, revisadoEn: informesMensuales.revisadoEn })
    .from(informesMensuales)
    .where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, periodos)));
  return inf ?? null;
}

async function ultimoIntento(propuestaId: number) {
  const [u] = await db.select().from(revisionesPasantia).where(eq(revisionesPasantia.propuestaId, propuestaId)).orderBy(desc(revisionesPasantia.intento)).limit(1);
  return u ?? null;
}

/**
 * Abre el intento siguiente si corresponde: pasantía sin finalizar, informe final aprobado por el asesor y sin intento
 * abierto. Después de un rechazo, solo cuando el asesor vuelve a aprobar el informe corregido. Avisa al Decano, a la
 * administración de la facultad y al egresado. Se llama al aprobar el informe final y al abrir las pantallas, para que
 * los informes aprobados antes de CR5 también lleguen a la bandeja.
 */
export async function asegurarRevisionPasantia(propuestaId: number): Promise<boolean> {
  const [prop] = await db.select({ tipo: propuestas.tipo, titulo: propuestas.titulo, autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop || prop.tipo !== "pasantia" || prop.autorizada) return false;
  const inf = await informeFinalPasantia(propuestaId);
  if (!inf || inf.estado !== "aprobado") return false;
  const ultimo = await ultimoIntento(propuestaId);
  if (ultimo && ultimo.estado !== "rechazada") return false;
  if (ultimo && (!inf.revisadoEn || !ultimo.resueltaEn || inf.revisadoEn <= ultimo.resueltaEn)) return false;
  const intento = (ultimo?.intento ?? 0) + 1;
  const creadas = await db.insert(revisionesPasantia).values({ propuestaId, informeId: inf.id, intento }).onConflictDoNothing().returning({ id: revisionesPasantia.id });
  if (!creadas.length) return false;
  await registrarEvento({
    propuestaId, actorRol: "sistema", tipo: "revision_pasantia_solicitada",
    descripcion: `El informe final pasó a la revisión institucional del Decano (versión ${intento}).`, referencia: `revision_pasantia:${creadas[0].id}`,
  });
  await notificarEquipo(propuestaId, "revision_pasantia", `Su informe final de «${prop.titulo ?? "su pasantía"}» pasó a la revisión institucional del Decano.`);
  await avisarUsuarios(await resolutoresRevision(propuestaId), `Informe final de pasantía por revisar: «${prop.titulo ?? "Sin título"}» (versión ${intento}). Apruébelo o recháselo con una justificación.`);
  return true;
}

export interface IntentoPasantiaVista {
  id: number;
  intento: number;
  estado: EstadoRevisionPasantia;
  solicitadaEn: string;
  resueltaPor: string | null;
  resueltaEn: string | null;
  justificacion: string | null;
  dictamen: { nombre: string; subidoEn: string } | null;
}

export interface VistaRevisionPasantia {
  intentos: IntentoPasantiaVista[];
  actual: IntentoPasantiaVista | null;
  puedeResolver: boolean;
  esAsesor: boolean;
  finalizada: boolean;
  version: VersionDocumento;
  /** Enlace a la vista del documento final para revisarlo. */
  documento: string | null;
}

export async function vistaRevisionPasantia(propuestaId: number): Promise<VistaRevisionPasantia> {
  const session = await getSession();
  const [prop] = await db.select({ asesorId: propuestas.asesorId, autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const filas = await db.select().from(revisionesPasantia).where(eq(revisionesPasantia.propuestaId, propuestaId)).orderBy(desc(revisionesPasantia.intento));
  const ids = filas.map((f) => f.resueltaPor).filter((x): x is number => !!x);
  const gente = ids.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, rol: usuarios.rol }).from(usuarios).where(inArray(usuarios.id, ids)) : [];
  const intentos: IntentoPasantiaVista[] = filas.map((f) => {
    const g = gente.find((x) => x.id === f.resueltaPor);
    const d = leerDictamenPasantia(f.dictamen);
    return {
      id: f.id,
      intento: f.intento,
      estado: f.estado as EstadoRevisionPasantia,
      solicitadaEn: f.solicitadaEn.toISOString(),
      resueltaPor: g ? `${g.nombre} (${NOMBRE_ROL[g.rol] ?? g.rol})` : null,
      resueltaEn: f.resueltaEn ? f.resueltaEn.toISOString() : null,
      justificacion: f.justificacion,
      dictamen: d ? { nombre: d.nombre, subidoEn: d.subidoEn } : null,
    };
  });
  const inf = filas[0] ? { id: filas[0].informeId } : await informeFinalPasantia(propuestaId);
  return {
    intentos,
    actual: intentos[0] ?? null,
    puedeResolver: await puedeResolverRevision(propuestaId),
    esAsesor: !!session && session.rol === "asesor" && prop?.asesorId === session.userId,
    finalizada: !!prop?.autorizada,
    version: { numero: Math.max(1, filas[0]?.intento ?? 1), definitiva: !!prop?.autorizada },
    documento: inf ? `/informes/${inf.id}/imprimir` : null,
  };
}

/** RF-20: versión del documento final de pasantía. */
export async function versionDocumentoPasantia(propuestaId: number): Promise<VersionDocumento> {
  const [prop] = await db.select({ autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const u = await ultimoIntento(propuestaId);
  return { numero: Math.max(1, u?.intento ?? 1), definitiva: !!prop?.autorizada };
}

/** ¿Hay un intento aprobado (el asesor ya puede cargar el dictamen)? */
export async function revisionPasantiaAprobada(propuestaId: number): Promise<boolean> {
  const u = await ultimoIntento(propuestaId);
  return u?.estado === "aprobada";
}

export interface FilaBandejaPasantia {
  propuestaId: number;
  titulo: string;
  egresado: string;
  carnet: string | null;
  carrera: string | null;
  intento: number;
  solicitadaEn: string;
  estado: EstadoRevisionPasantia;
  /** Lo que le toca al Decano, o null. */
  accion: string | null;
  dictamenCargado: boolean;
}

/** Bandeja del Decano: el último intento de cada pasantía de su facultad. Lo pendiente va primero. */
export async function bandejaRevisionPasantiaDecano(facultadId: number): Promise<FilaBandejaPasantia[]> {
  // Informes aprobados antes de CR5: abrir su revisión.
  const pasantias = await db.select({ id: propuestas.id }).from(propuestas).innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .where(and(eq(usuarios.facultadId, facultadId), eq(propuestas.tipo, "pasantia"), eq(propuestas.estado, "en_ejecucion"), isNull(propuestas.impresionAutorizadaEn)));
  for (const p of pasantias) await asegurarRevisionPasantia(p.id);

  const filas = await db
    .select({ r: revisionesPasantia, titulo: propuestas.titulo, egresado: usuarios.nombreCompleto, carnet: usuarios.carnet, carrera: carreras.nombre })
    .from(revisionesPasantia)
    .innerJoin(propuestas, eq(propuestas.id, revisionesPasantia.propuestaId))
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(eq(usuarios.facultadId, facultadId))
    .orderBy(desc(revisionesPasantia.intento));
  const ultimos = new Map<number, (typeof filas)[number]>();
  for (const f of filas) if (!ultimos.has(f.r.propuestaId)) ultimos.set(f.r.propuestaId, f);
  return [...ultimos.values()].map((f) => ({
    propuestaId: f.r.propuestaId,
    titulo: f.titulo ?? "Sin título",
    egresado: f.egresado,
    carnet: f.carnet,
    carrera: f.carrera,
    intento: f.r.intento,
    solicitadaEn: f.r.solicitadaEn.toISOString(),
    estado: f.r.estado as EstadoRevisionPasantia,
    accion: f.r.estado === "pendiente" ? "Aprobar o rechazar el informe final" : null,
    dictamenCargado: !!leerDictamenPasantia(f.r.dictamen),
  })).sort((a, b) => Number(!!b.accion) - Number(!!a.accion) || a.solicitadaEn.localeCompare(b.solicitadaEn));
}
