import { notFound } from "next/navigation";
import InformePeriodoProyecto from "@/components/proyecto/InformePeriodoProyecto";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";

// SC4: el informe de un período de proyecto o investigación, de solo lectura para la coordinación.
export default async function InformePeriodoCoordinadorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ periodo?: string; de?: string }> }) {
  const { id } = await params;
  const { periodo, de } = await searchParams;
  const pId = Number(id);
  if (!Number.isInteger(pId) || !(await puedeVerProceso(pId))) notFound();
  return <InformePeriodoProyecto propuestaId={pId} periodo={Number(periodo ?? 1)} de={de ?? "general"} volver={`/coordinador/seguimiento/${pId}?pestana=documentos`} />;
}
