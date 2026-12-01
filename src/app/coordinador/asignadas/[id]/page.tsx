import PaginaProceso from "@/app/coordinador/propuestas/[id]/PaginaProceso";

// El proceso abierto desde Asignadas: el menú marca «Asignadas».
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaginaProceso id={id} seccion="asignadas" />;
}
