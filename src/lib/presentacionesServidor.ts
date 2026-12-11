// CF3 (specs/CIERRE_PROCESO.md): datos de la agenda de presentaciones para las pantallas. Solo servidor.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha, propuestas } from "@/lib/schema";
import { leerPresentaciones, pasoPresentaciones, type PasoPresentaciones, type Presentaciones } from "@/lib/presentaciones";

export interface VistaPresentaciones {
  propuestaId: number;
  aprobado: boolean;
  aprobadoEn: string | null;
  paso: PasoPresentaciones;
  presentaciones: Presentaciones;
  /** El texto con que el asesor aprobó el informe final: base para el dictamen. */
  hayTextoAprobacion: boolean;
}

/** null si la modalidad no tiene presentaciones (pasantía) o no hay informe final. */
export async function vistaPresentaciones(propuestaId: number): Promise<VistaPresentaciones | null> {
  const [prop] = await db.select({ tipo: propuestas.tipo }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop || prop.tipo === "pasantia") return null;
  const [f] = await db.select({ estado: informesFinalesFicha.estado, aprobadoEn: informesFinalesFicha.aprobadoEn, presentaciones: informesFinalesFicha.presentaciones, comentarioFinal: informesFinalesFicha.comentarioFinal })
    .from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
  if (!f) return null;
  const aprobado = f.estado === "aprobado";
  const presentaciones = leerPresentaciones(f.presentaciones);
  return {
    propuestaId,
    aprobado,
    aprobadoEn: f.aprobadoEn ? f.aprobadoEn.toISOString() : null,
    paso: pasoPresentaciones(aprobado, presentaciones),
    presentaciones,
    hayTextoAprobacion: !!f.comentarioFinal?.trim(),
  };
}
