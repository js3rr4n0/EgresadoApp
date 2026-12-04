import PaginaProceso from "@/app/coordinador/propuestas/[id]/PaginaProceso";

// El proceso abierto desde el seguimiento: el menú marca «Seguimiento».
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pestana?: string; ver?: string; pagina?: string }> }) {
  const { id } = await params;
  return <PaginaProceso id={id} seccion="seguimiento" vista={await searchParams} />;
}
