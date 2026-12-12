"use server";
// Seguimiento de cohortes del administrador (specs/SEGUIMIENTO_COHORTES.md, entrega K1): cohortes activas y los informes
// de la cohorte que comienza (recepción y pre-ejecución de 21 días). Solo administrador.

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { avisosPorPropuesta, textoAvisos } from "@/lib/recordatoriosServidor";
import { FORMA_COMUN, fechasMaximasInformes, formaDeEjecucion, NOMBRE_AUTORIZACION, type SituacionCierre, type TipoAutorizacion } from "@/lib/fechasCohorte";
import { autorizacionesDePropuesta, cierreDePropuesta } from "@/lib/reglasCohorteServidor";
import { alcanceAdmin, type Alcance } from "@/lib/permisos";
import {
  carreras, empresas, facultades, fichasVersiones, historialEstados, informesFinalesFicha, informesMensuales,
  informesPlan, integrantesProyecto, periodos, planesTrabajo, propuestas, usuarios, autorizacionesCohorte,
} from "@/lib/schema";
import {
  calcularPreEjecucion, calcularSeguimiento, corteAutomatico, cumplimientoPorDia, disponibilidadAsesor, estadoInformeCierre, faseCohorte, grupoFase,
  isoDia, NOMBRE_FASE,
  type CalculoPreEjecucion, type CalculoSeguimiento, type EntregaSeguimiento, type ClaveRequisito, type EstadoRequisito, type FaseCohorte,
} from "@/lib/seguimientoCohortes";

type Resultado<T> = { success: true; datos: T } | { success: false; error: string };

export interface FiltroInforme {
  facultadId?: number | null;
  carreraId?: number | null;
  /** Periodicidad manual (AAAA-MM-DD). Sin ellas, la automática de cada informe. */
  desde?: string | null;
  hasta?: string | null;
}

export interface CohorteActiva {
  id: number;
  nombre: string;
  fase: FaseCohorte;
  nombreFase: string;
  grupo: "comenzando" | "finalizando" | null;
  fechas: { inicioRecepcion: string; finRecepcion: string; maxInicioProceso: string; maxInformeFinal: string; maxAprobacionFinal: string; finPeriodoAdministrativo: string };
  potenciales: number;
  propuestas: number;
  enEjecucion: number;
}

/** Superadministrador o administrador de facultad (C3); este último ve solo su facultad. */
async function soloAdmin() {
  return alcanceAdmin();
}

/** Para el administrador de facultad, el filtro queda fijo en su facultad. */
const conAlcance = (a: Alcance, filtro: FiltroInforme): FiltroInforme => (a.superadmin ? filtro : { ...filtro, facultadId: a.facultadId! });

const hoyIso = () => isoDia(new Date());
const dia = (d: Date | string | null | undefined) => (d ? (typeof d === "string" ? d.slice(0, 10) : isoDia(d)) : null);

/** Egresados con su carrera y facultad (la del egresado o, si no tiene, la de su carrera). */
async function personas(ids?: number[]) {
  const filas = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, cohorte: usuarios.cohorte, rol: usuarios.rol, activo: usuarios.activo,
      carreraId: usuarios.carreraId, carrera: carreras.nombre, facultadUsuario: usuarios.facultadId, facultadCarrera: carreras.facultadId })
    .from(usuarios).leftJoin(carreras, eq(usuarios.carreraId, carreras.id))
    .where(ids ? inArray(usuarios.id, ids.length ? ids : [-1]) : eq(usuarios.rol, "egresado"));
  return filas.map((f) => ({ ...f, facultadId: f.facultadUsuario ?? f.facultadCarrera ?? null }));
}

const enAlcance = (p: { facultadId: number | null; carreraId: number | null }, f: FiltroInforme) =>
  (!f.carreraId || p.carreraId === f.carreraId) && (!f.facultadId || p.facultadId === f.facultadId);

export async function getOpcionesSeguimiento(): Promise<Resultado<{ cohortes: CohorteActiva[]; historico: CohorteActiva[]; facultades: { id: number; nombre: string }[]; carreras: { id: number; nombre: string; facultadId: number }[] }>> {
  const alc = await soloAdmin();
  if (!alc) return { success: false, error: "No autorizado" };
  const hoy = hoyIso();
  // F5 (FECHAS_CRITICAS_COHORTE.md): también las cohortes cerradas a mano o ya finalizadas, para el histórico.
  const lista = await db.select().from(periodos).orderBy(asc(periodos.inicioRecepcion));
  const egresados = (await personas()).filter((e) => alc.superadmin || e.facultadId === alc.facultadId);
  const idsEgresados = new Set(egresados.map((e) => e.id));
  const props = (lista.length ? await db.select({ periodoId: propuestas.periodoId, estado: propuestas.estado, egresadoId: propuestas.egresadoId }).from(propuestas).where(inArray(propuestas.periodoId, lista.map((p) => p.id))) : [])
    .filter((p) => alc.superadmin || idsEgresados.has(p.egresadoId));
  const todas: (CohorteActiva & { activo: boolean })[] = lista.map((p) => {
    const fechas = { inicioRecepcion: p.inicioRecepcion, finRecepcion: p.finRecepcion, maxInicioProceso: p.maxInicioProceso, maxInformeFinal: p.maxInformeFinal, maxAprobacionFinal: p.maxAprobacionFinal, finPeriodoAdministrativo: p.finPeriodoAdministrativo };
    const fase = faseCohorte(fechas, hoy);
    const deCohorte = props.filter((x) => x.periodoId === p.id && x.estado !== "anulada");
    return {
      id: p.id, nombre: p.nombre, fase, nombreFase: NOMBRE_FASE[fase], grupo: grupoFase(fase), fechas, activo: p.activo,
      potenciales: egresados.filter((e) => e.cohorte === p.nombre && e.activo).length,
      propuestas: deCohorte.length,
      enEjecucion: deCohorte.filter((x) => x.estado === "en_ejecucion").length,
    };
  });
  const facs = (await db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).where(eq(facultades.activo, true)).orderBy(asc(facultades.nombre)))
    .filter((x) => alc.superadmin || x.id === alc.facultadId);
  const cars = (await db.select({ id: carreras.id, nombre: carreras.nombre, facultadId: carreras.facultadId }).from(carreras).where(eq(carreras.activo, true)).orderBy(asc(carreras.nombre)))
    .filter((x) => alc.superadmin || x.facultadId === alc.facultadId);
  // Activas: las que el administrador tiene activas y no han finalizado. Histórico: las finalizadas y las cerradas a mano
  // que llegaron a recibir propuestas o ya pasaron su cierre administrativo (las que nunca se usaron no aparecen).
  const sinActivo = ({ activo: _a, ...c }: CohorteActiva & { activo: boolean }): CohorteActiva => c;
  const cohortes = todas.filter((c) => c.activo && c.fase !== "finalizada").map(sinActivo);
  const historico = todas
    .filter((c) => !(c.activo && c.fase !== "finalizada") && (c.propuestas > 0 || hoy > c.fechas.finPeriodoAdministrativo))
    .reverse()
    .map(sinActivo);
  return { success: true, datos: { cohortes, historico, facultades: facs, carreras: cars } };
}

// ── Informe 1 de la cohorte que comienza: recepción de propuestas ──

const MODALIDADES = ["pasantia", "proyecto", "investigacion"] as const;
type Modalidad = (typeof MODALIDADES)[number];

export interface FilaRecepcion {
  carrera: string;
  potenciales: number;
  recibidos: Record<Modalidad, number> & { total: number };
  pendientes: Record<Modalidad, number> & { sinPropuesta: number; total: number };
  empresas: number;
  asesores: number;
}

export async function getInformeRecepcion(periodoId: number, filtro: FiltroInforme): Promise<Resultado<{ rango: { desde: string; hasta: string; automatico: boolean }; filas: FilaRecepcion[]; total: FilaRecepcion }>> {
  const alc = await soloAdmin();
  if (!alc) return { success: false, error: "No autorizado" };
  filtro = conAlcance(alc, filtro);
  const [periodo] = await db.select().from(periodos).where(eq(periodos.id, periodoId));
  if (!periodo) return { success: false, error: "La cohorte no existe." };
  const automatico = !filtro.desde && !filtro.hasta;
  const desde = filtro.desde || periodo.inicioRecepcion;
  const hasta = filtro.hasta || hoyIso();

  const potenciales = (await personas()).filter((e) => e.cohorte === periodo.nombre && e.activo && enAlcance(e, filtro));
  const props = await db.select({ id: propuestas.id, egresadoId: propuestas.egresadoId, tipo: propuestas.tipo, estado: propuestas.estado, enviadaEn: propuestas.enviadaEn, empresaId: propuestas.empresaId })
    .from(propuestas).where(eq(propuestas.periodoId, periodoId));
  const vigentes = props.filter((p) => p.estado !== "anulada");
  const miembros = vigentes.length
    ? await db.select({ propuestaId: integrantesProyecto.propuestaId, egresadoId: integrantesProyecto.egresadoId }).from(integrantesProyecto)
      .where(and(inArray(integrantesProyecto.propuestaId, vigentes.map((p) => p.id)), eq(integrantesProyecto.estado, "aceptado")))
    : [];
  // Cada persona con las propuestas donde participa (como líder o integrante aceptado).
  const participa = new Map<number, typeof vigentes>();
  for (const p of vigentes) {
    for (const id of [p.egresadoId, ...miembros.filter((m) => m.propuestaId === p.id).map((m) => m.egresadoId)]) {
      participa.set(id, [...(participa.get(id) ?? []), p]);
    }
  }
  const recibida = (p: (typeof vigentes)[number]) => !!p.enviadaEn && dia(p.enviadaEn)! >= desde && dia(p.enviadaEn)! <= hasta;

  const asesores = await db.select({ id: usuarios.id, carreraId: usuarios.carreraId, asignadas: usuarios.carrerasAsignadas })
    .from(usuarios).where(and(eq(usuarios.rol, "asesor"), eq(usuarios.activo, true)));
  const atiende = (a: (typeof asesores)[number], carreraId: number | null) =>
    carreraId !== null && (a.carreraId === carreraId || (Array.isArray(a.asignadas) && (a.asignadas as number[]).includes(carreraId)));

  const vacia = (carrera: string): FilaRecepcion => ({
    carrera, potenciales: 0, empresas: 0, asesores: 0,
    recibidos: { pasantia: 0, proyecto: 0, investigacion: 0, total: 0 },
    pendientes: { pasantia: 0, proyecto: 0, investigacion: 0, sinPropuesta: 0, total: 0 },
  });
  const porCarrera = new Map<string, { fila: FilaRecepcion; carreraId: number | null; empresas: Set<number> }>();
  for (const e of potenciales) {
    const clave = e.carrera ?? "Sin carrera";
    if (!porCarrera.has(clave)) porCarrera.set(clave, { fila: vacia(clave), carreraId: e.carreraId, empresas: new Set() });
    const g = porCarrera.get(clave)!;
    g.fila.potenciales++;
    const suyas = participa.get(e.id) ?? [];
    for (const p of suyas) if (p.empresaId) g.empresas.add(p.empresaId);
    const entregada = suyas.find(recibida);
    if (entregada) {
      g.fila.recibidos[entregada.tipo as Modalidad]++;
      g.fila.recibidos.total++;
    } else {
      // Pendiente: por la modalidad que está redactando (la más reciente) o sin propuesta.
      const borrador = suyas.filter((p) => !p.enviadaEn).sort((a, b) => b.id - a.id)[0];
      if (borrador) g.fila.pendientes[borrador.tipo as Modalidad]++;
      else g.fila.pendientes.sinPropuesta++;
      g.fila.pendientes.total++;
    }
  }
  const filas = [...porCarrera.values()].map((g) => ({ ...g.fila, empresas: g.empresas.size, asesores: asesores.filter((a) => atiende(a, g.carreraId)).length }))
    .sort((a, b) => a.carrera.localeCompare(b.carrera, "es"));
  const total = filas.reduce((t, f) => {
    t.potenciales += f.potenciales;
    for (const m of MODALIDADES) { t.recibidos[m] += f.recibidos[m]; t.pendientes[m] += f.pendientes[m]; }
    t.recibidos.total += f.recibidos.total;
    t.pendientes.total += f.pendientes.total;
    t.pendientes.sinPropuesta += f.pendientes.sinPropuesta;
    return t;
  }, vacia("Total"));
  // Empresas y asesores distintos en todo el alcance (no la suma por carrera: se repetirían).
  total.empresas = new Set(potenciales.flatMap((e) => (participa.get(e.id) ?? []).map((p) => p.empresaId).filter((x): x is number => !!x))).size;
  total.asesores = asesores.filter((a) => [...porCarrera.values()].some((g) => atiende(a, g.carreraId))).length;
  return { success: true, datos: { rango: { desde, hasta, automatico }, filas, total } };
}

// ── Informe 2 de la cohorte que comienza: pre-ejecución (21 días) ──

export interface FilaPreEjecucion extends CalculoPreEjecucion {
  propuestaId: number;
  modalidad: string;
  titulo: string;
  egresado: string;
  carnet: string | null;
  integrantes: string[];
  carrera: string;
  asesor: string | null;
  coordinador: string | null;
  fechaAprobacion: string;
  /** Inicio del conteo de los 21 días: la presentación de la propuesta (notas del 27-nov-2026). */
  presentacion: string;
  inicioEjecucion: string | null;
  requisitos: Record<ClaveRequisito, EstadoRequisito>;
  /** G5 (specs/SEGUIMIENTO_COORDINADOR.md): recordatorios enviados desde el seguimiento del coordinador. */
  avisos: string;
}

export async function getInformePreEjecucion(periodoId: number, filtro: FiltroInforme): Promise<Resultado<{
  hoy: string; rango: { desde: string | null; hasta: string | null; automatico: boolean };
  enPreEjecucion: FilaPreEjecucion[]; iniciadas: FilaPreEjecucion[]; cumplimiento: ReturnType<typeof cumplimientoPorDia>;
}>> {
  const alc = await soloAdmin();
  if (!alc) return { success: false, error: "No autorizado" };
  filtro = conAlcance(alc, filtro);
  const [periodo] = await db.select().from(periodos).where(eq(periodos.id, periodoId));
  if (!periodo) return { success: false, error: "La cohorte no existe." };
  const hoy = hoyIso();
  const automatico = !filtro.desde && !filtro.hasta;

  const todas = await db.select().from(propuestas)
    .where(and(eq(propuestas.periodoId, periodoId), inArray(propuestas.estado, ["aprobada", "primer_contacto_completado", "en_ejecucion", "finalizada"])));
  // Algunas aprobaciones no guardan fecha_aprobacion: se toma la del historial de estados (primer paso a «aprobada»).
  const aprobaciones = todas.length
    ? await db.select({ propuestaId: historialEstados.propuestaId, fecha: historialEstados.creadoEn }).from(historialEstados)
      .where(and(inArray(historialEstados.propuestaId, todas.map((p) => p.id)), eq(historialEstados.a, "aprobada")))
    : [];
  const props = todas.flatMap((p) => {
    const f = dia(p.fechaAprobacion) ?? aprobaciones.filter((a) => a.propuestaId === p.id).map((a) => dia(a.fecha)!).sort()[0];
    return f ? [{ ...p, aprobadaEl: f }] : [];
  });
  const enRango = props.filter((p) => (!filtro.desde || p.aprobadaEl >= filtro.desde) && (!filtro.hasta || p.aprobadaEl <= filtro.hasta));
  const ids = enRango.map((p) => p.id);
  const sinIds = [-1];
  // Requisitos y fechas, compartidos con el panel del asesor (lib/preEjecucionServidor.ts)
  const { datosPreEjecucion } = await import("@/lib/preEjecucionServidor");
  const [datos, miembros] = await Promise.all([
    datosPreEjecucion(enRango, hoy),
    db.select({ propuestaId: integrantesProyecto.propuestaId, egresadoId: integrantesProyecto.egresadoId }).from(integrantesProyecto).where(and(inArray(integrantesProyecto.propuestaId, ids.length ? ids : sinIds), eq(integrantesProyecto.estado, "aceptado"))),
  ]);
  const gente = await personas([...new Set([...enRango.flatMap((p) => [p.egresadoId, p.asesorId, p.coordinadorId]), ...miembros.map((m) => m.egresadoId)].filter((x): x is number => !!x))]);
  const persona = (id: number | null) => gente.find((g) => g.id === id);

  const filas: FilaPreEjecucion[] = [];
  const avisosPre = await avisosPorPropuesta(enRango.map((p) => p.id));
  for (const p of enRango) {
    const lider = persona(p.egresadoId);
    if (!lider || !enAlcance(lider, filtro)) continue;
    const d = datos.get(p.id)!;
    const fechaAprobacion = p.aprobadaEl;
    const presentacion = d.presentacion ?? fechaAprobacion;
    const inicioEjecucion = p.estado === "en_ejecucion" ? d.inicioEjecucion ?? fechaAprobacion : null;
    // Los 21 días cuentan desde la presentación (el campo «fechaAprobacion» del cálculo es el inicio del conteo)
    const calculo = calcularPreEjecucion({ fechaAprobacion: presentacion, inicioEjecucion, requisitos: d.requisitos, cohorte: periodo }, hoy);
    filas.push({
      ...calculo, propuestaId: p.id, modalidad: p.tipo, titulo: p.titulo ?? "(sin título)", egresado: lider.nombre, carnet: lider.carnet,
      integrantes: miembros.filter((m) => m.propuestaId === p.id).map((m) => persona(m.egresadoId)?.nombre ?? "").filter(Boolean),
      carrera: lider.carrera ?? "Sin carrera", asesor: persona(p.asesorId)?.nombre ?? null, coordinador: persona(p.coordinadorId)?.nombre ?? null,
      fechaAprobacion, presentacion, inicioEjecucion, requisitos: d.requisitos, avisos: textoAvisos(avisosPre.get(p.id)),
    });
  }
  const enPreEjecucion = filas.filter((f) => !f.inicioEjecucion).sort((a, b) => a.diasRestantes - b.diasRestantes);
  const iniciadas = filas.filter((f) => f.inicioEjecucion);
  return { success: true, datos: { hoy, rango: { desde: filtro.desde ?? null, hasta: filtro.hasta ?? null, automatico }, enPreEjecucion, iniciadas, cumplimiento: cumplimientoPorDia(filas) } };
}

// ── Cohorte que finaliza (entrega K2): seguimiento, retrasos, asesores y procesos terminados ──

export interface FilaSeguimiento extends CalculoSeguimiento {
  propuestaId: number;
  modalidad: string;
  titulo: string;
  egresado: string;
  integrantes: string[];
  carrera: string;
  asesor: string | null;
  asesorId: number | null;
  /** Empresa o institución (K3). */
  empresaId: number | null;
  empresa: string | null;
  /** La empresa sigue habilitada en el catálogo (false: dada de baja). */
  empresaHabilitada: boolean | null;
  entregas: EntregaSeguimiento[];
  /** Solo le falta el informe final (o el último período). */
  soloFalta: "final" | "mas";
  informeFinal: "aprobado" | "entregado" | "pendiente";
  /** G5: recordatorios enviados desde el seguimiento del coordinador. */
  avisos: string;
}

export interface FilaAsesor {
  asesorId: number;
  asesor: string;
  trabajos: number;
  terminados: number;
  retrasados: number;
  diasRetrasoMax: number;
  enOtrasCohortes: number;
  disponibilidad: "disponible" | "terminando" | "ocupado";
}

export async function getInformeFinalizando(periodoId: number, filtro: FiltroInforme): Promise<Resultado<{
  hoy: string; corte: string; diario: boolean; proximo: string | null; automatico: boolean;
  filas: FilaSeguimiento[]; asesores: FilaAsesor[];
}>> {
  const alc = await soloAdmin();
  if (!alc) return { success: false, error: "No autorizado" };
  filtro = conAlcance(alc, filtro);
  const [periodo] = await db.select().from(periodos).where(eq(periodos.id, periodoId));
  if (!periodo) return { success: false, error: "La cohorte no existe." };
  const hoy = hoyIso();
  const automatico = !filtro.hasta;
  const auto = corteAutomatico(periodo, hoy);
  // Con fechas elegidas, el corte es la fecha «hasta»: el estado de los trabajos a ese día.
  const corte = filtro.hasta || auto.corte;

  const props = await db.select().from(propuestas).where(and(eq(propuestas.periodoId, periodoId), eq(propuestas.estado, "en_ejecucion")));
  const ids = props.length ? props.map((p) => p.id) : [-1];
  const versiones = [...new Set(props.map((p) => p.fichaVersionId).filter((x): x is number => !!x))];
  const [mensuales, delPlan, planes, finales, defs, miembros] = await Promise.all([
    db.select().from(informesMensuales).where(inArray(informesMensuales.propuestaId, ids)),
    db.select({ propuestaId: informesPlan.propuestaId, periodo: informesPlan.periodo, estado: informesPlan.estado, enviadoEn: informesPlan.enviadoEn }).from(informesPlan).where(inArray(informesPlan.propuestaId, ids)),
    db.select({ propuestaId: planesTrabajo.propuestaId }).from(planesTrabajo).where(inArray(planesTrabajo.propuestaId, ids)),
    db.select({ propuestaId: informesFinalesFicha.propuestaId, estado: informesFinalesFicha.estado, entregadoEn: informesFinalesFicha.entregadoEn }).from(informesFinalesFicha).where(inArray(informesFinalesFicha.propuestaId, ids)),
    versiones.length ? db.select({ id: fichasVersiones.id, definicion: fichasVersiones.definicion }).from(fichasVersiones).where(inArray(fichasVersiones.id, versiones)) : Promise.resolve([]),
    db.select({ propuestaId: integrantesProyecto.propuestaId, egresadoId: integrantesProyecto.egresadoId }).from(integrantesProyecto).where(and(inArray(integrantesProyecto.propuestaId, ids), eq(integrantesProyecto.estado, "aceptado"))),
  ]);
  const gente = await personas([...new Set([...props.flatMap((p) => [p.egresadoId, p.asesorId]), ...miembros.map((m) => m.egresadoId)].filter((x): x is number => !!x))]);
  const persona = (id: number | null) => gente.find((g) => g.id === id);
  // F2 (FECHAS_CRITICAS_COHORTE.md): fechas máximas hacia atrás desde el fin técnico, con la forma de cada ficha.
  const limites = fechasMaximasInformes(periodo.maxAprobacionFinal, FORMA_COMUN).map((i) => i.limite);
  const idsEmpresas = [...new Set(props.map((p) => p.empresaId).filter((x): x is number => !!x))];
  const listaEmpresas = idsEmpresas.length
    ? await db.select({ id: empresas.id, nombre: empresas.nombre, habilitada: empresas.habilitada }).from(empresas).where(inArray(empresas.id, idsEmpresas))
    : [];
  const conInformeFinal = (versionId: number | null) => {
    const d = defs.find((x) => x.id === versionId)?.definicion as { etapas?: { tipo: string }[] } | undefined;
    return !!d?.etapas?.some((e) => e.tipo === "informe_final");
  };
  // Períodos de la ejecución según la ficha (columnas del plan son subperíodos; un informe por período).
  const formaDe = (versionId: number | null) => {
    const d = defs.find((x) => x.id === versionId)?.definicion as { etapas?: { tipo: string; periodos?: number; duracionPeriodo?: number; unidad?: "dias" | "meses" }[] } | undefined;
    const e = d?.etapas?.find((x) => x.tipo === "ejecucion");
    const n = Number(e?.periodos);
    const dur = Number(e?.duracionPeriodo);
    if (!e || !Number.isInteger(n) || n < 1 || !Number.isInteger(dur) || dur < 1) return FORMA_COMUN;
    return formaDeEjecucion({ periodos: Math.min(n, 36), duracionPeriodo: dur, unidad: e.unidad === "meses" ? "meses" : "dias" });
  };

  const filas: FilaSeguimiento[] = [];
  const avisosSeg = await avisosPorPropuesta(props.map((p) => p.id));
  for (const p of props) {
    const lider = persona(p.egresadoId);
    if (!lider || !enAlcance(lider, filtro)) continue;
    let entregas: EntregaSeguimiento[];
    let informeFinal: FilaSeguimiento["informeFinal"] = "pendiente";
    const plan = planes.find((x) => x.propuestaId === p.id);
    if (!p.fichaVersionId || !plan) {
      // Pasantía (fase 1): cinco informes mensuales; el quinto es el informe final.
      entregas = limites.map((limite, i) => {
        const inf = mensuales.find((m) => m.propuestaId === p.id && m.numero === i + 1);
        const enviado = inf && inf.estado !== "redactando" ? dia(inf.enviadoEn) ?? dia(inf.fechaLimite) : null;
        return { nombre: i === 4 ? "Informe final" : `Informe ${i + 1}`, limite: inf ? dia(inf.fechaLimite)! : limite, enviado, observado: inf?.estado === "observado" };
      });
      const quinto = mensuales.find((m) => m.propuestaId === p.id && m.numero === 5);
      informeFinal = quinto?.estado === "aprobado" ? "aprobado" : quinto && quinto.estado !== "redactando" ? "entregado" : "pendiente";
    } else {
      // Proyecto e investigación: un informe por período del plan. F2 (D3, 6-dic-2026): el del último período es el informe
      // final; si la ficha tiene la etapa «Informe final», ese documento lo reemplaza.
      const forma = formaDe(p.fichaVersionId);
      const nPeriodos = forma.periodos;
      const limitesFicha = fechasMaximasInformes(periodo.maxAprobacionFinal, forma).map((i) => i.limite);
      const conFinal = conInformeFinal(p.fichaVersionId);
      entregas = Array.from({ length: conFinal ? nPeriodos - 1 : nPeriodos }, (_, i) => {
        const envios = delPlan.filter((x) => x.propuestaId === p.id && x.periodo === i + 1);
        const primero = envios.map((x) => dia(x.enviadoEn)!).sort()[0] ?? null;
        return { nombre: i + 1 === nPeriodos ? "Informe final" : `Informe del período ${i + 1}`, limite: limitesFicha[i], enviado: primero, observado: envios.some((x) => x.estado === "observado") };
      });
      const fin = finales.find((x) => x.propuestaId === p.id);
      if (conFinal) {
        entregas.push({ nombre: "Informe final", limite: limitesFicha[nPeriodos - 1], enviado: fin && fin.estado !== "redactando" ? dia(fin.entregadoEn) : null, observado: false });
        informeFinal = fin?.estado === "aprobado" ? "aprobado" : fin?.estado === "entregado" ? "entregado" : "pendiente";
      } else {
        const ultimo = delPlan.filter((x) => x.propuestaId === p.id && x.periodo === nPeriodos);
        informeFinal = ultimo.some((x) => x.estado === "aprobado") ? "aprobado" : ultimo.length ? "entregado" : "pendiente";
      }
    }
    const calculo = calcularSeguimiento(entregas, informeFinal === "aprobado", corte);
    const sinEnviar = entregas.filter((e) => !e.enviado || e.enviado > corte);
    filas.push({
      ...calculo, propuestaId: p.id, modalidad: p.tipo, titulo: p.titulo ?? "(sin título)", egresado: lider.nombre,
      integrantes: miembros.filter((m) => m.propuestaId === p.id).map((m) => persona(m.egresadoId)?.nombre ?? "").filter(Boolean),
      carrera: lider.carrera ?? "Sin carrera", asesor: persona(p.asesorId)?.nombre ?? null, asesorId: p.asesorId,
      empresaId: p.empresaId, empresa: listaEmpresas.find((e) => e.id === p.empresaId)?.nombre ?? null,
      empresaHabilitada: listaEmpresas.find((e) => e.id === p.empresaId)?.habilitada ?? null,
      entregas, soloFalta: sinEnviar.length === 1 && sinEnviar[0] === entregas.at(-1) ? "final" : "mas", informeFinal,
      avisos: textoAvisos(avisosSeg.get(p.id)),
    });
  }
  filas.sort((a, b) => b.diasRetraso - a.diasRetraso || a.egresado.localeCompare(b.egresado, "es"));

  // Asesores: con sus trabajos en esta cohorte y los que ya llevan en otras cohortes activas.
  const otras = await db.select({ asesorId: propuestas.asesorId, periodoId: propuestas.periodoId, estado: propuestas.estado }).from(propuestas)
    .innerJoin(periodos, eq(propuestas.periodoId, periodos.id)).where(eq(periodos.activo, true));
  const orden = ["disponible", "terminando", "ocupado"];
  const asesores: FilaAsesor[] = [...new Set(filas.map((f) => f.asesorId).filter((x): x is number => !!x))].map((id) => {
    const suyos = filas.filter((f) => f.asesorId === id);
    return {
      asesorId: id, asesor: persona(id)?.nombre ?? `Asesor ${id}`, trabajos: suyos.length,
      terminados: suyos.filter((f) => f.estado === "terminado").length, retrasados: suyos.filter((f) => f.estado === "retrasado").length,
      diasRetrasoMax: Math.max(0, ...suyos.map((f) => f.diasRetraso)),
      enOtrasCohortes: otras.filter((o) => o.asesorId === id && o.periodoId !== periodoId && !["rechazada", "anulada", "redactando"].includes(o.estado)).length,
      disponibilidad: disponibilidadAsesor(suyos),
    };
  }).sort((a, b) => orden.indexOf(a.disponibilidad) - orden.indexOf(b.disponibilidad) || a.asesor.localeCompare(b.asesor, "es"));

  return { success: true, datos: { hoy, corte, diario: !filtro.hasta && auto.diario, proximo: filtro.hasta ? null : auto.proximo, automatico, filas, asesores } };
}

// ── Resumen del cierre administrativo (entrega K3) ──

export interface ResumenCierre {
  corte: string;
  /** F5: preliminar antes de la fecha 6; «Informe de cierre» los 10 días siguientes; después, histórico. */
  disponibilidad: ReturnType<typeof estadoInformeCierre>;
  fechaCierre: string;
  /** F5: casos especiales para el decanato (los mismos de la pestaña «Casos especiales»). */
  casos: FilaCasoEspecial[];
  trabajos: number;
  egresados: number;
  finalizaron: number;
  porCarrera: { carrera: string; trabajos: number; egresados: number; finalizaron: number; empresas: number }[];
  porAsesor: { asesor: string; trabajos: number; egresados: number; finalizaron: number; empresas: string[] }[];
  empresas: { empresa: string; sigue: boolean; trabajos: number; egresados: number; asesores: string[]; carreras: string[] }[];
}

/**
 * Resumen de la cohorte al cierre administrativo: egresados que finalizaron, empresas que participaron (las que siguen y
 * las dadas de baja), egresados por asesor y asesor por empresa. Por defecto, al día de hoy; con fechas, a la fecha «hasta».
 */
export async function getResumenCierre(periodoId: number, filtro: FiltroInforme): Promise<Resultado<ResumenCierre>> {
  const hoy = hoyIso();
  const [periodo] = await db.select({ f6: periodos.finPeriodoAdministrativo }).from(periodos).where(eq(periodos.id, periodoId));
  if (!periodo) return { success: false, error: "La cohorte no existe." };
  // F5: la fecha 6 es el cierre: después de ella, el corte automático es la fecha 6 (no hoy).
  const disponibilidad = estadoInformeCierre({ finPeriodoAdministrativo: String(periodo.f6) }, hoy);
  const r = await getInformeFinalizando(periodoId, { ...filtro, hasta: filtro.hasta || disponibilidad.corte });
  if (!r.success) return r;
  const casos = await getCasosEspeciales(periodoId, filtro);
  if (!casos.success) return casos;
  const filas = r.datos.filas;
  const personasDe = (f: FilaSeguimiento) => 1 + f.integrantes.length;
  const fin = (f: FilaSeguimiento) => f.estado === "terminado";
  const suma = (g: FilaSeguimiento[], v: (f: FilaSeguimiento) => number) => g.reduce((s, f) => s + v(f), 0);
  const grupos = <K extends string>(clave: (f: FilaSeguimiento) => K) => [...new Set(filas.map(clave))].map((k) => [k, filas.filter((f) => clave(f) === k)] as const);
  const unicos = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "es"));

  return {
    success: true,
    datos: {
      corte: r.datos.corte,
      disponibilidad,
      fechaCierre: String(periodo.f6),
      casos: casos.datos.filas,
      trabajos: filas.length,
      egresados: suma(filas, personasDe),
      finalizaron: suma(filas.filter(fin), personasDe),
      porCarrera: grupos((f) => f.carrera).map(([carrera, g]) => ({
        carrera, trabajos: g.length, egresados: suma(g, personasDe), finalizaron: suma(g.filter(fin), personasDe), empresas: unicos(g.map((f) => f.empresa)).length,
      })).sort((a, b) => a.carrera.localeCompare(b.carrera, "es")),
      porAsesor: grupos((f) => f.asesor ?? "Sin asesor").map(([asesor, g]) => ({
        asesor, trabajos: g.length, egresados: suma(g, personasDe), finalizaron: suma(g.filter(fin), personasDe), empresas: unicos(g.map((f) => f.empresa)),
      })).sort((a, b) => b.egresados - a.egresados || a.asesor.localeCompare(b.asesor, "es")),
      empresas: grupos((f) => f.empresa ?? "").filter(([e]) => e).map(([empresa, g]) => ({
        empresa, sigue: g[0].empresaHabilitada !== false, trabajos: g.length, egresados: suma(g, personasDe),
        asesores: unicos(g.map((f) => f.asesor)), carreras: unicos(g.map((f) => f.carrera)),
      })).sort((a, b) => Number(a.sigue) - Number(b.sigue) || a.empresa.localeCompare(b.empresa, "es")),
    },
  };
}

// ── F4 (FECHAS_CRITICAS_COHORTE.md): casos especiales de la cohorte ───────────────────────────────────────────────

export interface FilaCasoEspecial {
  propuestaId: number;
  numero: number;
  titulo: string;
  modalidad: string;
  egresado: string;
  carrera: string;
  asesor: string;
  /** null: la propuesta ya no está en proceso (por ejemplo, tiene solo una aprobación fuera de fecha y se rechazó). */
  situacion: SituacionCierre | null;
  /** Sigue con autorización vigente. */
  autorizada: boolean;
  /** Días desde la fecha 5 (retraso técnico) o la 6 (fuera de proceso). */
  dias: number | null;
  /**
   * F5: días de retraso técnico del trabajo: hasta la aprobación del informe final si terminó tarde; si no terminó, hasta
   * hoy (o hasta la fecha 6, si quedó fuera de proceso sin autorización). null si no tuvo retraso técnico.
   */
  diasRetrasoTecnico: number | null;
  informeFinal: "aprobado" | "enviado" | "sin_enviar";
  /** Fecha en que se aprobó el informe final (cierre del período técnico del trabajo) y si fue dentro de la fecha 5. */
  cierreTecnico: string | null;
  cierreATiempo: boolean | null;
  autorizaciones: { tipo: TipoAutorizacion; nombre: string; vigente: boolean; motivo: string; referenciaAval: string | null; otorgadaPor: string | null; otorgadaEn: string; revocadaEn: string | null }[];
}

/** Día en El Salvador (UTC−6) de un instante ISO. */
const diaSV = (iso: string) => new Date(Date.parse(iso) - 6 * 3_600_000).toISOString().slice(0, 10);

const ESTADOS_CIERRE = ["aprobada", "primer_contacto_completado", "en_ejecucion", "finalizada"];

/**
 * Trabajos de la cohorte en retraso técnico o fuera de proceso, los que terminaron después de la fecha 5 y los que
 * tienen alguna autorización, con el resumen de cómo cerró cada trabajo su período técnico (base de los pagos).
 */
export async function getCasosEspeciales(periodoId: number, filtro: FiltroInforme): Promise<Resultado<{
  hoy: string; finTecnico: string; finAdministrativo: string; filas: FilaCasoEspecial[];
  resumen: { trabajos: number; aTiempo: number; despues: number; retraso: number; fuera: number; autorizados: number };
}>> {
  const alc = await soloAdmin();
  if (!alc) return { success: false, error: "No autorizado" };
  filtro = conAlcance(alc, filtro);
  const [periodo] = await db.select().from(periodos).where(eq(periodos.id, periodoId));
  if (!periodo) return { success: false, error: "La cohorte no existe." };
  const hoy = hoyIso();
  const finTecnico = String(periodo.maxAprobacionFinal);
  const finAdministrativo = String(periodo.finPeriodoAdministrativo ?? periodo.maxAprobacionFinal);

  const deCohorte = await db.select().from(propuestas).where(eq(propuestas.periodoId, periodoId));
  const ids = deCohorte.length ? deCohorte.map((p) => p.id) : [-1];
  const conAutorizacion = new Set((await db.select({ propuestaId: autorizacionesCohorte.propuestaId }).from(autorizacionesCohorte).where(inArray(autorizacionesCohorte.propuestaId, ids))).map((a) => a.propuestaId));
  const props = deCohorte.filter((p) => ESTADOS_CIERRE.includes(p.estado) || conAutorizacion.has(p.id));
  const gente = await personas([...new Set(props.flatMap((p) => [p.egresadoId, p.asesorId]).filter((x): x is number => !!x))]);
  const persona = (id: number | null) => gente.find((g) => g.id === id);

  const resumen = { trabajos: 0, aTiempo: 0, despues: 0, retraso: 0, fuera: 0, autorizados: 0 };
  const filas: FilaCasoEspecial[] = [];
  for (const p of props) {
    const eg = persona(p.egresadoId);
    if (!enAlcance({ facultadId: eg?.facultadId ?? null, carreraId: eg?.carreraId ?? null }, filtro)) continue;
    const c = ESTADOS_CIERRE.includes(p.estado) ? await cierreDePropuesta(p.id) : null;
    const auts = conAutorizacion.has(p.id) ? await autorizacionesDePropuesta(p.id) : [];
    const cierreTecnico = c?.informe.aprobadoEn ?? null;
    const cierreATiempo = cierreTecnico ? cierreTecnico <= finTecnico : null;
    if (c) {
      resumen.trabajos++;
      if (c.situacion === "terminado") resumen[cierreATiempo === false ? "despues" : "aTiempo"]++;
      if (c.situacion === "retraso_tecnico") resumen.retraso++;
      if (c.situacion === "fuera_proceso") resumen.fuera++;
      if (c.autorizada) resumen.autorizados++;
    }
    const especial = (c && (c.situacion === "retraso_tecnico" || c.situacion === "fuera_proceso")) || auts.length > 0 || cierreATiempo === false;
    if (!especial) continue;
    const dias = !c ? null
      : c.situacion === "fuera_proceso" ? Math.round((Date.parse(hoy) - Date.parse(finAdministrativo)) / 86_400_000)
      : c.situacion === "retraso_tecnico" ? Math.round((Date.parse(hoy) - Date.parse(finTecnico)) / 86_400_000)
      : null;
    const hastaRetraso = cierreATiempo === false ? cierreTecnico!
      : c && (c.situacion === "retraso_tecnico" || c.situacion === "fuera_proceso") ? (c.situacion === "fuera_proceso" && !c.autorizada ? finAdministrativo : hoy)
      : null;
    filas.push({
      propuestaId: p.id,
      diasRetrasoTecnico: hastaRetraso ? Math.round((Date.parse(hastaRetraso) - Date.parse(finTecnico)) / 86_400_000) : null,
      numero: p.id, // número de la propuesta (su id), como en toda la app
      titulo: p.titulo ?? "Sin título",
      modalidad: p.tipo,
      egresado: eg?.nombre ?? "—",
      carrera: eg?.carrera ?? "—",
      asesor: persona(p.asesorId)?.nombre ?? "Sin asesor",
      situacion: c?.situacion ?? null,
      autorizada: c?.autorizada ?? false,
      dias,
      informeFinal: c?.informe.terminado ? "aprobado" : c?.informe.finalEnviado ? "enviado" : "sin_enviar",
      cierreTecnico,
      cierreATiempo,
      autorizaciones: auts.map((a) => ({ tipo: a.tipo, nombre: NOMBRE_AUTORIZACION[a.tipo], vigente: a.vigente, motivo: a.motivo, referenciaAval: a.referenciaAval, otorgadaPor: a.otorgadaPor, otorgadaEn: diaSV(a.otorgadaEn), revocadaEn: a.revocadaEn ? diaSV(a.revocadaEn) : null })),
    });
  }
  const orden: Record<string, number> = { fuera_proceso: 0, retraso_tecnico: 1, terminado: 2, en_plazo: 3 };
  filas.sort((a, b) => (orden[a.situacion ?? ""] ?? 4) - (orden[b.situacion ?? ""] ?? 4) || (b.dias ?? 0) - (a.dias ?? 0));
  return { success: true, datos: { hoy, finTecnico, finAdministrativo, filas, resumen } };
}
