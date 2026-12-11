// CF1–CF5 (specs/CIERRE_PROCESO.md): documentos firmados del cierre, autorización de impresión, agenda de presentaciones y estado «finalizada». Idempotente. Solo base de desarrollo (o --confirmo-base-principal).
// Uso: npx tsx --env-file=.env.local scripts/fichas/crear_documentos_cierre.ts
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";

async function run() {
  exigirBaseDesarrollo("crear_documentos_cierre");
  await db.execute(sql`ALTER TABLE "informes_mensuales" ADD COLUMN IF NOT EXISTS "documentos_cierre" jsonb;`);
  await db.execute(sql`ALTER TABLE "informes_finales_ficha" ADD COLUMN IF NOT EXISTS "documentos_cierre" jsonb;`);
  // CF2/CF5: autorización de impresión del documento final.
  await db.execute(sql`ALTER TABLE "propuestas" ADD COLUMN IF NOT EXISTS "impresion_autorizada_en" timestamp with time zone;`);
  await db.execute(sql`ALTER TABLE "propuestas" ADD COLUMN IF NOT EXISTS "impresion_autorizada_por" integer REFERENCES "usuarios"("id");`);
  // CF3: agenda de presentaciones de proyecto e investigación.
  await db.execute(sql`ALTER TABLE "informes_finales_ficha" ADD COLUMN IF NOT EXISTS "presentaciones" jsonb;`);
  // CF5: dictamen final al autorizar y el estado «finalizada» de la propuesta (proceso finalizado con éxito).
  await db.execute(sql`ALTER TABLE "propuestas" ADD COLUMN IF NOT EXISTS "impresion_dictamen" text;`);
  await db.execute(sql`ALTER TABLE "propuestas" DROP CONSTRAINT IF EXISTS "estado_propuesta_check";`);
  await db.execute(sql`ALTER TABLE "propuestas" ADD CONSTRAINT "estado_propuesta_check" CHECK (estado IN ('redactando', 'pend_empresa_nueva', 'pend_revision_datos', 'empresa_aprobada', 'empresa_rechazada', 'datos_aprobados', 'datos_rechazados', 'enviada', 'coordinador_asignado', 'aprobada', 'primer_contacto_completado', 'en_ejecucion', 'finalizada', 'rechazada', 'anulada'));`);
  console.log("Columnas del cierre listas y estado «finalizada» permitido.");
  process.exit(0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
