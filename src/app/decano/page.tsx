// Inicio del Decano: abre la primera sección del menú que tiene algo por atender. Las secciones eran pestañas
// (?vista=…) hasta el 18-dic-2026; los enlaces viejos siguen llegando a su sección.
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { facultadDelDecano } from "@/lib/presentacionRevisionServidor";
import { contadoresDecano } from "@/lib/bandejaDecanoServidor";

const VISTAS_ANTERIORES: Record<string, string> = {
  revisiones: "/decano/presentaciones",
  bajas: "/decano/bajas",
  dictamenes: "/decano/dictamenes",
  institucionales: "/decano/institucionales",
};

export default async function DecanoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (sp.vista && VISTAS_ANTERIORES[sp.vista]) redirect(VISTAS_ANTERIORES[sp.vista]);
  const session = await getSession();
  const facultadId = session ? await facultadDelDecano(session.userId) : null;
  const n = facultadId ? await contadoresDecano(facultadId) : null;
  if (n?.presentaciones) redirect("/decano/presentaciones");
  if (n?.pasantias) redirect("/decano/pasantias");
  if (n?.bajas) redirect("/decano/bajas");
  if (n?.institucionales) redirect("/decano/institucionales");
  redirect("/decano/presentaciones");
}
