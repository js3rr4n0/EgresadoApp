// Entrega CR1 (specs/CIERRE_DECANO_ASISTENCIA.md): agrega los roles 'decano' y 'asistencia_academica' a la
// restricción rol_check de usuarios. Se puede ejecutar más de una vez.
//
// Con --usuarios-prueba (solo en desarrollo) crea las cuentas de prueba, con la misma contraseña que auditor@uni.test:
//   - decano.<facultad>@uni.test, un Decano por cada facultad que tenga propuestas;
//   - asistencia@uni.test, Asistencia Académica.
//
// Uso: npx tsx --env-file=.env.local scripts/crear_roles_cierre.ts [--usuarios-prueba]
//      En la base principal, sin --usuarios-prueba y con --confirmo-base-principal.
import { and, eq, sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { facultades, usuarios } from "../src/lib/schema";
import { exigirBaseDesarrollo } from "./fichas/guardia";

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/^facultad de /, "").replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");

async function run() {
  exigirBaseDesarrollo("crear_roles_cierre");

  await db.execute(sql`ALTER TABLE "usuarios" DROP CONSTRAINT IF EXISTS "rol_check";`);
  await db.execute(
    sql`ALTER TABLE "usuarios" ADD CONSTRAINT "rol_check" CHECK ("rol" IN ('admin', 'decanato', 'decano', 'coordinador', 'asesor', 'egresado', 'asistencia_academica', 'auditor'));`
  );
  console.log("rol_check acepta ahora los roles 'decano' y 'asistencia_academica'.");

  if (!process.argv.includes("--usuarios-prueba")) return;
  if (process.env.DB_ENTORNO !== "desarrollo") {
    console.error("--usuarios-prueba solo se usa en la base de desarrollo.");
    process.exit(1);
  }

  const [modelo] = await db.select({ hash: usuarios.passwordHash }).from(usuarios).where(eq(usuarios.correo, "auditor@uni.test"));
  if (!modelo) throw new Error("No existe auditor@uni.test, de donde se copia la contraseña de prueba.");

  const conPropuestas = await db.execute<{ id: number; nombre: string }>(sql`
    SELECT DISTINCT f.id, f.nombre
    FROM propuestas p
    JOIN usuarios u ON u.id = p.egresado_id
    LEFT JOIN carreras c ON c.id = u.carrera_id
    JOIN facultades f ON f.id = coalesce(u.facultad_id, c.facultad_id)
    ORDER BY f.id`);
  const filas = (conPropuestas as unknown as { rows?: { id: number; nombre: string }[] }).rows ?? (conPropuestas as unknown as { id: number; nombre: string }[]);

  const cuentas: { correo: string; nombre: string; rol: string; facultadId: number | null }[] = [
    { correo: "asistencia@uni.test", nombre: "Asistencia Académica (prueba)", rol: "asistencia_academica", facultadId: null },
    ...filas.map((f) => ({ correo: `decano.${slug(f.nombre)}@uni.test`, nombre: `Decano de ${f.nombre} (prueba)`, rol: "decano", facultadId: Number(f.id) })),
  ];

  for (const c of cuentas) {
    const [existe] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.correo, c.correo));
    if (existe) {
      console.log(`Ya existe: ${c.correo}`);
      continue;
    }
    if (c.rol === "decano") {
      const [otro] = await db
        .select({ correo: usuarios.correo })
        .from(usuarios)
        .where(and(eq(usuarios.rol, "decano"), eq(usuarios.activo, true), eq(usuarios.facultadId, c.facultadId!)));
      if (otro) {
        console.log(`La facultad ${c.facultadId} ya tiene Decano activo (${otro.correo}); no se crea ${c.correo}.`);
        continue;
      }
    }
    await db.insert(usuarios).values({ nombreCompleto: c.nombre, correo: c.correo, passwordHash: modelo.hash, rol: c.rol, facultadId: c.facultadId, activo: true });
    console.log(`Creada: ${c.correo}`);
  }
  const todas = await db.select({ id: facultades.id }).from(facultades);
  console.log(`Facultades con Decano de prueba: ${filas.length} de ${todas.length}.`);
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
