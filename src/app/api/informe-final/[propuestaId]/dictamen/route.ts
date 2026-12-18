import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesFinalesFicha, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { leerPresentaciones } from "@/lib/presentaciones";
import { esDecanoDe } from "@/lib/presentacionRevisionServidor";

/** CF3 (specs/CIERRE_PROCESO.md): el dictamen aprobado de finalización que subió el asesor. Lo ven el equipo, el asesor y la coordinación. */
export async function GET(_request: Request, { params }: { params: Promise<{ propuestaId: string }> }) {
  const session = await getSession();
  if (!session?.userId) return new Response("No autorizado.", { status: 401 });
  const id = Number((await params).propuestaId);
  if (!Number.isInteger(id)) return new Response("Propuesta no válida.", { status: 400 });
  const [prop] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, id));
  if (!prop) return new Response("No existe.", { status: 404 });
  const permitido = (session.rol === "asesor" && prop.asesorId === session.userId)
    || (session.rol === "egresado" && (await destinatariosPropuesta(id)).includes(session.userId))
    || (session.rol === "decano" && (await esDecanoDe(session.userId, id)))
    || (await puedeVerProceso(id));
  if (!permitido) return new Response("No autorizado.", { status: 403 });
  const [f] = await db.select({ presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, id));
  const d = leerPresentaciones(f?.presentaciones).dictamen;
  const m = d ? /^data:([^;]+);base64,([\s\S]*)$/.exec(d.url) : null;
  if (!d || !m) return new Response("Todavía no hay dictamen.", { status: 404 });
  const nombre = d.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9._-]+/g, "_");
  return new Response(new Uint8Array(Buffer.from(m[2], "base64")), {
    headers: { "Content-Type": m[1], "Content-Disposition": `inline; filename="${nombre}"`, "Cache-Control": "no-store" },
  });
}
