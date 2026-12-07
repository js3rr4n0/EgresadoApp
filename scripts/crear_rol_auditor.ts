// Entrega AU1 (specs/ROL_AUDITOR.md): agrega el rol 'auditor' a la restricción rol_check de usuarios.
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_rol_auditor.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_rol_auditor");

  await db.execute(sql`ALTER TABLE "usuarios" DROP CONSTRAINT IF EXISTS "rol_check";`);
  await db.execute(
    sql`ALTER TABLE "usuarios" ADD CONSTRAINT "rol_check" CHECK ("rol" IN ('admin', 'decanato', 'coordinador', 'asesor', 'egresado', 'auditor'));`
  );
  console.log("rol_check acepta ahora el rol 'auditor'. Listo.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
