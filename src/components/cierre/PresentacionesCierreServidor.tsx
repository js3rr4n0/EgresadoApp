// CF3 y CF4 (specs/CIERRE_PROCESO.md): carga la agenda de presentaciones y, con la presentación pública programada, su
// registro. No muestra nada en pasantía ni antes de que el asesor apruebe el informe final.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { vistaPresentaciones } from "@/lib/presentacionesServidor";
import { vistaRevision } from "@/lib/presentacionRevisionServidor";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { leerRegistro, registroVacio } from "@/lib/presentacionPublica";
import PresentacionesCierre from "./PresentacionesCierre";
import RegistroPresentacionPublica from "./RegistroPresentacionPublica";

export default async function PresentacionesDelProceso({ propuestaId, modo }: { propuestaId: number; modo: "coordinador" | "asesor" | "egresado" }) {
  const v = await vistaPresentaciones(propuestaId);
  if (!v || !v.aprobado) return null;
  const hoy = hoyISOElSalvador();
  const session = await getSession();
  // CR2: la presentación de revisión con el Decano (solicitud, convocatoria y respuestas).
  const revision = await vistaRevision(propuestaId, session?.userId ?? null);
  let registro = null;
  const [prop] = await db.select({ egresadoId: propuestas.egresadoId, autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  let modoRegistro: "lider" | "integrante" | "asesor" | "coordinador" = modo === "egresado" ? "integrante" : modo;
  if (v.paso === "publica_programada") {
    registro = leerRegistro(v.presentaciones.registro) ?? registroVacio(v.presentaciones.publica);
    if (modo === "egresado") {
      if (session && prop?.egresadoId === session.userId) modoRegistro = "lider";
    }
  }
  return (
    <>
      <PresentacionesCierre modo={modo} datos={{ propuestaId, paso: v.paso, presentaciones: v.presentaciones, hayTextoAprobacion: v.hayTextoAprobacion, hoy, registroEnviado: !!registro?.enviadoEn, revision }} />
      {registro && <RegistroPresentacionPublica propuestaId={propuestaId} registro={registro} modo={modoRegistro} hoy={hoy} autorizada={!!prop?.autorizada} />}
    </>
  );
}
