"use server";

import { db } from "@/lib/db";
import { cohorteConfigBitacora, periodos, usuarios, propuestas } from "@/lib/schema";
import { eq, and, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { cambiosDeFechas, fechasInformesCohorte, revisarFechasCohorte, type FechasCriticas } from "@/lib/fechasCohorte";
import { MINIMO_JUSTIFICACION, cohorteIniciada } from "@/lib/configCohorte";
import { isoDia } from "@/lib/seguimientoCohortes";

/**
 * Lo que llega del formulario de la cohorte (specs/FECHAS_CRITICAS_COHORTE.md, F1): el nombre y las seis fechas
 * críticas. Las fechas máximas de los informes (fecha 7) no llegan: las calcula el servidor desde la finalización del
 * período técnico. La visita del asesor sale de la ficha (D5); sus columnas se llenan solo porque son obligatorias.
 */
export type PeriodoData = FechasCriticas & { nombre: string };

export type ResultadoPeriodo =
  | { success: true; avisos: string[] }
  | { success: false; error: string; pideJustificacion?: boolean };

const limpiar = (d: PeriodoData): PeriodoData => ({
  nombre: (d.nombre ?? "").trim(),
  inicioRecepcion: d.inicioRecepcion,
  finRecepcion: d.finRecepcion,
  maxAprobacionPropuesta: d.maxAprobacionPropuesta,
  maxInicioProceso: d.maxInicioProceso,
  maxAprobacionFinal: d.maxAprobacionFinal,
  finPeriodoAdministrativo: d.finPeriodoAdministrativo,
});

/** Valida y arma la fila: las seis fechas y las de los informes calculadas. */
function armar(d: PeriodoData): { error: string } | { fila: typeof periodos.$inferInsert; avisos: string[] } {
  if (!d.nombre) return { error: "Escribe el nombre de la cohorte." };
  const { errores, avisos } = revisarFechasCohorte(d);
  if (errores.length) return { error: errores.join(" ") };
  return { fila: { ...d, ...fechasInformesCohorte(d.maxAprobacionFinal) }, avisos };
}

async function exigirSuperadmin() {
  const s = await getSession();
  return s && s.rol === "admin" ? s : null;
}

export async function createPeriodo(data: PeriodoData): Promise<ResultadoPeriodo> {
  try {
    if (!(await exigirSuperadmin())) return { success: false, error: "Solo el superadministrador puede crear cohortes." };
    const r = armar(limpiar(data));
    if ("error" in r) return { success: false, error: r.error };
    await db.insert(periodos).values({ ...r.fila, activo: true });
    revalidatePath("/admin/periodos");
    return { success: true, avisos: r.avisos };
  } catch (error: any) {
    console.error("Error creating periodo:", error);
    return { success: false, error: error.code === "23505" ? "Ya existe una cohorte con ese nombre." : "No se pudo crear la cohorte." };
  }
}

/**
 * Desde el inicio de la recepción, cambiar las fechas pide justificación y queda en la bitácora de la cohorte (igual que
 * la configuración de participantes, CONFIGURACION_COHORTE.md respuesta 6).
 */
export async function updatePeriodo(id: number, data: PeriodoData, justificacion?: string | null): Promise<ResultadoPeriodo> {
  try {
    const s = await exigirSuperadmin();
    if (!s) return { success: false, error: "Solo el superadministrador puede editar cohortes." };
    const [actual] = await db.select().from(periodos).where(eq(periodos.id, id)).limit(1);
    if (!actual) return { success: false, error: "La cohorte no existe." };
    const r = armar(limpiar(data));
    if ("error" in r) return { success: false, error: r.error };

    const cambios = cambiosDeFechas(actual, { ...r.fila } as FechasCriticas & { nombre: string });
    if (actual.maxInformeFinal !== r.fila.maxInformeFinal || actual.maxPrimerInforme !== r.fila.maxPrimerInforme) {
      cambios.push("Fechas máximas de los informes recalculadas desde la finalización del período técnico");
    }
    if (cambios.length === 0) return { success: true, avisos: r.avisos };

    const texto = (justificacion ?? "").trim();
    if (cohorteIniciada(actual.inicioRecepcion, isoDia(new Date())) && texto.length < MINIMO_JUSTIFICACION) {
      return { success: false, pideJustificacion: true, error: `La recepción de esta cohorte ya inició: justifica el cambio (al menos ${MINIMO_JUSTIFICACION} caracteres).` };
    }

    await db.update(periodos).set(r.fila).where(eq(periodos.id, id));
    await db.insert(cohorteConfigBitacora).values({ periodoId: id, facultadId: null, adminId: s.userId, cambios, justificacion: texto || null });

    revalidatePath("/admin/periodos");
    revalidatePath(`/admin/periodos/${id}/configuracion`);
    return { success: true, avisos: r.avisos };
  } catch (error: any) {
    console.error("Error updating periodo:", error);
    return { success: false, error: error.code === "23505" ? "Ya existe una cohorte con ese nombre." : "No se pudo guardar la cohorte." };
  }
}

export async function togglePeriodoActivo(id: number, current: boolean) {
  try {
    if (!(await exigirSuperadmin())) return { success: false, error: "Solo el superadministrador puede abrir o cerrar cohortes." };
    await db
      .update(periodos)
      .set({ activo: !current })
      .where(eq(periodos.id, id));
    revalidatePath("/admin/periodos");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deletePeriodo(id: number) {
  try {
    if (!(await exigirSuperadmin())) return { success: false, error: "Solo el superadministrador puede eliminar cohortes." };
    const [periodo] = await db.select().from(periodos).where(eq(periodos.id, id)).limit(1);
    if (!periodo) {
      return { success: false, error: "El ciclo académico no existe." };
    }

    // 1. Validar usuarios activos en la cohorte
    const activeUsers = await db
      .select({ count: sql<number>`count(*)` })
      .from(usuarios)
      .where(and(eq(usuarios.cohorte, periodo.nombre), eq(usuarios.activo, true)));

    const countActive = Number(activeUsers[0]?.count || 0);

    // Revisar usuarios con cohortesAsignadas
    const allUsers = await db.select().from(usuarios).where(eq(usuarios.activo, true));
    const activeInCohortesAsignadas = allUsers.filter((u) => {
      if (u.cohorte === periodo.nombre) return true;
      if (Array.isArray(u.cohortesAsignadas)) {
        return (u.cohortesAsignadas as any[]).some(
          (c) => c.cohorte === periodo.nombre && c.activa !== false
        );
      }
      return false;
    }).length;

    const totalActive = Math.max(countActive, activeInCohortesAsignadas);

    if (totalActive > 0) {
      return {
        success: false,
        error: `No se puede eliminar la cohorte "${periodo.nombre}" porque existen ${totalActive} usuario(s) activo(s) asignados a ella.`,
      };
    }

    // 2. Validar si existen propuestas en este periodo
    const propRes = await db
      .select({ count: sql<number>`count(*)` })
      .from(propuestas)
      .where(eq(propuestas.periodoId, id));

    const propCount = Number(propRes[0]?.count || 0);
    if (propCount > 0) {
      return {
        success: false,
        error: `No se puede eliminar el ciclo "${periodo.nombre}" porque existen ${propCount} propuesta(s) de egresados vinculadas a este ciclo.`,
      };
    }

    await db.delete(periodos).where(eq(periodos.id, id));
    revalidatePath("/admin/periodos");
    return { success: true };
  } catch (error: any) {
    if (error.code === "23503") {
      return {
        success: false,
        error: "No se puede eliminar porque existen registros vinculados a este ciclo.",
      };
    }
    return { success: false, error: error.message };
  }
}
