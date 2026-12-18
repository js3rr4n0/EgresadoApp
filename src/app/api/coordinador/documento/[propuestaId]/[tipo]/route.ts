import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { cartasAceptacion, documentosPropuesta } from "@/lib/schema";
import { ARCHIVOS_PROCESO, puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { getSession } from "@/lib/session";
import { esDecanoDe } from "@/lib/presentacionRevisionServidor";

// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): abre un archivo subido del proceso (carta, propuesta firmada,
// dictámenes, plan firmado) para la coordinación, sin cargar el archivo completo en la página de pestañas.
export async function GET(_request: Request, { params }: { params: Promise<{ propuestaId: string; tipo: string }> }) {
  const { propuestaId, tipo } = await params;
  const id = Number(propuestaId);
  if (!Number.isInteger(id) || !ARCHIVOS_PROCESO[tipo]) return new Response("Documento no válido.", { status: 400 });
  // CR7: el Decano consulta los dictámenes de su facultad
  const session = await getSession();
  const decano = session?.rol === "decano" && (await esDecanoDe(session.userId, id));
  if (!decano && !(await puedeVerProceso(id))) return new Response("No tienes acceso a este proceso.", { status: 403 });

  const [fila] =
    tipo === "carta"
      ? await db.select({ url: cartasAceptacion.archivoUrl }).from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, id))
      : await db.select({ url: documentosPropuesta.archivoUrl }).from(documentosPropuesta).where(and(eq(documentosPropuesta.propuestaId, id), eq(documentosPropuesta.tipo, tipo)));
  const url = fila?.url;
  if (!url) return new Response("El documento todavía no se ha subido.", { status: 404 });

  const m = /^data:([^;,]+)?(;base64)?,([\s\S]*)$/.exec(url);
  if (!m) return Response.redirect(new URL(url, _request.url), 302);
  const tipoMime = m[1] || "application/pdf";
  const datos = m[2] ? Buffer.from(m[3], "base64") : Buffer.from(decodeURIComponent(m[3]));
  const extension = tipoMime === "application/pdf" ? "pdf" : tipoMime.split("/")[1] ?? "bin";
  return new Response(new Uint8Array(datos), {
    headers: {
      "Content-Type": tipoMime,
      "Content-Disposition": `inline; filename="${tipo}_${id}.${extension}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
