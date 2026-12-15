import "server-only";
// Cambios al cronograma aprobados (CC6, specs/CAMBIOS_CRONOGRAMA.md §4.7), para los documentos: informe final,
// cronograma para firmar e informe del período. Solo lee: quien llama ya comprobó el acceso a la propuesta.
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { solicitudesCambioPlan, usuarios } from "@/lib/schema";
import { aISOLocal } from "@/lib/periodosPasantia";
import { describirCambio, type DetalleCambioPlan } from "@/lib/fichas/cambiosPlan";
import type { ModificacionAutorizada } from "@/lib/fichas/documentoCambiosPlan";

export async function modificacionesAutorizadas(propuestaId: number, columnas: { texto: string }[]): Promise<ModificacionAutorizada[]> {
  const filas = await db
    .select({ detalle: solicitudesCambioPlan.detalle, justificacion: solicitudesCambioPlan.justificacion, respuesta: solicitudesCambioPlan.respuestaAsesor,
      revisadoEn: solicitudesCambioPlan.revisadoEn, creadaEn: solicitudesCambioPlan.creadaEn, aprobadoPor: usuarios.nombreCompleto })
    .from(solicitudesCambioPlan)
    .leftJoin(usuarios, eq(usuarios.id, solicitudesCambioPlan.revisadoPor))
    .where(and(eq(solicitudesCambioPlan.propuestaId, propuestaId), eq(solicitudesCambioPlan.estado, "aprobada")))
    .orderBy(asc(solicitudesCambioPlan.revisadoEn));
  return filas.map((f) => ({
    fecha: aISOLocal(f.revisadoEn ?? f.creadaEn),
    descripcion: describirCambio(f.detalle as DetalleCambioPlan, columnas),
    justificacion: f.justificacion,
    aprobadoPor: f.aprobadoPor ?? null,
    respuesta: f.respuesta?.trim() || null,
  }));
}
