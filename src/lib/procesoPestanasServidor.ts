import "server-only";
// SC5 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): datos de las pestañas «Comentarios del asesor», «Cronograma y plan»
// y «Avance» de «Ver proceso» del coordinador. Solo lee; nunca crea filas (por eso no usa las acciones que «aseguran»
// registros). Los permisos los revisa la página: el proceso está en el seguimiento de quien consulta.

import { and, asc, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  actividades,
  bitacoraEventos,
  documentosPropuesta,
  entregasObjetivo,
  historialEstados,
  informesFinalesFicha,
  informesMensuales,
  informesPlan,
  informesPrimerContacto,
  informesVisita,
  notificaciones,
  planesTrabajo,
  propuestas,
  registrosActividad,
  registrosPlan,
  solicitudesCambioActividad,
  solicitudesCambioPlan,
  usuarios,
} from "@/lib/schema";
import { getPlanTrabajo } from "@/app/actions/planTrabajo";
import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import { actividadesDelPeriodo, aplanar, cambiosFrenteAlOriginal, ganttPlan, responsables, TEXTO_CAMBIO_NODO, type CambioNodo, type FilaGantt } from "@/lib/fichas/planTrabajo";
import { describirCambio, type DetalleCambioPlan } from "@/lib/fichas/cambiosPlan";
import { entradasBitacora, etiquetaModificacion } from "@/lib/fichas/bitacora";
import { categoriasComentario, leerComentarios } from "@/lib/comentariosAsesor";
import { codigoActividad } from "@/lib/revision/revisionCronograma";
import type { EtapaTrabajo } from "@/lib/seguimientoCoordinacion";
import { EVENTOS_COMENTARIO, respuestasDeInforme, resultadoComentario, textoAjustesPropuesta, type ComentarioAsesor, type RespuestasInforme } from "@/lib/procesoCoordinador";

const iso = (d: Date | string | null | undefined) => (d ? (typeof d === "string" ? d : d.toISOString()) : null);

// ───────────── Comentarios del asesor ─────────────

/**
 * SC5: comentarios del asesor, de lo más reciente a lo más antiguo.
 *   - Propuesta: cada solicitud de ajustes, del aviso que recibió el líder (guarda el texto de cada ronda).
 *   - Plan, ejecución e informe final: los eventos de la bitácora del asesor con su comentario (cada ronda de revisión).
 * VA5: las respuestas de los informes de período tienen su propia sección (`respuestasInformesDelProceso`) y las notas
 * de seguimiento semanales ya no se muestran.
 */
export async function comentariosDelProceso(propuestaId: number): Promise<ComentarioAsesor[]> {
  const [prop] = await db.select({ numero: propuestas.numero, egresadoId: propuestas.egresadoId, tipo: propuestas.tipo }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const [avisos, eventos, [plan]] = await Promise.all([
    db
      .select({ id: notificaciones.id, mensaje: notificaciones.mensaje, fecha: notificaciones.creadoEn })
      .from(notificaciones)
      .where(and(eq(notificaciones.usuarioId, prop.egresadoId), eq(notificaciones.tipo, "observaciones_propuesta"))),
    db
      .select({ id: bitacoraEventos.id, tipo: bitacoraEventos.tipo, descripcion: bitacoraEventos.descripcion, detalle: bitacoraEventos.detalle, fecha: bitacoraEventos.creadoEn })
      .from(bitacoraEventos)
      .where(and(eq(bitacoraEventos.propuestaId, propuestaId), eq(bitacoraEventos.actorRol, "asesor"), inArray(bitacoraEventos.tipo, Object.keys(EVENTOS_COMENTARIO)))),
    db.select({ comentario: planesTrabajo.comentarioAsesor, estado: planesTrabajo.estado, fecha: planesTrabajo.revisadoEn }).from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId)),
  ]);

  const lista: ComentarioAsesor[] = [];
  for (const a of avisos) {
    const texto = textoAjustesPropuesta(a.mensaje, propuestaId, prop.numero);
    if (texto) lista.push({ id: `aviso:${a.id}`, etapa: "propuesta", fecha: a.fecha.toISOString(), sobre: "Solicitud de ajustes a la propuesta", resultado: "observado", texto });
  }
  for (const e of eventos) {
    if (!e.detalle?.trim()) continue;
    lista.push({ id: `bitacora:${e.id}`, etapa: EVENTOS_COMENTARIO[e.tipo], fecha: e.fecha.toISOString(), sobre: e.descripcion, resultado: resultadoComentario(e.tipo), texto: e.detalle.trim() });
  }
  // Planes revisados antes de que su revisión quedara en la bitácora: su último comentario
  if (plan?.comentario?.trim() && !lista.some((c) => c.etapa === "plan")) {
    lista.push({ id: "plan", etapa: "plan", fecha: iso(plan.fecha) ?? new Date(0).toISOString(), sobre: "Revisión del plan de trabajo", resultado: plan.estado === "aprobado" ? "aprobado" : "observado", texto: plan.comentario.trim() });
  }
  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/**
 * VA5: las respuestas del asesor al final de cada informe de período (`comentarios_decanato`), de lo más reciente a lo
 * más antiguo. Solo de los informes aprobados: antes de aprobar son un borrador del asesor (respuesta 5 del 13-dic-2026).
 * Pasantía: informes mensuales; proyecto e investigación: informes de período, uno por integrante si así se entregan.
 */
export async function respuestasInformesDelProceso(propuestaId: number): Promise<RespuestasInforme[]> {
  const [prop] = await db.select({ tipo: propuestas.tipo }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const categorias = categoriasComentario(prop.tipo);
  const [mensuales, delPlan] = await Promise.all([
    db.select({ id: informesMensuales.id, numero: informesMensuales.numero, valor: informesMensuales.comentariosDecanato, revisado: informesMensuales.revisadoEn })
      .from(informesMensuales)
      .where(and(eq(informesMensuales.propuestaId, propuestaId), eq(informesMensuales.estado, "aprobado"))),
    db.select({ id: informesPlan.id, periodo: informesPlan.periodo, valor: informesPlan.comentariosDecanato, revisado: informesPlan.revisadoEn, egresado: usuarios.nombreCompleto, egresadoId: informesPlan.egresadoId })
      .from(informesPlan)
      .leftJoin(usuarios, eq(usuarios.id, informesPlan.egresadoId))
      .where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.estado, "aprobado"))),
  ]);
  const lista: RespuestasInforme[] = [];
  for (const m of mensuales) {
    const r = respuestasDeInforme(m.valor, categorias);
    if (r) lista.push({ id: `m:${m.id}`, sobre: `Informe #${m.numero}`, fecha: iso(m.revisado) ?? new Date(0).toISOString(), ...r });
  }
  for (const i of delPlan) {
    const r = respuestasDeInforme(i.valor, categorias);
    if (r) lista.push({ id: `p:${i.id}`, sobre: `Informe del período ${i.periodo}${i.egresadoId ? ` de ${i.egresado}` : ""}`, fecha: iso(i.revisado) ?? new Date(0).toISOString(), ...r });
  }
  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ───────────── Cronograma y modificaciones ─────────────

export interface ActividadPasantia {
  codigo: string;
  titulo: string;
  /** Estado del registro: pendiente, guardado, enviado, observado o aprobado. */
  estado: string;
  fecha: string | null;
}

export interface Modificacion {
  id: string;
  fecha: string | null;
  /** «Posponer actividad», «Tiempo»… */
  tipo: string;
  sobre: string;
  texto: string | null;
  pidio: string | null;
  /** aprobada | rechazada | pendiente | registrada (fichas: aceptada al aprobar el registro) | aceptada */
  estado: string;
  resolvio: string | null;
  respuesta: string | null;
}

export interface VersionPlan {
  fecha: string;
  evento: string;
  quien: string | null;
  detalle: string | null;
}

export type CronogramaProceso =
  | {
      tipo: "pasantia";
      periodos: { numero: number; semanas: { semana: number; actividades: ActividadPasantia[] }[] }[];
      modificaciones: Modificacion[];
      versiones: VersionPlan[];
    }
  | {
      tipo: "plan";
      filas: FilaGantt[];
      /** CC7: el Gantt del cronograma original; null si el plan no tuvo cambios aprobados. */
      filasOriginal: FilaGantt[] | null;
      /** CC7: qué cambió frente al original, en el orden del plan (incluye lo quitado). */
      cambiosNodo: { codigo: string; titulo: string; cambio: string }[];
      periodos: number;
      periodoActual: number;
      conProductos: string[];
      enEjecucion: boolean;
      version: number;
      estadoPlan: string;
      modificaciones: Modificacion[];
      versiones: VersionPlan[];
    }
  | { tipo: "sin_plan"; motivo: string };

const NOMBRE_CAMBIO: Record<string, string> = {
  agregar: "Agregar actividad",
  modificar: "Modificar actividad",
  eliminar: "Eliminar actividad",
  posponer: "Posponer actividad",
  reubicar: "Reubicar actividad",
};

const EVENTOS_VERSION: Record<string, string> = {
  plan_enviado: "Plan enviado al asesor",
  plan_observado: "El asesor pidió correcciones",
  plan_aprobado: "El asesor aprobó el plan",
  objetivo_ajustado: "Objetivo ajustado por observación del asesor",
};

/** Pasantía: el cronograma se revisa con la propuesta; sus correcciones son las rondas de ajustes del historial. */
const RONDAS_PROPUESTA: [string, string][] = [
  ["enviada", "Propuesta y cronograma enviados"],
  ["ajustes_solicitados", "El asesor pidió ajustes a la propuesta y su cronograma"],
  ["ajustes_completados", "El egresado reenvió la propuesta ajustada"],
  ["aprobada", "El asesor aprobó la propuesta y su cronograma"],
];

async function rondasDePropuesta(propuestaId: number): Promise<VersionPlan[]> {
  const filas = await db
    .select({ a: historialEstados.a, fecha: historialEstados.creadoEn, quien: usuarios.nombreCompleto })
    .from(historialEstados)
    .leftJoin(usuarios, eq(usuarios.id, historialEstados.usuarioId))
    .where(eq(historialEstados.propuestaId, propuestaId))
    .orderBy(desc(historialEstados.creadoEn));
  return filas.flatMap((f) => {
    const r = RONDAS_PROPUESTA.find(([clave]) => (f.a ?? "").split(":")[0] === clave);
    return r && f.fecha ? [{ fecha: f.fecha.toISOString(), evento: r[1], quien: f.quien, detalle: null }] : [];
  });
}

async function versionesDelPlan(propuestaId: number): Promise<VersionPlan[]> {
  const filas = await db
    .select({ tipo: bitacoraEventos.tipo, detalle: bitacoraEventos.detalle, descripcion: bitacoraEventos.descripcion, fecha: bitacoraEventos.creadoEn, quien: usuarios.nombreCompleto })
    .from(bitacoraEventos)
    .leftJoin(usuarios, eq(usuarios.id, bitacoraEventos.actorId))
    .where(and(eq(bitacoraEventos.propuestaId, propuestaId), inArray(bitacoraEventos.tipo, Object.keys(EVENTOS_VERSION))))
    .orderBy(desc(bitacoraEventos.creadoEn));
  return filas.map((f) => ({ fecha: f.fecha.toISOString(), evento: EVENTOS_VERSION[f.tipo] ?? f.descripcion, quien: f.quien, detalle: f.tipo === "objetivo_ajustado" ? f.descripcion : f.detalle }));
}

export async function cronogramaDelProceso(propuestaId: number): Promise<CronogramaProceso> {
  const [prop] = await db.select({ tipo: propuestas.tipo, estado: propuestas.estado, egresadoId: propuestas.egresadoId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return { tipo: "sin_plan", motivo: "La propuesta no existe." };

  if (prop.tipo === "pasantia") {
    const [acts, cambios, versiones] = await Promise.all([
      db
        .select({ id: actividades.id, periodo: actividades.periodo, semana: actividades.semana, numero: actividades.numero, titulo: actividades.titulo, descripcion: actividades.descripcion, estado: registrosActividad.estado, fecha: registrosActividad.fecha })
        .from(actividades)
        .leftJoin(registrosActividad, eq(registrosActividad.actividadId, actividades.id))
        .where(eq(actividades.propuestaId, propuestaId))
        .orderBy(asc(actividades.periodo), asc(actividades.semana), asc(actividades.numero)),
      db
        .select({
          id: solicitudesCambioActividad.id,
          tipo: solicitudesCambioActividad.tipo,
          titulo: actividades.titulo,
          periodo: actividades.periodo,
          semana: actividades.semana,
          numero: actividades.numero,
          tituloPropuesto: solicitudesCambioActividad.tituloPropuesto,
          periodoDestino: solicitudesCambioActividad.periodoDestino,
          semanaDestino: solicitudesCambioActividad.semanaDestino,
          justificacion: solicitudesCambioActividad.justificacion,
          estado: solicitudesCambioActividad.estado,
          respuesta: solicitudesCambioActividad.respuestaAsesor,
          resolvio: usuarios.nombreCompleto,
          creada: solicitudesCambioActividad.creadaEn,
          revisado: solicitudesCambioActividad.revisadoEn,
        })
        .from(solicitudesCambioActividad)
        .leftJoin(actividades, eq(actividades.id, solicitudesCambioActividad.actividadId))
        .leftJoin(usuarios, eq(usuarios.id, solicitudesCambioActividad.revisadoPor))
        .where(eq(solicitudesCambioActividad.propuestaId, propuestaId))
        .orderBy(desc(solicitudesCambioActividad.creadaEn)),
      rondasDePropuesta(propuestaId),
    ]);
    const [egresado] = await db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, prop.egresadoId));
    const periodos: { numero: number; semanas: { semana: number; actividades: ActividadPasantia[] }[] }[] = [];
    for (const a of acts) {
      let p = periodos.find((x) => x.numero === a.periodo);
      if (!p) periodos.push((p = { numero: a.periodo, semanas: [] }));
      let s = p.semanas.find((x) => x.semana === a.semana);
      if (!s) p.semanas.push((s = { semana: a.semana, actividades: [] }));
      s.actividades.push({ codigo: codigoActividad(a), titulo: a.titulo || a.descripcion || "Actividad", estado: a.estado ?? "pendiente", fecha: a.fecha ? String(a.fecha).slice(0, 10) : null });
    }
    const modificaciones: Modificacion[] = cambios.map((c) => ({
      id: `cambio:${c.id}`,
      fecha: c.creada.toISOString(),
      tipo: NOMBRE_CAMBIO[c.tipo] ?? c.tipo,
      sobre:
        c.tipo === "agregar"
          ? `Nueva: «${c.tituloPropuesto ?? "sin título"}»${c.periodoDestino ? ` en el período ${c.periodoDestino}, subperíodo ${c.semanaDestino}` : ""}`
          : `${c.periodo ? `${codigoActividad({ periodo: c.periodo, semana: c.semana!, numero: c.numero! })} ` : ""}«${c.titulo ?? "actividad"}»${c.tipo === "posponer" && c.periodoDestino ? ` al período ${c.periodoDestino}, subperíodo ${c.semanaDestino}` : ""}`,
      texto: c.justificacion,
      pidio: egresado?.nombre ?? null,
      estado: c.estado,
      resolvio: c.resolvio,
      respuesta: c.respuesta,
    }));
    return { tipo: "pasantia", periodos, modificaciones, versiones };
  }

  // Proyecto e investigación: el Gantt del plan (con lo registrado si ya está en ejecución)
  const ejec = prop.estado === "en_ejecucion" ? await getEjecucionProyecto(propuestaId) : null;
  const planRes = ejec?.success ? null : await getPlanTrabajo(propuestaId);
  const datosPlan = ejec?.success ? ejec.datos.plan : planRes?.success ? planRes.datos : null;
  if (!datosPlan) return { tipo: "sin_plan", motivo: planRes && !planRes.success ? planRes.error : "Todavía no hay plan de trabajo." };
  const arbol = datosPlan.plan.arbol;
  const periodos = ejec?.success ? ejec.datos.periodos.length : Math.max(1, ...datosPlan.columnas.map((c) => c.periodo));
  const periodoActual = ejec?.success ? ejec.datos.periodoActual : 0;
  const registros = ejec?.success ? ejec.datos.registros.filter((r) => r.estado === "enviado" || r.estado === "aprobado") : [];
  const filas = ganttPlan(arbol, datosPlan.columnas, registros, periodos, Math.max(periodoActual, 0));
  // CC7 (CAMBIOS_CRONOGRAMA.md): el original para el selector y lo que cambió frente a él.
  const original = datosPlan.plan.original?.arbol ?? null;
  const cambiosMapa = original ? cambiosFrenteAlOriginal(original, datosPlan.plan.completo, datosPlan.columnas.length) : new Map<string, CambioNodo>();
  const cambiosNodo = aplanar(datosPlan.plan.completo).filter((n) => cambiosMapa.has(n.id))
    .map((n) => ({ codigo: n.codigo, titulo: n.titulo, cambio: TEXTO_CAMBIO_NODO[cambiosMapa.get(n.id)!] }));
  const filasOriginal = original && cambiosNodo.length ? ganttPlan(original, datosPlan.columnas, registros, periodos, Math.max(periodoActual, 0)) : null;

  const [regs, entregas, versiones, solicitudes] = await Promise.all([
    db
      .select({ id: registrosPlan.id, nodoId: registrosPlan.nodoId, periodo: registrosPlan.periodo, estado: registrosPlan.estado, modificacionTipo: registrosPlan.modificacionTipo, modificacion: registrosPlan.modificacion, fecha: registrosPlan.enviadoEn, egresadoId: registrosPlan.egresadoId, revisado: registrosPlan.revisadoEn })
      .from(registrosPlan)
      .where(and(eq(registrosPlan.propuestaId, propuestaId), isNotNull(registrosPlan.modificacion))),
    db
      .select({ id: entregasObjetivo.id, nodoId: entregasObjetivo.nodoId, periodo: entregasObjetivo.periodo, estado: entregasObjetivo.estado, modificacionTipo: entregasObjetivo.modificacionTipo, modificacion: entregasObjetivo.modificacion, fecha: entregasObjetivo.enviadoEn, egresadoId: entregasObjetivo.egresadoId })
      .from(entregasObjetivo)
      .where(and(eq(entregasObjetivo.propuestaId, propuestaId), isNotNull(entregasObjetivo.modificacion))),
    versionesDelPlan(propuestaId),
    // CC7: las solicitudes de cambio al cronograma, con quién las pidió y quién las revisó.
    db
      .select({ id: solicitudesCambioPlan.id, tipo: solicitudesCambioPlan.tipo, detalle: solicitudesCambioPlan.detalle, justificacion: solicitudesCambioPlan.justificacion,
        estado: solicitudesCambioPlan.estado, respuesta: solicitudesCambioPlan.respuestaAsesor, solicitadoPor: solicitudesCambioPlan.solicitadoPor,
        resolvio: usuarios.nombreCompleto, creada: solicitudesCambioPlan.creadaEn })
      .from(solicitudesCambioPlan)
      .leftJoin(usuarios, eq(usuarios.id, solicitudesCambioPlan.revisadoPor))
      .where(eq(solicitudesCambioPlan.propuestaId, propuestaId)),
  ]);
  const nombre = new Map(datosPlan.equipo.map((i) => [i.id, i.nombre]));
  const entradas = entradasBitacora({ arbol, registros: regs, entregas });
  const modificaciones: Modificacion[] = entradas.map((e, i) => {
    const fuente = (e.origen === "actividad" ? regs : entregas).find((x) => x.periodo === e.periodo && aplanar(arbol).find((n) => n.id === x.nodoId)?.codigo === e.codigo);
    return {
      id: `mod:${i}`,
      fecha: iso(fuente?.fecha),
      tipo: etiquetaModificacion(e.tipo),
      sobre: `Período ${e.periodo} · ${e.codigo} ${e.titulo}${e.origen === "objetivo" ? " (productos del objetivo)" : ""}`,
      texto: e.texto,
      pidio: fuente ? nombre.get(fuente.egresadoId) ?? null : null,
      estado: e.estado === "aprobado" ? "aceptada" : "registrada",
      resolvio: null,
      respuesta: null,
    };
  });
  for (const s of solicitudes) {
    modificaciones.push({
      id: `cambio-plan:${s.id}`,
      fecha: s.creada.toISOString(),
      tipo: "Cambio al cronograma",
      sobre: describirCambio(s.detalle as DetalleCambioPlan, datosPlan.columnas),
      texto: s.justificacion,
      pidio: nombre.get(s.solicitadoPor) ?? null,
      estado: s.estado,
      resolvio: s.estado === "pendiente" ? null : s.resolvio,
      respuesta: s.respuesta,
    });
  }
  modificaciones.sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
  return {
    tipo: "plan",
    filas,
    filasOriginal,
    cambiosNodo,
    periodos,
    periodoActual,
    conProductos: ejec?.success ? ejec.datos.entregas.filter((e) => e.estado === "aprobado").map((e) => e.nodoId) : [],
    enEjecucion: !!ejec?.success,
    version: datosPlan.plan.version,
    estadoPlan: datosPlan.plan.estado,
    modificaciones,
    versiones,
  };
}

// ───────────── Avance ─────────────

export interface Medida {
  nombre: string;
  hechos: number;
  total: number;
  /** Texto en lugar de «x de y» (por ejemplo, «Completado el 3 sept 2026»). */
  texto?: string;
  detalle?: string;
}

export interface AvanceProceso {
  egresado: { titulo: string; medidas: Medida[] }[];
  asesor: Medida[];
  /** Entregas del egresado esperando revisión y cuántas pasan del plazo. */
  pendientesAsesor: { total: number; fueraDePlazo: number };
}

const ENVIADOS = ["enviado", "observado", "aprobado"];

/** SC5: cómo va el llenado del egresado (o de cada integrante) y del asesor. */
export async function avanceDelProceso(propuestaId: number, etapas: EtapaTrabajo[], pendientes: { dias: number }[], diasPlazo: number): Promise<AvanceProceso> {
  const [prop] = await db.select({ tipo: propuestas.tipo, estado: propuestas.estado, egresadoId: propuestas.egresadoId, supervisorId: propuestas.supervisorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const pendientesAsesor = { total: pendientes.length, fueraDePlazo: pendientes.filter((p) => p.dias > diasPlazo).length };
  if (!prop) return { egresado: [], asesor: [], pendientesAsesor };
  const docs = await db.select({ tipo: documentosPropuesta.tipo }).from(documentosPropuesta).where(eq(documentosPropuesta.propuestaId, propuestaId));
  const subido = (t: string) => (docs.some((d) => d.tipo === t) ? 1 : 0);
  const dictamenes: Medida[] = [
    { nombre: "Dictamen de la propuesta", hechos: subido("dictamen_propuesta"), total: 1 },
    { nombre: "Dictamen del plan de trabajo", hechos: subido("dictamen_plan_trabajo"), total: 1 },
  ];

  if (prop.tipo === "pasantia") {
    const [regs, mensuales, [contacto], [visita]] = await Promise.all([
      db.select({ periodo: actividades.periodo, estado: registrosActividad.estado, revisado: registrosActividad.revisadoEn }).from(actividades).leftJoin(registrosActividad, eq(registrosActividad.actividadId, actividades.id)).where(eq(actividades.propuestaId, propuestaId)),
      db.select({ numero: informesMensuales.numero, estado: informesMensuales.estado, revisado: informesMensuales.revisadoEn }).from(informesMensuales).where(eq(informesMensuales.propuestaId, propuestaId)),
      db.select({ estado: informesPrimerContacto.estado }).from(informesPrimerContacto).where(eq(informesPrimerContacto.propuestaId, propuestaId)),
      db.select({ estado: informesVisita.estado }).from(informesVisita).where(eq(informesVisita.propuestaId, propuestaId)),
    ]);
    const totalInformes = Math.max(mensuales.length, etapas.filter((e) => /^Informe (#\d+|final)$/.test(e.nombre)).length);
    const porPeriodo = [...new Set(regs.map((r) => r.periodo))].sort((a, b) => a - b).map((p) => {
      const del = regs.filter((r) => r.periodo === p);
      return { nombre: `Período ${p}: actividades aprobadas`, hechos: del.filter((r) => r.estado === "aprobado").length, total: del.length, detalle: `${del.filter((r) => ENVIADOS.includes(r.estado ?? "")).length} enviadas` };
    });
    return {
      egresado: [
        {
          titulo: "Egresado",
          medidas: [
            { nombre: "Actividades registradas y enviadas", hechos: regs.filter((r) => ENVIADOS.includes(r.estado ?? "")).length, total: regs.length },
            { nombre: "Actividades aprobadas por el asesor", hechos: regs.filter((r) => r.estado === "aprobado").length, total: regs.length },
            { nombre: "Informes mensuales enviados", hechos: mensuales.filter((m) => ENVIADOS.includes(m.estado)).length, total: totalInformes },
            ...porPeriodo,
          ],
        },
      ],
      asesor: [
        { nombre: "Actividades revisadas", hechos: regs.filter((r) => r.estado === "aprobado" || r.estado === "observado").length, total: regs.filter((r) => ENVIADOS.includes(r.estado ?? "")).length },
        { nombre: "Informes mensuales revisados", hechos: mensuales.filter((m) => m.estado === "aprobado" || m.estado === "observado").length, total: mensuales.filter((m) => ENVIADOS.includes(m.estado)).length },
        ...dictamenes,
        prop.supervisorId
          ? { nombre: "Informe de primer contacto", hechos: contacto?.estado === "enviado" ? 1 : 0, total: 1 }
          : { nombre: "Informe de primer contacto", hechos: 0, total: 0, texto: "No aplica: sin supervisor empresarial" },
        { nombre: "Visita a la empresa", hechos: visita?.estado === "completado" ? 1 : 0, total: 1 },
      ],
      pendientesAsesor,
    };
  }

  // Proyecto e investigación
  const ejec = prop.estado === "en_ejecucion" ? await getEjecucionProyecto(propuestaId) : null;
  const planRes = ejec?.success ? null : await getPlanTrabajo(propuestaId);
  const datosPlan = ejec?.success ? ejec.datos.plan : planRes?.success ? planRes.datos : null;
  const [final] = await db.select({ estado: informesFinalesFicha.estado }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
  const asesorBase: Medida[] = [
    ...dictamenes,
    { nombre: "Plan de trabajo aprobado", hechos: datosPlan?.plan.estado === "aprobado" ? 1 : 0, total: 1 },
  ];
  if (!ejec?.success || !datosPlan) {
    return {
      egresado: [{ titulo: "Egresado o equipo", medidas: [{ nombre: "Plan de trabajo enviado", hechos: datosPlan && ["enviado", "aprobado"].includes(datosPlan.plan.estado) ? 1 : 0, total: 1 }] }],
      asesor: asesorBase,
      pendientesAsesor,
    };
  }
  const d = ejec.datos;
  const arbol = d.plan.plan.arbol;
  const resp = responsables(arbol);
  // Actividades planificadas hasta el período actual, cada una con su período
  const planificadas = Array.from({ length: d.periodoActual }, (_, i) => i + 1).flatMap((p) => actividadesDelPeriodo(arbol, p, d.plan.columnas, d.registros).map((a) => ({ a, p })));
  const registro = (nodo: string, p: number) => d.registros.find((r) => r.nodoId === nodo && r.periodo === p);
  const objetivos = aplanar(arbol).filter((n) => n.nivel === 2 && !n.cierre);
  const integrantes = d.plan.equipo.length > 1 ? d.plan.equipo : [{ id: d.plan.equipo[0]?.id ?? prop.egresadoId, nombre: d.plan.equipo[0]?.nombre ?? "Egresado" }];
  const egresado = integrantes.map((i) => {
    const mias = d.plan.equipo.length > 1 ? planificadas.filter((x) => resp.get(x.a.id) === i.id) : planificadas;
    const enviadas = mias.filter((x) => ENVIADOS.includes(registro(x.a.id, x.p)?.estado ?? "")).length;
    const aprobadas = mias.filter((x) => registro(x.a.id, x.p)?.estado === "aprobado").length;
    const medidas: Medida[] = [
      { nombre: "Registros enviados hasta el período actual", hechos: enviadas, total: mias.length },
      { nombre: "Registros aprobados por el asesor", hechos: aprobadas, total: mias.length },
    ];
    if (d.productos) {
      const susObjetivos = d.plan.equipo.length > 1 ? objetivos.filter((o) => d.entregas.some((e) => e.nodoId === o.id && e.egresadoId === i.id) || resp.get(o.id) === i.id) : objetivos;
      medidas.push({ nombre: "Entregas por objetivo aprobadas", hechos: d.entregas.filter((e) => e.estado === "aprobado" && susObjetivos.some((o) => o.id === e.nodoId)).length, total: susObjetivos.length });
    }
    const informes = d.informes.filter((x) => x.egresadoId === null || x.egresadoId === i.id || d.informe === "unico");
    medidas.push({ nombre: "Informes de período entregados", hechos: new Set(informes.map((x) => x.periodo)).size, total: d.periodos.length });
    return { titulo: d.plan.equipo.length > 1 ? `Integrante · ${i.nombre}` : "Egresado", medidas };
  });
  const enviadosTodo = d.registros.filter((r) => ENVIADOS.includes(r.estado));
  const entregasEnviadas = d.entregas.filter((e) => ENVIADOS.includes(e.estado));
  return {
    egresado,
    asesor: [
      { nombre: "Registros revisados", hechos: enviadosTodo.filter((r) => r.estado !== "enviado").length, total: enviadosTodo.length },
      ...(d.productos ? [{ nombre: "Entregas por objetivo revisadas", hechos: entregasEnviadas.filter((e) => e.estado !== "enviado").length, total: entregasEnviadas.length }] : []),
      { nombre: "Informes de período revisados", hechos: d.informes.filter((i) => i.estado !== "enviado").length, total: d.informes.length },
      ...asesorBase,
      ...(d.plan.informeFinal ? [{ nombre: "Informe final aprobado", hechos: final?.estado === "aprobado" ? 1 : 0, total: 1 }] : []),
    ],
    pendientesAsesor,
  };
}
