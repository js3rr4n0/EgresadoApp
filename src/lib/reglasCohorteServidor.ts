// F3 (specs/FECHAS_CRITICAS_COHORTE.md): las reglas de entrada de la cohorte leídas de la base. Las acciones que
// envían, aprueban o inician una propuesta pasan por aquí; las reglas en sí son puras (fechasCohorte.ts).
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  actividades,
  autorizacionesCohorte,
  historialEstados,
  informesFinalesFicha,
  informesMensuales,
  informesPlan,
  informesPrimerContacto,
  periodos,
  propuestas,
  solicitudesCambioActividad,
  usuarios,
} from "@/lib/schema";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import {
  reglaAprobacion,
  reglaRecepcion,
  reglaTrabajo,
  situacionCierre,
  type AmbitoTrabajo,
  type Cierre,
  type FechasCriticas,
  type TipoAutorizacion,
} from "@/lib/fechasCohorte";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, esEtapaInformeFinal } from "@/lib/fichas/tipos";

export type CohorteDePropuesta = FechasCriticas & { id: number; nombre: string };

/** La cohorte de la propuesta, con sus fechas 1 a 6; null si la propuesta no tiene cohorte. */
export async function cohorteDePropuesta(propuestaId: number): Promise<CohorteDePropuesta | null> {
  const [c] = await db
    .select({
      id: periodos.id,
      nombre: periodos.nombre,
      inicioRecepcion: periodos.inicioRecepcion,
      finRecepcion: periodos.finRecepcion,
      maxAprobacionPropuesta: periodos.maxAprobacionPropuesta,
      maxInicioProceso: periodos.maxInicioProceso,
      maxAprobacionFinal: periodos.maxAprobacionFinal,
      finPeriodoAdministrativo: periodos.finPeriodoAdministrativo,
    })
    .from(propuestas)
    .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(eq(propuestas.id, propuestaId))
    .limit(1);
  return c ?? null;
}

/** ¿Hay una autorización vigente de ese tipo para la propuesta? */
export async function autorizacionVigente(propuestaId: number, tipo: TipoAutorizacion): Promise<boolean> {
  const [a] = await db
    .select({ id: autorizacionesCohorte.id })
    .from(autorizacionesCohorte)
    .where(and(eq(autorizacionesCohorte.propuestaId, propuestaId), eq(autorizacionesCohorte.tipo, tipo), eq(autorizacionesCohorte.vigente, true)))
    .limit(1);
  return !!a;
}

/** ¿La propuesta ya se envió alguna vez? Si es así, enviarla de nuevo es un reenvío (D2). */
async function yaSeEnvio(propuestaId: number): Promise<boolean> {
  const [h] = await db
    .select({ id: historialEstados.id })
    .from(historialEstados)
    .where(and(eq(historialEstados.propuestaId, propuestaId), eq(historialEstados.a, "enviada")))
    .limit(1);
  return !!h;
}

/**
 * Fechas 1 a 3 al enviar: el primer envío solo dentro de la recepción; los reenvíos hasta la fecha 3 (o con una
 * aprobación fuera de fecha autorizada). Devuelve el motivo del rechazo o null.
 */
export async function reglaEnvioPropuesta(propuestaId: number, reenvio?: boolean): Promise<string | null> {
  const c = await cohorteDePropuesta(propuestaId);
  if (!c) return null;
  const esReenvio = reenvio ?? (await yaSeEnvio(propuestaId));
  const autorizada = esReenvio ? await autorizacionVigente(propuestaId, "aprobacion_tardia") : false;
  return reglaRecepcion(c, hoyISOElSalvador(), esReenvio ? "reenvio" : "primer_envio", autorizada);
}

/** Fecha 3: el único punto por el que pasan los tres caminos que aprueban una propuesta. */
export async function puedeAprobarse(propuestaId: number): Promise<string | null> {
  const c = await cohorteDePropuesta(propuestaId);
  if (!c) return null;
  const hoy = hoyISOElSalvador();
  if (hoy <= c.maxAprobacionPropuesta) return null;
  return reglaAprobacion(c, hoy, await autorizacionVigente(propuestaId, "aprobacion_tardia"));
}

export interface AutorizacionVista {
  id: number;
  tipo: TipoAutorizacion;
  motivo: string;
  referenciaAval: string | null;
  otorgadaPor: string | null;
  otorgadaEn: string;
  vigente: boolean;
  revocadaPor: string | null;
  revocadaEn: string | null;
  motivoRevocacion: string | null;
}

/** Casos especiales de la propuesta, del más reciente al más antiguo, con quién los otorgó o revocó. */
export async function autorizacionesDePropuesta(propuestaId: number): Promise<AutorizacionVista[]> {
  const filas = await db.select().from(autorizacionesCohorte).where(eq(autorizacionesCohorte.propuestaId, propuestaId)).orderBy(desc(autorizacionesCohorte.otorgadaEn));
  const ids = [...new Set(filas.flatMap((f) => [f.otorgadaPor, f.revocadaPor]).filter((x): x is number => x !== null))];
  const nombres = ids.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(inArray(usuarios.id, ids)) : [];
  const nombre = (id: number | null) => (id === null ? null : nombres.find((n) => n.id === id)?.nombre ?? null);
  return filas.map((f) => ({
    id: f.id,
    tipo: f.tipo as TipoAutorizacion,
    motivo: f.motivo,
    referenciaAval: f.referenciaAval,
    otorgadaPor: nombre(f.otorgadaPor),
    otorgadaEn: f.otorgadaEn.toISOString(),
    vigente: f.vigente,
    revocadaPor: nombre(f.revocadaPor),
    revocadaEn: f.revocadaEn?.toISOString() ?? null,
    motivoRevocacion: f.motivoRevocacion,
  }));
}

// ── F4: retraso técnico y fuera de proceso ────────────────────────────────────────────────────────────────────────

/** Estados en los que el trabajo está dentro del proceso y le aplican las fechas 5 y 6. */
const ESTADOS_EN_PROCESO = ["aprobada", "primer_contacto_completado", "en_ejecucion"];

export interface EstadoInformeFinal {
  terminado: boolean;
  /** Enviado (o entregado) y todavía sin aprobar. */
  finalEnviado: boolean;
  /** Cuándo se aprobó: es el cierre del período técnico del trabajo (para pagos de asesores). */
  aprobadoEn: string | null;
}

const dia = (d: Date | null | undefined) => (d ? new Date(d.getTime() - 6 * 3_600_000).toISOString().slice(0, 10) : null);

/**
 * El informe final de cada modalidad: en la pasantía, el último informe mensual; en proyecto e investigación, el
 * documento de la etapa «Informe final» o, si la ficha no la tiene, el informe general del último período (D3).
 */
export async function estadoInformeFinal(propuestaId: number, tipo: string): Promise<EstadoInformeFinal> {
  if (tipo === "pasantia") {
    const total = (await reglasPasantiaDePropuesta(propuestaId)).periodos;
    const [i] = await db
      .select({ estado: informesMensuales.estado, revisadoEn: informesMensuales.revisadoEn })
      .from(informesMensuales)
      .where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.numero, total)));
    return { terminado: i?.estado === "aprobado", finalEnviado: i?.estado === "enviado" || i?.estado === "observado", aprobadoEn: i?.estado === "aprobado" ? dia(i.revisadoEn) : null };
  }
  const ficha = await fichaDePropuesta(propuestaId);
  const etapas = ficha?.definicion.etapas ?? [];
  if (etapas.some(esEtapaInformeFinal)) {
    const [f] = await db
      .select({ estado: informesFinalesFicha.estado, capitulos: informesFinalesFicha.capitulos, aprobadoEn: informesFinalesFicha.aprobadoEn })
      .from(informesFinalesFicha)
      .where(eq(informesFinalesFicha.propuestaId, propuestaId));
    const capitulos = Object.values((f?.capitulos ?? {}) as Record<string, { estado?: string }>);
    const enviado = f?.estado === "entregado" || capitulos.some((c) => c?.estado === "enviado" || c?.estado === "observado" || c?.estado === "aprobado");
    return { terminado: f?.estado === "aprobado", finalEnviado: f?.estado !== "aprobado" && enviado, aprobadoEn: f?.estado === "aprobado" ? dia(f.aprobadoEn) : null };
  }
  const ejec = etapas.find(esEtapaEjecucion);
  if (!ejec) return { terminado: false, finalEnviado: false, aprobadoEn: null };
  const ultimo = Math.min(ejec.periodos, 36);
  const filas = await db
    .select({ egresadoId: informesPlan.egresadoId, estado: informesPlan.estado, revisadoEn: informesPlan.revisadoEn })
    .from(informesPlan)
    .where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, ultimo)));
  const general = filas.find((x) => x.egresadoId === null);
  return { terminado: general?.estado === "aprobado", finalEnviado: general?.estado !== "aprobado" && filas.length > 0, aprobadoEn: general?.estado === "aprobado" ? dia(general.revisadoEn) : null };
}

export interface CierreDePropuesta extends Cierre {
  finTecnico: string | null;
  finAdministrativo: string | null;
  informe: EstadoInformeFinal;
}

/** Situación del trabajo frente a las fechas 5 y 6; null si no tiene cohorte o no está en proceso. */
export async function cierreDePropuesta(propuestaId: number): Promise<CierreDePropuesta | null> {
  const [p] = await db.select({ tipo: propuestas.tipo, estado: propuestas.estado }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!p || (!ESTADOS_EN_PROCESO.includes(p.estado) && p.estado !== "finalizada")) return null;
  const c = await cohorteDePropuesta(propuestaId);
  if (!c) return null;
  const informe = p.estado === "finalizada" ? { terminado: true, finalEnviado: false, aprobadoEn: null } : await estadoInformeFinal(propuestaId, p.tipo);
  const finTecnico = c.maxAprobacionFinal ? String(c.maxAprobacionFinal) : null;
  const finAdministrativo = c.finPeriodoAdministrativo ? String(c.finPeriodoAdministrativo) : null;
  const [autorizaRetraso, autorizaFuera] = await Promise.all([
    autorizacionVigente(propuestaId, "continuar_retraso_tecnico"),
    autorizacionVigente(propuestaId, "continuar_fuera_proceso"),
  ]);
  const cierre = situacionCierre({ hoy: hoyISOElSalvador(), finTecnico, finAdministrativo, terminado: informe.terminado, finalEnviado: informe.finalEnviado, autorizaRetraso, autorizaFuera });
  return { ...cierre, finTecnico, finAdministrativo, informe };
}

/**
 * F4: la guardia de las acciones que modifican el trabajo (del egresado y del asesor). Devuelve el motivo del bloqueo
 * o null. Consultar siempre se puede.
 */
export async function trabajoHabilitado(propuestaId: number, ambito: AmbitoTrabajo = "trabajo"): Promise<string | null> {
  // CF5 (specs/CIERRE_PROCESO.md): con la impresión autorizada el proceso terminó y todo es de solo lectura.
  const [fin] = await db.select({ estado: propuestas.estado }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (fin?.estado === "finalizada") return "El trabajo llegó a la finalización académica: es de solo lectura.";
  const c = await cierreDePropuesta(propuestaId);
  return c ? reglaTrabajo(c, ambito, c) : null;
}

// Para las acciones que reciben otro id: buscan la propuesta y aplican la misma guardia.

/** Registro de actividad de la pasantía. */
export async function trabajoHabilitadoActividad(actividadId: number): Promise<string | null> {
  const [a] = await db.select({ propuestaId: actividades.propuestaId }).from(actividades).where(eq(actividades.id, actividadId));
  return a ? trabajoHabilitado(a.propuestaId) : null;
}

/** Informe mensual de la pasantía: el último es el informe final. */
export async function trabajoHabilitadoInformeMensual(informeId: number): Promise<string | null> {
  const [i] = await db.select({ propuestaId: informesMensuales.propuestaId, numero: informesMensuales.numero }).from(informesMensuales).where(eq(informesMensuales.id, informeId));
  if (!i) return null;
  const total = (await reglasPasantiaDePropuesta(i.propuestaId)).periodos;
  return trabajoHabilitado(i.propuestaId, i.numero === total ? "informe_final" : "trabajo");
}

/** Informe de primer contacto (pre-ejecución). */
export async function trabajoHabilitadoPrimerContacto(informeId: number): Promise<string | null> {
  const [i] = await db.select({ propuestaId: informesPrimerContacto.propuestaId }).from(informesPrimerContacto).where(eq(informesPrimerContacto.id, informeId));
  return i ? trabajoHabilitado(i.propuestaId) : null;
}

/** Solicitud de cambio de actividad de la pasantía. */
export async function trabajoHabilitadoSolicitudCambio(solicitudId: number): Promise<string | null> {
  const [s] = await db.select({ propuestaId: solicitudesCambioActividad.propuestaId }).from(solicitudesCambioActividad).where(eq(solicitudesCambioActividad.id, solicitudId));
  return s ? trabajoHabilitado(s.propuestaId) : null;
}
