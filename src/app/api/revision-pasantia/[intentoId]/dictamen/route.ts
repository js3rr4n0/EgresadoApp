import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { propuestas, revisionesPasantia } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { esDecanoDe } from "@/lib/presentacionRevisionServidor";
import { leerDictamenPasantia } from "@/lib/revisionPasantia";

/**
 * CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): el dictamen final de pasantía que cargó el asesor. Lo ven el egresado, el
 * asesor, la coordinación, la administración y el Decano de la facultad.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ intentoId: string }> }) {
  const session = await getSession();
  if (!session?.userId) return new Response("No autorizado.", { status: 401 });
  const id = Number((await params).intentoId);
  if (!Number.isInteger(id)) return new Response("Solicitud no válida.", { status: 400 });
  const [fila] = await db.select({ propuestaId: revisionesPasantia.propuestaId, dictamen: revisionesPasantia.dictamen }).from(revisionesPasantia).where(eq(revisionesPasantia.id, id));
  if (!fila) return new Response("No existe.", { status: 404 });
  const [prop] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, fila.propuestaId));
  const permitido = (session.rol === "asesor" && prop?.asesorId === session.userId)
    || (session.rol === "egresado" && (await destinatariosPropuesta(fila.propuestaId)).includes(session.userId))
    || (session.rol === "decano" && (await esDecanoDe(session.userId, fila.propuestaId)))
    || (await puedeVerProceso(fila.propuestaId));
  if (!permitido) return new Response("No autorizado.", { status: 403 });
  const d = leerDictamenPasantia(fila.dictamen);
  const m = d ? /^data:([^;]+);base64,([\s\S]*)$/.exec(d.url) : null;
  if (!d || !m) return new Response("No existe.", { status: 404 });
  return new Response(new Uint8Array(Buffer.from(m[2], "base64")), {
    headers: { "Content-Type": m[1], "Content-Disposition": `inline; filename="${encodeURIComponent(d.nombre)}"`, "Cache-Control": "private, max-age=3600" },
  });
}
