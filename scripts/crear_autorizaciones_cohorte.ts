// Entrega F3 (specs/FECHAS_CRITICAS_COHORTE.md): tabla de casos especiales que autoriza el superadministrador
// (aprobación fuera de fecha, continuar con retraso técnico, continuar después del cierre administrativo). Se puede
// ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_autorizaciones_cohorte.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_autorizaciones_cohorte");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "autorizaciones_cohorte" (
      "id" serial PRIMARY KEY NOT NULL,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "tipo" varchar(40) NOT NULL,
      "motivo" text NOT NULL,
      "referencia_aval" varchar(255),
      "otorgada_por" integer REFERENCES "usuarios"("id"),
      "otorgada_en" timestamp with time zone DEFAULT now() NOT NULL,
      "vigente" boolean DEFAULT true NOT NULL,
      "revocada_por" integer REFERENCES "usuarios"("id"),
      "revocada_en" timestamp with time zone,
      "motivo_revocacion" text
    );
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "autorizaciones_cohorte_propuesta_idx" ON "autorizaciones_cohorte" ("propuesta_id");`);
  console.log("Tabla autorizaciones_cohorte lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
