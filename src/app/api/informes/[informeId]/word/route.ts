import { getSession } from "@/lib/session";
import { getInformeCompilado } from "@/app/actions/informeCompilado";
import { esInformeFinal } from "@/lib/periodosPasantia";
import { generarInformeWord, type InformeCompilado } from "@/lib/informeWord";
import { estadoImpresion } from "@/lib/impresionFinalServidor";

export async function GET(request: Request, { params }: { params: Promise<{ informeId: string }> }) {
  // Rol Auditor (specs/ROL_AUDITOR.md): descarga solo por /api/auditor/expediente, que elige los documentos permitidos.
  if ((await getSession())?.rol === "auditor") return new Response("No autorizado.", { status: 403 });
  const { informeId } = await params;
  const id = Number(informeId);
  if (!Number.isFinite(id)) {
    return new Response("Informe no válido.", { status: 400 });
  }

  const res = await getInformeCompilado(id);
  if (!res.success || !res.informe || !res.secciones) {
    const status = res.error === "No autenticado" ? 401 : res.error === "Informe no encontrado" ? 404 : 403;
    return new Response(res.error || "No se pudo generar el informe.", { status });
  }

  const informe = res as InformeCompilado;
  // CF2: el informe final lleva marca de agua hasta que la impresión se autorice.
  const marcaAgua = informe.esFinal ? !(await estadoImpresion(informe.propuesta.id)).autorizada : false;
  const archivo = await generarInformeWord(informe, { origen: new URL(request.url).origin, marcaAgua });
  const carnet = (informe.egresado?.carnet || "egresado").replace(/[^A-Za-z0-9-]/g, "");
  const nombre = `${esInformeFinal(informe.informe.numero, informe.totalInformes) ? "Informe_Final" : `Informe_Periodo_${informe.informe.numero}`}_${carnet}.docx`;

  return new Response(new Uint8Array(archivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "no-store",
    },
  });
}
