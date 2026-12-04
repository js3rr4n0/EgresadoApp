import PaginaProceso from "@/app/coordinador/propuestas/[id]/PaginaProceso";

// El proceso abierto desde Asignadas: el menú marca «Asignadas».
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pestana?: string; ver?: string; pagina?: string }> }) {
  const { id } = await params;
  return <PaginaProceso id={id} seccion="asignadas" vista={await searchParams} />;
}
