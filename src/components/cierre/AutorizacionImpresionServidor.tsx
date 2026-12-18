// CF5 (specs/CIERRE_PROCESO.md): el fin del proceso en «Ver proceso» de la coordinación y la administración. No muestra
// nada antes de que el asesor apruebe el informe final.
// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): en pasantía va antes la revisión institucional; la administración la puede
// resolver desde aquí (respuesta 1) y la coordinación la consulta.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesMensuales, propuestas, usuarios } from "@/lib/schema";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { asegurarRevisionPasantia, vistaRevisionPasantia } from "@/lib/revisionPasantiaServidor";
import { entregaDe } from "@/lib/entregaExpedienteServidor";
import AutorizacionImpresion from "./AutorizacionImpresion";
import RevisionPasantia from "./RevisionPasantia";

export default async function AutorizacionDelProceso({ propuestaId }: { propuestaId: number }) {
  const [prop] = await db.select({ tipo: propuestas.tipo, por: propuestas.impresionAutorizadaPor, dictamen: propuestas.impresionDictamen }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return null;
  const pasantia = prop.tipo === "pasantia";
  if (pasantia) await asegurarRevisionPasantia(propuestaId);
  const estado = await estadoImpresion(propuestaId);
  if (!estado.autorizada && !estado.pasos[0]?.hecho) return null;
  let documento: string | null = null;
  if (pasantia) {
    const { periodos } = await reglasPasantiaDePropuesta(propuestaId);
    const [inf] = await db.select({ id: informesMensuales.id }).from(informesMensuales).where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, periodos)));
    documento = inf ? `/informes/${inf.id}/imprimir` : null;
  } else {
    documento = `/coordinador/propuestas/${propuestaId}/informe-final`;
  }
  const [quien] = prop.por ? await db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, prop.por)) : [];
  const tarjeta = <AutorizacionImpresion datos={{ propuestaId, pasantia, estado, documento, autorizadaPor: quien?.nombre ?? null, dictamen: prop.dictamen, entrega: estado.autorizada ? await entregaDe(propuestaId) : null }} />;
  if (!pasantia) return tarjeta;
  return (
    <>
      <RevisionPasantia vista={await vistaRevisionPasantia(propuestaId)} propuestaId={propuestaId} />
      {tarjeta}
    </>
  );
}
