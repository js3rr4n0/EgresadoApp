// Vista «Próximos a vencer» de Asistencia Académica (ver src/components/asistencia/BandejaExpedientes.tsx).
import BandejaExpedientes from "@/components/asistencia/BandejaExpedientes";

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <BandejaExpedientes vista="proximos" searchParams={searchParams} />;
}
