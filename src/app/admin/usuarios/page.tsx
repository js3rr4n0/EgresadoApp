// Gestión de Usuarios (specs/SUPERADMIN_AJUSTES.md, U2): la tabla recibe también las carreras (para sincronizar el
// filtro con la facultad) y, de cada asesor, su nota y sus procesos en curso para la ventana de deshabilitar.
import { getUsuarios, getCarreras } from "@/app/actions/usuarios";
import { db } from "@/lib/db";
import { cohorteParticipantes, facultades, periodos } from "@/lib/schema";
import { asc, desc, eq } from "drizzle-orm";
import UsuariosTable, { type DatosAsesor } from "@/components/UsuariosTable";
import Link from "next/link";
import { redirect } from "next/navigation";
import { alcanceAdmin } from "@/lib/permisos";
import { leerAsesores } from "@/lib/asesoresServidor";
import { clasesBoton } from "@/components/ui/Boton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Usuarios | Admin" };

export default async function UsuariosPage() {
  const alcance = await alcanceAdmin();
  if (!alcance) redirect("/login");
  const [result, resCarreras, facultiesList, { filas }, participaciones] = await Promise.all([
    getUsuarios(),
    getCarreras(),
    db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).orderBy(asc(facultades.nombre)),
    leerAsesores(undefined, alcance.facultadId),
    // U3: las cohortes de coordinadores y asesores salen de «Configuración de cohortes», no del antiguo historial
    db
      .select({ usuarioId: cohorteParticipantes.usuarioId, nombre: periodos.nombre })
      .from(cohorteParticipantes)
      .innerJoin(periodos, eq(periodos.id, cohorteParticipantes.periodoId))
      .where(eq(cohorteParticipantes.activo, true))
      .orderBy(desc(periodos.id)),
  ]);
  const usuarios = result.success && result.data ? result.data : [];
  const carreras = resCarreras.success && resCarreras.data ? resCarreras.data : [];
  const cohortesConfig: Record<number, string[]> = {};
  for (const p of participaciones) {
    const lista = (cohortesConfig[p.usuarioId] ??= []);
    if (!lista.includes(p.nombre)) lista.push(p.nombre);
  }
  const asesores: Record<number, DatosAsesor> = Object.fromEntries(filas.map((f) => [f.id, { nota: f.nota.promedio, procesosActivos: f.procesosActivos }]));

  return (
    <div className="space-y-6">
      <header className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-card-dark">Usuarios</h1>
          <p className="text-sm text-muted">Todas las personas que usan el sistema. Los usuarios no se eliminan: se deshabilitan.</p>
        </div>
        <Link href="/admin/usuarios/nuevo" className={clasesBoton("principal")}>
          Nuevo usuario
        </Link>
      </header>

      <UsuariosTable
        usuarios={usuarios as Parameters<typeof UsuariosTable>[0]["usuarios"]}
        facultades={alcance.superadmin ? facultiesList : facultiesList.filter((f) => f.id === alcance.facultadId)}
        carreras={carreras}
        superadmin={alcance.superadmin}
        asesores={asesores}
        cohortesConfig={cohortesConfig}
        facultadPropia={alcance.facultadId}
      />
    </div>
  );
}
