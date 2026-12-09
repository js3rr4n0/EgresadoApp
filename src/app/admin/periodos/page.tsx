import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { periodos } from "@/lib/schema";
import PeriodosManager from "@/components/PeriodosManager";
import { desc } from "drizzle-orm";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { participantesDeCohortes } from "@/lib/configCohorteServidor";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Configuración de cohortes | Admin",
};

export default async function PeriodosPage() {
  const session = await getSession();
  
  if (!session || session.rol !== "admin") {
    redirect("/login");
  }

  // Fetch all periodos
  const periodosData = await db
    .select()
    .from(periodos)
    .orderBy(desc(periodos.inicioRecepcion));

  // CH2: participantes de cada cohorte; qué falta, solo en las abiertas que aún no inician
  const hoy = hoyISOElSalvador();
  const porRevisar = periodosData.filter((p) => p.activo && hoy < p.inicioRecepcion).map((p) => p.id);
  const participantes = await participantesDeCohortes(periodosData.map((p) => p.id), porRevisar);

  return (
    <div className="w-full">
      <PeriodosManager initialPeriodos={periodosData} hoy={hoy} participantes={participantes} />
    </div>
  );
}
