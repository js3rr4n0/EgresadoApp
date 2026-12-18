// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-15): el egresado consulta e imprime la constancia de recepción de su
// expediente.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { procesoDelEgresado } from "@/lib/procesoEgresado";
import { entregaDe } from "@/lib/entregaExpedienteServidor";
import { clasesBoton } from "@/components/ui/Boton";
import Aviso from "@/components/ui/Aviso";
import ConstanciaRecepcion from "@/components/asistencia/ConstanciaRecepcion";
import BotonImprimir from "@/components/asistencia/BotonImprimir";

export default async function ConstanciaEgresadoPage() {
  const session = await getSession();
  if (!session || session.rol !== "egresado") redirect("/login");
  const proceso = await procesoDelEgresado(session.userId);
  const e = proceso ? await entregaDe(proceso.id) : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href="/egresado" className={clasesBoton("enlace")}>← Volver al inicio</Link>
        {e && <BotonImprimir />}
      </div>
      {e ? <ConstanciaRecepcion e={e} /> : (
        <Aviso tono="espera" titulo="Todavía no hay constancia">La constancia se emite cuando Asistencia Académica recibe el expediente físico de su trabajo.</Aviso>
      )}
    </div>
  );
}
