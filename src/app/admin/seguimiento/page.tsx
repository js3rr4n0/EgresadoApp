import { getOpcionesSeguimiento } from "@/app/actions/seguimientoCohortes";
import SeguimientoCohortes from "@/components/admin/SeguimientoCohortes";
import { iniciarEjecucionesPendientes } from "@/lib/inicioEjecucionServidor";

export const dynamic = "force-dynamic";

export default async function SeguimientoCohortesPage() {
  // F3b: las ejecuciones a las que ya les toca iniciar, inician solas.
  await iniciarEjecucionesPendientes();
  const res = await getOpcionesSeguimiento();
  if (!res.success) return <div className="p-8 text-center text-muted">{res.error}</div>;
  return <SeguimientoCohortes {...res.datos} />;
}
