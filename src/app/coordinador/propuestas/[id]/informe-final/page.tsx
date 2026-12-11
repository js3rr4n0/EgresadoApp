import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha } from "@/lib/schema";
import { getDocumentoInformeFinal } from "@/app/actions/informeFinalFicha";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import DocumentoInformeFinalVista from "@/components/proyecto/DocumentoInformeFinalVista";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";

// SC4: el informe final por capítulos, de solo lectura para la coordinación, cuando ya se entregó.
export default async function InformeFinalCoordinadorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pId = Number(id);
  if (!Number.isInteger(pId) || !(await puedeVerProceso(pId))) notFound();
  const volver = `/coordinador/seguimiento/${pId}?pestana=documentos`;
  // Solo si ya existe y se entregó: leerlo antes no debe crear la fila del informe
  const [fila] = await db.select({ estado: informesFinalesFicha.estado }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, pId));
  if (!fila || fila.estado === "redactando") return <p className="p-8 text-center text-sm text-gray-600">El informe final todavía no se ha entregado.</p>;
  const res = await getDocumentoInformeFinal(pId);
  if (!res.success) return <p className="p-8 text-center text-sm text-gray-600">{res.error}</p>;
  return <DocumentoInformeFinalVista doc={res.documento} volver={volver} volverTexto="Volver a los documentos" word={`/api/informe-final/${pId}/word`} impresion={await estadoImpresion(pId)} />;
}
