// CC8 (specs/CAMBIOS_CRONOGRAMA.md): columna «origen» en las solicitudes de cambio de la pasantía, con el código que tenía
// la actividad antes de aplicar el cambio. Las ya aprobadas se llenan con el código de su evento «Solicitó…» de la línea de
// tiempo (el más cercano a la solicitud, en el mismo minuto). Se puede ejecutar más de una vez.
// Uso: npx tsx --env-file=.env.local scripts/fichas/crear_origen_cambio_actividad.ts
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";

async function run() {
  exigirBaseDesarrollo("crear_origen_cambio_actividad");
  await db.execute(sql`ALTER TABLE "solicitudes_cambio_actividad" ADD COLUMN IF NOT EXISTS "origen" varchar(20)`);
  const r = await db.execute(sql`
    UPDATE solicitudes_cambio_actividad s SET origen = sub.codigo
    FROM (
      SELECT DISTINCT ON (s2.id) s2.id, substring(e.descripcion from '(\\d+\\.\\d+\\.\\d+)') AS codigo
      FROM solicitudes_cambio_actividad s2
      JOIN bitacora_eventos e ON e.propuesta_id = s2.propuesta_id AND e.tipo = 'cambio_solicitado'
        AND abs(extract(epoch from (e.creado_en - s2.creada_en))) < 60
      WHERE s2.origen IS NULL AND s2.actividad_id IS NOT NULL AND s2.estado = 'aprobada'
      ORDER BY s2.id, abs(extract(epoch from (e.creado_en - s2.creada_en)))
    ) sub
    WHERE s.id = sub.id AND sub.codigo IS NOT NULL
    RETURNING s.id, s.propuesta_id, s.tipo, s.origen
  `);
  const filas = (r as unknown as { rows?: unknown[] }).rows ?? r;
  console.log("Columna origen lista. Llenadas:", filas);
}

run()
  .then(() => { process.exitCode = 0; })
  .catch((e) => { console.error(e); process.exitCode = 1; });
