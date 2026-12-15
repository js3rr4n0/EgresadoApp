import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import { getArchivosEntrega } from "@/app/actions/entregasObjetivo";
import { getCambiosDeBitacora } from "@/app/actions/cambiosPlan";
import EntregaObjetivoProyecto from "@/components/proyecto/EntregaObjetivoProyecto";

// Entrega de los productos de un objetivo específico (notas del 13-nov-2026).
export default async function EntregaObjetivoPage({ searchParams }: { searchParams: Promise<{ id?: string; nodo?: string }> }) {
  const { id, nodo } = await searchParams;
  const res = await getEjecucionProyecto(Number(id), { lectura: true });
  if (!res.success) return <div className="p-5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-bold">{res.error}</div>;
  if (res.datos.productos === "no" || !nodo || !res.datos.plan.plan.arbol.hijos.some((n) => n.id === nodo)) {
    return <div className="p-5 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm font-bold">No se encontró el objetivo.</div>;
  }
  const entrega = res.datos.entregas.find((e) => e.nodoId === nodo);
  const archivos = entrega ? await getArchivosEntrega(res.datos.plan.propuesta.id, [entrega.id]) : [];
  // CC5: cambios al plan propuestos desde la bitácora de esta entrega.
  const cambios = entrega ? (await getCambiosDeBitacora(res.datos.plan.propuesta.id)).filter((c) => c.entregaId === entrega.id) : [];
  return <EntregaObjetivoProyecto key={nodo} datos={res.datos} objetivoId={nodo} archivos={archivos} cambiosBitacora={cambios} />;
}
