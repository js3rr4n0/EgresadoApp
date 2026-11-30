// G5 (specs/SEGUIMIENTO_COORDINADOR.md): recordatorios que la coordinación (o la administración) envía desde el
// seguimiento al egresado o equipo, o al asesor, de un proceso atrasado o en riesgo. Se guardan para mostrar el último
// enviado y para contarlos como avisos de retraso en los informes del administrador.
// Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_recordatorios_seguimiento.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_recordatorios_seguimiento");
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS "recordatorios_seguimiento" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "destinatario" varchar(10) NOT NULL CHECK ("destinatario" IN ('egresado', 'asesor')),
      "enviado_por" integer REFERENCES "usuarios"("id") ON DELETE SET NULL,
      "rol_remitente" varchar(20) NOT NULL,
      "motivo" varchar(200),
      "mensaje" text NOT NULL,
      "creado_en" timestamp with time zone NOT NULL DEFAULT now()
    )`),
  );
  await db.execute(sql.raw(`CREATE INDEX IF NOT EXISTS "recordatorios_seguimiento_propuesta_idx" ON "recordatorios_seguimiento" ("propuesta_id", "creado_en")`));
  console.log("Tabla recordatorios_seguimiento lista.");
}

run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
