import "server-only";
// G5 (specs/SEGUIMIENTO_COORDINADOR.md): lectura de los recordatorios enviados desde el seguimiento. Los usan la tarjeta
// de cada proceso (último recordatorio) y los informes del administrador (avisos de retraso reales).

import { desc, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { recordatoriosSeguimiento } from "@/lib/schema";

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

/** Texto para los informes: «Sin avisos» o «2 avisos (1 al egresado, 1 al asesor), último el 2026-11-30». */
export function textoAvisos(a: ResumenAvisos | undefined): string {
  if (!a || !a.total) return "Sin avisos";
  const partes = [a.alEgresado ? `${a.alEgresado} al egresado` : null, a.alAsesor ? `${a.alAsesor} al asesor` : null].filter(Boolean).join(", ");
  return `${a.total} aviso${a.total === 1 ? "" : "s"} (${partes}), último el ${a.fechas[0]}`;
}
