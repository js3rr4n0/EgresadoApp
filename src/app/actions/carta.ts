"use server";

import { db } from "@/lib/db";
import { cartasAceptacion } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { motivoNoEditable, puedeLeerPropuesta } from "@/lib/propuestaEditable";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { erroresFechasCarta } from "@/lib/reglasCarta";
import { cohorteDeCarta, reglasCartaDePropuesta } from "@/lib/reglasCartaServidor";

export async function getCartaAceptacion(propuestaId: number) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return null;
  // FE1: solo el líder o un integrante aceptado
  if (!(await puedeLeerPropuesta(propuestaId, session.userId))) return null;

  const results = await db.select().from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId)).limit(1);
  return results.length > 0 ? results[0] : null;
}

export async function saveCartaAceptacion(formData: FormData) {
  try {
    const session = await getSession();
    if (!session || session.rol !== "egresado") {
      return { success: false, error: "No autorizado" };
    }

    const propuestaId = parseInt(formData.get("propuestaId") as string);
    const fechaEmision = formData.get("fechaEmision") as string;
    const fechaInicio = formData.get("fechaInicio") as string;
    const fechaFin = formData.get("fechaFin") as string;
    const isPartial = formData.get("isPartial") === "true";

    // FE1: solo el líder, con la propuesta en redacción y editable
    const motivo = await motivoNoEditable(propuestaId, session.userId);
    if (motivo) return { success: false, error: motivo };

    // FE1: la emisión de la carta no puede ser futura (hoy en El Salvador), también al subir solo un archivo
    if (fechaEmision && fechaEmision > hoyISOElSalvador()) {
      return { success: false, error: "La fecha de emisión de la carta no puede ser posterior a hoy." };
    }

    // FE2/FE3: las mismas reglas que el formulario, con los días y la duración de la ficha y el cierre de la cohorte
    if (!isPartial) {
      const errores = erroresFechasCarta(
        { emision: fechaEmision || "", inicio: fechaInicio || "", fin: fechaFin || "" },
        await reglasCartaDePropuesta(propuestaId),
        hoyISOElSalvador(),
        await cohorteDeCarta(propuestaId),
      );
      if (errores.length) return { success: false, error: errores.join(" ") };
    }

    const archivoFile = formData.get("archivoPdf") as File | null;
    const firmaFile = formData.get("emisorFirma") as File | null;

    let archivoUrl = undefined;
    if (archivoFile && archivoFile.size > 0) {
      const buffer = Buffer.from(await archivoFile.arrayBuffer());
      const base64String = buffer.toString("base64");
      archivoUrl = `data:${archivoFile.type};base64,${base64String}`;
    }

    let emisorFirmaUrl = undefined;
    if (firmaFile && firmaFile.size > 0) {
      const buffer = Buffer.from(await firmaFile.arrayBuffer());
      const base64String = buffer.toString("base64");
      emisorFirmaUrl = `data:${firmaFile.type};base64,${base64String}`;
    }

    const cartaData: any = {
      propuestaId,
      bloqueada: !isPartial // Se bloquea al guardar exitosamente si NO es parcial
    };
    
    if (fechaEmision) cartaData.fechaEmision = fechaEmision;
    if (fechaInicio) cartaData.fechaInicio = fechaInicio;
    if (fechaFin) cartaData.fechaFin = fechaFin;
    if (formData.get("emisorNombre")) cartaData.emisorNombre = formData.get("emisorNombre") as string;
    if (formData.get("emisorCargo")) cartaData.emisorCargo = formData.get("emisorCargo") as string;

    if (formData.get("supTitulo")) cartaData.supTitulo = formData.get("supTitulo") as string;
    if (formData.get("supNombres")) cartaData.supNombres = formData.get("supNombres") as string;
    if (formData.get("supApellidos")) cartaData.supApellidos = formData.get("supApellidos") as string;
    if (formData.get("supCargo")) cartaData.supCargo = formData.get("supCargo") as string;
    if (formData.get("supTelefono")) cartaData.supTelefono = formData.get("supTelefono") as string;
    if (formData.get("supCorreo")) cartaData.supCorreo = formData.get("supCorreo") as string;

    if (archivoUrl) cartaData.archivoUrl = archivoUrl;
    if (emisorFirmaUrl) cartaData.emisorFirmaUrl = emisorFirmaUrl;

    // Upsert logic
    const existing = await db.select().from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId)).limit(1);
    
    if (existing.length > 0) {
      await db.update(cartasAceptacion).set(cartaData).where(eq(cartasAceptacion.propuestaId, propuestaId));
    } else {
      await db.insert(cartasAceptacion).values(cartaData);
    }

    revalidatePath("/egresado");
    revalidatePath("/egresado/redactar");
    return { success: true };
  } catch (error: any) {
    console.error("Error saving carta:", error);
    return { success: false, error: "Error al guardar la carta de aceptación." };
  }
}
