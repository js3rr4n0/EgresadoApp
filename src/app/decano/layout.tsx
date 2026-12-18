import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import DashboardHeader, { type NavItem } from "@/components/DashboardHeader";
import { facultadDelDecano } from "@/lib/presentacionRevisionServidor";
import { contadoresDecano } from "@/lib/bandejaDecanoServidor";

// CR1 (specs/CIERRE_DECANO_ASISTENCIA.md): panel del Decano, autoridad institucional de su facultad. No confundir con
// el rol 'decanato' (administrador de facultad), que usa /admin.

export default async function DecanoLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.rol !== "decano") redirect("/login");
  // CR7: el número junto a «Bandeja» es lo que espera su decisión (revisiones y bajas).
  const facultadId = await facultadDelDecano(session.userId);
  const contador = facultadId ? (await contadoresDecano(facultadId)).total : 0;
  const navItems: NavItem[] = [{ label: "Bandeja", href: "/decano", contador }];

  return (
    <div className="min-h-screen bg-muted-bg flex flex-col font-sans">
      <DashboardHeader roleName="Decano" userName={session.nombreCompleto} navItems={navItems} />
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8">{children}</main>
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500 no-print">
        <div className="max-w-[1400px] mx-auto px-4">
          Sistema de Seguimiento de Egresados - Universidad Católica de El Salvador (UNICAES) © {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  );
}
