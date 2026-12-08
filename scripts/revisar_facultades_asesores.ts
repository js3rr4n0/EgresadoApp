// Entrega U4 (specs/SUPERADMIN_AJUSTES.md): muestra, para cada asesor, sus carreras y las facultades donde trabaja según
// la regla nueva (facultad principal + facultad propia de cada carrera). Señala a los que no tienen carreras: con la regla
// nueva solo quedan en su facultad principal y, sin configuración de cohorte, no aparecen por carrera.
// Solo lee: no cambia nada. Se puede correr en cualquier base.
// Uso: npx tsx --env-file=.env.local scripts/revisar_facultades_asesores.ts
import { eq } from "drizzle-orm";
import { db } from "../src/lib/db";
import { carreras, facultades, usuarios } from "../src/lib/schema";
import { facultadesDelAsesor } from "../src/lib/usuariosRol";

async function run() {
  const [asesores, listaCarreras, listaFacultades] = await Promise.all([
    db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, activo: usuarios.activo, facultadId: usuarios.facultadId, carreraId: usuarios.carreraId, asignadas: usuarios.carrerasAsignadas }).from(usuarios).where(eq(usuarios.rol, "asesor")),
    db.select({ id: carreras.id, nombre: carreras.nombre, facultadId: carreras.facultadId }).from(carreras),
    db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades),
  ]);
  const fac = (id: number) => listaFacultades.find((f) => f.id === id)?.nombre ?? `facultad ${id}`;
  let sinCarreras = 0;
  let varias = 0;
  for (const a of asesores.sort((x, y) => x.nombre.localeCompare(y.nombre, "es"))) {
    const ids = [...new Set([a.carreraId, ...(Array.isArray(a.asignadas) ? (a.asignadas as number[]) : [])].filter((x): x is number => typeof x === "number"))];
    const fs = facultadesDelAsesor(a.facultadId, ids, listaCarreras);
    if (ids.length === 0) sinCarreras++;
    if (fs.length > 1) varias++;
    console.log(`${ids.length === 0 ? "SIN CARRERAS  " : "              "}${a.nombre} (id ${a.id}${a.activo ? "" : ", inactivo"})`);
    console.log(`    facultades: ${fs.map(fac).join(", ") || "ninguna"}`);
    if (ids.length) console.log(`    carreras: ${ids.map((id) => listaCarreras.find((c) => c.id === id)?.nombre ?? id).join(", ")}`);
  }
  console.log(`\n${asesores.length} asesores · ${sinCarreras} sin carreras · ${varias} en más de una facultad.`);
  if (sinCarreras) console.log("Completa sus carreras en Usuarios → Editar (rol Asesor).");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
