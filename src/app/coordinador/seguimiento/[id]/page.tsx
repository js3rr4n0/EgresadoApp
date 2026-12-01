import PaginaProceso from "@/app/coordinador/propuestas/[id]/PaginaProceso";

// El proceso abierto desde el seguimiento: el menú marca «Seguimiento».
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaginaProceso id={id} seccion="seguimiento" />;
}
