import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { expedientes } from "@/lib/entregaExpedienteServidor";
import MarcoPanel from "@/components/panel/MarcoPanel";
import PanelSidebar from "@/components/panel/PanelSidebar";
import { ICONOS_PANEL } from "@/components/panel/iconos";

// CR1 (specs/CIERRE_DECANO_ASISTENCIA.md): panel de Asistencia Académica, una sola para toda la universidad. Recibe
// los expedientes físicos y emite la constancia de recepción (CR6). Desde el 18-dic-2026 usa la barra lateral de los
// paneles institucionales, con una sección por vista.

export default async function AsistenciaLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.rol !== "asistencia_academica") redirect("/login");
  const todos = await expedientes();
  const pendientes = todos.filter((f) => !f.entrega).length;
  const proximos = todos.filter((f) => !f.entrega && (f.situacion === "proximo" || f.situacion === "vencido")).length;

  const items = [
    { label: "Pendientes de entrega", href: "/asistencia", icon: ICONOS_PANEL.pendiente, contador: pendientes },
    { label: "Próximos a vencer", href: "/asistencia/proximos", icon: ICONOS_PANEL.reloj, contador: proximos },
    { label: "Entregados", href: "/asistencia/entregados", icon: ICONOS_PANEL.entregado, tambien: ["/asistencia/constancia"] },
  ];

  return (
    <MarcoPanel
      barra={<PanelSidebar inicio="/asistencia" items={items} />}
      titulo="Asistencia Académica"
      nombre={session.nombreCompleto ?? ""}
      etiquetaRol="Asistencia Académica"
      rolCampana="Asistencia Académica"
    >
      {children}
    </MarcoPanel>
  );
}
