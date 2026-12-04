import "server-only";
// G5 (specs/SEGUIMIENTO_COORDINADOR.md): lectura de los recordatorios enviados desde el seguimiento. Los usan la tarjeta
// de cada proceso (último recordatorio) y los informes del administrador (avisos de retraso reales).

import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { recordatoriosSeguimiento, usuarios } from "@/lib/schema";
import { formatearFechaHoraElSalvador } from "@/lib/periodosPasantia";

export interface ResumenAvisos {
  total: number;
  alEgresado: number;
  alAsesor: number;
  /** Último recordatorio: a quién y cuándo (ISO). */
  ultimo: { destinatario: "egresado" | "asesor"; fecha: string } | null;
  /** Fechas de todos, del más reciente al más antiguo (AAAA-MM-DD). */
  fechas: string[];
}

export const SIN_AVISOS: ResumenAvisos = { total: 0, alEgresado: 0, alAsesor: 0, ultimo: null, fechas: [] };

export async function avisosPorPropuesta(propuestaIds: number[]): Promise<Map<number, ResumenAvisos>> {
  const m = new Map<number, ResumenAvisos>();
  if (!propuestaIds.length) return m;
  const filas = await db
    .select({ propuestaId: recordatoriosSeguimiento.propuestaId, destinatario: recordatoriosSeguimiento.destinatario, creadoEn: recordatoriosSeguimiento.creadoEn })
    .from(recordatoriosSeguimiento)
    .where(inArray(recordatoriosSeguimiento.propuestaId, propuestaIds))
    .orderBy(desc(recordatoriosSeguimiento.creadoEn));
  for (const f of filas) {
    const a = m.get(f.propuestaId) ?? { ...SIN_AVISOS, fechas: [] };
    const destinatario = f.destinatario === "asesor" ? "asesor" : "egresado";
    a.total++;
    if (destinatario === "asesor") a.alAsesor++;
    else a.alEgresado++;
    if (!a.ultimo) a.ultimo = { destinatario, fecha: f.creadoEn.toISOString() };
    a.fechas.push(f.creadoEn.toISOString().slice(0, 10));
    m.set(f.propuestaId, a);
  }
  return m;
}

/** SC1 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): un recordatorio adicional enviado, listo para mostrar. */
export interface RecordatorioEnviado {
  id: number;
  /** ISO, para ordenar. */
  fecha: string;
  /** «4 de diciembre de 2026, 03:14 p. m.», en hora de El Salvador. */
  fechaTexto: string;
  /** Días desde que se envió. */
  dias: number;
  destinatario: "egresado" | "asesor";
  remitente: string;
  rolRemitente: string;
  motivo: string | null;
  mensaje: string;
}

/** Recordatorios adicionales de cada proceso, del más reciente al más antiguo. */
export async function recordatoriosPorPropuesta(propuestaIds: number[]): Promise<Map<number, RecordatorioEnviado[]>> {
  const m = new Map<number, RecordatorioEnviado[]>();
  if (!propuestaIds.length) return m;
  const filas = await db
    .select({
      id: recordatoriosSeguimiento.id,
      propuestaId: recordatoriosSeguimiento.propuestaId,
      destinatario: recordatoriosSeguimiento.destinatario,
      rolRemitente: recordatoriosSeguimiento.rolRemitente,
      motivo: recordatoriosSeguimiento.motivo,
      mensaje: recordatoriosSeguimiento.mensaje,
      creadoEn: recordatoriosSeguimiento.creadoEn,
      remitente: usuarios.nombreCompleto,
    })
    .from(recordatoriosSeguimiento)
    .leftJoin(usuarios, eq(usuarios.id, recordatoriosSeguimiento.enviadoPor))
    .where(inArray(recordatoriosSeguimiento.propuestaId, propuestaIds))
    .orderBy(desc(recordatoriosSeguimiento.creadoEn));
  for (const f of filas) {
    const lista = m.get(f.propuestaId) ?? [];
    lista.push({
      id: f.id,
      fecha: f.creadoEn.toISOString(),
      fechaTexto: formatearFechaHoraElSalvador(f.creadoEn) ?? "",
      dias: Math.max(0, Math.floor((Date.now() - f.creadoEn.getTime()) / 86_400_000)),
      destinatario: f.destinatario === "asesor" ? "asesor" : "egresado",
      remitente: f.remitente ?? "Usuario eliminado",
      rolRemitente: f.rolRemitente,
      motivo: f.motivo,
      mensaje: f.mensaje,
    });
    m.set(f.propuestaId, lista);
  }
  return m;
}

/** Texto para los informes: «Sin avisos» o «2 avisos (1 al egresado, 1 al asesor), último el 2026-11-30». */
export function textoAvisos(a: ResumenAvisos | undefined): string {
  if (!a || !a.total) return "Sin avisos";
  const partes = [a.alEgresado ? `${a.alEgresado} al egresado` : null, a.alAsesor ? `${a.alAsesor} al asesor` : null].filter(Boolean).join(", ");
  return `${a.total} aviso${a.total === 1 ? "" : "s"} (${partes}), último el ${a.fechas[0]}`;
}
