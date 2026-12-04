// Datos de demostración de los ajustes del 3-dic-2026 (solo base de desarrollo). Ver specs/fichas/DEMO_AJUSTES_3DIC.md.
//
//   Propuesta 73 (inv.apartados@prueba.test, asesor Marco Solis), en ejecución, período 2:
//     - 1.4.1.1 se planifica en 3 subperíodos (P2·S1, S2 y S3) para ver el porcentaje de referencia (33/33/34) y el
//       tope de 2 subperíodos (67 %).
//     - 1.3.1.1 queda registrada y aprobada al 100 % en el período 2: se habilita la entrega del producto del
//       objetivo 1.3.
//     - Siguen pendientes para el asesor los registros enviados (1.1.1.1, 1.2.1.1 y 1.4.1.2) y la entrega del
//       objetivo 1.2.
//   Propuesta 72 (inv.solo@prueba.test, asesor Marco Solis): el plan vuelve a «enviado» (primera revisión) y la
//     propuesta a «aprobada», para recorrer las correcciones al plan: selección por ID, edición del objetivo observado
//     y el aviso de «Ajustes recibidos».
//   Propuesta 85 (prueba.empresa@uni.test, pasantía con ficha y 20 actividades): queda en revisión del asesor Marco
//     Solis, para recorrer la corrección por actividad del cronograma (4-dic-2026).
//
// Uso: npx tsx --env-file=.env.local scripts/fichas/demo_ajustes_3dic.ts [--restaurar]
// Se puede ejecutar más de una vez. --restaurar deja las dos propuestas como estaban (en ejecución, plan aprobado,
// 1.4.1.1 solo en P2·S1, sin el registro de 1.3.1.1 ni la entrega del objetivo 1.3) y la 85 en redacción sin asesor.
import { and, eq } from "drizzle-orm";
import { db } from "../../src/lib/db";
import { borradoresRevisionFicha, entregasObjetivo, evidenciasPlan, planesTrabajo, propuestas, registrosPlan } from "../../src/lib/schema";
import { aplanar, type NodoPlan } from "../../src/lib/fichas/planTrabajo";
import { exigirBaseDesarrollo } from "./guardia";

const PROP_EJEC = 73;
const PROP_PLAN = 72;
const PROP_PASANTIA = 85;
const ASESOR = 39;
const ACT_REFERENCIA = "e8e2fb5f-a03a-499d-8389-bc24b4ced142"; // 1.4.1.1
const ACT_OBJETIVO_13 = "21ceee12-b373-4f13-a40e-6a8e4b2dbd4c"; // 1.3.1.1
const OBJETIVO_13 = "ff9634ae-6471-4684-af56-6310a2c54330"; // 1.3
const COLUMNAS_REFERENCIA = [4, 5, 6]; // P2·S1, P2·S2, P2·S3
const REVISADO_72 = new Date("2026-11-12T20:50:39.730Z");

async function leerPlan(propuestaId: number) {
  const [p] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId));
  if (!p) throw new Error(`La propuesta ${propuestaId} no tiene plan de trabajo.`);
  return p;
}

/** Cambia los montos (columnas marcadas) de una actividad del plan. */
async function marcarColumnas(nodoId: string, columnas: number[]) {
  const plan = await leerPlan(PROP_EJEC);
  const arbol = structuredClone(plan.arbol as NodoPlan);
  const nodo = aplanar(arbol).find((n) => n.id === nodoId);
  if (!nodo) throw new Error(`No existe la actividad ${nodoId} en el plan de la propuesta ${PROP_EJEC}.`);
  nodo.montos = Array.from({ length: plan.columnas }, (_, i) => (columnas.includes(i) ? 1 : 0));
  await db.update(planesTrabajo).set({ arbol }).where(eq(planesTrabajo.id, plan.id));
}

async function preparar() {
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, PROP_EJEC));
  if (!prop || prop.estado !== "en_ejecucion" || prop.asesorId !== ASESOR) throw new Error(`La propuesta ${PROP_EJEC} no está en ejecución con el asesor ${ASESOR}.`);

  // 1. Porcentaje de referencia: 1.4.1.1 en 3 subperíodos del período 2.
  await marcarColumnas(ACT_REFERENCIA, COLUMNAS_REFERENCIA);
  console.log("1.4.1.1 planificada en P2·S1, P2·S2 y P2·S3 (3 subperíodos de 7 días).");

  // 2. Entrega del objetivo 1.3: su única actividad, aprobada al 100 % en el período 2.
  const ahora = new Date();
  const valores = {
    egresadoId: prop.egresadoId,
    avance: 100,
    acciones:
      "Se cruzaron los datos de hábitos de estudio con las notas parciales de los 45 estudiantes. Se calculó el coeficiente de correlación de Spearman entre las horas semanales de estudio y el promedio, y se elaboraron tablas de contingencia por hábito.",
    resultado:
      "Se obtuvo una correlación positiva moderada (rho = 0.52) entre las horas de estudio y el rendimiento, lo que permite redactar el documento de relación entre variables del objetivo 1.3.",
    marcoTeorico: "",
    fechaInicio: "2026-11-16",
    fechaFin: "2026-11-22",
    estado: "aprobado",
    comentarioAsesor: "Buen análisis. Aprobado.",
    enviadoEn: ahora,
    declaracionAutoriaEn: ahora,
    revisadoPor: ASESOR,
    revisadoEn: ahora,
    actualizadoEn: ahora,
  };
  const [reg] = await db
    .insert(registrosPlan)
    .values({ propuestaId: PROP_EJEC, nodoId: ACT_OBJETIVO_13, periodo: 2, ...valores })
    .onConflictDoUpdate({ target: [registrosPlan.propuestaId, registrosPlan.nodoId, registrosPlan.periodo], set: valores })
    .returning({ id: registrosPlan.id });
  const evs = await db.select({ id: evidenciasPlan.id }).from(evidenciasPlan).where(eq(evidenciasPlan.registroId, reg.id));
  if (evs.length === 0) {
    await db.insert(evidenciasPlan).values({ registroId: reg.id, tipo: "enlace", url: "https://example.com/analisis-correlacion", leyenda: "Hoja de cálculo con el análisis de correlación" });
  }
  // Sin entrega previa del objetivo 1.3, para que el egresado la haga desde cero.
  await db.delete(entregasObjetivo).where(and(eq(entregasObjetivo.propuestaId, PROP_EJEC), eq(entregasObjetivo.nodoId, OBJETIVO_13)));
  console.log("1.3.1.1 aprobada al 100 % en el período 2: la entrega del objetivo 1.3 queda habilitada.");

  // 3. Plan de la propuesta 72 enviado, como primera revisión.
  await db.update(propuestas).set({ estado: "aprobada" }).where(eq(propuestas.id, PROP_PLAN));
  await db
    .update(planesTrabajo)
    .set({ estado: "enviado", enviadoEn: ahora, revisadoEn: null, revisadoPor: null, comentarioAsesor: null, comentariosRevision: null })
    .where(eq(planesTrabajo.propuestaId, PROP_PLAN));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, PROP_PLAN), eq(borradoresRevisionFicha.ambito, "plan")));
  console.log(`Plan de la propuesta ${PROP_PLAN} enviado al asesor (propuesta en estado «aprobada»).`);

  // 4. Pasantía en revisión del asesor (cronograma por actividad).
  await db.update(propuestas).set({ estado: "coordinador_asignado", asesorId: ASESOR, enviadaEn: ahora, observaciones: null, comentariosRevision: null }).where(eq(propuestas.id, PROP_PASANTIA));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, PROP_PASANTIA), eq(borradoresRevisionFicha.ambito, "cronograma")));
  console.log(`Pasantía ${PROP_PASANTIA} en revisión del asesor ${ASESOR}.`);
}

async function restaurar() {
  await marcarColumnas(ACT_REFERENCIA, [4]);
  await db.delete(registrosPlan).where(and(eq(registrosPlan.propuestaId, PROP_EJEC), eq(registrosPlan.nodoId, ACT_REFERENCIA)));
  await db.delete(registrosPlan).where(and(eq(registrosPlan.propuestaId, PROP_EJEC), eq(registrosPlan.nodoId, ACT_OBJETIVO_13)));
  await db.delete(entregasObjetivo).where(and(eq(entregasObjetivo.propuestaId, PROP_EJEC), eq(entregasObjetivo.nodoId, OBJETIVO_13)));
  await db.update(propuestas).set({ estado: "en_ejecucion" }).where(eq(propuestas.id, PROP_PLAN));
  await db
    .update(planesTrabajo)
    .set({ estado: "aprobado", revisadoEn: REVISADO_72, revisadoPor: ASESOR, comentarioAsesor: null, comentariosRevision: null })
    .where(eq(planesTrabajo.propuestaId, PROP_PLAN));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, PROP_PLAN), eq(borradoresRevisionFicha.ambito, "plan")));
  await db.update(propuestas).set({ estado: "redactando", asesorId: null, enviadaEn: null, observaciones: null, comentariosRevision: null }).where(eq(propuestas.id, PROP_PASANTIA));
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, PROP_PASANTIA), eq(borradoresRevisionFicha.ambito, "cronograma")));
  console.log("Propuestas 72, 73 y 85 restauradas.");
}

(async () => {
  exigirBaseDesarrollo("demo_ajustes_3dic");
  if (process.argv.includes("--restaurar")) await restaurar();
  else await preparar();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
