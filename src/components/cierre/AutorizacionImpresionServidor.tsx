// CF5 (specs/CIERRE_PROCESO.md): carga lo que necesita la autorización de impresión del coordinador. No muestra nada
// antes de que el asesor apruebe el informe final.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha, informesMensuales, integrantesProyecto, propuestas, usuarios } from "@/lib/schema";
import { estadoImpresion } from "@/lib/impresionFinalServidor";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { leerPresentaciones } from "@/lib/presentaciones";
import { leerRegistro } from "@/lib/presentacionPublica";
import AutorizacionImpresion from "./AutorizacionImpresion";

export default async function AutorizacionDelProceso({ propuestaId }: { propuestaId: number }) {
  const [prop] = await db.select({ tipo: propuestas.tipo, por: propuestas.impresionAutorizadaPor, dictamen: propuestas.impresionDictamen }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return null;
  const estado = await estadoImpresion(propuestaId);
  if (!estado.autorizada && !estado.pasos[0]?.hecho) return null;
  const pasantia = prop.tipo === "pasantia";
  let documento: string | null = null;
  let registroEnviado = false;
  // Con un solo integrante (pasantía o ficha individual) el diálogo habla del egresado, no del equipo.
  const equipo = await db.select({ id: integrantesProyecto.id }).from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), eq(integrantesProyecto.estado, "aceptado")));
  const individual = pasantia || equipo.length <= 1;
  if (pasantia) {
    const { periodos } = await reglasPasantiaDePropuesta(propuestaId);
    const [inf] = await db.select({ id: informesMensuales.id }).from(informesMensuales).where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, periodos)));
    documento = inf ? `/informes/${inf.id}/imprimir` : null;
  } else {
    documento = `/coordinador/propuestas/${propuestaId}/informe-final`;
    const [f] = await db.select({ presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
    registroEnviado = !!leerRegistro(leerPresentaciones(f?.presentaciones).registro)?.enviadoEn;
  }
  const [quien] = prop.por ? await db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, prop.por)) : [];
  return <AutorizacionImpresion datos={{ propuestaId, pasantia, individual, estado, documento, registroEnviado, autorizadaPor: quien?.nombre ?? null, dictamen: prop.dictamen }} />;
}
