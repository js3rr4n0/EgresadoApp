// Editar usuario (specs/SUPERADMIN_AJUSTES.md, U3): el mismo formulario que Agregar, con sus datos.
import { getUsuario, getCarreras } from "@/app/actions/usuarios";
import { db } from "@/lib/db";
import { periodos, facultades } from "@/lib/schema";
import { asc, desc } from "drizzle-orm";
import FormularioUsuario, { type UsuarioEditable } from "@/components/usuarios/FormularioUsuario";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { alcanceAdmin } from "@/lib/permisos";

export const metadata = { title: "Editar usuario | Admin" };

export default async function EditarUsuarioPage({ params }: { params: Promise<{ id: string }> }) {
  const userId = Number((await params).id);
  if (!Number.isInteger(userId)) notFound();

  const [userRes, carrerasRes, periodosData, facultadesData] = await Promise.all([
    getUsuario(userId),
    getCarreras(),
    db.select({ id: periodos.id, nombre: periodos.nombre, activo: periodos.activo }).from(periodos).orderBy(desc(periodos.id)),
    db.select({ id: facultades.id, nombre: facultades.nombre, activo: facultades.activo }).from(facultades).orderBy(asc(facultades.nombre)),
  ]);
  if (!userRes.success || !userRes.data) notFound();
  const u = userRes.data;

  // Administrador de facultad (C3): solo coordinadores y asesores de su facultad
  const alcance = await alcanceAdmin();
  if (!alcance) redirect("/login");
  if (!alcance.superadmin && (u.facultadId !== alcance.facultadId || !["coordinador", "asesor"].includes(u.rol))) notFound();

  const carreras = carrerasRes.success && carrerasRes.data ? carrerasRes.data : [];
  // Las facultades activas y la suya, aunque esté inactiva
  const opciones = facultadesData.filter((f) => f.activo || f.id === u.facultadId).map(({ id, nombre }) => ({ id, nombre }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-1">
        <Link href="/admin/usuarios" className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:underline">
          ← Volver a Usuarios
        </Link>
        <h1 className="text-xl font-bold text-card-dark">Editar usuario</h1>
        <p className="text-sm text-muted">{u.nombreCompleto}</p>
      </header>

      <FormularioUsuario
        usuario={u as UsuarioEditable}
        carreras={carreras}
        periodos={periodosData}
        facultades={alcance.superadmin ? opciones : opciones.filter((f) => f.id === alcance.facultadId)}
        rolesPermitidos={alcance.superadmin ? undefined : ["coordinador", "asesor"]}
      />
    </div>
  );
}
