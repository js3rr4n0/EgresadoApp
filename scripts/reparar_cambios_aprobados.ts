// Aplica los cambios de actividad aprobados que quedaron sin aplicar (11-dic-2026, PS2 de specs/PASANTIA_PESTANAS.md).
// Hoy, al aprobar «posponer» o «reubicar» sin intercambio, la actividad pasa al final del subperíodo destino y se renumera
// el período (cambiosActividad.ts). Algunas solicitudes de prueba antiguas quedaron aprobadas sin mover la actividad.
//
//   npx tsx --env-file=.env.local scripts/reparar_cambios_aprobados.ts            (solo muestra)
//   npx tsx --env-file=.env.local scripts/reparar_cambios_aprobados.ts --aplicar  (aplica)
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL!);
const aplicar = process.argv.includes("--aplicar");

async function renumerar(propuestaId: number, periodo: number) {
  const vigentes = (await sql`select id, numero from actividades where propuesta_id=${propuestaId} and periodo=${periodo} and eliminada=false
    order by semana, numero, id`) as { id: number; numero: number }[];
  const cambios = vigentes.map((a, i) => ({ id: a.id, actual: a.numero, nuevo: i + 1 })).filter((c) => c.actual !== c.nuevo);
  for (const c of cambios) await sql`update actividades set numero=${-c.nuevo} where id=${c.id}`;
  for (const c of cambios) await sql`update actividades set numero=${c.nuevo} where id=${c.id}`;
}

(async () => {
  const pendientes = (await sql`
    select s.id, s.propuesta_id, s.tipo, s.actividad_id, s.periodo_destino, s.semana_destino, a.periodo, a.semana, a.numero, a.titulo
    from solicitudes_cambio_actividad s join actividades a on a.id = s.actividad_id
    where s.estado = 'aprobada' and a.eliminada = false
      and (s.tipo = 'posponer' or (s.tipo = 'reubicar' and s.actividad_intercambio_id is null))
      and s.periodo_destino is not null
      and (a.periodo <> s.periodo_destino or a.semana <> s.semana_destino)
    order by s.id`) as { id: number; propuesta_id: number; tipo: string; actividad_id: number; periodo_destino: number; semana_destino: number; periodo: number; semana: number; numero: number; titulo: string | null }[];

  if (pendientes.length === 0) return console.log("No hay cambios aprobados sin aplicar.");
  for (const s of pendientes) {
    console.log(`Solicitud ${s.id} (propuesta ${s.propuesta_id}, ${s.tipo}): «${s.titulo}» está en ${s.periodo}.${s.semana}.${s.numero}; destino ${s.periodo_destino}.${s.semana_destino}.`);
    if (!aplicar) continue;
    const [{ max }] = (await sql`select coalesce(max(numero), 0) as max from actividades where propuesta_id=${s.propuesta_id}
      and periodo=${s.periodo_destino} and semana=${s.semana_destino} and eliminada=false`) as { max: number }[];
    await sql`update actividades set periodo=${s.periodo_destino}, semana=${s.semana_destino}, numero=${Number(max) + 100} where id=${s.actividad_id}`;
    await renumerar(s.propuesta_id, s.periodo);
    if (s.periodo_destino !== s.periodo) await renumerar(s.propuesta_id, s.periodo_destino);
    console.log("  aplicada.");
  }
  if (!aplicar) console.log("\nPara aplicarlos: --aplicar");
})();
