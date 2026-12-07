import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { periodos } from "@/lib/schema";
import PeriodosManager from "@/components/PeriodosManager";
import { desc } from "drizzle-orm";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

export const metadata = {
  title: "Configuración de Cohortes | Admin",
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
    .orderBy(desc(periodos.id));

  return (
    <div className="w-full">
      <PeriodosManager initialPeriodos={periodosData} hoy={hoyISOElSalvador()} />
    </div>
  );
}
