// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-15): constancia de recepción, para Asistencia Académica.
import Link from "next/link";
import { notFound } from "next/navigation";
import { entregaDe } from "@/lib/entregaExpedienteServidor";
import { clasesBoton } from "@/components/ui/Boton";
import Aviso from "@/components/ui/Aviso";
import ConstanciaRecepcion from "@/components/asistencia/ConstanciaRecepcion";
import BotonImprimir from "@/components/asistencia/BotonImprimir";

export default async function ConstanciaAsistenciaPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const id = Number((await params).propuestaId);
  if (!Number.isInteger(id)) notFound();
  const e = await entregaDe(id);
  if (!e) notFound();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/asistencia/entregados" className={clasesBoton("enlace")}>← Volver a los expedientes entregados</Link>
        <BotonImprimir />
      </div>
      <div className="print:hidden">
        <Aviso tono="hecho" titulo={`Expediente recibido: constancia ${e.numero}`}>El proceso quedó finalizado exitosamente. Imprima la constancia o guárdela en PDF.</Aviso>
      </div>
      <ConstanciaRecepcion e={e} />
    </div>
  );
}
