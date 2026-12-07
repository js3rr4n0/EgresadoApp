import "server-only";
// F3b (specs/FECHAS_CRITICAS_COHORTE.md): la ejecución inicia sola, sin botón, el día en que se cumple lo último de
// esto: los 21 días desde la presentación, los documentos y dictámenes, el primer contacto y la fecha 4 de la cohorte.
// No hay tareas programadas: la revisión se hace al cumplir un requisito y al abrir los paneles.

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { historialEstados, notificaciones, periodos, propuestas } from "@/lib/schema";
import { datosPreEjecucion } from "@/lib/preEjecucionServidor";
import { inicioPrevisto, type InicioPrevisto } from "@/lib/seguimientoCohortes";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { requisitosProceso, type RequisitoProceso } from "@/lib/procesosAsesor";

/** Estados en los que la propuesta espera el inicio de la ejecución. */
export const ESTADOS_ANTES_DE_INICIO = ["aprobada", "primer_contacto_completado"];

async function propuestasEnEspera(ids?: number[]) {
  const filtro = inArray(propuestas.estado, ESTADOS_ANTES_DE_INICIO);
  return db
    .select({
      id: propuestas.id,
      tipo: propuestas.tipo,
      estado: propuestas.estado,
      numero: propuestas.numero,
      asesorId: propuestas.asesorId,
      supervisorId: propuestas.supervisorId,
      empresaId: propuestas.empresaId,
      enviadaEn: propuestas.enviadaEn,
      fechaAprobacion: propuestas.fechaAprobacion,
      fechaCohorte: periodos.maxInicioProceso,
    })
    .from(propuestas)
    .leftJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(ids ? and(filtro, inArray(propuestas.id, ids)) : filtro);
}

/** Cuándo inicia la ejecución de cada propuesta que todavía no inicia (para mostrar el contador). */
export async function iniciosPrevistos(ids: number[]): Promise<Map<number, InicioPrevisto>> {
  const mapa = new Map<number, InicioPrevisto>();
  if (!ids.length) return mapa;
  const hoy = hoyISOElSalvador();
  const props = await propuestasEnEspera(ids);
  const datos = await datosPreEjecucion(props, hoy);
  for (const p of props) {
    const d = datos.get(p.id);
    if (!d?.presentacion) continue;
    mapa.set(p.id, inicioPrevisto({ presentacion: d.presentacion, requisitos: d.requisitos, fechaCohorte: p.fechaCohorte ? String(p.fechaCohorte) : null }, hoy));
  }
  return mapa;
}

/**
 * Pasa a «en ejecución» las propuestas (todas las que esperan, o solo `ids`) a las que ya les corresponde. El historial
 * queda con la fecha en que correspondía iniciar y sin usuario (lo hizo el sistema). Devuelve las que iniciaron.
 */
export async function iniciarSiCorresponde(ids?: number[]): Promise<number[]> {
  const props = await propuestasEnEspera(ids);
  if (!props.length) return [];
  const previstos = await iniciosPrevistos(props.map((p) => p.id));
  const hoy = hoyISOElSalvador();
  const iniciadas: number[] = [];
  for (const p of props) {
    const prev = previstos.get(p.id);
    if (!prev?.corresponde || !prev.fecha) continue;
    // Solo si sigue esperando (otra petición pudo iniciarla al mismo tiempo).
    const [hecha] = await db
      .update(propuestas)
      .set({ estado: "en_ejecucion" })
      .where(and(eq(propuestas.id, p.id), inArray(propuestas.estado, ESTADOS_ANTES_DE_INICIO)))
      .returning({ id: propuestas.id });
    if (!hecha) continue;
    iniciadas.push(p.id);
    // Mediodía de El Salvador del día en que correspondía; si es hoy, la hora real.
    const fecha = prev.fecha === hoy ? new Date() : new Date(`${prev.fecha}T12:00:00-06:00`);
    await db.insert(historialEstados).values({ propuestaId: p.id, de: p.estado, a: "en_ejecucion", usuarioId: null, creadoEn: fecha });
    await notificarEquipo(p.id, "plan_trabajo_inicio", `La ejecución de tu propuesta #${p.numero} inició el ${prev.fecha.split("-").reverse().join("/")}: se cumplieron los 21 días y los requisitos. Estado actual: EN EJECUCIÓN.`);
    if (p.asesorId) {
      await db.insert(notificaciones).values({
        usuarioId: p.asesorId,
        tipo: "plan_trabajo_inicio",
        mensaje: `La ejecución de la propuesta #${p.numero} inició el ${prev.fecha.split("-").reverse().join("/")}: se cumplieron los 21 días y los requisitos. Estado actual: EN EJECUCIÓN.`,
        leida: false,
        creadoEn: new Date(),
      });
    }
  }
  return iniciadas;
}

// Revisión de todas las propuestas como mucho cada 5 minutos por servidor: los paneles la llaman al abrirse.
let ultimaRevision = 0;
const CADA_MS = 5 * 60 * 1000;

/** Para los paneles: revisa todas las propuestas que esperan el inicio, sin repetir la revisión cada vez. */
export async function iniciarEjecucionesPendientes(): Promise<void> {
  if (Date.now() - ultimaRevision < CADA_MS) return;
  ultimaRevision = Date.now();
  try {
    await iniciarSiCorresponde();
  } catch (e) {
    ultimaRevision = 0;
    console.error("No se pudo revisar el inicio automático de la ejecución:", e);
  }
}

/** Para el contador «Inicio de la ejecución»: cuándo inicia y cada requisito con a quién le toca. null si no espera. */
export async function detalleInicio(propuestaId: number): Promise<{ previsto: InicioPrevisto; requisitos: RequisitoProceso[] } | null> {
  const [p] = await propuestasEnEspera([propuestaId]);
  if (!p) return null;
  const hoy = hoyISOElSalvador();
  const d = (await datosPreEjecucion([p], hoy)).get(p.id);
  if (!d?.presentacion) return null;
  return {
    previsto: inicioPrevisto({ presentacion: d.presentacion, requisitos: d.requisitos, fechaCohorte: p.fechaCohorte ? String(p.fechaCohorte) : null }, hoy),
    requisitos: requisitosProceso(p.tipo, d.requisitos, d.estadoPlan, { reenviado: d.planReenviado }),
  };
}
