import "server-only";
// Asesor en varias facultades (specs/SUPERADMIN_AJUSTES.md, U4). Sus facultades salen de su facultad principal y de la
// facultad propia de cada carrera que atiende (regla pura: facultadesDelAsesor en lib/usuariosRol.ts), sin tabla nueva.
// Lo usan la asignación sin configuración, la lista del coordinador, el administrador de facultad y el Dashboard.

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, usuarios } from "@/lib/schema";
import { facultadesDelAsesor } from "@/lib/usuariosRol";

/** Carreras del asesor: las asignadas y la antigua «carrera principal», si la tiene. */
export const idsCarrerasAsesor = (a: { carreraId: number | null; asignadas: unknown }) =>
  [...new Set([a.carreraId, ...(Array.isArray(a.asignadas) ? (a.asignadas as number[]) : [])].filter((x): x is number => typeof x === "number"))];

/** Facultades de cada asesor (id → ids de facultad, la principal primero). */
export async function facultadesDeAsesores(): Promise<Map<number, number[]>> {
  const [asesores, listaCarreras] = await Promise.all([
    db.select({ id: usuarios.id, facultadId: usuarios.facultadId, carreraId: usuarios.carreraId, asignadas: usuarios.carrerasAsignadas }).from(usuarios).where(eq(usuarios.rol, "asesor")),
    db.select({ id: carreras.id, facultadId: carreras.facultadId }).from(carreras),
  ]);
  return new Map(asesores.map((a) => [a.id, facultadesDelAsesor(a.facultadId, idsCarrerasAsesor(a), listaCarreras)]));
}

/** Ids de los asesores que trabajan en la facultad (principal o por alguna de sus carreras). */
export async function idsAsesoresDeFacultad(facultadId: number): Promise<number[]> {
  const mapa = await facultadesDeAsesores();
  return [...mapa].filter(([, fs]) => fs.includes(facultadId)).map(([id]) => id);
}
