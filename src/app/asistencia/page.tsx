// Vista principal de Asistencia Académica: pendientes de entrega. Los enlaces viejos (?vista=…) llevan a su página.
import { redirect } from "next/navigation";
import BandejaExpedientes, { RUTA_VISTA } from "@/components/asistencia/BandejaExpedientes";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { vista } = await searchParams;
  if (vista === "proximos" || vista === "entregados") redirect(RUTA_VISTA[vista]);
  return <BandejaExpedientes vista="pendientes" searchParams={searchParams} />;
}
