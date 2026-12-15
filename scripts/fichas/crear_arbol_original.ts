// CC1 (specs/CAMBIOS_CRONOGRAMA.md): copia del plan de trabajo aprobado. Agrega las columnas arbol_original y
// original_en a planes_trabajo y copia el árbol actual en los planes ya aprobados que aún no la tienen (hasta hoy el árbol
// de un plan aprobado no cambiaba, así que coincide con lo aprobado). Desde ahora la copia se hace al aprobar.
// Solo agrega; se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/fichas/crear_arbol_original.ts
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";

async function run() {
  exigirBaseDesarrollo("crear_arbol_original");
  await db.execute(sql`ALTER TABLE "planes_trabajo" ADD COLUMN IF NOT EXISTS "arbol_original" jsonb`);
  await db.execute(sql`ALTER TABLE "planes_trabajo" ADD COLUMN IF NOT EXISTS "original_en" timestamp with time zone`);
  const r = await db.execute(sql`
    UPDATE "planes_trabajo"
       SET "arbol_original" = "arbol", "original_en" = coalesce("revisado_en", now())
     WHERE "estado" = 'aprobado' AND "arbol_original" IS NULL
     RETURNING "propuesta_id"
  `);
  const filas = (r as unknown as { rows?: { propuesta_id: number }[] }).rows ?? (r as unknown as { propuesta_id: number }[]);
  console.log(`Columnas listas. Planes aprobados con su original copiado ahora: ${filas.length}${filas.length ? ` (propuestas ${filas.map((f) => f.propuesta_id).join(", ")})` : ""}.`);
}

run()
  .then(() => { process.exitCode = 0; })
  .catch((e) => { console.error(e); process.exitCode = 1; });
