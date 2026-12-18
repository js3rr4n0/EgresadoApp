// CF2 (specs/CIERRE_PROCESO.md): estado de la autorización de impresión del documento final. Solo servidor.
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha, informesMensuales, propuestas } from "@/lib/schema";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { pasosImpresion, type EstadoImpresion } from "@/lib/impresionFinal";
import { leerPresentaciones } from "@/lib/presentaciones";
import { leerRegistro } from "@/lib/presentacionPublica";
import { revisionPasantiaAprobada } from "@/lib/revisionPasantiaServidor";

export async function estadoImpresion(propuestaId: number): Promise<EstadoImpresion> {
  const [prop] = await db.select({ tipo: propuestas.tipo, en: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return { autorizada: false, autorizadaEn: null, pasos: [] };
  let aprobado = false;
  let pres = leerPresentaciones(null);
  let institucional = false;
  if (prop.tipo === "pasantia") {
    const { periodos } = await reglasPasantiaDePropuesta(propuestaId);
    const [inf] = await db.select({ estado: informesMensuales.estado }).from(informesMensuales)
      .where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, periodos)));
    aprobado = inf?.estado === "aprobado";
    institucional = await revisionPasantiaAprobada(propuestaId);
  } else {
    const [f] = await db.select({ estado: informesFinalesFicha.estado, presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
    aprobado = f?.estado === "aprobado";
    pres = leerPresentaciones(f?.presentaciones);
  }
  const autorizada = !!prop.en;
  // CF3: la agenda de presentaciones; CF4: el registro de la presentación pública enviado.
  return {
    autorizada,
    autorizadaEn: prop.en ? prop.en.toISOString() : null,
    pasos: pasosImpresion(prop.tipo, {
      informe_aprobado: aprobado || autorizada,
      revision_institucional: institucional || autorizada,
      presentacion_revision: !!pres.revision || autorizada,
      presentacion_programada: (!!pres.dictamen && !!pres.publica) || autorizada,
      presentacion_publica: !!leerRegistro(pres.registro)?.enviadoEn || autorizada,
      autorizacion: autorizada,
    }),
  };
}
