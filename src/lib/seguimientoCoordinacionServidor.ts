import "server-only";
// Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2): los procesos de las carreras de quien
// consulta, en todas sus cohortes, con el mismo cálculo del panel del asesor (etapa, 21 días, requisitos), lo que espera
// al asesor, los atrasos del equipo y el estado del trabajo (SC2, specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md).

import { and, eq, inArray, isNotNull, notInArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, cartasAceptacion, informesFinalesFicha, informesPlan, periodos, planesTrabajo, propuestas, registrosPlan, usuarios } from "@/lib/schema";
import { alcancePorCohorte } from "@/lib/alcanceCoordinacionServidor";
import { procesosDePropuestas, type ProcesoAsesor } from "@/lib/procesosAsesorServidor";
import { entradasBandejaFichas, type TipoBandejaFicha } from "@/lib/bandejaFichasServidor";
import { getSeguimientoCoordinador } from "@/app/actions/registrosActividad";
import { recordatoriosPorPropuesta, type RecordatorioEnviado } from "@/lib/recordatoriosServidor";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, esEtapaInformeFinal, esEtapaPlan } from "@/lib/fichas/tipos";
import { diasPorColumna } from "@/lib/fichas/avanceReferencia";
import { aplanar, avancePorNodo, columnasPlan, esHojaPlan, periodosPlanificados, type NodoPlan } from "@/lib/fichas/planTrabajo";
import { fechaLocalDesdeISO, sumarDiasISO } from "@/lib/periodosPasantia";
import { DIAS_PREEJECUCION, isoDia, sumarDias } from "@/lib/seguimientoCohortes";
import { fechasMaximasInformes, formaDeEjecucion } from "@/lib/fechasCohorte";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import {
  PESO_SEMAFORO,
  avanceEsperadoPlan,
  estadoTrabajo,
  fechasPeriodos,
  finProyectado,
  atrasosDelProceso,
  turnosAntes,
  turnosEjecucion,
  vencimientosCronograma,
  type Atraso,
  type EtapaTrabajo,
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
  /** SC2: estado del trabajo (si termina en su cohorte) y su motivo. */
  semaforo: Semaforo;
  motivo: string;
  /** Avance esperado a la fecha según el plan, si se puede calcular. */
  avanceEsperado: number | null;
  turnos: Turno[];
  /** SC3: lo vencido y lo por vencer de cada persona (asesor, egresado, equipo o integrante). */
  atrasos: Atraso[];
  /** Entregas esperando al asesor (solo en ejecución), la más antigua primero. */
  pendientes: PendienteAsesor[];
  /** En ejecución: avance del cronograma y período actual. */
  avance: number | null;
  periodoTexto: string | null;
  /** Pasantía: informes del período y si se completó la visita. */
  informes: InformePasantia[];
  /** CF5: impresión autorizada (proceso finalizado con éxito). */
  finalizado?: boolean;
  visitaCompletada: boolean;
  /** G5 y SC1: recordatorios adicionales enviados desde el seguimiento, del más reciente al más antiguo. */
  recordatorios: RecordatorioEnviado[];
  /** SC2: etapas obligatorias con fecha límite (también para los recordatorios automáticos previstos, SC1). */
  etapas: EtapaTrabajo[];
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
  // F2: la unidad «meses» cuenta 30 días por mes, igual que la pasantía.
  const forma = formaDeEjecucion(ejec);
  const periodoActual = Math.min(totalPeriodos, Math.max(1, Math.floor(transcurridos / forma.diasPorPeriodo) + 1));
  let diasParaCierre: number | null = null;
  if (inicio) {
    const cierre = sumarDiasISO(inicio, periodoActual * forma.diasPorPeriodo - 1);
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
  const avance = Math.round(avancePorNodo(arbol, avanceHoja, { periodo: periodoActual, columnas }).get(arbol.id) ?? 0);
  // SC3: nombre del integrante responsable de cada actividad vencida o por cerrar
  const idsResp = [...new Set([...vencidas, ...porVencer].map((a) => a.responsable).filter((x): x is number => x != null))];
  const nombres = idsResp.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(inArray(usuarios.id, idsResp)) : [];
  const nombreDe = (id: number | null) => nombres.find((n) => n.id === id)?.nombre ?? null;
  // SC2: avance que el plan esperaba a la fecha
  const avanceEsperado = inicio ? avanceEsperadoPlan(arbol, diasPorColumna(columnas, ejec), Math.max(0, transcurridos + 1)) : null;

  return {
    avance,
    avanceEsperado,
    totalPeriodos,
    forma: { ...forma, periodos: totalPeriodos },
    conInformeFinal: !!ficha?.definicion.etapas.some(esEtapaInformeFinal),
    periodoTexto: `Período ${periodoActual} de ${totalPeriodos}`,
    actividades: [
      ...vencidas.map((a) => ({ ...a, responsable: nombreDe(a.responsable), vencida: true })),
      ...porVencer.map((a) => ({ ...a, responsable: nombreDe(a.responsable), vencida: false })),
    ],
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
  // CF5: el detalle también abre un proceso finalizado
  return (await armarProcesos([fila.id], new Map([[fila.id, fila.carreraId]]), true))[0] ?? null;
}

async function armarProcesos(ids: number[], carreraDe: Map<number, number | null>, incluirFinalizados = false): Promise<ProcesoSeguimiento[]> {
  const base = await procesosDePropuestas(ids, { incluirFinalizados });
  if (!base.length) return [];
  // CF5: los finalizados (impresión autorizada) ya terminaron, aunque sus datos de ejecución no se lean como activos.
  const finalizadas = new Set(incluirFinalizados
    ? (await db.select({ id: propuestas.id }).from(propuestas).where(and(inArray(propuestas.id, base.map((p) => p.id)), eq(propuestas.estado, "finalizada")))).map((x) => x.id)
    : []);

  const enEjecucion = base.filter((p) => p.pestana === "ejecucion");
  const idsEj = enEjecucion.filter((p) => p.tipo !== "pasantia").map((p) => p.id).concat(-1);
  const [asesores, fichas, pasantias, avisos, cohortes, delPlan, finales] = await Promise.all([
    db
      .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
      .from(usuarios)
      .where(inArray(usuarios.id, [...new Set(base.map((p) => p.asesorId).filter((x): x is number => x != null))].concat(-1))),
    entradasBandejaFichas(enEjecucion.filter((p) => p.tipo !== "pasantia").map((p) => p.id)),
    getSeguimientoCoordinador(enEjecucion.filter((p) => p.tipo === "pasantia").map((p) => p.id)),
    recordatoriosPorPropuesta(base.map((p) => p.id)),
    // SC2: fechas de la cohorte de cada proceso e informes de proyecto e investigación
    db
      .select({
        id: propuestas.id,
        maxAprobacionPropuesta: periodos.maxAprobacionPropuesta,
        maxPrimerInforme: periodos.maxPrimerInforme,
        maxSegundoInforme: periodos.maxSegundoInforme,
        maxTercerInforme: periodos.maxTercerInforme,
        maxCuartoInforme: periodos.maxCuartoInforme,
        maxInformeFinal: periodos.maxInformeFinal,
        maxAprobacionFinal: periodos.maxAprobacionFinal,
        finPeriodoAdministrativo: periodos.finPeriodoAdministrativo,
      })
      .from(propuestas)
      .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
      .where(inArray(propuestas.id, base.map((p) => p.id))),
    db.select({ propuestaId: informesPlan.propuestaId, periodo: informesPlan.periodo, estado: informesPlan.estado }).from(informesPlan).where(inArray(informesPlan.propuestaId, idsEj)),
    db.select({ propuestaId: informesFinalesFicha.propuestaId, estado: informesFinalesFicha.estado }).from(informesFinalesFicha).where(inArray(informesFinalesFicha.propuestaId, idsEj)),
  ]);
  const hoy = hoyISOElSalvador();
  const resumenPasantia = new Map((pasantias.success ? (pasantias.estudiantes ?? []) : []).map((e) => [e.propuestaId, e]));
  const cronogramas = new Map(
    await Promise.all(enEjecucion.filter((p) => p.tipo !== "pasantia").map(async (p) => [p.id, await cronogramaDe(p.id)] as const)),
  );

  const procesos: ProcesoSeguimiento[] = base.map((p) => {
    const comun = {
      ...p,
      finalizado: finalizadas.has(p.id),
      carreraId: carreraDe.get(p.id) ?? null,
      asesor: asesores.find((a) => a.id === p.asesorId)?.nombre ?? "Sin asesor",
      pendientes: [] as PendienteAsesor[],
      avance: null as number | null,
      periodoTexto: null as string | null,
      informes: [] as InformePasantia[],
      visitaCompletada: false,
      avanceEsperado: null as number | null,
      recordatorios: avisos.get(p.id) ?? [],
      etapas: [] as EtapaTrabajo[],
    };
    const c = cohortes.find((x) => x.id === p.id);
    const periodosCohorte = c ? fechasPeriodos(c) : null;
    if (p.pestana === "propuesta") {
      // Etapas: aprobación de la propuesta (fecha de la cohorte) y requisitos de la pre-ejecución (21 días).
      const etapas: EtapaTrabajo[] = [];
      if (c && !p.aprobacion) etapas.push({ clave: "aprobacion", nombre: "Aprobación de la propuesta", limite: String(c.maxAprobacionPropuesta).slice(0, 10), cumplida: false, quien: p.etapa === "ajustes" ? "egresado" : "asesor" });
      const faltan = p.requisitos.filter((r) => r.estado === null).length;
      // Los 21 días corren desde la presentación de la propuesta, no desde la aprobación (respuesta del 23-nov-2026), igual
      // que el contador «Día N de 21» (p.dias). SC8 encontró que aquí se contaban desde la aprobación.
      const limitePre = p.aprobacion ? sumarDias(p.presentacion ?? p.aprobacion, DIAS_PREEJECUCION) : null;
      if (limitePre) etapas.push({ clave: "pre", nombre: "Requisitos de la pre-ejecución (21 días)", limite: limitePre, cumplida: faltan === 0, quien: "egresado" });
      const e = estadoTrabajo({
        hoy,
        etapas,
        periodos: periodosCohorte,
        informeFinalEnviado: false,
        terminado: false,
        // Lo que pasa de los 21 días corre el fin del trabajo (seguimiento de cohortes, notas del 23-nov-2026)
        finEstimado: periodosCohorte && p.dias ? sumarDias(periodosCohorte.finTecnico, p.dias.retraso) : null,
        preEjecucion: p.dias ? { dia: p.dias.transcurridos, faltan } : null,
        avance: null,
      });
      const atrasos = atrasosDelProceso({
        hoy,
        egresados: p.egresados,
        asesor: comun.asesor,
        etapas,
        requisitos: p.requisitos
          .filter((r) => r.estado === null)
          .map((r) => ({ clave: r.clave, nombre: r.nombre, quien: r.responsable === "asesor" ? ("asesor" as const) : ("egresado" as const) })),
        preEjecucion: limitePre && p.dias ? { limite: limitePre, dia: p.dias.transcurridos } : null,
        actividades: [],
        revisiones: [],
        diasPlazo: DIAS_PLAZO_REVISION,
      });
      // «Le toca» sin repetir lo que ya sale como atraso
      const turnos = turnosAntes(p.etapa, p.requisitos).filter((t) => !atrasos.some((a) => a.clave === t.clave));
      return { ...comun, ...e, atrasos, turnos, etapas };
    }

    let actividades: { codigo: string; titulo: string; periodo: number; responsable: string | null; vencida: boolean }[] = [];
    const etapas: EtapaTrabajo[] = [];
    let informeFinalEnviado = false;
    let terminado = false;
    if (p.tipo === "pasantia") {
      const r = resumenPasantia.get(p.id);
      if (r) {
        comun.pendientes = (r.bandeja ?? []).map((b) => ({ clave: b.clave, grupo: b.tipo, titulo: b.titulo, detalle: b.detalle, dias: b.diasEsperando }));
        comun.avance = r.porcentajeAvance;
        comun.periodoTexto = r.mesActual != null ? `Período ${r.mesActual}, subperíodo ${r.semanaActual}` : null;
        comun.informes = r.informes;
        comun.visitaCompletada = r.visitaCompletada;
        // Los informes vencidos o por vencer salen de sus etapas (SC2 y SC3)
        // SC2: cada informe con su fecha límite; el último es el informe final. La visita, con la fecha de la cohorte.
        for (const i of r.entregasInformes) {
          const final = i.numero === r.totalInformes;
          const enviado = i.estado === "enviado" || i.estado === "aprobado";
          etapas.push({ clave: "informe", nombre: final ? "Informe final" : `Informe #${i.numero}`, limite: String(i.limite).slice(0, 10), cumplida: enviado, quien: "egresado" });
          if (final) {
            informeFinalEnviado = enviado;
            terminado = i.estado === "aprobado";
          }
        }
        // D5: la visita con la ventana del hito de la ficha, desde el inicio de la pasantía (ya no la de la cohorte).
        if (r.visitaLimite) etapas.push({ nombre: "Visita del asesor", limite: r.visitaLimite, cumplida: r.visitaCompletada, quien: "asesor" });
        comun.avanceEsperado = r.avanceEsperado;
      }
    } else {
      comun.pendientes = fichas
        .filter((f) => f.propuestaId === p.id)
        .map((f) => ({ clave: f.clave, grupo: f.tipo, titulo: f.titulo, detalle: f.detalle, dias: f.diasEsperando }));
      const cr = cronogramas.get(p.id);
      if (cr) {
        comun.avance = cr.avance;
        comun.avanceEsperado = cr.avanceEsperado;
        comun.periodoTexto = cr.periodoTexto;
        actividades = cr.actividades;
      }
      // F2 (FECHAS_CRITICAS_COHORTE.md): un informe por período, con su fecha máxima hacia atrás desde el fin técnico y la
      // forma de la ficha. El del último período es el informe final; si la ficha tiene la etapa «Informe final», ese
      // documento lo reemplaza (D3, aclarado el 6-dic-2026).
      if (c && cr) {
        const limites = fechasMaximasInformes(String(c.maxAprobacionFinal), cr.forma).map((x) => x.limite);
        const hasta = cr.conInformeFinal ? cr.totalPeriodos - 1 : cr.totalPeriodos;
        for (let i = 1; i <= hasta; i++) {
          const envios = delPlan.filter((x) => x.propuestaId === p.id && x.periodo === i);
          etapas.push({ clave: "informe", nombre: i === cr.totalPeriodos ? "Informe final" : `Informe del período ${i}`, limite: limites[i - 1], cumplida: envios.length > 0, quien: "egresado" });
        }
        const fin = finales.find((x) => x.propuestaId === p.id);
        if (cr.conInformeFinal) {
          etapas.push({ clave: "informe", nombre: "Informe final", limite: limites[cr.totalPeriodos - 1], cumplida: !!fin && fin.estado !== "redactando", quien: "egresado" });
          informeFinalEnviado = !!fin && fin.estado !== "redactando";
          terminado = fin?.estado === "aprobado";
        } else {
          const ultimo = delPlan.filter((x) => x.propuestaId === p.id && x.periodo === cr.totalPeriodos);
          informeFinalEnviado = ultimo.length > 0;
          terminado = ultimo.some((x) => x.estado === "aprobado");
        }
      }
    }
    if (finalizadas.has(p.id)) terminado = true;
    comun.pendientes.sort((a, b) => b.dias - a.dias);
    const revisiones = comun.pendientes.map((x) => x.dias);
    const atrasos = atrasosDelProceso({ hoy, egresados: p.egresados, asesor: comun.asesor, etapas, requisitos: [], preEjecucion: null, actividades, revisiones, diasPlazo: DIAS_PLAZO_REVISION });
    const proxima = etapas.filter((x) => !x.cumplida && x.limite >= hoy).sort((a, b) => a.limite.localeCompare(b.limite))[0] ?? null;
    const turnos = terminado ? [] : turnosEjecucion({ revisiones, diasPlazo: DIAS_PLAZO_REVISION, proxima, hoy });
    const e = estadoTrabajo({
      hoy,
      etapas,
      periodos: periodosCohorte,
      informeFinalEnviado,
      terminado,
      // F2: el retraso de los informes se arrastra al final; si pasa del fin técnico, retraso técnico previsto.
      finEstimado: finProyectado(etapas, hoy),
      preEjecucion: null,
      avance: comun.avance !== null && comun.avanceEsperado !== null ? { real: comun.avance, esperado: comun.avanceEsperado } : null,
    });
    return { ...comun, ...e, atrasos: terminado ? [] : atrasos, turnos, etapas: terminado ? [] : etapas };
  });

  procesos.sort(
    (a, b) =>
      PESO_SEMAFORO[a.semaforo] - PESO_SEMAFORO[b.semaforo] ||
      (b.pendientes[0]?.dias ?? b.dias?.transcurridos ?? 0) - (a.pendientes[0]?.dias ?? a.dias?.transcurridos ?? 0) ||
      a.numero - b.numero,
  );
  return procesos;
}
