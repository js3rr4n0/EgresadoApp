"use server";

// Bandeja del asesor para proyecto e investigación (recorrido integral, H21). El cálculo está en
// lib/bandejaFichasServidor.ts, que comparte con el seguimiento del coordinador. La bandeja de pasantía
// (registrosActividad.ts) no cambia.
import { db } from "@/lib/db";
import { propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { and, eq, inArray } from "drizzle-orm";
import { entradasBandejaFichas, MODALIDADES_FICHA, type EntradaBandejaFicha } from "@/lib/bandejaFichasServidor";

export type { EntradaBandejaFicha, TipoBandejaFicha } from "@/lib/bandejaFichasServidor";

export async function getBandejaFichasAsesor(): Promise<{ entradas: EntradaBandejaFicha[]; tienePropuestas: boolean }> {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return { entradas: [], tienePropuestas: false };
  const props = await db
    .select({ id: propuestas.id })
    .from(propuestas)
    .where(and(eq(propuestas.asesorId, session.userId), inArray(propuestas.tipo, MODALIDADES_FICHA)));
  if (props.length === 0) return { entradas: [], tienePropuestas: false };
  return { entradas: await entradasBandejaFichas(props.map((p) => p.id)), tienePropuestas: true };
}
