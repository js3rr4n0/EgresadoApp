// Entrega CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): tablas de la presentación de revisión (intentos, convocatorias y
// respuestas de los participantes). Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_presentaciones_revision.ts   (base principal: --confirmo-base-principal)
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_presentaciones_revision");

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "presentaciones_revision" (
      "id" serial PRIMARY KEY,
      "propuesta_id" integer NOT NULL REFERENCES "propuestas"("id") ON DELETE CASCADE,
      "intento" integer NOT NULL,
      "estado" varchar(20) NOT NULL DEFAULT 'solicitada',
      "solicitada_en" timestamptz NOT NULL DEFAULT now(),
      "solicitada_por" integer REFERENCES "usuarios"("id"),
      "confirmada_en" timestamptz,
      "confirmada_manual" boolean NOT NULL DEFAULT false,
      "nota_confirmacion" text,
      "evidencias" jsonb,
      "realizada_el" varchar(10),
      "observaciones_evidencias" text,
      "evidencias_enviadas_en" timestamptz,
      "resuelta_por" integer REFERENCES "usuarios"("id"),
      "resuelta_en" timestamptz,
      "justificacion" text,
      "actualizado_en" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "presentaciones_revision_intento" UNIQUE ("propuesta_id", "intento"),
      CONSTRAINT "presentaciones_revision_estado_check" CHECK ("estado" IN ('solicitada', 'programada', 'confirmada', 'realizada', 'aprobada', 'rechazada', 'cancelada'))
    );`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "convocatorias_revision" (
      "id" serial PRIMARY KEY,
      "presentacion_id" integer NOT NULL REFERENCES "presentaciones_revision"("id") ON DELETE CASCADE,
      "version" integer NOT NULL,
      "fecha" varchar(10) NOT NULL,
      "hora" varchar(5) NOT NULL,
      "modalidad" varchar(12) NOT NULL,
      "lugar" varchar(200) NOT NULL,
      "observaciones" text,
      "creada_por" integer NOT NULL REFERENCES "usuarios"("id"),
      "creada_en" timestamptz NOT NULL DEFAULT now(),
      "vigente" boolean NOT NULL DEFAULT true,
      CONSTRAINT "convocatorias_revision_version" UNIQUE ("presentacion_id", "version"),
      CONSTRAINT "convocatorias_revision_modalidad_check" CHECK ("modalidad" IN ('presencial', 'virtual'))
    );`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "respuestas_convocatoria" (
      "id" serial PRIMARY KEY,
      "convocatoria_id" integer NOT NULL REFERENCES "convocatorias_revision"("id") ON DELETE CASCADE,
      "usuario_id" integer NOT NULL REFERENCES "usuarios"("id") ON DELETE CASCADE,
      "papel" varchar(20) NOT NULL,
      "respuesta" varchar(10) NOT NULL DEFAULT 'pendiente',
      "motivo" text,
      "respondida_en" timestamptz,
      CONSTRAINT "respuestas_convocatoria_usuario" UNIQUE ("convocatoria_id", "usuario_id"),
      CONSTRAINT "respuestas_convocatoria_papel_check" CHECK ("papel" IN ('decano', 'administrador', 'coordinador', 'asesor', 'egresado')),
      CONSTRAINT "respuestas_convocatoria_respuesta_check" CHECK ("respuesta" IN ('pendiente', 'aceptada', 'rechazada'))
    );`);

  await db.execute(sql`CREATE INDEX IF NOT EXISTS "presentaciones_revision_propuesta_idx" ON "presentaciones_revision" ("propuesta_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "respuestas_convocatoria_usuario_idx" ON "respuestas_convocatoria" ("usuario_id");`);
  console.log("Tablas de la presentación de revisión listas.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
