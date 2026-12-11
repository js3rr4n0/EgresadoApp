// PS2 (specs/PASANTIA_PESTANAS.md): diagrama de Gantt de la pasantía para el egresado, con la misma vista de impresión
// que usan el asesor y el coordinador. La página comprueba que la propuesta sea del egresado.
import AdminPrintPropuestaPage from "@/app/admin/propuestas/[id]/imprimir/page";

export default async function GanttEgresadoPage({ params }: { params: Promise<{ id: string }> }) {
  return AdminPrintPropuestaPage({ params, searchParams: Promise.resolve({ ganttOnly: "true" }) });
}
