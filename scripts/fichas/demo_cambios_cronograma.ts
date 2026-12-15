// CC9 (specs/CAMBIOS_CRONOGRAMA.md): datos de demo de cambios al cronograma en proyecto (70) e investigación (74). La
// pasantía 40 ya trae los suyos. Cada cambio se valida y se aplica con la misma lógica de la app (`validarPedido`).
//   70: reprogramar 1.3.1.1 (aprobado), agregar bajo 1.2.1 (aprobado), modificar 1.9.1.1 (pendiente), reprogramar 1.8.1.1 (rechazado).
//   74: agregar bajo 1.1.2 por un hallazgo (aprobado), reprogramar 1.2.4 (aprobado).
// Uso: npx tsx --env-file=.env.local scripts/fichas/demo_cambios_cronograma.ts [--restaurar]
// --restaurar borra las solicitudes y eventos de cambio de la 70 y la 74 y deja su árbol igual al original.
import { sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { exigirBaseDesarrollo } from "./guardia";
import { fichaDePropuesta } from "../../src/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, esEtapaPlan } from "../../src/lib/fichas/tipos";
import { aplanar, columnasPlan, normalizarArbol, type NodoPlan } from "../../src/lib/fichas/planTrabajo";
import { describirCambio, validarPedido, type PedidoCambio } from "../../src/lib/fichas/cambiosPlan";

const PROPUESTAS = [70, 74];
const DOCUMENTO = "demo-cambios-cronograma.pdf";

type Fila = Record<string, unknown>;
const q = async (s: ReturnType<typeof sql>): Promise<Fila[]> => {
  const r = (await db.execute(s)) as unknown as { rows?: Fila[] };
  return r.rows ?? (r as unknown as Fila[]);
};

interface Demo {
  codigo: string;
  estado: "aprobada" | "pendiente" | "rechazada";
  dias: number; // hace cuántos días se pidió
  justificacion: string;
  respuesta?: string;
  pedido: (n: NodoPlan, col: (t: string) => number, columnas: number) => PedidoCambio;
}

const montos = (n: NodoPlan, columnas: number, cambios: Record<number, number>) =>
  Array.from({ length: columnas }, (_, i) => (i in cambios ? cambios[i] : n.montos[i] ?? 0));

const DEMOS: Record<number, Demo[]> = {
  70: [
    {
      codigo: "1.3.1.1", estado: "aprobada", dias: 20,
      justificacion: "La actividad no se terminó en el período 2 y queda pendiente para el período 3.",
      respuesta: "De acuerdo: se completa en la tercera semana del período 3.",
      pedido: (n, col, c) => ({ tipo: "reprogramar", nodoId: n.id, montos: montos(n, c, { [col("P3·S3")]: 100 }) }),
    },
    {
      codigo: "1.2.1", estado: "aprobada", dias: 12,
      justificacion: "Los coordinadores pidieron probar el tablero antes de publicarlo; se agrega una sesión de prueba.",
      respuesta: "Aprobado. Registren las observaciones de la prueba en la bitácora.",
      pedido: (_n, col, c) => ({
        tipo: "agregar", padreId: _n.id,
        nuevo: { id: crypto.randomUUID(), titulo: "Prueba del tablero con coordinadores", responsable: null, montos: Array.from({ length: c }, (_, i) => (i === col("P3·S4") ? 80 : 0)) },
      }),
    },
    {
      codigo: "1.9.1.1", estado: "pendiente", dias: 2,
      justificacion: "El nombre no describe la actividad: son los reportes de seguimiento que pidió la coordinación.",
      pedido: (n) => ({ tipo: "modificar", nodoId: n.id, titulo: "Reportes de seguimiento por coordinador", montos: null }),
    },
    {
      codigo: "1.8.1.1", estado: "rechazada", dias: 6,
      justificacion: "Proponemos pasar la actividad al período 4 porque en el período 2 no alcanzó el tiempo.",
      respuesta: "No procede: el período 4 ya está cargado y el objetivo se necesita para las pruebas. Muévanla al período 3.",
      pedido: (n, col, c) => ({ tipo: "reprogramar", nodoId: n.id, montos: montos(n, c, { [col("P2·S1")]: 0, [col("P4·S1")]: 50 }) }),
    },
  ],
  74: [
    {
      codigo: "1.1.2", estado: "aprobada", dias: 15,
      justificacion: "Hallazgo: los estudiantes atribuyen el rendimiento al horario de tutorías; se revisan los registros de asistencia.",
      respuesta: "Buena observación. Incluyan el resultado en el capítulo de resultados.",
      pedido: (n, col, c) => ({
        tipo: "agregar", padreId: n.id,
        nuevo: { id: crypto.randomUUID(), titulo: "Revisar los registros de asistencia a tutorías", responsable: null, montos: Array.from({ length: c }, (_, i) => (i === col("P3·S4") ? 25 : 0)) },
      }),
    },
    {
      codigo: "1.2.4", estado: "aprobada", dias: 8,
      justificacion: "Las conclusiones preliminares esperan los resultados de la segunda aplicación del instrumento.",
      respuesta: "De acuerdo con moverlas al inicio del período 3.",
      pedido: (n, col, c) => ({ tipo: "reprogramar", nodoId: n.id, montos: montos(n, c, { [col("P2·S4")]: 0, [col("P3·S1")]: 25 }) }),
    },
  ],
};

async function restaurar() {
  for (const id of PROPUESTAS) {
    await q(sql`delete from solicitudes_cambio_plan where propuesta_id = ${id}`);
    await q(sql`delete from bitacora_eventos where propuesta_id = ${id} and tipo in ('cambio_solicitado', 'cambio_aprobado', 'cambio_rechazado')`);
    await q(sql`update planes_trabajo set arbol = arbol_original, version = version + 1 where propuesta_id = ${id} and arbol_original is not null and arbol <> arbol_original`);
  }
  console.log("Restaurados:", await q(sql`select propuesta_id, (arbol = arbol_original) as igual from planes_trabajo where propuesta_id in (70, 74) order by 1`));
}

async function crear() {
  const ya = await q(sql`select count(*)::int as n from solicitudes_cambio_plan where propuesta_id in (70, 74)`);
  if (Number(ya[0].n) > 0) throw new Error("La 70 o la 74 ya tienen solicitudes de cambio. Corre primero con --restaurar.");
  const doc = "data:application/pdf;base64," + Buffer.from("%PDF-1.4\n%%EOF").toString("base64");

  for (const id of PROPUESTAS) {
    const f = await fichaDePropuesta(id);
    if (!f) throw new Error(`La ${id} no tiene ficha.`);
    const etapa = f.definicion.etapas.find(esEtapaPlan)!;
    const ejec = f.definicion.etapas.find(esEtapaEjecucion)!;
    const columnas = columnasPlan(etapa, ejec);
    const col = (t: string) => columnas.findIndex((c) => c.texto === t);
    const [p] = await q(sql`select pt.arbol, pr.egresado_id, pr.asesor_id from planes_trabajo pt join propuestas pr on pr.id = pt.propuesta_id where pt.propuesta_id = ${id}`);
    let arbol = normalizarArbol(p.arbol as NodoPlan, etapa);
    const egresado = Number(p.egresado_id), asesor = Number(p.asesor_id);

    for (const d of DEMOS[id]) {
      const n = aplanar(arbol).find((x) => x.codigo === d.codigo);
      if (!n) throw new Error(`${id}: no está el nodo ${d.codigo}.`);
      const v = validarPedido(arbol, d.pedido(n, col, columnas.length), {
        etapa, columnas, abiertas: columnas.map(() => true), equipo: [egresado], rol: "lider", miId: egresado,
        conRegistro: new Set(), informados: new Set(), pendientes: new Set(),
      });
      if ("error" in v) throw new Error(`${id} ${d.codigo}: ${v.error}`);
      const pedida = sql`now() - make_interval(days => ${d.dias})`;
      const resuelta = sql`now() - make_interval(days => ${Math.max(d.dias - 1, 0)})`;
      const resuelto = d.estado !== "pendiente";
      await q(sql`insert into solicitudes_cambio_plan (propuesta_id, nodo_id, tipo, detalle, justificacion, documento_url, documento_nombre, solicitado_por, estado, respuesta_asesor, revisado_por, revisado_en, creada_en)
        values (${id}, ${n.id}, ${v.detalle.pedido.tipo}, ${JSON.stringify(v.detalle)}::jsonb, ${d.justificacion}, ${doc}, ${DOCUMENTO}, ${egresado}, ${d.estado},
          ${d.respuesta ?? null}, ${resuelto ? asesor : null}, ${resuelto ? resuelta : null}, ${pedida})`);
      const frase = describirCambio(v.detalle, columnas);
      await q(sql`insert into bitacora_eventos (propuesta_id, actor_id, actor_rol, tipo, descripcion, detalle, creado_en)
        values (${id}, ${egresado}, 'egresado', 'cambio_solicitado', ${`Solicitó un cambio al cronograma: ${frase}.`}, ${d.justificacion}, ${pedida})`);
      if (resuelto) {
        const aprobada = d.estado === "aprobada";
        await q(sql`insert into bitacora_eventos (propuesta_id, actor_id, actor_rol, tipo, descripcion, detalle, creado_en)
          values (${id}, ${asesor}, 'asesor', ${aprobada ? "cambio_aprobado" : "cambio_rechazado"}, ${`${aprobada ? "Aprobó" : "Rechazó"} el cambio al cronograma: ${frase}.`}, ${d.respuesta ?? null}, ${resuelta})`);
      }
      if (d.estado === "aprobada") arbol = v.arbol;
      console.log(`${id}: ${d.estado} · ${frase}`);
    }
    await q(sql`update planes_trabajo set arbol = ${JSON.stringify(arbol)}::jsonb, version = version + 1 where propuesta_id = ${id}`);
  }
}

async function run() {
  exigirBaseDesarrollo("demo_cambios_cronograma");
  if (process.argv.includes("--restaurar")) await restaurar();
  else await crear();
}

run()
  .then(() => { process.exitCode = 0; })
  .catch((e) => { console.error(e); process.exitCode = 1; });
