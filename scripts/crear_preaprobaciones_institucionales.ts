// Entrega CR8 (specs/CIERRE_DECANO_ASISTENCIA.md): la universidad como actor y la preaprobación del Decano.
// - empresas.es_universidad, y la «empresa» Universidad Católica de El Salvador marcada así (si no existe, se crea).
// - Tabla preaprobaciones_institucionales.
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_preaprobaciones_institucionales.ts   (base principal: --confirmo-base-principal)
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

const NOMBRE = "Universidad Católica de El Salvador";

async function run() {
  exigirBaseDesarrollo("crear_preaprobaciones_institucionales");
  await db.execute(sql`ALTER TABLE "empresas" ADD COLUMN IF NOT EXISTS "es_universidad" boolean NOT NULL DEFAULT false;`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "preaprobaciones_institucionales" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "intento" integer NOT NULL,
      "estado" varchar(12) NOT NULL DEFAULT 'pendiente',
      "solicitada_en" timestamptz NOT NULL DEFAULT now(),
      "remitida_consejo_en" timestamptz,
      "nota_consejo" text,
      "resolvio" varchar(10),
      "resuelta_por" integer REFERENCES "usuarios"("id") ON DELETE SET NULL,
      "resuelta_en" timestamptz,
      "justificacion" text,
      CONSTRAINT "preaprobaciones_institucionales_intento_unique" UNIQUE ("propuesta_id", "intento"),
      CONSTRAINT "preaprobaciones_institucionales_estado_check" CHECK ("estado" IN ('pendiente', 'consejo', 'aprobada', 'rechazada'))
    );`);
  const marcada = await db.execute(sql`SELECT id FROM empresas WHERE es_universidad LIMIT 1`);
  const filas = (marcada as unknown as { rows?: unknown[] }).rows ?? (marcada as unknown as unknown[]);
  if (filas.length === 0) {
    await db.execute(sql`
      INSERT INTO empresas (nombre, area, descripcion, habilitada, verificada, es_universidad)
      VALUES (${NOMBRE}, 'Educación superior', 'La universidad como beneficiaria del trabajo de graduación (proyecto institucional).', true, true, true);`);
    console.log(`Se creó «${NOMBRE}» como actor institucional.`);
  } else console.log("La universidad ya está marcada como actor institucional.");
  console.log("Tabla preaprobaciones_institucionales lista.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
