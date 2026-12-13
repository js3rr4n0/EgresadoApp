import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { carrerasDeCoordinador, leerAsesores } from "@/lib/asesoresServidor";
import TablaAsesores from "@/components/asesores/TablaAsesores";
import EncabezadoCoordinacion from "@/components/coordinador/EncabezadoCoordinacion";
import CuposAsesores from "@/components/coordinador/CuposAsesores";

export const dynamic = "force-dynamic";
export const metadata = { title: "Asesores y cupos | Coordinación" };

/**
 * VA6 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): «Asesores y Cupos» en una sola página del menú, con dos subpestañas.
 * «Asesores» (la que se abre primero, respuesta 6 del 13-dic-2026): las carreras del coordinador con el récord de
 * valoraciones de cada asesor (V5), solo lectura. «Cupos» (?vista=cupos): la carga de cada asesor frente a su cupo (D5).
 */
export default async function AsesoresCoordinadorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  if (!session || !["coordinador", "admin", "decanato"].includes(session.rol)) redirect("/login");
  const sp = await searchParams;
  const vista = sp.vista === "cupos" ? "cupos" : "asesores";
  // El administrador de facultad ve sus asesores en su panel (C3); los cupos, aquí.
  if (session.rol === "decanato" && vista === "asesores") redirect("/admin/asesores");

  const subpestanas = [
    { id: "asesores", nombre: "Asesores", href: session.rol === "decanato" ? "/admin/asesores" : "/coordinador/asesores" },
    { id: "cupos", nombre: "Cupos", href: "/coordinador/asesores?vista=cupos" },
  ];

  return (
    <div className="space-y-6">
      <EncabezadoCoordinacion titulo="Asesores y cupos">
        Los asesores de tus carreras: su desempeño según la valoración de los egresados y cuántos procesos tienen frente a su cupo.
      </EncabezadoCoordinacion>

      <nav className="flex overflow-x-auto border-b border-border" aria-label="Asesores y cupos">
        {subpestanas.map((p) => {
          const activa = p.id === vista;
          return (
            <Link
              key={p.id}
              href={p.href}
              aria-current={activa ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
            >
              {p.nombre}
            </Link>
          );
        })}
      </nav>

      {vista === "cupos" ? <CuposAsesores session={session} sp={sp} /> : <Asesores coordinadorId={session.rol === "coordinador" ? session.userId : null} />}
    </div>
  );
}

async function Asesores({ coordinadorId }: { coordinadorId: number | null }) {
  const carreras = coordinadorId ? await carrerasDeCoordinador(coordinadorId) : undefined;
  const { filas, facultades } = await leerAsesores(carreras);
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">Asesores de tus carreras con su desempeño según la valoración de los egresados al cerrar cada proceso.</p>
      <TablaAsesores filas={filas} facultades={facultades} rutaBase="/coordinador/asesores" gestionar={false} />
    </div>
  );
}
