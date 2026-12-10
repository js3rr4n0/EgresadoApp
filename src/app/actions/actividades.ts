"use server";

import { db } from "@/lib/db";
import { actividades, cartasAceptacion } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { motivoNoEditable, puedeLeerPropuesta } from "@/lib/propuestaEditable";

export async function getActividades(propuestaId: number) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return [];
  // FE1: solo el líder o un integrante aceptado
  if (!(await puedeLeerPropuesta(propuestaId, session.userId))) return [];

  const results = await db.select().from(actividades).where(eq(actividades.propuestaId, propuestaId));
  return results;
}

export async function saveActividades(propuestaId: number, actividadesData: any[]) {
  try {
    const session = await getSession();
    if (!session || session.rol !== "egresado") {
      return { success: false, error: "No autorizado" };
    }
    // FE1: solo el líder, con la propuesta en redacción y editable
    const motivo = await motivoNoEditable(propuestaId, session.userId);
    if (motivo) return { success: false, error: motivo };

    const { rawSql } = await import("@/lib/db");
    try {
      await rawSql`ALTER TABLE actividades ADD COLUMN IF NOT EXISTS descripcion_anterior text;`;
      await rawSql`ALTER TABLE actividades ADD COLUMN IF NOT EXISTS es_nueva boolean DEFAULT false;`;
      await rawSql`ALTER TABLE actividades ADD COLUMN IF NOT EXISTS es_modificada boolean DEFAULT false;`;
    } catch (e) {
      // Ignored if already exist
    }

    // 1. FE1: las fechas vienen de la carta de aceptación, que las valida; el cronograma ya no las reescribe
    const [carta] = await db.select({ fechaInicio: cartasAceptacion.fechaInicio, fechaFin: cartasAceptacion.fechaFin })
      .from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId)).limit(1);
    if (!carta?.fechaInicio || !carta?.fechaFin) {
      return { success: false, error: "Primero guarda la carta de aceptación con sus fechas." };
    }

    // 2. Fetch existing activities to calculate diffs (modified or newly added)
    const existingActs = await db.select().from(actividades).where(eq(actividades.propuestaId, propuestaId));
    const hasPriorActs = existingActs.length > 0;

    // 3. Delete old activities
    await db.delete(actividades).where(eq(actividades.propuestaId, propuestaId));

    // 4. Insert new activities with diff flags
    if (actividadesData.length > 0) {
      const toInsert = actividadesData.map(a => {
        const descTrimmed = a.descripcion ? a.descripcion.trim() : "";
        const titleTrimmed = a.titulo ? a.titulo.trim() : null;
        const match = existingActs.find(
          (old) => old.periodo === a.periodo && old.semana === a.semana && old.numero === a.numero
        );

        let descAnt: string | null = null;
        let titAnt: string | null = null;
        let isMod = false;
        let isNew = false;

        if (match) {
          const descChanged = match.descripcion !== descTrimmed;
          const titleChanged = (match.titulo || null) !== titleTrimmed;

          if (descChanged || titleChanged) {
            descAnt = match.descripcionAnterior || match.descripcion;
            titAnt = match.tituloAnterior || match.titulo || null;
            isMod = true;
          } else {
            descAnt = match.descripcionAnterior || null;
            titAnt = match.tituloAnterior || null;
            isMod = match.esModificada || false;
            isNew = match.esNueva || false;
          }
        } else if (hasPriorActs) {
          isNew = true;
        }

        return {
          propuestaId,
          periodo: a.periodo,
          semana: a.semana,
          numero: a.numero,
          titulo: titleTrimmed,
          descripcion: descTrimmed,
          tituloAnterior: titAnt,
          descripcionAnterior: descAnt,
          esModificada: isMod,
          esNueva: isNew,
        };
      });

      await db.insert(actividades).values(toInsert);
    }

    revalidatePath("/egresado");
    revalidatePath(`/asesor/propuestas/${propuestaId}`);
    return { success: true };
  } catch (error: any) {
    console.error("Error saving actividades:", error);
    return { success: false, error: "Error al guardar las actividades." };
  }
}
