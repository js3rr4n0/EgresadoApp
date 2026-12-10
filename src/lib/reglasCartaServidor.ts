import "server-only";
// FE2/FE3: reglas de la carta y fechas de la cohorte de una propuesta (servidor). Ver lib/reglasCarta.ts.

import { fichaDePropuesta, espaciosPropuesta } from "@/lib/fichas/fichaDePropuesta";
import { reglasDeDefinicion } from "@/lib/reglasPasantia";
import { cohorteDePropuesta } from "@/lib/reglasCohorteServidor";
import { db } from "@/lib/db";
import { propuestas } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { reglasCartaDe, type FechasCohorteCarta, type ReglasCarta } from "@/lib/reglasCarta";

export async function reglasCartaDePropuesta(propuestaId: number): Promise<ReglasCarta> {
  const [p] = await db.select({ tipo: propuestas.tipo }).from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  const ficha = await fichaDePropuesta(propuestaId);
  if (!ficha) return reglasCartaDe(null, null, p?.tipo ?? "");
  const carta = espaciosPropuesta(ficha.definicion).find((e) => e.elemento === "carta");
  const tieneEjecucion = ficha.definicion.etapas.some((e) => e.tipo === "ejecucion");
  const duracion = tieneEjecucion ? reglasDeDefinicion(ficha.definicion as { etapas?: unknown[] }).duracionDias : null;
  return reglasCartaDe(carta?.parametros, duracion, p?.tipo ?? "");
}

export async function cohorteDeCarta(propuestaId: number): Promise<FechasCohorteCarta | null> {
  const c = await cohorteDePropuesta(propuestaId);
  return c ? { inicioMinimo: c.maxInicioProceso || null, finTecnico: c.maxAprobacionFinal || null, cierre: c.finPeriodoAdministrativo || null } : null;
}
