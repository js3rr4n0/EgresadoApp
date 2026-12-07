// Entrega AU4 (specs/ROL_AUDITOR.md): tabla propuestas_originales, la copia congelada de cada propuesta en su primer
// envío. Las propuestas enviadas antes no tienen copia: el expediente descarga su versión actual, marcada como final.
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_propuestas_originales.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_propuestas_originales");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "propuestas_originales" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL UNIQUE REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "datos" jsonb NOT NULL,
      "enviada_en" timestamp with time zone NOT NULL,
      "creado_en" timestamp with time zone NOT NULL DEFAULT now()
    );
  `);
  console.log("Tabla propuestas_originales lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
