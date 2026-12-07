"use server";
// F3 (specs/FECHAS_CRITICAS_COHORTE.md): el superadministrador autoriza o revoca casos especiales sobre las fechas de la
// cohorte (D6). Cada uno pide un motivo; seguir después del cierre administrativo pide además la referencia del aval de
// la universidad (D8).
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { autorizacionesCohorte, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { MINIMO_JUSTIFICACION } from "@/lib/configCohorte";
import { NOMBRE_AUTORIZACION, PIDE_AVAL, TIPOS_AUTORIZACION, type TipoAutorizacion } from "@/lib/fechasCohorte";

type Resultado = { success: true } | { success: false; error: string };

async function superadmin() {
  const s = await getSession();
  return s && s.rol === "admin" ? s : null;
}

export async function otorgarAutorizacion(propuestaId: number, tipo: TipoAutorizacion, motivo: string, referenciaAval?: string): Promise<Resultado> {
  const s = await superadmin();
  if (!s) return { success: false, error: "Solo el superadministrador puede autorizar casos especiales." };
  if (!TIPOS_AUTORIZACION.includes(tipo)) return { success: false, error: "Tipo de caso especial no válido." };
  const texto = motivo.trim();
  if (texto.length < MINIMO_JUSTIFICACION) return { success: false, error: `Escribe el motivo (al menos ${MINIMO_JUSTIFICACION} caracteres).` };
  const aval = referenciaAval?.trim() || null;
  if (PIDE_AVAL[tipo] && !aval) return { success: false, error: "Escribe la referencia del aval de la universidad." };
  const [p] = await db.select({ id: propuestas.id }).from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!p) return { success: false, error: "Propuesta no encontrada." };
  const [ya] = await db
    .select({ id: autorizacionesCohorte.id })
    .from(autorizacionesCohorte)
    .where(and(eq(autorizacionesCohorte.propuestaId, propuestaId), eq(autorizacionesCohorte.tipo, tipo), eq(autorizacionesCohorte.vigente, true)))
    .limit(1);
  if (ya) return { success: false, error: `La propuesta ya tiene «${NOMBRE_AUTORIZACION[tipo]}» vigente.` };
  await db.insert(autorizacionesCohorte).values({ propuestaId, tipo, motivo: texto, referenciaAval: aval, otorgadaPor: s.userId });
  revalidatePath(`/admin/propuestas/${propuestaId}`);
  return { success: true };
}

export async function revocarAutorizacion(autorizacionId: number, motivo: string): Promise<Resultado> {
  const s = await superadmin();
  if (!s) return { success: false, error: "Solo el superadministrador puede revocar casos especiales." };
  const texto = motivo.trim();
  if (texto.length < MINIMO_JUSTIFICACION) return { success: false, error: `Escribe el motivo (al menos ${MINIMO_JUSTIFICACION} caracteres).` };
  const [a] = await db.select().from(autorizacionesCohorte).where(eq(autorizacionesCohorte.id, autorizacionId)).limit(1);
  if (!a) return { success: false, error: "Caso especial no encontrado." };
  if (!a.vigente) return { success: false, error: "Ese caso especial ya estaba revocado." };
  await db
    .update(autorizacionesCohorte)
    .set({ vigente: false, revocadaPor: s.userId, revocadaEn: new Date(), motivoRevocacion: texto })
    .where(eq(autorizacionesCohorte.id, autorizacionId));
  revalidatePath(`/admin/propuestas/${a.propuestaId}`);
  return { success: true };
}
