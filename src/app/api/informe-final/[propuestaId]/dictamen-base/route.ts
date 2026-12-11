import { eq } from "drizzle-orm";
import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";
import { db } from "@/lib/db";
import { informesFinalesFicha, propuestas, usuarios } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { fechaLargaSV } from "@/lib/fechasTexto";

/**
 * CF3 (specs/CIERRE_PROCESO.md, §4 pregunta 5): base en Word del dictamen aprobado de finalización, con el texto que el
 * asesor escribió al aprobar el informe final. El asesor la completa, la firma y la sube.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ propuestaId: string }> }) {
  const session = await getSession();
  const id = Number((await params).propuestaId);
  if (!Number.isInteger(id)) return new Response("Propuesta no válida.", { status: 400 });
  const [prop] = await db.select({ asesorId: propuestas.asesorId, titulo: propuestas.titulo, tipo: propuestas.tipo }).from(propuestas).where(eq(propuestas.id, id));
  if (!prop || session?.rol !== "asesor" || prop.asesorId !== session.userId) return new Response("No autorizado.", { status: 403 });
  const [f] = await db.select({ estado: informesFinalesFicha.estado, comentario: informesFinalesFicha.comentarioFinal, aprobadoEn: informesFinalesFicha.aprobadoEn })
    .from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, id));
  if (f?.estado !== "aprobado") return new Response("El informe final todavía no está aprobado.", { status: 400 });
  const [asesor] = await db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, session.userId));

  const t = (texto: string, o: { bold?: boolean; size?: number } = {}) => new TextRun({ text: texto, font: "Arial", size: o.size ?? 24, bold: o.bold });
  const p = (hijos: TextRun[], alineacion: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.JUSTIFIED) =>
    new Paragraph({ alignment: alineacion, spacing: { after: 200, line: 360 }, children: hijos });
  const modalidad = prop.tipo === "proyecto" ? "proyecto" : "investigación";
  const parrafos = (f.comentario ?? "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const doc = new Document({
    sections: [{
      children: [
        p([t("DICTAMEN APROBADO DE FINALIZACIÓN", { bold: true, size: 28 })], AlignmentType.CENTER),
        p([t(`Trabajo de ${modalidad}: `, { bold: true }), t(prop.titulo ?? "")]),
        p([t("Informe final aprobado el: ", { bold: true }), t(f.aprobadoEn ? fechaLargaSV(f.aprobadoEn.toISOString()) : "")]),
        ...(parrafos.length ? parrafos.map((x) => p([t(x)])) : [p([t("(Escriba aquí el dictamen.)")])]),
        p([t("")]),
        p([t("F. ______________________________")], AlignmentType.CENTER),
        p([t(asesor?.nombre ?? "", { bold: true })], AlignmentType.CENTER),
        p([t("Asesor")], AlignmentType.CENTER),
      ],
    }],
  });
  return new Response(new Uint8Array(await Packer.toBuffer(doc)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="Dictamen_finalizacion_${id}.docx"`,
      "Cache-Control": "no-store",
    },
  });
}
