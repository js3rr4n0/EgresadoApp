import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { presentacionesRevision, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { esDecanoDe, leerEvidencias } from "@/lib/presentacionRevisionServidor";

/**
 * CR3 (specs/CIERRE_DECANO_ASISTENCIA.md): una imagen de evidencia de la presentación de revisión. La ven el equipo, el
 * asesor, la coordinación, la administración y el Decano de la facultad.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ intentoId: string; indice: string }> }) {
  const session = await getSession();
  if (!session?.userId) return new Response("No autorizado.", { status: 401 });
  const p = await params;
  const id = Number(p.intentoId);
  const indice = Number(p.indice);
  if (!Number.isInteger(id) || !Number.isInteger(indice)) return new Response("Solicitud no válida.", { status: 400 });
  const [intento] = await db.select({ propuestaId: presentacionesRevision.propuestaId, evidencias: presentacionesRevision.evidencias }).from(presentacionesRevision).where(eq(presentacionesRevision.id, id));
  if (!intento) return new Response("No existe.", { status: 404 });
  const propuestaId = intento.propuestaId;
  const [prop] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const permitido = (session.rol === "asesor" && prop?.asesorId === session.userId)
    || (session.rol === "egresado" && (await destinatariosPropuesta(propuestaId)).includes(session.userId))
    || (session.rol === "decano" && (await esDecanoDe(session.userId, propuestaId)))
    || (await puedeVerProceso(propuestaId));
  if (!permitido) return new Response("No autorizado.", { status: 403 });
  const e = leerEvidencias(intento.evidencias)[indice];
  const m = e ? /^data:([^;]+);base64,([\s\S]*)$/.exec(e.url) : null;
  if (!m) return new Response("No existe.", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(m[2], "base64")), { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=3600" } });
}
