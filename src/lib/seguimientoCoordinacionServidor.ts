import "server-only";
// Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2): los procesos de las carreras de quien
// consulta, en todas sus cohortes, con el mismo cálculo del panel del asesor (etapa, 21 días, requisitos), lo que espera
// al asesor, los atrasos del equipo y el semáforo.

import { and, eq, inArray, isNotNull, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, cartasAceptacion, periodos, planesTrabajo, propuestas, registrosPlan, usuarios } from "@/lib/schema";
import { alcancePorCohorte } from "@/lib/alcanceCoordinacionServidor";
import { procesosDePropuestas, type ProcesoAsesor } from "@/lib/procesosAsesorServidor";
import { entradasBandejaFichas, type TipoBandejaFicha } from "@/lib/bandejaFichasServidor";
import { getSeguimientoCoordinador } from "@/app/actions/registrosActividad";
import { avisosPorPropuesta } from "@/lib/recordatoriosServidor";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, esEtapaPlan } from "@/lib/fichas/tipos";
import { aplanar, avancePorNodo, columnasPlan, esHojaPlan, periodosPlanificados, type NodoPlan } from "@/lib/fichas/planTrabajo";
import { fechaLocalDesdeISO, sumarDiasISO } from "@/lib/periodosPasantia";
import { isoDia } from "@/lib/seguimientoCohortes";
import {
  PESO_SEMAFORO,
  semaforoAntes,
  semaforoEjecucion,
  textoActividades,
  vencimientosCronograma,
  type Semaforo,
  type Turno,
} from "@/lib/seguimientoCoordinacion";

/** Plazo recomendado de revisión del asesor (el mismo de su panel). */
export const DIAS_PLAZO_REVISION = 3;

export type GrupoPendiente = TipoBandejaFicha | "semana";

export interface PendienteAsesor {
  clave: string;
  grupo: GrupoPendiente;
  titulo: string;
  detalle: string;
  dias: number;
}

export interface InformePasantia {
  id: number;
  numero: number;
  estado: string;
  cerrado: boolean;
}

export interface ProcesoSeguimiento extends ProcesoAsesor {
  carreraId: number | null;
  asesor: string;
  semaforo: Semaforo;
  motivo: string;
  turnos: Turno[];
  /** Entregas esperando al asesor (solo en ejecución), la más antigua primero. */
  pendientes: PendienteAsesor[];
  /** En ejecución: avance del cronograma y período actual. */
  avance: number | null;
  periodoTexto: string | null;
  /** Pasantía: informes del período y si se completó la visita. */
  informes: InformePasantia[];
  visitaCompletada: boolean;
  /** G5: recordatorios enviados desde el seguimiento. */
  recordatorios: { total: number; ultimo: { destinatario: "egresado" | "asesor"; dias: number } | null };
}

export interface CohorteSeguimiento {
  id: number;
  nombre: string;
}

/**
 * Propuestas del alcance (respuesta 2), con asesor: las de las carreras de la persona en la configuración de cada
 * cohorte. Además, para los procesos de cohortes o facultades sin configuración: el superadministrador ve todos, el
 * administrador de facultad los de su facultad y el coordinador los que tienen su nombre.
 */
async function propuestasDelAlcance(usuario: { id: number; rol: string }) {
  const [alcance, [yo], filas] = await Promise.all([
    alcancePorCohorte(usuario),
    db.select({ facultadId: usuarios.facultadId }).from(usuarios).where(eq(usuarios.id, usuario.id)),
    db
      .select({
        id: propuestas.id,
        periodoId: propuestas.periodoId,
        coordinadorId: propuestas.coordinadorId,
        carreraId: usuarios.carreraId,
        facultadId: carreras.facultadId,
        cohorte: periodos.nombre,
      })
      .from(propuestas)
      .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
      .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
      .leftJoin(periodos, eq(periodos.id, propuestas.periodoId))
      .where(and(isNotNull(propuestas.asesorId), notInArray(propuestas.estado, ["anulada", "rechazada"]))),
  ]);
  const dentro = filas.filter((f) => {
    if (usuario.rol === "admin") return true;
    if (f.carreraId != null && alcance.find((c) => c.id === f.periodoId)?.carreras.has(f.carreraId)) return true;
    if (usuario.rol === "decanato") return yo?.facultadId != null && f.facultadId === yo.facultadId;
    return f.coordinadorId === usuario.id;
  });
  return dentro;
}

/** Procesos que la persona ve en el seguimiento (para la bitácora de un proceso o de un asesor). */
export async function idsEnSeguimiento(usuario: { id: number; rol: string }): Promise<Set<number>> {
  return new Set((await propuestasDelAlcance(usuario)).map((f) => f.id));
}

/** Atrasos del cronograma de proyecto e investigación (respuesta 1) y avance. */
async function cronogramaDe(propuestaId: number) {
  const [plan] = await db.select({ arbol: planesTrabajo.arbol, estado: planesTrabajo.estado }).from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId));
  const ficha = await fichaDePropuesta(propuestaId);
  const etapa = ficha?.definicion.etapas.find(esEtapaPlan);
  const ejec = ficha?.definicion.etapas.find(esEtapaEjecucion);
  if (!plan || plan.estado !== "aprobado" || !etapa || !ejec) return null;
  const arbol = plan.arbol as NodoPlan;
  const columnas = columnasPlan(etapa, ejec);
  const totalPeriodos = Math.min(ejec.periodos, 36);

  // Mismo cálculo del período actual que la ejecución del equipo (ejecucionProyecto.ts).
  const [carta] = await db.select({ inicio: cartasAceptacion.fechaInicio }).from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId));
  const inicio = carta?.inicio ? String(carta.inicio).slice(0, 10) : null;
  const hoy = isoDia(new Date());
  const transcurridos = inicio ? Math.floor((fechaLocalDesdeISO(hoy).getTime() - fechaLocalDesdeISO(inicio).getTime()) / 86_400_000) : 0;
  const periodoActual = Math.min(totalPeriodos, Math.max(1, Math.floor(transcurridos / ejec.duracionPeriodo) + 1));
  let diasParaCierre: number | null = null;
  if (inicio && ejec.unidad === "dias") {
    const cierre = sumarDiasISO(inicio, periodoActual * ejec.duracionPeriodo - 1);
    diasParaCierre = Math.round((fechaLocalDesdeISO(cierre).getTime() - fechaLocalDesdeISO(hoy).getTime()) / 86_400_000);
  }

  const registros = (await db.select({ nodoId: registrosPlan.nodoId, periodo: registrosPlan.periodo, avance: registrosPlan.avance, estado: registrosPlan.estado }).from(registrosPlan).where(eq(registrosPlan.propuestaId, propuestaId)))
    .filter((r) => r.estado !== "borrador");
  const { vencidas, porVencer } = vencimientosCronograma({ arbol, columnas, registros, periodoActual, diasParaCierre });

  // Avance: último avance de cada actividad; sin avance en la ficha, 100 % si tiene registro en su último período.
  const avanceHoja = new Map<string, number>();
  for (const n of aplanar(arbol)) {
    if (!esHojaPlan(n)) continue;
    const u = registros.filter((r) => r.nodoId === n.id).sort((a, b) => b.periodo - a.periodo)[0];
    if (!u) continue;
    const planes = periodosPlanificados(n, columnas);
    avanceHoja.set(n.id, u.avance ?? (u.periodo >= (planes[planes.length - 1] ?? 1) ? 100 : 0));
  }
  const avance = Math.round(avancePorNodo(arbol, avanceHoja).get(arbol.id) ?? 0);

  return {
    avance,
    periodoTexto: `Período ${periodoActual} de ${totalPeriodos}`,
    atrasos: [textoActividades(vencidas, "vencida sin terminar", "vencidas sin terminar")].filter((x): x is string => !!x),
    porVencer: [
      textoActividades(porVencer, `por cerrar en ${diasParaCierre} día${diasParaCierre === 1 ? "" : "s"}`, `por cerrar en ${diasParaCierre} día${diasParaCierre === 1 ? "" : "s"}`),
    ].filter((x): x is string => !!x),
  };
}

export async function seguimientoCoordinacion(
  usuario: { id: number; rol: string },
  cohorteId: number | null,
): Promise<{ cohortes: CohorteSeguimiento[]; procesos: ProcesoSeguimiento[]; diasPlazo: number }> {
  const alcance = await propuestasDelAlcance(usuario);
  const cohortes = [...new Map(alcance.map((f) => [f.periodoId, f.cohorte ?? `Cohorte ${f.periodoId}`])).entries()]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => b.id - a.id);
  const elegidas = alcance.filter((f) => cohorteId === null || f.periodoId === cohorteId);
  const procesos = await armarProcesos(elegidas.map((f) => f.id), new Map(elegidas.map((f) => [f.id, f.carreraId])));
  return { cohortes, procesos, diasPlazo: DIAS_PLAZO_REVISION };
}

/**
 * Un solo proceso del seguimiento, para la página de la propuesta («Ver proceso»). null si no está en el alcance de la
 * persona o todavía no tiene asesor.
 */
export async function procesoSeguimiento(usuario: { id: number; rol: string }, propuestaId: number): Promise<ProcesoSeguimiento | null> {
  const fila = (await propuestasDelAlcance(usuario)).find((f) => f.id === propuestaId);
  if (!fila) return null;
  return (await armarProcesos([fila.id], new Map([[fila.id, fila.carreraId]])))[0] ?? null;
}

async function armarProcesos(ids: number[], carreraDe: Map<number, number | null>): Promise<ProcesoSeguimiento[]> {
  const base = await procesosDePropuestas(ids);
  if (!base.length) return [];

  const enEjecucion = base.filter((p) => p.pestana === "ejecucion");
  const [asesores, fichas, pasantias, avisos] = await Promise.all([
    db
      .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
      .from(usuarios)
      .where(inArray(usuarios.id, [...new Set(base.map((p) => p.asesorId).filter((x): x is number => x != null))].concat(-1))),
    entradasBandejaFichas(enEjecucion.filter((p) => p.tipo !== "pasantia").map((p) => p.id)),
    getSeguimientoCoordinador(enEjecucion.filter((p) => p.tipo === "pasantia").map((p) => p.id)),
    avisosPorPropuesta(base.map((p) => p.id)),
  ]);
  const resumenPasantia = new Map((pasantias.success ? (pasantias.estudiantes ?? []) : []).map((e) => [e.propuestaId, e]));
  const cronogramas = new Map(
    await Promise.all(enEjecucion.filter((p) => p.tipo !== "pasantia").map(async (p) => [p.id, await cronogramaDe(p.id)] as const)),
  );

  const procesos: ProcesoSeguimiento[] = base.map((p) => {
    const comun = {
      ...p,
      carreraId: carreraDe.get(p.id) ?? null,
      asesor: asesores.find((a) => a.id === p.asesorId)?.nombre ?? "Sin asesor",
      pendientes: [] as PendienteAsesor[],
      avance: null as number | null,
      periodoTexto: null as string | null,
      informes: [] as InformePasantia[],
      visitaCompletada: false,
      recordatorios: (() => {
        const a = avisos.get(p.id);
        if (!a?.ultimo) return { total: 0, ultimo: null };
        const dias = Math.max(0, Math.floor((Date.now() - new Date(a.ultimo.fecha).getTime()) / 86_400_000));
        return { total: a.total, ultimo: { destinatario: a.ultimo.destinatario, dias } };
      })(),
    };
    if (p.pestana === "propuesta") {
      return { ...comun, ...semaforoAntes(p.etapa, p.dias, p.requisitos) };
    }

    let atrasos: string[] = [];
    let porVencer: string[] = [];
    if (p.tipo === "pasantia") {
      const r = resumenPasantia.get(p.id);
      if (r) {
        comun.pendientes = (r.bandeja ?? []).map((b) => ({ clave: b.clave, grupo: b.tipo, titulo: b.titulo, detalle: b.detalle, dias: b.diasEsperando }));
        comun.avance = r.porcentajeAvance;
        comun.periodoTexto = r.mesActual != null ? `Período ${r.mesActual}, subperíodo ${r.semanaActual}` : null;
        comun.informes = r.informes;
        comun.visitaCompletada = r.visitaCompletada;
        if (r.informesAtrasados.length) atrasos = [`Informe${r.informesAtrasados.length === 1 ? "" : "s"} #${r.informesAtrasados.join(", #")} sin enviar después de la fecha`];
        if (r.informePorVencer) porVencer = [`Informe #${r.informePorVencer.numero} vence ${r.informePorVencer.dias === 0 ? "hoy" : `en ${r.informePorVencer.dias} día${r.informePorVencer.dias === 1 ? "" : "s"}`}`];
      }
    } else {
      comun.pendientes = fichas
        .filter((f) => f.propuestaId === p.id)
        .map((f) => ({ clave: f.clave, grupo: f.tipo, titulo: f.titulo, detalle: f.detalle, dias: f.diasEsperando }));
      const c = cronogramas.get(p.id);
      if (c) {
        comun.avance = c.avance;
        comun.periodoTexto = c.periodoTexto;
        atrasos = c.atrasos;
        porVencer = c.porVencer;
      }
    }
    comun.pendientes.sort((a, b) => b.dias - a.dias);
    const s = semaforoEjecucion(
      { pendientesAsesor: comun.pendientes.length, masAntiguaAsesor: comun.pendientes[0]?.dias ?? 0, atrasos, porVencer },
      DIAS_PLAZO_REVISION,
    );
    return { ...comun, ...s };
  });

  procesos.sort(
    (a, b) =>
      PESO_SEMAFORO[a.semaforo] - PESO_SEMAFORO[b.semaforo] ||
      (b.pendientes[0]?.dias ?? b.dias?.transcurridos ?? 0) - (a.pendientes[0]?.dias ?? a.dias?.transcurridos ?? 0) ||
      a.numero - b.numero,
  );
  return procesos;
}
