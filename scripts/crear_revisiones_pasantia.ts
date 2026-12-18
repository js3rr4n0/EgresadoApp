// Entrega CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): tabla de la revisión institucional del informe final de pasantía.
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_revisiones_pasantia.ts   (base principal: --confirmo-base-principal)
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_revisiones_pasantia");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "revisiones_pasantia" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "informe_id" integer NOT NULL REFERENCES "informes_mensuales"("id") ON DELETE CASCADE,
      "intento" integer NOT NULL,
      "estado" varchar(20) NOT NULL DEFAULT 'pendiente',
      "solicitada_en" timestamptz NOT NULL DEFAULT now(),
      "resuelta_por" integer REFERENCES "usuarios"("id"),
      "resuelta_en" timestamptz,
      "justificacion" text,
      "dictamen" jsonb,
      "actualizado_en" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "revisiones_pasantia_intento" UNIQUE ("propuesta_id", "intento"),
      CONSTRAINT "revisiones_pasantia_estado_check" CHECK ("estado" IN ('pendiente', 'aprobada', 'rechazada'))
    );`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "revisiones_pasantia_propuesta_idx" ON "revisiones_pasantia" ("propuesta_id");`);
  console.log("Tabla revisiones_pasantia lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
