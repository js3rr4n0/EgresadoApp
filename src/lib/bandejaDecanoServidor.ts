import "server-only";
// CR7 (specs/CIERRE_DECANO_ASISTENCIA.md): solicitudes de baja y dictámenes de la facultad del Decano, y los números
// de su bandeja. Los dictámenes solo se consultan (respuesta 9: hasta que exista la firma electrónica, RF-12).
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, documentosPropuesta, informesFinalesFicha, propuestas, revisionesPasantia, solicitudesBaja, usuarios } from "@/lib/schema";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { leerPresentaciones } from "@/lib/presentaciones";
import { bandejaRevisionDecano } from "@/lib/presentacionRevisionServidor";
import { bandejaRevisionPasantiaDecano } from "@/lib/revisionPasantiaServidor";
import { bandejaInstitucionalDecano } from "@/lib/preaprobacionServidor";

export interface Integrante {
  nombre: string;
  carnet: string | null;
}

interface DatosProceso {
  propuestaId: number;
  titulo: string;
  modalidad: string;
  carrera: string | null;
  integrantes: Integrante[];
}

export interface FilaBaja extends DatosProceso {
  id: number;
  asesor: string;
  motivo: string;
  estado: "pendiente" | "aprobada" | "rechazada";
  creadaEn: string;
  respuesta: string | null;
  respondidoEn: string | null;
}

export type TipoDictamen = "propuesta" | "plan" | "final";

export interface FilaDictamen extends DatosProceso {
  tipo: TipoDictamen;
  subidoEn: string;
  /** Ruta que abre el archivo. */
  abrir: string;
}

/** Propuestas de la facultad (por la facultad del egresado líder), con lo que se muestra de cada una. */
async function procesosDeFacultad(facultadId: number, ids?: number[]): Promise<Map<number, DatosProceso>> {
  const filas = await db
    .select({ id: propuestas.id, titulo: propuestas.titulo, tipo: propuestas.tipo, carrera: carreras.nombre })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(and(eq(usuarios.facultadId, facultadId), ids ? inArray(propuestas.id, ids.length ? ids : [-1]) : undefined));
  const salida = new Map<number, DatosProceso>();
  for (const f of filas) {
    const equipo = await destinatariosPropuesta(f.id);
    const gente = equipo.length
      ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet }).from(usuarios).where(inArray(usuarios.id, equipo))
      : [];
    salida.set(f.id, {
      propuestaId: f.id,
      titulo: f.titulo ?? "Sin título",
      modalidad: f.tipo,
      carrera: f.carrera,
      integrantes: equipo.map((id) => gente.find((g) => g.id === id)).filter((g): g is NonNullable<typeof g> => !!g).map((g) => ({ nombre: g.nombre, carnet: g.carnet })),
    });
  }
  return salida;
}

/** Solicitudes de baja de la facultad: primero las pendientes, después las más recientes. */
export async function bajasDecano(facultadId: number): Promise<FilaBaja[]> {
  const filas = await db
    .select({ s: solicitudesBaja, asesor: usuarios.nombreCompleto })
    .from(solicitudesBaja)
    .innerJoin(usuarios, eq(usuarios.id, solicitudesBaja.asesorId))
    .orderBy(desc(solicitudesBaja.creadaEn));
  const procesos = await procesosDeFacultad(facultadId, [...new Set(filas.map((f) => f.s.propuestaId))]);
  return filas
    .filter((f) => procesos.has(f.s.propuestaId))
    .map((f) => ({
      ...procesos.get(f.s.propuestaId)!,
      id: f.s.id,
      asesor: f.asesor,
      motivo: f.s.motivo,
      estado: f.s.estado as FilaBaja["estado"],
      creadaEn: f.s.creadaEn.toISOString(),
      respuesta: f.s.respuestaCoordinador,
      respondidoEn: f.s.respondidoEn?.toISOString() ?? null,
    }))
    .sort((a, b) => Number(b.estado === "pendiente") - Number(a.estado === "pendiente") || b.creadaEn.localeCompare(a.creadaEn));
}

/** Dictámenes de la facultad: de propuesta, de plan de trabajo y finales (proyecto e investigación, y pasantía). */
export async function dictamenesDecano(facultadId: number): Promise<FilaDictamen[]> {
  const [docs, finales, pasantias] = await Promise.all([
    db
      .select({ propuestaId: documentosPropuesta.propuestaId, tipo: documentosPropuesta.tipo, subidoEn: documentosPropuesta.subidoEn })
      .from(documentosPropuesta)
      .where(inArray(documentosPropuesta.tipo, ["dictamen_propuesta", "dictamen_plan_trabajo"])),
    db
      .select({ propuestaId: informesFinalesFicha.propuestaId, presentaciones: informesFinalesFicha.presentaciones })
      .from(informesFinalesFicha)
      .where(isNotNull(informesFinalesFicha.presentaciones)),
    db
      .select({ id: revisionesPasantia.id, propuestaId: revisionesPasantia.propuestaId, dictamen: revisionesPasantia.dictamen })
      .from(revisionesPasantia)
      .where(isNotNull(revisionesPasantia.dictamen)),
  ]);
  const crudas: { propuestaId: number; tipo: TipoDictamen; subidoEn: string; abrir: string }[] = [
    ...docs.map((d) => ({
      propuestaId: d.propuestaId,
      tipo: (d.tipo === "dictamen_propuesta" ? "propuesta" : "plan") as TipoDictamen,
      subidoEn: d.subidoEn.toISOString(),
      abrir: `/api/coordinador/documento/${d.propuestaId}/${d.tipo}`,
    })),
    ...finales.flatMap((f) => {
      const d = leerPresentaciones(f.presentaciones).dictamen;
      return d ? [{ propuestaId: f.propuestaId, tipo: "final" as const, subidoEn: d.subidoEn, abrir: `/api/informe-final/${f.propuestaId}/dictamen` }] : [];
    }),
    ...pasantias.flatMap((p) => {
      const d = p.dictamen as { subidoEn?: string } | null;
      return d?.subidoEn ? [{ propuestaId: p.propuestaId, tipo: "final" as const, subidoEn: d.subidoEn, abrir: `/api/revision-pasantia/${p.id}/dictamen` }] : [];
    }),
  ];
  const procesos = await procesosDeFacultad(facultadId, [...new Set(crudas.map((c) => c.propuestaId))]);
  return crudas
    .filter((c) => procesos.has(c.propuestaId))
    .map((c) => ({ ...procesos.get(c.propuestaId)!, ...c }))
    .sort((a, b) => b.subidoEn.localeCompare(a.subidoEn));
}

export interface ContadoresDecano {
  /** Presentaciones de revisión (CR2) que esperan al Decano. */
  presentaciones: number;
  /** Informes finales de pasantía por revisar (CR5). */
  pasantias: number;
  revisiones: number;
  bajas: number;
  institucionales: number;
  total: number;
}

/** Lo que espera una acción del Decano: revisiones, bajas pendientes y propuestas institucionales (CR8). */
export async function contadoresDecano(facultadId: number): Promise<ContadoresDecano> {
  const [rev, pas, bajas, inst] = await Promise.all([bandejaRevisionDecano(facultadId), bandejaRevisionPasantiaDecano(facultadId), bajasDecano(facultadId), bandejaInstitucionalDecano(facultadId)]);
  const presentaciones = rev.filter((r) => r.accion).length;
  const pasantias = pas.filter((r) => r.accion).length;
  const revisiones = presentaciones + pasantias;
  const pendientes = bajas.filter((b) => b.estado === "pendiente").length;
  const institucionales = inst.filter((i) => i.accion).length;
  return { presentaciones, pasantias, revisiones, bajas: pendientes, institucionales, total: revisiones + pendientes + institucionales };
}
