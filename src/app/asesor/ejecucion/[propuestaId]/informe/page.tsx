import InformePeriodoProyecto from "@/components/proyecto/InformePeriodoProyecto";
import RevisionInformePeriodoFicha from "@/components/revision/RevisionInformePeriodoFicha";
import { getRevisionInformePeriodo } from "@/app/actions/revisionInformeFicha";

export default async function InformePeriodoAsesorPage({ params, searchParams }: { params: Promise<{ propuestaId: string }>; searchParams: Promise<{ periodo?: string; de?: string }> }) {
  const { propuestaId } = await params;
  const { periodo, de } = await searchParams;
  const id = Number(propuestaId);
  const p = Number(periodo ?? 1);
  // R4f: el informe general se revisa con la rúbrica, las casillas y las preguntas para el decanato.
  const revision = (de ?? "general") === "general" ? await getRevisionInformePeriodo(id, p) : null;
  return (
    <div className="space-y-4">
      {revision?.success && revision.revision.estado !== "sin_entregar" && <RevisionInformePeriodoFicha propuestaId={id} revision={revision.revision} />}
      <InformePeriodoProyecto propuestaId={id} periodo={p} de={de ?? "general"} volver={`/asesor/ejecucion/${propuestaId}`} />
    </div>
  );
}
