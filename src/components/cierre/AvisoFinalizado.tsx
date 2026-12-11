// CF5 (specs/CIERRE_PROCESO.md): en el panel del egresado, el proceso finalizado con éxito y el enlace al documento
// final, que ya se imprime sin marca de agua.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesMensuales, propuestas } from "@/lib/schema";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { fechaLargaSV } from "@/lib/fechasTexto";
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
  return (
    <Aviso tono="hecho" titulo="Proceso finalizado con éxito" etiqueta={`impresión autorizada el ${fechaLargaSV(p.en.toISOString())}`}
      accion={<a href={documento} className={clasesBoton("principal")}>Imprimir documento final</a>}>
      Su documento final ya se imprime sin marca de agua para entregarlo como expediente en la universidad. El trabajo quedó de solo lectura.
    </Aviso>
  );
}
