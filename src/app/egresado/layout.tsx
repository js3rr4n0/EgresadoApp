import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import DashboardHeader, { type NavItem } from "@/components/DashboardHeader";
import { db } from "@/lib/db";
import { documentosEgresado, integrantesProyecto, propuestas, usuarios } from "@/lib/schema";
import { and, eq, notInArray } from "drizzle-orm";
import DocumentGate from "@/components/DocumentGate";

/** Pestañas que solo tienen contenido en proyecto e investigación, o solo en pasantía (10-dic-2026). */
const SOLO_PROYECTO_INVESTIGACION = ["/egresado/plan", "/egresado/ejecucion", "/egresado/informe-final"];
const SOLO_PASANTIA = ["/egresado/reportes"];
/** Estados en que la propuesta todavía no es «el proceso» del egresado. */
const SIN_PROCESO = ["redactando", "rechazada", "anulada"];

const navItems: NavItem[] = [
  { label: "Envío de Propuestas", href: "/egresado" },
  { label: "Historial del proceso", href: "/egresado/historial" },
  { label: "Plan de trabajo", href: "/egresado/plan" },
  { label: "Ejecución del trabajo", href: "/egresado/ejecucion" },
  { label: "Informe final", href: "/egresado/informe-final" },
  { label: "Reportes de actividades", href: "/egresado/reportes" },
  // 10-dic-2026: «Preferencias de notificaciones» oculta mientras el envío de correos no esté conectado (sus cinco
  // notificaciones son de demostración, NOTIFICACIONES_DEMO). La página sigue en /egresado/notificaciones.
];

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

  // Modalidad del proceso en curso (propio o del equipo al que pertenece). Mientras no haya uno, se muestran todas.
  const [propio] = await db
    .select({ tipo: propuestas.tipo })
    .from(propuestas)
    .where(and(eq(propuestas.egresadoId, session.userId), notInArray(propuestas.estado, SIN_PROCESO)))
    .limit(1);
  const [deEquipo] = propio
    ? []
    : await db
        .select({ tipo: propuestas.tipo })
        .from(integrantesProyecto)
        .innerJoin(propuestas, eq(integrantesProyecto.propuestaId, propuestas.id))
        .where(and(eq(integrantesProyecto.egresadoId, session.userId), eq(integrantesProyecto.estado, "aceptado"), notInArray(propuestas.estado, SIN_PROCESO)))
        .limit(1);
  const tipoProceso = (propio ?? deEquipo)?.tipo ?? null;
  const ocultas = tipoProceso === "pasantia" ? SOLO_PROYECTO_INVESTIGACION : tipoProceso ? SOLO_PASANTIA : [];
  const menu = navItems.filter((i) => !ocultas.includes(i.href));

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
