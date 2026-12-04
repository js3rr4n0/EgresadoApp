import { redirect } from "next/navigation";

// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): la bitácora aparte se retira; queda dentro de la pestaña «Histórico»
// del proceso, junto con los cambios de estado y los recordatorios. Los enlaces viejos llevan ahí.
export default async function BitacoraProcesoCoordinadorPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const { propuestaId } = await params;
  redirect(`/coordinador/seguimiento/${Number(propuestaId) || 0}?pestana=historico&ver=bitacora`);
}
