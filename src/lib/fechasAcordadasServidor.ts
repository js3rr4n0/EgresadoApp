import "server-only";
// PC4 (specs/PRIMER_CONTACTO_AJUSTES.md): las fechas acordadas en el informe de primer contacto (visita y carta) como
// pendientes del asesor. Se leen de `informes_primer_contacto.acuerdos` de los informes enviados; no hay tabla aparte.

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesPrimerContacto, propuestas, usuarios } from "@/lib/schema";
import { fechasAcordadas, leerAcuerdos, type FechaAcordada } from "@/lib/acuerdosPrimerContacto";

/** Procesos en curso: las fechas de procesos cerrados, anulados o dados de baja ya no se muestran. */
export const ESTADOS_CON_FECHAS = ["aprobada", "primer_contacto_completado", "en_ejecucion"];

export interface FechaAcordadaProceso extends FechaAcordada {
  informeId: number;
  propuestaId: number;
  numero: number;
  tipo: string;
  titulo: string | null;
  egresado: string;
}

/** Las fechas del asesor que todavía no marcó como hechas, la más cercana primero. */
export async function fechasAcordadasAsesor(asesorId: number): Promise<FechaAcordadaProceso[]> {
  const filas = await db
    .select({
      informeId: informesPrimerContacto.id,
      acuerdos: informesPrimerContacto.acuerdos,
      propuestaId: propuestas.id,
      numero: propuestas.id, // número de la propuesta, como en toda la app
      tipo: propuestas.tipo,
      titulo: propuestas.titulo,
      egresado: usuarios.nombreCompleto,
    })
    .from(informesPrimerContacto)
    .innerJoin(propuestas, eq(propuestas.id, informesPrimerContacto.propuestaId))
    .leftJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .where(and(eq(propuestas.asesorId, asesorId), eq(informesPrimerContacto.estado, "enviado"), inArray(propuestas.estado, ESTADOS_CON_FECHAS)));
  return filas
    .filter((f) => f.acuerdos)
    .flatMap((f) =>
      fechasAcordadas(leerAcuerdos(f.acuerdos))
        .filter((x) => !x.hechaEn)
        .map((x) => ({ ...x, informeId: f.informeId, propuestaId: f.propuestaId, numero: f.numero, tipo: f.tipo, titulo: f.titulo, egresado: f.egresado ?? "Egresado" })),
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

