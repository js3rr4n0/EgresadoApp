import Link from "next/link";
import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import { getEvidenciasRegistro } from "@/app/actions/evidenciasPlan";
import { getBorradorRevisionFicha } from "@/app/actions/revisionFicha";
import { aplanar } from "@/lib/fichas/planTrabajo";
import { lotesDeRevision } from "@/lib/revision/lotesRegistros";
import RevisionLoteProyecto from "@/components/revision/RevisionLoteProyecto";

// Revisión del asesor R2 (specs/fichas/REVISION_ASESOR.md): lo que un integrante envió de un período, agrupado según el
// límite de revisión de la ficha, en vista de lectura con comentarios por apartado, frases y casillas de la rúbrica.
export default async function RevisionLotePage({ params, searchParams }: {
  params: Promise<{ propuestaId: string }>;
  searchParams: Promise<{ lote?: string; registro?: string }>;
}) {
  const { propuestaId } = await params;
  const { lote: claveLote, registro } = await searchParams;
  const res = await getEjecucionProyecto(Number(propuestaId), { lectura: true });
  if (!res.success) return <div className="p-5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-bold">{res.error}</div>;
  const datos = res.datos;
  const volver = `/asesor/ejecucion/${datos.plan.propuesta.id}`;
  if (datos.plan.rol !== "asesor") return <div className="p-5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-bold">Solo el asesor asignado revisa los registros.</div>;
  const nodos = new Map(aplanar(datos.plan.plan.arbol).map((n) => [n.id, n]));
  const lotes = lotesDeRevision(datos.registros, nodos, datos.plan.columnas, datos.revision.limite);
  const lote = lotes.find((l) => l.clave === claveLote) ?? lotes.find((l) => l.registros.includes(Number(registro))) ?? lotes[0];
  if (!lote) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-border rounded-2xl text-center space-y-3">
        <h1 className="text-lg font-bold text-card-dark">No hay actividades por revisar</h1>
        <p className="text-sm text-muted">Cuando un integrante envíe sus registros, aparecerán aquí agrupados por período.</p>
        <Link href={volver} className="inline-block bg-unicaes text-white text-xs font-bold px-4 py-2.5 rounded-xl">Volver a la ejecución</Link>
      </div>
    );
  }
  const [evidencias, borrador] = await Promise.all([
    getEvidenciasRegistro(datos.plan.propuesta.id, lote.registros),
    getBorradorRevisionFicha(datos.plan.propuesta.id, lote.clave),
  ]);
  return (
    <RevisionLoteProyecto key={lote.clave} datos={datos} lote={lote} lotes={lotes} evidencias={evidencias}
      borrador={borrador.success ? borrador.borrador : null} registroInicial={Number(registro) || undefined} />
  );
}
