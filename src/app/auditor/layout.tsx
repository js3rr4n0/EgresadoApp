import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import DashboardHeader, { type NavItem } from "@/components/DashboardHeader";

// AU1 (specs/ROL_AUDITOR.md): panel del auditor. Solo lee los expedientes de los trabajos concluidos; no recibe avisos.
const navItems: NavItem[] = [{ label: "Trabajos concluidos", href: "/auditor" }];

export default async function AuditorLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session || session.rol !== "auditor") redirect("/login");

  return (
    <div className="min-h-screen bg-muted-bg flex flex-col font-sans">
      <DashboardHeader roleName="Auditor" userName={session.nombreCompleto} navItems={navItems} sinNotificaciones />
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8">{children}</main>
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500 no-print">
        <div className="max-w-[1400px] mx-auto px-4">
          Sistema de Seguimiento de Egresados - Universidad Católica de El Salvador (UNICAES) © {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  );
}
