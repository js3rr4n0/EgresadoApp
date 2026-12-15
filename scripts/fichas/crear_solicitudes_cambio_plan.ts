// CC3 (specs/CAMBIOS_CRONOGRAMA.md): tabla de solicitudes de cambio al cronograma de proyecto e investigación.
// Solo crea; se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/fichas/crear_solicitudes_cambio_plan.ts
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";

async function run() {
  exigirBaseDesarrollo("crear_solicitudes_cambio_plan");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "solicitudes_cambio_plan" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "nodo_id" varchar(64) NOT NULL,
      "tipo" varchar(20) NOT NULL,
      "detalle" jsonb NOT NULL,
      "justificacion" text NOT NULL,
      "documento_url" text NOT NULL,
      "documento_nombre" varchar(255) NOT NULL,
      "registro_id" integer REFERENCES "registros_plan"("id") ON DELETE SET NULL,
      "entrega_id" integer,
      "estado" varchar(20) NOT NULL DEFAULT 'pendiente',
      "solicitado_por" integer NOT NULL REFERENCES "usuarios"("id"),
      "respuesta_asesor" text,
      "revisado_por" integer REFERENCES "usuarios"("id"),
      "revisado_en" timestamp with time zone,
      "creada_en" timestamp with time zone NOT NULL DEFAULT now(),
      CONSTRAINT "solicitudes_cambio_plan_tipo_check" CHECK ("tipo" IN ('reprogramar', 'agregar', 'quitar', 'modificar')),
      CONSTRAINT "solicitudes_cambio_plan_estado_check" CHECK ("estado" IN ('pendiente', 'aprobada', 'rechazada'))
    )
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "solicitudes_cambio_plan_propuesta_idx" ON "solicitudes_cambio_plan" ("propuesta_id")`);
  console.log("Tabla solicitudes_cambio_plan lista.");
}

run()
  .then(() => { process.exitCode = 0; })
  .catch((e) => { console.error(e); process.exitCode = 1; });
