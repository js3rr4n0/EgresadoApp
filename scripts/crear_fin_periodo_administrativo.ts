// Entrega F1 (specs/FECHAS_CRITICAS_COHORTE.md): agrega a la cohorte la fecha 6, la finalización del período
// administrativo (`periodos.fin_periodo_administrativo`). Las cohortes que ya existen la reciben como la fecha 5
// (`max_aprobacion_final`, fin del período técnico) + 15 días (respuesta D1). Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/crear_fin_periodo_administrativo.ts
import { sql } from "drizzle-orm";
import { db } from "../src/lib/db";
import { exigirBaseDesarrollo } from "./fichas/guardia";

async function run() {
  exigirBaseDesarrollo("crear_fin_periodo_administrativo");

  await db.execute(sql`ALTER TABLE "periodos" ADD COLUMN IF NOT EXISTS "fin_periodo_administrativo" date;`);
  const llenas = await db.execute(sql`
    UPDATE "periodos" SET "fin_periodo_administrativo" = "max_aprobacion_final" + 15
    WHERE "fin_periodo_administrativo" IS NULL
    RETURNING "nombre", "max_aprobacion_final", "fin_periodo_administrativo";
  `);
  await db.execute(sql`ALTER TABLE "periodos" ALTER COLUMN "fin_periodo_administrativo" SET NOT NULL;`);

  const filas = (llenas as unknown as { rows?: unknown[] }).rows ?? (llenas as unknown as unknown[]);
  console.log(`Cohortes completadas con fin técnico + 15 días: ${Array.isArray(filas) ? filas.length : 0}`);
  if (Array.isArray(filas)) for (const f of filas) console.log("  ", f);
  console.log("Listo.");
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
