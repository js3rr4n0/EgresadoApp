import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import DashboardHeader, { type NavItem } from "@/components/DashboardHeader";
import { db } from "@/lib/db";
import { documentosEgresado, usuarios } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { procesoDelEgresado } from "@/lib/procesoEgresado";
import DocumentGate from "@/components/DocumentGate";

/**
 * Pestañas del egresado, las mismas en las tres modalidades (PS1, specs/PASANTIA_PESTANAS.md, 11-dic-2026). En pasantía,
 * «Ejecución del trabajo» es la pantalla de reportes de actividades, que conserva su dirección (/egresado/reportes).
 */
function menuEgresado(pasantia: boolean): NavItem[] {
  return [
    { label: "Envío de Propuestas", href: "/egresado" },
    { label: "Historial del proceso", href: "/egresado/historial" },
    { label: "Plan de trabajo", href: "/egresado/plan" },
    { label: "Ejecución del trabajo", href: pasantia ? "/egresado/reportes" : "/egresado/ejecucion" },
    { label: "Informe final", href: "/egresado/informe-final" },
    // 10-dic-2026: «Preferencias de notificaciones» oculta mientras el envío de correos no esté conectado (sus cinco
    // notificaciones son de demostración, NOTIFICACIONES_DEMO). La página sigue en /egresado/notificaciones.
  ];
}

export default async function EgresadoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") {
    redirect("/login");
  }

  // Fetch real user to get the carnet for the header
  const userRow = await db.select().from(usuarios).where(eq(usuarios.id, session.userId)).limit(1);
  const user = userRow[0];
  const roleDisplay = `Egresado ${user?.carnet || ''}`;

  // Check documents
  const docs = await db.select().from(documentosEgresado).where(eq(documentosEgresado.egresadoId, session.userId));
  const hasServicio = docs.some(d => d.tipo === "servicio_social");
  const hasNotas = docs.some(d => d.tipo === "certificacion_notas");
  const hasPago = docs.some(d => d.tipo === "pago_tg");
  const hasAllDocs = hasServicio && hasNotas && hasPago;

  // Modalidad del proceso en curso (propio o del equipo al que pertenece).
  const proceso = await procesoDelEgresado(session.userId);
  const menu = menuEgresado(proceso?.tipo === "pasantia");

  return (
    <div className="flex flex-col min-h-screen bg-muted-bg">
      <DashboardHeader
        roleName={roleDisplay}
        userName={session.nombreCompleto}
        navItems={hasAllDocs ? menu : []}
      />
      <main className="flex-1 w-full max-w-[1400px] mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
