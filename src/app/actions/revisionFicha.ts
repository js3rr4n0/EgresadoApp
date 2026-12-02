"use server";
// Borrador de la revisión del asesor con fichas (R1, specs/fichas/REVISION_ASESOR.md): lo que lleva comentado antes de
// registrar la revisión, por ámbito (por ejemplo «registros:2:5»: los registros del período 2 del integrante 5). Solo el
// asesor asignado a la propuesta.

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { borradoresRevisionFicha, propuestas } from "@/lib/schema";
import { leerComentariosRevision, type ComentariosRevision } from "@/lib/revision/comentarios";
import { configRevisionDePropuesta } from "@/lib/revision/configRevisionPropuesta";
import type { ConfigRevision } from "@/lib/revision/configRevision";

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string };

export interface BorradorRevision {
  comentarios: Record<string, ComentariosRevision>;
  vistas: string[];
  actualizadoEn: string | null;
}

/** Casillas de la ficha: las de los registros y las de los productos (R3). */
const idsCasillas = (c: ConfigRevision) => [...c.observaciones, ...c.observacionesProductos].map((o) => o.id);

const AMBITO_VALIDO = /^[a-z_]+(:[A-Za-z0-9_-]+){0,4}$/;

async function asesorDe(propuestaId: number) {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return null;
  const [p] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  return p?.asesorId === session.userId ? session : null;
}

/** Casillas de la rúbrica y límite de revisión de la propuesta (los de su ficha). */
export async function getConfigRevision(propuestaId: number): Promise<Resultado<{ config: ConfigRevision }>> {
  if (!(await asesorDe(propuestaId))) return { success: false, error: "No autorizado" };
  return { success: true, config: await configRevisionDePropuesta(propuestaId) };
}

export async function getBorradorRevisionFicha(propuestaId: number, ambito: string): Promise<Resultado<{ borrador: BorradorRevision }>> {
  if (!AMBITO_VALIDO.test(ambito)) return { success: false, error: "Ámbito no válido." };
  if (!(await asesorDe(propuestaId))) return { success: false, error: "No autorizado" };
  const [fila] = await db.select().from(borradoresRevisionFicha)
    .where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, ambito))).limit(1);
  const ids = idsCasillas(await configRevisionDePropuesta(propuestaId));
  const datos = (fila?.datos ?? {}) as { comentarios?: Record<string, unknown>; vistas?: unknown };
  return {
    success: true,
    borrador: {
      comentarios: Object.fromEntries(Object.entries(datos.comentarios ?? {}).map(([k, v]) => [k, leerComentariosRevision(v, { observaciones: ids })])),
      vistas: Array.isArray(datos.vistas) ? datos.vistas.filter((x): x is string => typeof x === "string") : [],
      actualizadoEn: fila?.actualizadoEn ? fila.actualizadoEn.toISOString() : null,
    },
  };
}

export async function guardarBorradorRevisionFicha(propuestaId: number, ambito: string, datos: { comentarios: Record<string, ComentariosRevision>; vistas: string[] }): Promise<Resultado<{ guardadoEn: string }>> {
  if (!AMBITO_VALIDO.test(ambito)) return { success: false, error: "Ámbito no válido." };
  const session = await asesorDe(propuestaId);
  if (!session) return { success: false, error: "No autorizado" };
  const ids = idsCasillas(await configRevisionDePropuesta(propuestaId));
  const limpio = {
    comentarios: Object.fromEntries(Object.entries(datos.comentarios ?? {}).slice(0, 500).map(([k, v]) => [String(k).slice(0, 120), leerComentariosRevision(v, { observaciones: ids })])),
    vistas: (datos.vistas ?? []).map(String).slice(0, 500),
  };
  const ahora = new Date();
  await db.insert(borradoresRevisionFicha)
    .values({ propuestaId, ambito, asesorId: session.userId, datos: limpio, actualizadoEn: ahora })
    .onConflictDoUpdate({ target: [borradoresRevisionFicha.propuestaId, borradoresRevisionFicha.ambito], set: { datos: limpio, asesorId: session.userId, actualizadoEn: ahora } });
  return { success: true, guardadoEn: ahora.toISOString() };
}

/** Al registrar la revisión, el borrador se borra. */
export async function borrarBorradorRevisionFicha(propuestaId: number, ambito: string): Promise<Resultado> {
  if (!(await asesorDe(propuestaId))) return { success: false, error: "No autorizado" };
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, ambito)));
  return { success: true };
}
