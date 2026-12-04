import { notFound } from "next/navigation";
import { getDocumentoProtocolo } from "@/app/actions/protocolo";
import DocumentoInformeFinalVista from "@/components/proyecto/DocumentoInformeFinalVista";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";

// SC4: el protocolo (o el plan de trabajo) de un proyecto o investigación, de solo lectura para la coordinación.
export default async function PlanCoordinadorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pId = Number(id);
  if (!Number.isInteger(pId) || !(await puedeVerProceso(pId))) notFound();
  const volver = `/coordinador/seguimiento/${pId}?pestana=documentos`;
  const res = await getDocumentoProtocolo(pId);
  if (res.success) return <DocumentoInformeFinalVista doc={res.documento} volver={volver} volverTexto="Volver a los documentos" word={`/api/protocolo/${pId}/word`} />;
  // Sin protocolo en la ficha: el plan de trabajo se ve en la pestaña Cronograma del proceso
  return <p className="p-8 text-center text-sm text-gray-600">{res.error} El plan de trabajo está en la pestaña «Cronograma» del proceso.</p>;
}
