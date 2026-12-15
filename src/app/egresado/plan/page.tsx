import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { integrantesProyecto, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getPlanTrabajo } from "@/app/actions/planTrabajo";
import ProtocoloYPlan from "@/components/proyecto/ProtocoloYPlan";
import PlanPasantiaEgresado from "@/components/egresado/PlanPasantiaEgresado";
import { planPasantiaDe } from "@/lib/planPasantiaServidor";
import { procesoDelEgresado } from "@/lib/procesoEgresado";
import { getOpcionesDestinoCambio, getSolicitudesCambioEgresado } from "@/app/actions/cambiosActividad";
import { trabajaSinSupervisor } from "@/lib/constanciaSinSupervisorServidor";
import SolicitudesCambioActividad from "@/app/egresado/reportes/SolicitudesCambioActividad";

/** CC8 (specs/CAMBIOS_CRONOGRAMA.md): el recuadro de cambios al cronograma de la pasantía, que antes estaba en «Ejecución». */
async function cambiosCronogramaPasantia(propuestaId: number) {
  const [solicitudesRes, opcionesRes, sinSupervisor] = await Promise.all([
    getSolicitudesCambioEgresado(propuestaId),
    getOpcionesDestinoCambio(propuestaId),
    trabajaSinSupervisor(propuestaId),
  ]);
  const o = opcionesRes.success ? opcionesRes : null;
  const opciones = {
    meses: o?.meses ?? [],
    posicionActual: o?.posicionActual ?? { mes: 1, semana: 1 },
    actividades: o?.actividades ?? [],
    eliminacionesPorMes: o?.eliminacionesPorMes ?? {},
    maxEliminacionesPorMes: o?.maxEliminacionesPorMes ?? 1,
  };
  const solicitudes = solicitudesRes.success && solicitudesRes.solicitudes ? solicitudesRes.solicitudes : [];
  return <SolicitudesCambioActividad propuestaId={propuestaId} opciones={opciones} solicitudesIniciales={solicitudes} sinSupervisor={sinSupervisor} />;
}

/** Propuesta del egresado (propia o de su equipo) que ya está aprobada: la que tiene plan de trabajo. */
async function propuestaConPlan(userId: number): Promise<number | null> {
  const estados = ["aprobada", "primer_contacto_completado", "en_ejecucion", "finalizada"];
  const [propia] = await db.select({ id: propuestas.id }).from(propuestas)
    .where(and(eq(propuestas.egresadoId, userId), inArray(propuestas.estado, estados))).orderBy(desc(propuestas.id)).limit(1);
  if (propia) return propia.id;
  const [deEquipo] = await db.select({ id: propuestas.id }).from(integrantesProyecto)
    .innerJoin(propuestas, eq(integrantesProyecto.propuestaId, propuestas.id))
    .where(and(eq(integrantesProyecto.egresadoId, userId), eq(integrantesProyecto.estado, "aceptado"), inArray(propuestas.estado, estados)))
    .orderBy(desc(propuestas.id)).limit(1);
  return deEquipo?.id ?? null;
}

export default async function PlanTrabajoEgresadoPage({ searchParams }: { searchParams: Promise<{ id?: string; tab?: string; paso?: string; ver?: string }> }) {
  const params = await searchParams;
  const session = await getSession();
  if (!session) return null;
  // PS2 (specs/PASANTIA_PESTANAS.md): en pasantía, el cronograma de actividades de solo lectura.
  const proceso = params.id ? null : await procesoDelEgresado(session.userId);
  if (proceso?.tipo === "pasantia") {
    const plan = await planPasantiaDe(proceso.id);
    if (plan) {
      const caja = plan.enEjecucion ? await cambiosCronogramaPasantia(plan.propuestaId) : null;
      return <PlanPasantiaEgresado plan={plan} ver={params.ver} cambiosCronograma={caja} />;
    }
  }
  const id = params.id ? Number(params.id) : await propuestaConPlan(session.userId);

  const res = id ? await getPlanTrabajo(id) : null;
  if (!res || !res.success) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-border rounded-2xl text-center space-y-3 shadow-sm">
        <h1 className="text-lg font-bold text-card-dark">Plan de trabajo</h1>
        <p className="text-sm text-muted">
          {res && !res.success ? res.error : "El plan de trabajo se elabora después de que tu propuesta sea aprobada."}
        </p>
        <Link href="/egresado" className="inline-block bg-brand-red text-white text-xs font-bold px-4 py-2.5 rounded-xl">Volver al panel</Link>
      </div>
    );
  }
  return <ProtocoloYPlan datos={res.datos} tab={params.tab} paso={params.paso} consulta={`?id=${res.datos.propuesta.id}`} />;
}
