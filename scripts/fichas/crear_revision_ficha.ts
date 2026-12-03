// Revisión del asesor con fichas (R1, specs/fichas/REVISION_ASESOR.md): columna de comentarios estructurados en los
// registros del plan y tabla del borrador de revisión. Idempotente. Solo base de desarrollo (o --confirmo-base-principal).
// Uso: npx tsx --env-file=.env.local scripts/fichas/crear_revision_ficha.ts
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";

async function run() {
  exigirBaseDesarrollo("crear_revision_ficha");
  await db.execute(sql`ALTER TABLE "registros_plan" ADD COLUMN IF NOT EXISTS "comentarios_revision" jsonb;`);
  // R3: revisión de los productos de cada objetivo.
  await db.execute(sql`ALTER TABLE "entregas_objetivo" ADD COLUMN IF NOT EXISTS "comentarios_revision" jsonb;`);
  // R4: casillas del informe final que marca el asesor.
  await db.execute(sql`ALTER TABLE "informes_mensuales" ADD COLUMN IF NOT EXISTS "casillas_asesor" jsonb;`);
  // Rúbricas de proyecto e investigación: declaración de autoría del registro, casillas y preguntas del informe de
  // período, casillas del informe final.
  await db.execute(sql`ALTER TABLE "registros_plan" ADD COLUMN IF NOT EXISTS "declaracion_autoria_en" timestamp with time zone;`);
  await db.execute(sql`ALTER TABLE "informes_plan" ADD COLUMN IF NOT EXISTS "casillas_asesor" jsonb;`);
  await db.execute(sql`ALTER TABLE "informes_plan" ADD COLUMN IF NOT EXISTS "comentarios_decanato" jsonb;`);
  await db.execute(sql`ALTER TABLE "informes_finales_ficha" ADD COLUMN IF NOT EXISTS "casillas_asesor" jsonb;`);
  // R6: comentarios del asesor por elemento del plan y por capítulo del protocolo.
  await db.execute(sql`ALTER TABLE "planes_trabajo" ADD COLUMN IF NOT EXISTS "comentarios_revision" jsonb;`);
  // R7: comentarios del asesor por paso de la propuesta.
  await db.execute(sql`ALTER TABLE "propuestas" ADD COLUMN IF NOT EXISTS "comentarios_revision" jsonb;`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "borradores_revision_ficha" (
      "id" serial PRIMARY KEY NOT NULL,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "ambito" varchar(120) NOT NULL,
      "asesor_id" integer NOT NULL REFERENCES "usuarios"("id"),
      "datos" jsonb NOT NULL,
      "actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
    );
  `);
  await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "borradores_revision_ficha_unico" ON "borradores_revision_ficha" ("propuesta_id", "ambito");`);
  console.log("Revisión del asesor con fichas: columnas y tabla listas.");
}

run().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
