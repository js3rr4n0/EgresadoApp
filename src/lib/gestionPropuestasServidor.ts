// GP1 (specs/GESTION_PROPUESTAS_ADMIN.md): datos de Gestión de Propuestas. Trae todas las propuestas del alcance del
// administrador (todas, o las de su facultad) con su cohorte, su equipo y quién las lleva; los filtros se aplican
// después con gestionPropuestas.ts.
import "server-only";
import { alias } from "drizzle-orm/pg-core";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { autorizacionesCohorte, carreras, cohorteFacultades, historialEstados, integrantesProyecto, periodos, propuestas, usuarios } from "@/lib/schema";
import type { FilaGestion, Integrante } from "@/lib/gestionPropuestas";
import { faseCohorte, NOMBRE_FASE } from "@/lib/seguimientoCohortes";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

const lider = alias(usuarios, "lider");
const coordinador = alias(usuarios, "coordinador");
const asesor = alias(usuarios, "asesor");

export async function filasGestion(facultadId: number | null): Promise<FilaGestion[]> {
  const base = await db
    .select({
      id: propuestas.id,
      numero: propuestas.numero,
      titulo: propuestas.titulo,
      tipo: propuestas.tipo,
      estado: propuestas.estado,
      enviadaEn: propuestas.enviadaEn,
      cohorteId: periodos.id,
      cohorte: periodos.nombre,
      cohorteActiva: periodos.activo,
      limiteAprobacion: periodos.maxAprobacionPropuesta,
      facultadId: lider.facultadId,
      carreraId: lider.carreraId,
      carrera: carreras.nombre,
      liderNombre: lider.nombreCompleto,
      liderCarnet: lider.carnet,
      liderCorreo: lider.correo,
      coordinadorId: propuestas.coordinadorId,
      coordinador: coordinador.nombreCompleto,
      asesorId: propuestas.asesorId,
      asesor: asesor.nombreCompleto,
      coordinacion: cohorteFacultades.coordinacion,
    })
    .from(propuestas)
    .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .innerJoin(lider, eq(lider.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, lider.carreraId))
    .leftJoin(coordinador, eq(coordinador.id, propuestas.coordinadorId))
    .leftJoin(asesor, eq(asesor.id, propuestas.asesorId))
    .leftJoin(cohorteFacultades, and(eq(cohorteFacultades.periodoId, propuestas.periodoId), eq(cohorteFacultades.facultadId, lider.facultadId)))
    .where(facultadId ? eq(lider.facultadId, facultadId) : undefined)
    .orderBy(desc(propuestas.id));

  // Integrantes del equipo que siguen en él (los retirados o que rechazaron la invitación no cuentan).
  const ids = base.map((p) => p.id);
  const equipo = ids.length
    ? await db
        .select({ propuestaId: integrantesProyecto.propuestaId, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, correo: usuarios.correo })
        .from(integrantesProyecto)
        .innerJoin(usuarios, eq(usuarios.id, integrantesProyecto.egresadoId))
        .where(and(inArray(integrantesProyecto.propuestaId, ids), inArray(integrantesProyecto.estado, ["pendiente", "aceptado", "concluido"])))
        .orderBy(usuarios.nombreCompleto)
    : [];
  const porPropuesta = new Map<number, Integrante[]>();
  for (const i of equipo) porPropuesta.set(i.propuestaId, [...(porPropuesta.get(i.propuestaId) ?? []), { nombre: i.nombre, carnet: i.carnet, correo: i.correo }]);

  // GP2: desde cuándo está en su estado actual (el último cambio que la llevó a él). El historial también guarda
  // eventos en «a» (ajustes, solicitudes de asesoría…); esos no cuentan.
  const cambios = ids.length
    ? await db.select({ propuestaId: historialEstados.propuestaId, a: historialEstados.a, creadoEn: historialEstados.creadoEn }).from(historialEstados).where(inArray(historialEstados.propuestaId, ids))
    : [];
  const estadoDe = new Map(base.map((p) => [p.id, p.estado.split(":")[0]]));
  const desde = new Map<number, Date>();
  for (const c of cambios) {
    if (c.a.split(":")[0] !== estadoDe.get(c.propuestaId)) continue;
    const previa = desde.get(c.propuestaId);
    if (!previa || c.creadoEn > previa) desde.set(c.propuestaId, c.creadoEn);
  }

  // GP4: aprobaciones fuera de fecha autorizadas y vigentes (F3).
  const tardias = ids.length
    ? await db
        .select({ propuestaId: autorizacionesCohorte.propuestaId })
        .from(autorizacionesCohorte)
        .where(and(inArray(autorizacionesCohorte.propuestaId, ids), eq(autorizacionesCohorte.tipo, "aprobacion_tardia"), eq(autorizacionesCohorte.vigente, true)))
    : [];
  const conTardia = new Set(tardias.map((t) => t.propuestaId));

  return base.map((p) => ({
    id: p.id,
    numero: p.numero,
    titulo: p.titulo,
    tipo: p.tipo,
    estado: p.estado,
    enviadaEn: p.enviadaEn,
    desde: desde.get(p.id) ?? (p.estado === "enviada" ? p.enviadaEn : null),
    cohorteId: p.cohorteId,
    cohorte: p.cohorte,
    cohorteActiva: p.cohorteActiva,
    limiteAprobacion: String(p.limiteAprobacion).slice(0, 10),
    aprobacionTardia: conTardia.has(p.id),
    facultadId: p.facultadId,
    carreraId: p.carreraId,
    carrera: p.carrera,
    integrantes: [
      { nombre: p.liderNombre, carnet: p.liderCarnet, correo: p.liderCorreo },
      ...(porPropuesta.get(p.id) ?? []).filter((i) => i.correo !== p.liderCorreo),
    ],
    coordinadorId: p.coordinadorId,
    coordinador: p.coordinador,
    sinCoordinacion: p.coordinacion === "sin_coordinador",
    asesorId: p.asesorId,
    asesor: p.asesor,
  }));
}

export interface OpcionCohorte {
  id: number;
  nombre: string;
  activa: boolean;
  /** «Recepción de propuestas», «Ejecución»… según sus fechas. */
  fase: string;
}

/** Cohortes para el filtro: las activas primero (la más reciente arriba), después las cerradas. */
export async function cohortesGestion(): Promise<OpcionCohorte[]> {
  const hoy = hoyISOElSalvador();
  const filas = await db.select().from(periodos).orderBy(desc(periodos.activo), desc(periodos.inicioRecepcion));
  return filas.map((c) => ({ id: c.id, nombre: c.nombre, activa: c.activo, fase: NOMBRE_FASE[faseCohorte(c, hoy)] }));
}
