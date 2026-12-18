// Entrega CR6 (specs/CIERRE_DECANO_ASISTENCIA.md): tabla de entregas del expediente físico a Asistencia Académica.
// Los recordatorios de entrega usan la tabla recordatorios_seguimiento (crear_recordatorios_seguimiento.ts).
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_entregas_expediente.ts   (base principal: --confirmo-base-principal)
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_entregas_expediente");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "entregas_expediente" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL UNIQUE REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "numero_constancia" varchar(20) NOT NULL UNIQUE,
      "recibido_por" integer NOT NULL REFERENCES "usuarios"("id"),
      "recibido_en" timestamptz NOT NULL DEFAULT now(),
      "entregado_por" varchar(200) NOT NULL,
      "datos" jsonb NOT NULL,
      "observaciones" text
    );`);
  console.log("Tabla entregas_expediente lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
