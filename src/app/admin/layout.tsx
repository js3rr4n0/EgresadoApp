import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import AdminSidebar from "@/components/AdminSidebar";
import { alcanceAdmin } from "@/lib/permisos";
import { contadoresMenu } from "@/lib/solicitudesServidor";
import MarcoPanel from "@/components/panel/MarcoPanel";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || (session.rol !== "admin" && session.rol !== "decanato")) {
    redirect("/login");
  }
  // Administrador de facultad (C3): solo su facultad
  const alcance = await alcanceAdmin();
  if (!alcance) redirect("/login");
  const etiquetaRol = alcance.superadmin ? "Superadministrador" : `Administrador de facultad`;

  return (
    <MarcoPanel
      barra={<AdminSidebar superadmin={alcance.superadmin} contadores={await contadoresMenu(alcance)} />}
      titulo={alcance.superadmin ? "Panel de Administración" : (alcance.facultadNombre ?? "Administración de facultad")}
      nombre={session.nombreCompleto ?? ""}
      etiquetaRol={etiquetaRol}
      rolCampana="admin"
    >
      {children}
    </MarcoPanel>
  );
}
