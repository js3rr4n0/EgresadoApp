import PaginaProceso from "./PaginaProceso";

// Propuesta sin asesor (Por revisar y asignar). Con asesor redirige al seguimiento.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PaginaProceso id={id} seccion="propuestas" />;
}
