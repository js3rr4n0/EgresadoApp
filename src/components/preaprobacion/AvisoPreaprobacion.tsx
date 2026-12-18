// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md): en el panel del egresado, dónde va la preaprobación de su propuesta
// institucional (beneficiario: la universidad). El rechazo se ve como ajustes solicitados en la redacción.
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { propuestas } from "@/lib/schema";
import { asegurarPreaprobacion, intentosPreaprobacion } from "@/lib/preaprobacionServidor";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Aviso from "@/components/ui/Aviso";

export default async function AvisoPreaprobacion({ propuestaId }: { propuestaId: number }) {
  const [p] = await db.select({ estado: propuestas.estado }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!p || p.estado !== "enviada") return null;
  await asegurarPreaprobacion(propuestaId);
  const [u] = await intentosPreaprobacion(propuestaId);
  if (!u) return null;
  if (u.estado === "pendiente")
    return (
      <Aviso tono="espera" titulo="Propuesta institucional: en preaprobación del Decano" etiqueta={`desde el ${fechaCortaSV(u.solicitadaEn)}`}>
        El beneficiario de su trabajo es la universidad. Antes de la revisión de la administración, el Decano de su facultad la preaprueba.
      </Aviso>
    );
  if (u.estado === "consejo")
    return (
      <Aviso tono="espera" titulo="Propuesta institucional: en el Consejo Directivo" etiqueta={u.remitidaConsejoEn ? `remitida el ${fechaCortaSV(u.remitidaConsejoEn)}` : undefined}>
        El Decano remitió su propuesta al Consejo Directivo. Se le avisará la resolución.
      </Aviso>
    );
  if (u.estado === "aprobada")
    return (
      <Aviso tono="hecho" titulo="Propuesta institucional preaprobada" etiqueta={u.resueltaEn ? fechaCortaSV(u.resueltaEn) : undefined}>
        {u.resolvio === "consejo" ? "El Consejo Directivo aprobó" : "El Decano preaprobó"} su propuesta. Ahora sigue la revisión de la administración.
      </Aviso>
    );
  return null;
}
