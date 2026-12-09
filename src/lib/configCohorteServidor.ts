import "server-only";
// Lectura de la configuración de una cohorte (entrega C1). Lo usan la página del superadministrador y las acciones.

import { asc, desc, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  carreras,
  carrerasSedes,
  cohorteConfigBitacora,
  cohorteCuposAsesor,
  cohorteFacultades,
  cohorteParticipantes,
  facultades,
  periodos,
  usuarios,
} from "@/lib/schema";
import { facultadesDelAsesor } from "@/lib/usuariosRol";
import { CUPO_POR_DEFECTO, pendientesFacultad, type Administracion, type ConfigFacultad, type Coordinacion } from "@/lib/configCohorte";

export interface UsuarioConfig {
  id: number;
  nombre: string;
  correo: string;
  facultadId: number | null;
  carreraIds: number[];
  /** CH3: facultades donde puede participar. Asesor: las de U4 (principal y las de sus carreras); los demás, la suya. */
  facultadIds: number[];
  activo: boolean;
}

export interface FacultadConfig {
  id: number;
  nombre: string;
  carreras: { id: number; nombre: string }[];
  config: ConfigFacultad | null;
  actualizadoEn: string | null;
}

export interface DatosConfiguracion {
  periodo: { id: number; nombre: string; inicioRecepcion: string };
  facultades: FacultadConfig[];
  admins: UsuarioConfig[];
  coordinadores: UsuarioConfig[];
  asesores: UsuarioConfig[];
  bitacora: { id: number; fecha: string; facultad: string | null; autor: string | null; cambios: string[]; justificacion: string | null }[];
  anterior: { id: number; nombre: string } | null;
  /** CH3 (respuesta 4A): asesores que hoy tienen cupos distintos en dos facultades de la cohorte (se muestra el mayor). */
  cuposDistintos: number[];
}

/** Cupo de cada asesor en la cohorte (respuesta 4A): uno solo; si quedaron distintos por facultad, el mayor. */
function cupoPorAsesor(part: { usuarioId: number; facultadId: number; funcion: string }[], cupos: { usuarioId: number; facultadId: number; cupo: number }[]) {
  const valores = new Map<number, Set<number>>();
  for (const p of part) {
    if (p.funcion !== "asesor") continue;
    const c = cupos.find((x) => x.usuarioId === p.usuarioId && x.facultadId === p.facultadId)?.cupo ?? CUPO_POR_DEFECTO;
    valores.set(p.usuarioId, (valores.get(p.usuarioId) ?? new Set()).add(c));
  }
  return {
    cupo: (id: number) => Math.max(...(valores.get(id) ?? new Set([CUPO_POR_DEFECTO]))),
    distintos: [...valores].filter(([, v]) => v.size > 1).map(([id]) => id),
  };
}

/** Configuración guardada de cada facultad de la cohorte (null si la facultad no está configurada). */
export async function leerConfigPorFacultad(periodoId: number): Promise<Map<number, { config: ConfigFacultad; actualizadoEn: string }>> {
  const [filas, part] = await Promise.all([
    db.select().from(cohorteFacultades).where(eq(cohorteFacultades.periodoId, periodoId)),
    db.select().from(cohorteParticipantes).where(eq(cohorteParticipantes.periodoId, periodoId)).orderBy(asc(cohorteParticipantes.id)),
  ]);
  // D5: cupos de los asesores (la tabla puede no existir todavía en otra base)
  const cupos = await db.select().from(cohorteCuposAsesor).where(eq(cohorteCuposAsesor.periodoId, periodoId)).catch(() => []);
  const { cupo: cupoUnico } = cupoPorAsesor(part, cupos);
  const m = new Map<number, { config: ConfigFacultad; actualizadoEn: string }>();
  for (const f of filas) {
    const deF = part.filter((p) => p.facultadId === f.facultadId);
    const lista = (funcion: string) =>
      deF.filter((p) => p.funcion === funcion).map((p) => {
        const base = { usuarioId: p.usuarioId, carreras: (p.carreras as number[]) ?? [], activo: p.activo };
        // Respuesta 4A: un solo cupo por cohorte (el mayor si quedaron distintos)
        const cupo = funcion === "asesor" ? cupoUnico(p.usuarioId) : CUPO_POR_DEFECTO;
        return cupo !== CUPO_POR_DEFECTO ? { ...base, cupo } : base;
      });
    m.set(f.facultadId, {
      config: {
        administracion: f.administracion as Administracion,
        adminFacultadId: f.adminFacultadId,
        coordinacion: f.coordinacion as Coordinacion,
        adminCoordina: f.adminCoordina,
        coordinadores: lista("coordinador"),
        asesores: lista("asesor"),
      },
      actualizadoEn: f.actualizadoEn.toISOString(),
    });
  }
  return m;
}

const idsCarreras = (u: { carreraId: number | null; asignadas: unknown }) =>
  [...new Set([u.carreraId, ...(Array.isArray(u.asignadas) ? (u.asignadas as number[]) : [])].filter((x): x is number => typeof x === "number"))];

export async function leerConfiguracionCohorte(periodoId: number): Promise<DatosConfiguracion | null> {
  const [periodo] = await db
    .select({ id: periodos.id, nombre: periodos.nombre, inicioRecepcion: periodos.inicioRecepcion })
    .from(periodos)
    .where(eq(periodos.id, periodoId));
  if (!periodo) return null;

  const [listaFacultades, listaCarreras, sedes, gente, porFacultad, eventos] = await Promise.all([
    db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).where(eq(facultades.activo, true)).orderBy(asc(facultades.nombre)),
    db.select({ id: carreras.id, nombre: carreras.nombre, facultadId: carreras.facultadId }).from(carreras).where(eq(carreras.activo, true)).orderBy(asc(carreras.nombre)),
    db.select({ carreraId: carrerasSedes.carreraId, facultadId: carrerasSedes.facultadId }).from(carrerasSedes),
    db
      .select({
        id: usuarios.id,
        nombre: usuarios.nombreCompleto,
        correo: usuarios.correo,
        rol: usuarios.rol,
        facultadId: usuarios.facultadId,
        carreraId: usuarios.carreraId,
        asignadas: usuarios.carrerasAsignadas,
        activo: usuarios.activo,
      })
      .from(usuarios)
      .where(inArray(usuarios.rol, ["decanato", "coordinador", "asesor"]))
      .orderBy(asc(usuarios.nombreCompleto)),
    leerConfigPorFacultad(periodoId),
    db.select().from(cohorteConfigBitacora).where(eq(cohorteConfigBitacora.periodoId, periodoId)).orderBy(desc(cohorteConfigBitacora.fecha)),
  ]);

  // Cohorte anterior con configuración, para copiarla
  const previas = await db
    .select({ id: periodos.id, nombre: periodos.nombre })
    .from(periodos)
    .innerJoin(cohorteFacultades, eq(cohorteFacultades.periodoId, periodos.id))
    .where(lt(periodos.inicioRecepcion, periodo.inicioRecepcion))
    .orderBy(desc(periodos.inicioRecepcion))
    .limit(1);

  const usuarioConfig = (g: (typeof gente)[number]): UsuarioConfig => ({
    id: g.id,
    nombre: g.nombre,
    correo: g.correo,
    facultadId: g.facultadId,
    carreraIds: idsCarreras(g),
    facultadIds: g.rol === "asesor" ? facultadesDelAsesor(g.facultadId, idsCarreras(g), listaCarreras) : g.facultadId != null ? [g.facultadId] : [],
    activo: g.activo,
  });
  // Respuesta 4A: aviso de cupos distintos
  const [part, cupos] = await Promise.all([
    db.select({ usuarioId: cohorteParticipantes.usuarioId, facultadId: cohorteParticipantes.facultadId, funcion: cohorteParticipantes.funcion }).from(cohorteParticipantes).where(eq(cohorteParticipantes.periodoId, periodoId)),
    db.select().from(cohorteCuposAsesor).where(eq(cohorteCuposAsesor.periodoId, periodoId)).catch(() => []),
  ]);
  const nombreFacultad = (id: number | null) => listaFacultades.find((f) => f.id === id)?.nombre ?? null;
  const nombreUsuario = (id: number | null) => gente.find((g) => g.id === id)?.nombre ?? null;

  return {
    periodo,
    facultades: listaFacultades.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      carreras: listaCarreras
        .filter((c) => c.facultadId === f.id || sedes.some((s) => s.carreraId === c.id && s.facultadId === f.id))
        .map((c) => ({ id: c.id, nombre: c.nombre })),
      config: porFacultad.get(f.id)?.config ?? null,
      actualizadoEn: porFacultad.get(f.id)?.actualizadoEn ?? null,
    })),
    admins: gente.filter((g) => g.rol === "decanato").map(usuarioConfig),
    coordinadores: gente.filter((g) => g.rol === "coordinador").map(usuarioConfig),
    asesores: gente.filter((g) => g.rol === "asesor").map(usuarioConfig),
    bitacora: eventos.map((e) => ({
      id: e.id,
      fecha: e.fecha.toISOString(),
      facultad: nombreFacultad(e.facultadId),
      autor: nombreUsuario(e.adminId),
      cambios: (e.cambios as string[]) ?? [],
      justificacion: e.justificacion,
    })),
    anterior: previas[0] && previas[0].id !== periodoId ? previas[0] : null,
    cuposDistintos: cupoPorAsesor(part, cupos).distintos,
  };
}

/** Configuración de una facultad en una cohorte (para la asignación de propuestas, C2). */
export async function configDeFacultad(periodoId: number, facultadId: number): Promise<ConfigFacultad | null> {
  const m = await leerConfigPorFacultad(periodoId);
  return m.get(facultadId)?.config ?? null;
}

export interface ParticipantesCohorte {
  /** Facultades activas con configuración guardada y total de facultades activas. */
  configuradas: number;
  total: number;
  /** Solo en cohortes abiertas que aún no inician (CH2): qué falta, por facultad. null = no aplica. */
  pendientes: { facultad: string; motivos: string[] }[] | null;
}

/**
 * Participantes de cada cohorte para la lista de Configuración de cohortes (specs/COHORTES_AJUSTES.md, CH2).
 * `porRevisar` son las cohortes abiertas antes del inicio de recepción: solo en ellas se calcula qué falta.
 */
export async function participantesDeCohortes(ids: number[], porRevisar: number[]): Promise<Record<number, ParticipantesCohorte>> {
  if (ids.length === 0) return {};
  const [listaFacultades, listaCarreras, sedes, filas] = await Promise.all([
    db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).where(eq(facultades.activo, true)).orderBy(asc(facultades.nombre)),
    db.select({ id: carreras.id, facultadId: carreras.facultadId }).from(carreras).where(eq(carreras.activo, true)),
    db.select({ carreraId: carrerasSedes.carreraId, facultadId: carrerasSedes.facultadId }).from(carrerasSedes),
    db.select({ periodoId: cohorteFacultades.periodoId, facultadId: cohorteFacultades.facultadId }).from(cohorteFacultades).where(inArray(cohorteFacultades.periodoId, ids)),
  ]);
  const activas = new Set(listaFacultades.map((f) => f.id));
  const carrerasDe = (facultadId: number) =>
    listaCarreras.filter((c) => c.facultadId === facultadId || sedes.some((s) => s.carreraId === c.id && s.facultadId === facultadId)).map((c) => c.id);
  const configs = new Map(await Promise.all(porRevisar.map(async (id) => [id, await leerConfigPorFacultad(id)] as const)));

  const salida: Record<number, ParticipantesCohorte> = {};
  for (const id of ids) {
    const conf = configs.get(id);
    salida[id] = {
      configuradas: filas.filter((f) => f.periodoId === id && activas.has(f.facultadId)).length,
      total: listaFacultades.length,
      pendientes: conf
        ? listaFacultades
            .map((f) => ({ facultad: f.nombre, motivos: pendientesFacultad(conf.get(f.id)?.config ?? null, carrerasDe(f.id)) }))
            .filter((f) => f.motivos.length > 0)
        : null,
    };
  }
  return salida;
}
