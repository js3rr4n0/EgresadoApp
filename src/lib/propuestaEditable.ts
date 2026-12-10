import "server-only";
// FE1 (specs/REDACTAR_FECHAS_ELEMENTOS.md): quién puede guardar los pasos de la propuesta. Mismas condiciones con las que
// el asistente deja editar (egresado/redactar/page.tsx: isFormLocked) y con las que se envía (enviarPropuesta):
// la propuesta es del egresado (líder), está en redacción, no está bloqueada y no tiene otra propuesta enviada o aprobada.
import { and, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrantesProyecto, propuestas } from "@/lib/schema";

/** Devuelve el motivo por el que no se puede guardar, o null si se puede. */
export async function motivoNoEditable(propuestaId: number, egresadoId: number): Promise<string | null> {
  if (!Number.isInteger(propuestaId) || propuestaId <= 0) return "Propuesta no válida.";
  const [p] = await db
    .select({ egresadoId: propuestas.egresadoId, estado: propuestas.estado, bloqueada: propuestas.bloqueada })
    .from(propuestas)
    .where(eq(propuestas.id, propuestaId))
    .limit(1);
  if (!p) return "Propuesta no encontrada.";
  if (p.egresadoId !== egresadoId) return "Solo el líder del equipo puede modificar esta propuesta.";
  if (p.estado !== "redactando" || p.bloqueada) return "La propuesta no se puede modificar en su estado actual.";
  const [otra] = await db
    .select({ id: propuestas.id })
    .from(propuestas)
    .where(and(eq(propuestas.egresadoId, egresadoId), ne(propuestas.id, propuestaId), inArray(propuestas.estado, ["enviada", "aprobada"])))
    .limit(1);
  if (otra) return "Tienes otra propuesta enviada o aprobada: esta queda en solo lectura.";
  return null;
}

/** FE1: puede leer los datos de la propuesta su líder o un integrante aceptado del equipo. */
export async function puedeLeerPropuesta(propuestaId: number, egresadoId: number): Promise<boolean> {
  if (!Number.isInteger(propuestaId) || propuestaId <= 0) return false;
  const [p] = await db.select({ egresadoId: propuestas.egresadoId }).from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!p) return false;
  if (p.egresadoId === egresadoId) return true;
  const [m] = await db
    .select({ id: integrantesProyecto.id })
    .from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), eq(integrantesProyecto.egresadoId, egresadoId), eq(integrantesProyecto.estado, "aceptado")))
    .limit(1);
  return !!m;
}
