import "server-only";
// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-14 a RF-18): bandeja de Asistencia Académica. Asistencia es una sola para
// toda la universidad (respuesta 3): ve todos los procesos con finalización académica. Solo servidor.
import { and, desc, eq, inArray, isNotNull, like, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, entregasExpediente, facultades, periodos, propuestas, recordatoriosSeguimiento, usuarios } from "@/lib/schema";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { leerDatosEntrega, situacionEntrega, type DatosEntrega, type SituacionEntrega } from "@/lib/entregaExpediente";

export interface FilaExpediente {
  propuestaId: number;
  titulo: string;
  modalidad: string;
  carreraId: number | null;
  carrera: string | null;
  facultad: string | null;
  periodoId: number | null;
  cohorte: string | null;
  egresados: { id: number; nombre: string; carnet: string | null; correo: string }[];
  finalizacionAcademica: string;
  fechaLimite: string | null;
  situacion: SituacionEntrega;
  /** Días que faltan (pendiente o próximo) o que pasaron (vencido). */
  dias: number | null;
  entrega: { numero: string; recibidoEn: string; recibidoPor: string; entregadoPor: string } | null;
  ultimoRecordatorio: string | null;
}

/** Todos los procesos con finalización académica, con su entrega (si la hay). */
export async function expedientes(): Promise<FilaExpediente[]> {
  const filas = await db
    .select({
      id: propuestas.id, titulo: propuestas.titulo, tipo: propuestas.tipo, en: propuestas.impresionAutorizadaEn,
      carreraId: usuarios.carreraId, carrera: carreras.nombre, facultad: facultades.nombre,
      periodoId: periodos.id, cohorte: periodos.nombre, limite: periodos.finPeriodoAdministrativo,
    })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .leftJoin(facultades, eq(facultades.id, usuarios.facultadId))
    .leftJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(and(isNotNull(propuestas.impresionAutorizadaEn), eq(propuestas.estado, "finalizada")));
  const entregas = await db
    .select({ e: entregasExpediente, nombre: usuarios.nombreCompleto })
    .from(entregasExpediente)
    .innerJoin(usuarios, eq(usuarios.id, entregasExpediente.recibidoPor));
  // Último recordatorio de entrega por proceso.
  const recordatorios = await db
    .select({ propuestaId: recordatoriosSeguimiento.propuestaId, ultimo: sql<string>`to_char(max(${recordatoriosSeguimiento.creadoEn}) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')` })
    .from(recordatoriosSeguimiento)
    .where(eq(recordatoriosSeguimiento.rolRemitente, "asistencia_academica"))
    .groupBy(recordatoriosSeguimiento.propuestaId);
  const ultimos = new Map<number, string>(recordatorios.map((r) => [r.propuestaId, r.ultimo]));
  const hoy = hoyISOElSalvador();
  const salida: FilaExpediente[] = [];
  for (const f of filas) {
    const ids = await destinatariosPropuesta(f.id);
    const gente = ids.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, correo: usuarios.correo }).from(usuarios).where(inArray(usuarios.id, ids)) : [];
    const e = entregas.find((x) => x.e.propuestaId === f.id);
    const limite = f.limite ? String(f.limite) : null;
    const s = situacionEntrega(!!e, limite, hoy);
    salida.push({
      propuestaId: f.id,
      titulo: f.titulo ?? "Sin título",
      modalidad: f.tipo,
      carreraId: f.carreraId,
      carrera: f.carrera,
      facultad: f.facultad,
      periodoId: f.periodoId,
      cohorte: f.cohorte,
      egresados: ids.map((id) => gente.find((g) => g.id === id)).filter((x): x is NonNullable<typeof x> => !!x),
      finalizacionAcademica: f.en!.toISOString(),
      fechaLimite: limite,
      situacion: s.situacion,
      dias: s.dias,
      entrega: e ? { numero: e.e.numeroConstancia, recibidoEn: e.e.recibidoEn.toISOString(), recibidoPor: e.nombre, entregadoPor: e.e.entregadoPor } : null,
      ultimoRecordatorio: ultimos.get(f.id) ?? null,
    });
  }
  return salida;
}

/** La entrega de un proceso, o null («Pendiente de entrega física» si ya tiene finalización académica). */
export async function entregaDe(propuestaId: number) {
  const [e] = await db
    .select({ e: entregasExpediente, nombre: usuarios.nombreCompleto })
    .from(entregasExpediente)
    .innerJoin(usuarios, eq(usuarios.id, entregasExpediente.recibidoPor))
    .where(eq(entregasExpediente.propuestaId, propuestaId));
  if (!e) return null;
  return {
    id: e.e.id,
    numero: e.e.numeroConstancia,
    recibidoEn: e.e.recibidoEn.toISOString(),
    recibidoPor: e.nombre,
    entregadoPor: e.e.entregadoPor,
    observaciones: e.e.observaciones,
    datos: leerDatosEntrega(e.e.datos),
  };
}

/** Copia de lo que se entrega (RN-11), para guardarla con la entrega. */
export async function datosParaEntrega(propuestaId: number): Promise<DatosEntrega | null> {
  const fila = (await expedientes()).find((f) => f.propuestaId === propuestaId);
  if (!fila) return null;
  return {
    egresados: fila.egresados.map(({ id, nombre, carnet }) => ({ id, nombre, carnet })),
    titulo: fila.titulo,
    modalidad: fila.modalidad,
    carrera: fila.carrera,
    facultad: fila.facultad,
    cohorte: fila.cohorte,
    finalizacionAcademica: fila.finalizacionAcademica,
  };
}

/** Siguiente correlativo del año para la constancia. */
export async function siguienteCorrelativo(anio: number): Promise<number> {
  const [u] = await db.select({ n: entregasExpediente.numeroConstancia }).from(entregasExpediente)
    .where(like(entregasExpediente.numeroConstancia, `CR-${anio}-%`))
    .orderBy(desc(entregasExpediente.numeroConstancia)).limit(1);
  return u ? Number(u.n.split("-")[2]) + 1 : 1;
}
