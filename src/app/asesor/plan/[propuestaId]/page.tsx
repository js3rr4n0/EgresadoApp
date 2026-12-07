import { redirect } from "next/navigation";

// VP3 (specs/VER_PROGRESO_ASESOR.md): el plan de trabajo (y el protocolo) se revisan dentro de «Ver progreso», en la
// pestaña «Plan de trabajo». Esta dirección se conserva para los enlaces viejos (notificaciones, panel) y redirige allá
// con la subpestaña y el paso. La impresión sigue en /asesor/plan/[id]/imprimir.
export default async function PlanTrabajoAsesorPage({ params, searchParams }: { params: Promise<{ propuestaId: string }>; searchParams: Promise<{ tab?: string; paso?: string }> }) {
  const { propuestaId } = await params;
  const { tab, paso } = await searchParams;
  const extra = [tab && `tab=${encodeURIComponent(tab)}`, paso && `paso=${encodeURIComponent(paso)}`].filter(Boolean).join("&");
  redirect(`/asesor/propuestas/${encodeURIComponent(propuestaId)}?pestana=plan${extra ? `&${extra}` : ""}`);
}
