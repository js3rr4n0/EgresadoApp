import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { facultadDelDecano } from "@/lib/presentacionRevisionServidor";
import { contadoresDecano } from "@/lib/bandejaDecanoServidor";
import MarcoPanel from "@/components/panel/MarcoPanel";
import PanelSidebar from "@/components/panel/PanelSidebar";
import { ICONOS_PANEL } from "@/components/panel/iconos";

// CR1 (specs/CIERRE_DECANO_ASISTENCIA.md): panel del Decano, autoridad institucional de su facultad. No confundir con
// el rol 'decanato' (administrador de facultad), que usa /admin. Desde el 18-dic-2026 usa la barra lateral de los
// paneles institucionales, con una sección por categoría de RF-11 y su número de pendientes (CR7).

export default async function DecanoLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.rol !== "decano") redirect("/login");
  const facultadId = await facultadDelDecano(session.userId);
  const n = facultadId ? await contadoresDecano(facultadId) : null;

  const items = [
    { label: "Presentaciones de revisión", href: "/decano/presentaciones", icon: ICONOS_PANEL.presentacion, contador: n?.presentaciones, tambien: ["/decano/revision"] },
    { label: "Revisión de pasantías", href: "/decano/pasantias", icon: ICONOS_PANEL.informe, contador: n?.pasantias, tambien: ["/decano/pasantia"] },
    { label: "Solicitudes de baja", href: "/decano/bajas", icon: ICONOS_PANEL.baja, contador: n?.bajas },
    { label: "Propuestas institucionales", href: "/decano/institucionales", icon: ICONOS_PANEL.institucion, contador: n?.institucionales, tambien: ["/decano/institucional", "/decano/propuesta"] },
    { label: "Dictámenes", href: "/decano/dictamenes", icon: ICONOS_PANEL.dictamen },
  ];

  return (
    <MarcoPanel
      barra={<PanelSidebar inicio="/decano" items={items} />}
      titulo="Panel del Decano"
      nombre={session.nombreCompleto ?? ""}
      etiquetaRol="Decano"
      rolCampana="Decano"
    >
      {children}
    </MarcoPanel>
  );
}
