import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrantesProyecto, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { procesoDelEgresado } from "@/lib/procesoEgresado";
import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import EjecucionProyecto from "@/components/proyecto/EjecucionProyecto";
import { getCambiosDeBitacora } from "@/app/actions/cambiosPlan";

/** Proyecto o investigación en ejecución del egresado (propio o de su equipo). Ambas modalidades usan el plan de trabajo. */
async function proyectoEnEjecucion(userId: number): Promise<number | null> {
  const [propia] = await db.select({ id: propuestas.id }).from(propuestas)
    .where(and(eq(propuestas.egresadoId, userId), inArray(propuestas.tipo, ["proyecto", "investigacion"]), inArray(propuestas.estado, ["en_ejecucion", "finalizada"]))).orderBy(desc(propuestas.id)).limit(1);
  if (propia) return propia.id;
  const [deEquipo] = await db.select({ id: propuestas.id }).from(integrantesProyecto)
    .innerJoin(propuestas, eq(integrantesProyecto.propuestaId, propuestas.id))
    .where(and(eq(integrantesProyecto.egresadoId, userId), eq(integrantesProyecto.estado, "aceptado"), inArray(propuestas.estado, ["en_ejecucion", "finalizada"])))
    .orderBy(desc(propuestas.id)).limit(1);
  return deEquipo?.id ?? null;
}

export default async function EjecucionEgresadoPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const params = await searchParams;
  const session = await getSession();
  if (!session) return null;
  // PS1: en pasantía, la ejecución del trabajo es la pantalla de reportes de actividades.
  if (!params.id && (await procesoDelEgresado(session.userId))?.tipo === "pasantia") redirect("/egresado/reportes");
  const id = params.id ? Number(params.id) : await proyectoEnEjecucion(session.userId);
  const res = id ? await getEjecucionProyecto(id, { lectura: true }) : null;
  if (!res || !res.success) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-border rounded-2xl text-center space-y-3 shadow-sm">
        <h1 className="text-lg font-bold text-card-dark">Ejecución del trabajo</h1>
        <p className="text-sm text-muted">{res && !res.success ? res.error : "Todavía no tienes un trabajo en ejecución. La ejecución empieza cuando se aprueba la propuesta y se completa el primer contacto."}</p>
        <Link href="/egresado" className="inline-block bg-brand-red text-white text-xs font-bold px-4 py-2.5 rounded-xl">Volver al panel</Link>
      </div>
    );
  }
  return <EjecucionProyecto datos={res.datos} cambiosBitacora={await getCambiosDeBitacora(res.datos.plan.propuesta.id)} />;
}
