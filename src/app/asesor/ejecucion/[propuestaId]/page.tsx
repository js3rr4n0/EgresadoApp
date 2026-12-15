import Link from "next/link";
import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import EjecucionProyecto from "@/components/proyecto/EjecucionProyecto";
import { getCambiosDeBitacora } from "@/app/actions/cambiosPlan";
import Aviso from "@/components/ui/Aviso";
import Boton from "@/components/ui/Boton";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { solicitudesCambioPlan } from "@/lib/schema";

export default async function EjecucionAsesorPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const { propuestaId } = await params;
  const id = Number(propuestaId);
  const res = Number.isInteger(id) ? await getEjecucionProyecto(id, { lectura: true }) : null;
  // CC4 (specs/CAMBIOS_CRONOGRAMA.md): cambios al cronograma que esperan la aprobación del asesor.
  const porAprobar = res?.success && res.datos.plan.rol === "asesor"
    ? (await db.select({ id: solicitudesCambioPlan.id }).from(solicitudesCambioPlan).where(and(eq(solicitudesCambioPlan.propuestaId, id), eq(solicitudesCambioPlan.estado, "pendiente")))).length
    : 0;
  const inv = res?.success && res.datos.plan.protocolo ? "&tab=plan" : "";
  return (
    <div className="space-y-4">
      <Link href={`/asesor/propuestas/${propuestaId}`} className="text-sm text-gray-500 hover:text-brand-red">← Volver a la propuesta</Link>
      {porAprobar > 0 && (
        <Aviso tono="accion" titulo={`${porAprobar} cambio${porAprobar === 1 ? "" : "s"} al cronograma por aprobar`}
          accion={<Boton href={`/asesor/propuestas/${id}?pestana=plan${inv}#cambios-cronograma`}>Revisar los cambios</Boton>}>
          El equipo pidió cambiar el plan aprobado. Al aprobar, el cambio pasa a la ejecución.
        </Aviso>
      )}
      {res && res.success ? (
        <EjecucionProyecto datos={res.datos} cambiosBitacora={await getCambiosDeBitacora(res.datos.plan.propuesta.id)} />
      ) : (
        <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-border rounded-2xl text-center shadow-sm">
          <h1 className="text-lg font-bold text-card-dark mb-2">Ejecución del trabajo</h1>
          <p className="text-sm text-muted">{res && !res.success ? res.error : "Propuesta inválida."}</p>
        </div>
      )}
    </div>
  );
}
