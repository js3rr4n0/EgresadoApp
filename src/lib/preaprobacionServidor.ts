import "server-only";
// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): preaprobación de las propuestas institucionales. Solo servidor; las
// acciones están en app/actions/preaprobacion.ts.
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, empresas, preaprobacionesInstitucionales, propuestas, usuarios } from "@/lib/schema";
import { facultadDePropuesta } from "@/lib/permisos";
import { notificarEquipo, destinatariosPropuesta } from "@/lib/notificarEquipo";
import { registrarEvento } from "@/lib/bitacora";
import { avisarUsuarios, decanoDePropuesta } from "@/lib/presentacionRevisionServidor";
import { accionPreaprobacion, bloqueaAsignacion, TEXTO_ESTADO_PREAPROBACION, type EstadoPreaprobacion } from "@/lib/preaprobacion";

/** ¿El beneficiario de la propuesta es la universidad? */
export async function esInstitucional(propuestaId: number): Promise<boolean> {
  const [p] = await db
    .select({ u: empresas.esUniversidad })
    .from(propuestas)
    .innerJoin(empresas, eq(empresas.id, propuestas.empresaId))
    .where(eq(propuestas.id, propuestaId));
  return !!p?.u;
}

async function ultimoIntento(propuestaId: number) {
  const [u] = await db.select().from(preaprobacionesInstitucionales).where(eq(preaprobacionesInstitucionales.propuestaId, propuestaId)).orderBy(desc(preaprobacionesInstitucionales.intento)).limit(1);
  return u ?? null;
}

/** Quién preaprueba: el Decano de la facultad; si la facultad no tiene Decano, el superadministrador. */
export async function resolutoresPreaprobacion(propuestaId: number): Promise<number[]> {
  const decano = await decanoDePropuesta(propuestaId);
  if (decano) return [decano.id];
  return (await db.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.rol, "admin"), eq(usuarios.activo, true)))).map((u) => u.id);
}

/** Quién asigna la propuesta después: el superadministrador y el administrador de facultad. */
async function administracionDe(propuestaId: number): Promise<number[]> {
  const f = await facultadDePropuesta(propuestaId);
  const filas = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(eq(usuarios.activo, true), or(eq(usuarios.rol, "admin"), f?.facultadId ? and(eq(usuarios.rol, "decanato"), eq(usuarios.facultadId, f.facultadId)) : undefined)));
  return filas.map((u) => u.id);
}
export { administracionDe as administracionDePropuesta };

/**
 * Abre la preaprobación de una propuesta institucional enviada: la primera vez, o después de un rechazo cuando el
 * egresado la volvió a enviar (enviadaEn posterior a la resolución). Devuelve true si abrió un intento.
 */
export async function asegurarPreaprobacion(propuestaId: number): Promise<boolean> {
  const [prop] = await db.select({ estado: propuestas.estado, titulo: propuestas.titulo, enviadaEn: propuestas.enviadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop || prop.estado !== "enviada" || !(await esInstitucional(propuestaId))) return false;
  const ultimo = await ultimoIntento(propuestaId);
  if (ultimo && ultimo.estado !== "rechazada") return false;
  if (ultimo && (!prop.enviadaEn || !ultimo.resueltaEn || prop.enviadaEn <= ultimo.resueltaEn)) return false;
  const intento = (ultimo?.intento ?? 0) + 1;
  const creadas = await db.insert(preaprobacionesInstitucionales).values({ propuestaId, intento }).onConflictDoNothing().returning({ id: preaprobacionesInstitucionales.id });
  if (!creadas.length) return false;
  const titulo = prop.titulo ?? "Sin título";
  await registrarEvento({
    propuestaId, actorRol: "sistema", tipo: "preaprobacion_solicitada",
    descripcion: `La propuesta institucional pasó a la preaprobación del Decano${intento > 1 ? ` (intento ${intento})` : ""}.`,
    referencia: `preaprobacion:${creadas[0].id}`,
  });
  await notificarEquipo(propuestaId, "preaprobacion", `Su propuesta «${titulo}» es institucional: antes de la revisión de la administración pasa por la preaprobación del Decano.`);
  await avisarUsuarios(await resolutoresPreaprobacion(propuestaId), `Propuesta institucional por preaprobar: «${titulo}». Preapruébela, rechácela o remítala al Consejo Directivo.`);
  return true;
}

/** Motivo por el que la administración todavía no puede asignar la propuesta, o null. */
export async function bloqueoPreaprobacion(propuestaId: number): Promise<string | null> {
  if (!(await esInstitucional(propuestaId))) return null;
  await asegurarPreaprobacion(propuestaId);
  const u = await ultimoIntento(propuestaId);
  if (!u || !bloqueaAsignacion(u.estado as EstadoPreaprobacion)) return null;
  return u.estado === "consejo"
    ? "Propuesta institucional remitida al Consejo Directivo: se asigna cuando el Decano registre la resolución del Consejo."
    : u.estado === "rechazada"
      ? "La preaprobación institucional fue rechazada: la propuesta volvió al egresado."
      : "Propuesta institucional: se asigna después de la preaprobación del Decano.";
}

export interface IntentoPreaprobacion {
  id: number;
  intento: number;
  estado: EstadoPreaprobacion;
  estadoTexto: string;
  solicitadaEn: string;
  remitidaConsejoEn: string | null;
  notaConsejo: string | null;
  resolvio: "decano" | "consejo" | null;
  resueltaPor: string | null;
  resueltaEn: string | null;
  justificacion: string | null;
}

export async function intentosPreaprobacion(propuestaId: number): Promise<IntentoPreaprobacion[]> {
  const filas = await db
    .select({ p: preaprobacionesInstitucionales, nombre: usuarios.nombreCompleto })
    .from(preaprobacionesInstitucionales)
    .leftJoin(usuarios, eq(usuarios.id, preaprobacionesInstitucionales.resueltaPor))
    .where(eq(preaprobacionesInstitucionales.propuestaId, propuestaId))
    .orderBy(desc(preaprobacionesInstitucionales.intento));
  return filas.map(({ p, nombre }) => ({
    id: p.id,
    intento: p.intento,
    estado: p.estado as EstadoPreaprobacion,
    estadoTexto: TEXTO_ESTADO_PREAPROBACION[p.estado as EstadoPreaprobacion],
    solicitadaEn: p.solicitadaEn.toISOString(),
    remitidaConsejoEn: p.remitidaConsejoEn?.toISOString() ?? null,
    notaConsejo: p.notaConsejo,
    resolvio: (p.resolvio as "decano" | "consejo" | null) ?? null,
    resueltaPor: nombre,
    resueltaEn: p.resueltaEn?.toISOString() ?? null,
    justificacion: p.justificacion,
  }));
}

export interface FilaInstitucional {
  propuestaId: number;
  titulo: string;
  modalidad: string;
  carrera: string | null;
  integrantes: { nombre: string; carnet: string | null }[];
  intento: IntentoPreaprobacion;
  accion: string | null;
}

/** Propuestas institucionales de la facultad del Decano: primero las que esperan su acción. */
export async function bandejaInstitucionalDecano(facultadId: number): Promise<FilaInstitucional[]> {
  // Propuestas enviadas antes de CR8 o sin intento todavía
  const enviadas = await db
    .select({ id: propuestas.id })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .innerJoin(empresas, eq(empresas.id, propuestas.empresaId))
    .where(and(eq(usuarios.facultadId, facultadId), eq(propuestas.estado, "enviada"), eq(empresas.esUniversidad, true)));
  for (const e of enviadas) await asegurarPreaprobacion(e.id);

  const props = await db
    .select({ id: propuestas.id, titulo: propuestas.titulo, tipo: propuestas.tipo, carrera: carreras.nombre })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(and(eq(usuarios.facultadId, facultadId), inArray(propuestas.id, db.select({ id: preaprobacionesInstitucionales.propuestaId }).from(preaprobacionesInstitucionales))));
  const salida: FilaInstitucional[] = [];
  for (const p of props) {
    const [intento] = await intentosPreaprobacion(p.id);
    if (!intento) continue;
    const ids = await destinatariosPropuesta(p.id);
    const gente = ids.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet }).from(usuarios).where(inArray(usuarios.id, ids)) : [];
    salida.push({
      propuestaId: p.id,
      titulo: p.titulo ?? "Sin título",
      modalidad: p.tipo,
      carrera: p.carrera,
      integrantes: ids.map((id) => gente.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g).map((g) => ({ nombre: g.nombre, carnet: g.carnet })),
      intento,
      accion: accionPreaprobacion(intento.estado),
    });
  }
  return salida.sort((a, b) => Number(!!b.accion) - Number(!!a.accion) || b.intento.solicitadaEn.localeCompare(a.intento.solicitadaEn));
}
