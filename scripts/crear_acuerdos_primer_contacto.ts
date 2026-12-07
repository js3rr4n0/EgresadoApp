// Entrega PC2 (specs/PRIMER_CONTACTO_AJUSTES.md): agrega al informe de primer contacto la columna `acuerdos` (JSON), con
// la decisión de cada tema del guion. Los informes que ya existen quedan con null (se muestran con el formato viejo).
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_acuerdos_primer_contacto.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_acuerdos_primer_contacto");
  await db.execute(sql`ALTER TABLE "informes_primer_contacto" ADD COLUMN IF NOT EXISTS "acuerdos" jsonb;`);
  console.log("Columna informes_primer_contacto.acuerdos lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
