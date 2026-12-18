// CF5 (specs/CIERRE_PROCESO.md): en el panel del egresado, el proceso finalizado con éxito y el enlace al documento
// final, que ya se imprime sin marca de agua.
// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md): la finalización académica pide entregar el expediente físico en Asistencia
// Académica antes de la fecha límite; con la entrega, el proceso queda «Finalizado exitosamente» y hay constancia.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesMensuales, propuestas } from "@/lib/schema";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { fechaLargaSV } from "@/lib/fechasTexto";
import { entregaDe } from "@/lib/entregaExpedienteServidor";
import { cohorteDePropuesta } from "@/lib/reglasCohorteServidor";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

export default async function AvisoFinalizado({ propuestaId }: { propuestaId: number }) {
  const [p] = await db.select({ tipo: propuestas.tipo, estado: propuestas.estado, en: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!p || p.estado !== "finalizada" || !p.en) return null;
  let documento = `/egresado/informe-final/imprimir?id=${propuestaId}`;
  if (p.tipo === "pasantia") {
    const { periodos } = await reglasPasantiaDePropuesta(propuestaId);
    const [inf] = await db.select({ id: informesMensuales.id }).from(informesMensuales).where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, periodos)));
    documento = inf ? `/informes/${inf.id}/imprimir` : "/egresado/reportes";
  }
  const entrega = await entregaDe(propuestaId);
  if (entrega) {
    return (
      <Aviso tono="hecho" titulo="Proceso finalizado exitosamente" etiqueta={`expediente recibido el ${fechaLargaSV(entrega.recibidoEn)}`}
        accion={<a href="/egresado/constancia" className={clasesBoton("secundario")}>Ver constancia</a>}>
        Asistencia Académica recibió su expediente físico (constancia {entrega.numero}). Su proceso de graduación terminó.
      </Aviso>
    );
  }
  const cohorte = await cohorteDePropuesta(propuestaId);
  const limite = cohorte?.finPeriodoAdministrativo ? String(cohorte.finPeriodoAdministrativo) : null;
  return (
    <Aviso tono="accion" titulo="Finalización académica: entregue el expediente físico" etiqueta={limite ? `hasta el ${fechaCorta(limite)}` : undefined}
      accion={<a href={documento} className={clasesBoton("principal")}>Imprimir documento final</a>}>
      Su documento final ya se imprime sin marca de agua. Imprímalo y entréguelo en Asistencia Académica: con la entrega, su proceso queda finalizado
      exitosamente y recibe la constancia. El trabajo quedó de solo lectura.
    </Aviso>
  );
}
