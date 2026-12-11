// Proceso en curso del egresado: su propuesta, o la del equipo al que pertenece (PS1, specs/PASANTIA_PESTANAS.md).
// Solo servidor. Lo usan el menú y las pestañas que cambian según la modalidad.
import { and, desc, eq, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrantesProyecto, propuestas } from "@/lib/schema";

/** Estados en que la propuesta todavía no es «el proceso» del egresado. */
export const SIN_PROCESO = ["redactando", "rechazada", "anulada"];

export interface ProcesoEgresado {
  id: number;
  tipo: string;
  estado: string;
}

export async function procesoDelEgresado(userId: number): Promise<ProcesoEgresado | null> {
  const campos = { id: propuestas.id, tipo: propuestas.tipo, estado: propuestas.estado };
  const [propio] = await db.select(campos).from(propuestas)
    .where(and(eq(propuestas.egresadoId, userId), notInArray(propuestas.estado, SIN_PROCESO)))
    .orderBy(desc(propuestas.id)).limit(1);
  if (propio) return propio;
  const [deEquipo] = await db.select(campos).from(integrantesProyecto)
    .innerJoin(propuestas, eq(integrantesProyecto.propuestaId, propuestas.id))
    .where(and(eq(integrantesProyecto.egresadoId, userId), eq(integrantesProyecto.estado, "aceptado"), notInArray(propuestas.estado, SIN_PROCESO)))
    .orderBy(desc(propuestas.id)).limit(1);
  return deEquipo ?? null;
}
