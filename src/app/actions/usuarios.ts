"use server";

import { db } from "@/lib/db";
import { usuarios, carreras, carrerasSedes, facultades, bitacoraUsuarios, periodos } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { alcanceAdmin, usuarioEnAlcance, type Alcance } from "@/lib/permisos";
import { ROLES } from "@/lib/rolesNombres";

/**
 * Administrador de facultad (C3, respuesta 3): crea y edita coordinadores y asesores de su facultad. El
 * superadministrador puede todo. Devuelve el alcance o un error.
 */
async function permitirGestion(rol: string | null, objetivoId?: number): Promise<{ alcance: Alcance } | { error: string }> {
  const alcance = await alcanceAdmin();
  if (!alcance) return { error: "No autorizado" };
  if (rol !== null && !(ROLES as readonly string[]).includes(rol)) return { error: "Rol no válido." };
  if (alcance.superadmin) return { alcance };
  if (rol !== null && !["coordinador", "asesor"].includes(rol)) return { error: "Solo puedes gestionar coordinadores y asesores de tu facultad." };
  if (objetivoId !== undefined) {
    const [u] = await db.select({ rol: usuarios.rol }).from(usuarios).where(eq(usuarios.id, objetivoId));
    if (!u || !["coordinador", "asesor"].includes(u.rol) || !(await usuarioEnAlcance(alcance, objetivoId))) {
      return { error: "Ese usuario no es de tu facultad o no puedes gestionarlo." };
    }
  }
  return { alcance };
}
import { sedesPorCarrera, seOfreceEn } from "@/lib/carrerasSedes";
import { validarDatosRol } from "@/lib/usuariosRol";
import { and, eq, desc, inArray, or } from "drizzle-orm";
import { idsAsesoresDeFacultad } from "@/lib/facultadesAsesorServidor";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

export async function getCarreras() {
  try {
    const data = await db
      .select({
        id: carreras.id,
        nombre: carreras.nombre,
        facultadId: carreras.facultadId,
      })
      .from(carreras)
      .where(eq(carreras.activo, true))
      .orderBy(carreras.nombre);
    // Las sedes donde también se ofrece cada carrera (Ilobasco), para filtrarlas por facultad sin duplicarlas.
    const sedes = sedesPorCarrera(await db.select({ carreraId: carrerasSedes.carreraId, facultadId: carrerasSedes.facultadId }).from(carrerasSedes));
    return { success: true, data: data.map((c) => ({ ...c, sedes: sedes.get(c.id) ?? [] })) };
  } catch (error) {
    return { success: false, error: "Error al cargar las carreras" };
  }
}

/** Lee y valida el formulario de usuario según el rol (specs/SUPERADMIN_AJUSTES.md, U3). */
async function leerFormularioUsuario(formData: FormData, alcance: Alcance, crear: boolean) {
  const texto = (k: string) => String(formData.get(k) ?? "").trim();
  const numero = (k: string) => (formData.get(k) ? Number(formData.get(k)) : null);
  const nombreCompleto = texto("nombreCompleto");
  const correo = texto("correo"); // Sin pasar a minúsculas: el inicio de sesión compara el correo tal cual
  const password = String(formData.get("password") ?? "");
  const rol = texto("rol");
  if (!nombreCompleto || !correo) return { error: "Escribe el nombre completo y el correo." } as const;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: "El correo no es válido." } as const;
  if (crear && password.length < 8) return { error: "La contraseña temporal debe tener al menos 8 caracteres." } as const;
  if (!crear && password && password.length < 8) return { error: "La nueva contraseña temporal debe tener al menos 8 caracteres." } as const;

  let asignadas: number[] = [];
  try {
    const crudo = JSON.parse(String(formData.get("carrerasAsignadas") ?? "[]"));
    if (Array.isArray(crudo)) asignadas = crudo.map(Number).filter((n) => Number.isInteger(n));
  } catch {
    return { error: "Las carreras del asesor no son válidas." } as const;
  }

  const [listaFacultades, listaCarreras, listaCiclos] = await Promise.all([
    db.select({ id: facultades.id }).from(facultades),
    getCarreras(),
    db.select({ nombre: periodos.nombre }).from(periodos),
  ]);
  const carrerasTodas = listaCarreras.success && listaCarreras.data ? listaCarreras.data : [];
  // Administrador de facultad: solo su facultad y las carreras que se ofrecen en ella
  const facultadesValidas = alcance.superadmin ? listaFacultades.map((f) => f.id) : [alcance.facultadId!];
  const carrerasValidas = alcance.superadmin ? carrerasTodas : carrerasTodas.filter((c) => seOfreceEn(c, alcance.facultadId));

  const v = validarDatosRol(
    { rol, facultadId: numero("facultadId"), carreraId: numero("carreraId"), carrerasAsignadas: asignadas, carnet: texto("carnet"), cohorte: texto("cohorte") },
    { facultadesValidas, carreras: carrerasValidas, ciclos: listaCiclos.map((c) => c.nombre) },
  );
  if (!v.ok) return { error: v.error } as const;
  return { nombreCompleto, correo, password, rol, activo: formData.get("activo") === "on", datos: v.datos } as const;
}

/**
 * CR1 (specs/CIERRE_DECANO_ASISTENCIA.md): hay un solo Decano activo por facultad. Devuelve el error si la facultad ya
 * tiene otro, o null. `excluirId` es el usuario que se está editando o activando.
 */
async function errorDecanoRepetido(facultadId: number | null, excluirId?: number): Promise<string | null> {
  if (facultadId === null) return null;
  const otros = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
    .from(usuarios)
    .where(and(eq(usuarios.rol, "decano"), eq(usuarios.activo, true), eq(usuarios.facultadId, facultadId)));
  const otro = otros.find((u) => u.id !== excluirId);
  return otro ? `Esa facultad ya tiene un Decano activo: ${otro.nombre}. Desactívalo antes de activar a otro.` : null;
}

/** Error de Postgres: correo repetido. */
const correoRepetido = (e: unknown) => (e as { code?: string })?.code === "23505";

export async function crearUsuario(formData: FormData) {
  try {
    const permiso = await permitirGestion(String(formData.get("rol") ?? ""));
    if ("error" in permiso) return { success: false, error: permiso.error };
    const f = await leerFormularioUsuario(formData, permiso.alcance, true);
    if ("error" in f) return { success: false, error: f.error };
    if (f.rol === "decano" && f.activo) {
      const repetido = await errorDecanoRepetido(f.datos.facultadId);
      if (repetido) return { success: false, error: repetido };
    }

    await db.insert(usuarios).values({
      nombreCompleto: f.nombreCompleto,
      correo: f.correo,
      passwordHash: await bcrypt.hash(f.password, 10),
      rol: f.rol,
      ...f.datos,
      cohortesAsignadas: null,
      activo: f.activo,
    });

    revalidatePath("/admin/usuarios");
    return { success: true };
  } catch (error) {
    console.error("Error creating user:", error);
    if (correoRepetido(error)) return { success: false, error: "Ya existe un usuario con este correo." };
    return { success: false, error: "Error al crear el usuario." };
  }
}

export async function getUsuarios() {
  try {
    const alcance = await alcanceAdmin();
    if (!alcance) return { success: false, error: "No autorizado" };
    const data = await db
      .select({
        id: usuarios.id,
        nombreCompleto: usuarios.nombreCompleto,
        correo: usuarios.correo,
        rol: usuarios.rol,
        carnet: usuarios.carnet,
        cohorte: usuarios.cohorte,
        carrerasAsignadas: usuarios.carrerasAsignadas,
        activo: usuarios.activo,
        carrera: carreras.nombre,
        facultad: facultades.nombre,
        facultadId: usuarios.facultadId,
        carreraId: usuarios.carreraId,
      })
      .from(usuarios)
      .leftJoin(carreras, eq(usuarios.carreraId, carreras.id))
      .leftJoin(facultades, eq(usuarios.facultadId, facultades.id))
      // Administrador de facultad: los usuarios de su facultad, sin administradores, y los asesores que atienden
      // carreras de su facultad aunque su facultad principal sea otra (U4; los ve, pero no los edita)
      .where(
        alcance.superadmin
          ? undefined
          : or(
              and(eq(usuarios.facultadId, alcance.facultadId!), inArray(usuarios.rol, ["coordinador", "asesor", "egresado"])),
              inArray(usuarios.id, [...(await idsAsesoresDeFacultad(alcance.facultadId!)), -1]),
            ),
      )
      .orderBy(desc(usuarios.id));

    const allCarreras = await db.select().from(carreras);
    const carrerasMap = new Map(allCarreras.map((c) => [c.id, c.nombre]));

    const result = data.map((u) => {
      let carrerasAsignadasNombres: string[] = [];
      if (Array.isArray(u.carrerasAsignadas)) {
        carrerasAsignadasNombres = (u.carrerasAsignadas as number[])
          .map((id) => carrerasMap.get(id))
          .filter((name): name is string => Boolean(name));
      }
      return {
        ...u,
        carrerasAsignadasNombres,
      };
    });

    return { success: true, data: result };
  } catch (error) {
    console.error("Error fetching users:", error);
    return { success: false, error: "Error al cargar los usuarios" };
  }
}

export async function toggleUserStatus(userId: number, newStatus: boolean) {
  try {
    const permiso = await permitirGestion(null, userId);
    if ("error" in permiso) return { success: false, error: permiso.error };
    if (newStatus) {
      const [obj] = await db.select({ rol: usuarios.rol, facultadId: usuarios.facultadId }).from(usuarios).where(eq(usuarios.id, userId));
      if (obj?.rol === "decano") {
        const repetido = await errorDecanoRepetido(obj.facultadId, userId);
        if (repetido) return { success: false, error: repetido };
      }
    }
    await db
      .update(usuarios)
      .set({ activo: newStatus })
      .where(eq(usuarios.id, userId));

    // Entrega V5: el cambio de estado de un asesor queda en su bitácora aunque se haga desde Usuarios (aquí sin motivo).
    const [u] = await db.select({ rol: usuarios.rol }).from(usuarios).where(eq(usuarios.id, userId));
    if (u?.rol === "asesor") {
      const session = await getSession();
      await db.insert(bitacoraUsuarios).values({
        usuarioId: userId,
        adminId: session?.userId ?? null,
        tipo: "estado",
        detalle: { activo: newStatus, motivo: "Cambio hecho desde Gestión de usuarios, sin motivo registrado.", origen: "usuarios" },
      });
      revalidatePath("/admin/asesores");
    }

    revalidatePath("/admin/usuarios");
    return { success: true };
  } catch (error) {
    return { success: false, error: "No se pudo actualizar el estado" };
  }
}

export async function getUsuario(id: number) {
  try {
    const data = await db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, id))
      .limit(1);

    return { success: true, data: data[0] };
  } catch (error) {
    return { success: false, error: "Error al cargar el usuario" };
  }
}

export async function updateUsuario(id: number, formData: FormData) {
  try {
    const permiso = await permitirGestion(String(formData.get("rol") ?? ""), id);
    if ("error" in permiso) return { success: false, error: permiso.error };
    const f = await leerFormularioUsuario(formData, permiso.alcance, false);
    if ("error" in f) return { success: false, error: f.error };
    if (f.rol === "decano" && f.activo) {
      const repetido = await errorDecanoRepetido(f.datos.facultadId, id);
      if (repetido) return { success: false, error: repetido };
    }

    const [antes] = await db.select({ rol: usuarios.rol }).from(usuarios).where(eq(usuarios.id, id));
    if (!antes) return { success: false, error: "El usuario no existe." };
    // Un coordinador que ya tenía carreras las conserva: el formulario ya no las pide (respuesta 1 de §4)
    const conservarCarreras = f.rol === "coordinador" && antes.rol === "coordinador";
    const { carreraId, carrerasAsignadas, ...resto } = f.datos;

    await db
      .update(usuarios)
      .set({
        nombreCompleto: f.nombreCompleto,
        correo: f.correo,
        rol: f.rol,
        ...resto,
        ...(conservarCarreras ? {} : { carreraId, carrerasAsignadas }),
        ...(f.password ? { passwordHash: await bcrypt.hash(f.password, 10) } : {}),
        activo: f.activo,
      })
      .where(eq(usuarios.id, id));

    revalidatePath("/admin/usuarios");
    revalidatePath("/admin/asesores");
    return { success: true };
  } catch (error) {
    console.error("Error updating user:", error);
    if (correoRepetido(error)) return { success: false, error: "Ya existe un usuario con este correo." };
    return { success: false, error: "Error al actualizar el usuario." };
  }
}
