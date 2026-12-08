// Agregar usuario (specs/SUPERADMIN_AJUSTES.md, U3): datos personales, rol y los campos del rol.
import { getCarreras } from "@/app/actions/usuarios";
import { db } from "@/lib/db";
import { periodos, facultades } from "@/lib/schema";
import { asc, desc, eq } from "drizzle-orm";
import FormularioUsuario from "@/components/usuarios/FormularioUsuario";
import Link from "next/link";
import { redirect } from "next/navigation";
import { alcanceAdmin } from "@/lib/permisos";

export const metadata = { title: "Nuevo usuario | Admin" };

export default async function NuevoUsuarioPage() {
  // Administrador de facultad (C3): crea coordinadores y asesores de su facultad
  const alcance = await alcanceAdmin();
  if (!alcance) redirect("/login");
  const [res, periodosData, facultadesData] = await Promise.all([
    getCarreras(),
    db.select({ id: periodos.id, nombre: periodos.nombre, activo: periodos.activo }).from(periodos).orderBy(desc(periodos.id)),
    db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).where(eq(facultades.activo, true)).orderBy(asc(facultades.nombre)),
  ]);
  const carreras = res.success && res.data ? res.data : [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-1">
        <Link href="/admin/usuarios" className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:underline">
          ← Volver a Usuarios
        </Link>
        <h1 className="text-xl font-bold text-card-dark">Nuevo usuario</h1>
      </header>

      <FormularioUsuario
        carreras={carreras}
        periodos={periodosData}
        facultades={alcance.superadmin ? facultadesData : facultadesData.filter((f) => f.id === alcance.facultadId)}
        rolesPermitidos={alcance.superadmin ? undefined : ["coordinador", "asesor"]}
      />
    </div>
  );
}
