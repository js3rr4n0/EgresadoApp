import { leerPresentaciones, textoCita } from "@/lib/presentaciones";
import { leerRegistro } from "@/lib/presentacionPublica";
import "server-only";
// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): datos de las pestañas de «Ver proceso» del coordinador.
//   - Documentos: todos los documentos del proceso, por etapa, con su estado, su fecha y dónde abrirlos.
//   - Histórico: el historial de estados, la bitácora de eventos (G4) y los recordatorios en una sola línea de tiempo.
// Solo lee.

import { and, asc, desc, eq, ne } from "drizzle-orm";
import { fechaCortaSV } from "@/lib/fechasTexto";
import { estadoFechaAcordada, fechasAcordadas, leerAcuerdos } from "@/lib/acuerdosPrimerContacto";
import { db } from "@/lib/db";
import {
  actividades,
  bitacoraEventos,
  carreras,
  cartasAceptacion,
  empresas,
  evidenciasInformePrimerContacto,
  documentosPropuesta,
  historialEstados,
  informesFinalesFicha,
  informesMensuales,
  informesPlan,
  informesPrimerContacto,
  informesVisita,
  planesTrabajo,
  entregasExpediente,
  propuestas,
  revisionesPasantia,
  supervisores,
  usuarios,
} from "@/lib/schema";
import { leerDictamenPasantia } from "@/lib/revisionPasantia";
import { trabajaSinSupervisor } from "@/lib/constanciaSinSupervisorServidor";
import { getSession } from "@/lib/session";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaInformeFinal, esEtapaProtocolo } from "@/lib/fichas/tipos";
import { idsEnSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { recordatoriosPorPropuesta } from "@/lib/recordatoriosServidor";
import { describirHistorial } from "@/lib/historialEstados";
import { ACTORES, TIPOS_EVENTO } from "@/lib/bitacoraEventos";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import type { EtapaTrabajo } from "@/lib/seguimientoCoordinacion";
import type { Tono } from "@/lib/tonos";
import { informesPasantia, type TipoHistorico } from "@/lib/procesoCoordinador";

/** ¿La persona de la sesión ve este proceso en su seguimiento? (coordinación, administración o decanato) */
export async function puedeVerProceso(propuestaId: number): Promise<boolean> {
  const session = await getSession();
  if (!session || !["coordinador", "admin", "decanato"].includes(session.rol)) return false;
  return (await idsEnSeguimiento({ id: session.userId, rol: session.rol })).has(propuestaId);
}

// ───────────── Documentos ─────────────

/** Archivos subidos que sirve la ruta /api/coordinador/documento/[propuestaId]/[tipo]. */
export const ARCHIVOS_PROCESO: Record<string, string> = {
  carta: "Carta de aceptación",
  propuesta_aceptada: "Propuesta aceptada (firmada)",
  dictamen_propuesta: "Dictamen de la propuesta",
  plan_trabajo_firmado: "Plan de trabajo firmado",
  dictamen_plan_trabajo: "Dictamen del plan de trabajo",
};

export interface DocumentoProceso {
  clave: string;
  nombre: string;
  /** Texto corto del estado («Aprobado», «Pendiente»…). */
  estado: string;
  tono: Tono;
  /** Fecha del documento (subida, envío, aprobación), ISO. */
  fecha: string | null;
  /** Texto de la fecha («Subido», «Enviado», «Vence»…). */
  queFecha?: string;
  /** Página o archivo para abrir; null si aún no existe. */
  abrir: string | null;
  /** Descarga en Word, si la hay. */
  descargar?: string | null;
  /** Texto que se muestra plegado (por ejemplo, el dictamen escrito del asesor). */
  texto?: string | null;
  nota?: string;
}

export interface GrupoDocumentos {
  clave: "propuesta" | "plan" | "ejecucion" | "cierre";
  nombre: string;
  documentos: DocumentoProceso[];
}

const iso = (d: Date | string | null | undefined) => (d ? (typeof d === "string" ? d : d.toISOString()) : null);

const ESTADO_INFORME: Record<string, { estado: string; tono: Tono }> = {
  redactando: { estado: "En redacción", tono: "espera" },
  enviado: { estado: "En revisión del asesor", tono: "accion" },
  entregado: { estado: "En revisión del asesor", tono: "accion" },
  observado: { estado: "Con correcciones", tono: "atencion" },
  aprobado: { estado: "Aprobado", tono: "hecho" },
};

/** Documento que todavía no existe: «Pendiente», o «Vencido» si ya pasó su fecha límite. */
function pendiente(clave: string, nombre: string, limite: string | null | undefined, hoy: string, nota?: string): DocumentoProceso {
  const vencido = !!limite && limite < hoy;
  return {
    clave,
    nombre,
    estado: vencido ? "Vencido" : "Pendiente",
    tono: vencido ? "urgente" : "espera",
    fecha: limite ?? null,
    queFecha: limite ? (vencido ? "Venció" : "Vence") : undefined,
    abrir: null,
    nota,
  };
}

/**
 * SC4: documentos del proceso por etapa (propuesta, plan de trabajo, ejecución e informe final). `etapas` son las del
 * semáforo (SC2), de donde salen las fechas límite de los informes que aún no se entregan.
 */
export async function documentosDelProceso(propuestaId: number, etapas: EtapaTrabajo[]): Promise<GrupoDocumentos[]> {
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const hoy = hoyISOElSalvador();
  const pasantia = prop.tipo === "pasantia";
  const limite = (nombre: string) => etapas.find((e) => e.nombre === nombre)?.limite ?? null;

  const [docs, [carta], [plan], [contacto], [visita], mensuales, delPlan, [final], ficha] = await Promise.all([
    db.select({ tipo: documentosPropuesta.tipo, subidoEn: documentosPropuesta.subidoEn }).from(documentosPropuesta).where(eq(documentosPropuesta.propuestaId, propuestaId)),
    db.select({ hay: cartasAceptacion.archivoUrl, fechaEmision: cartasAceptacion.fechaEmision }).from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId)),
    db.select({ estado: planesTrabajo.estado, enviadoEn: planesTrabajo.enviadoEn, revisadoEn: planesTrabajo.revisadoEn, version: planesTrabajo.version }).from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId)),
    db.select({ estado: informesPrimerContacto.estado, enviadoEn: informesPrimerContacto.enviadoEn, fechaLimite: informesPrimerContacto.fechaLimite, acuerdos: informesPrimerContacto.acuerdos }).from(informesPrimerContacto).where(eq(informesPrimerContacto.propuestaId, propuestaId)),
    db.select({ estado: informesVisita.estado, completadoEn: informesVisita.completadoEn }).from(informesVisita).where(eq(informesVisita.propuestaId, propuestaId)),
    db.select({ id: informesMensuales.id, numero: informesMensuales.numero, estado: informesMensuales.estado, enviadoEn: informesMensuales.enviadoEn, revisadoEn: informesMensuales.revisadoEn, fechaLimite: informesMensuales.fechaLimite }).from(informesMensuales).where(eq(informesMensuales.propuestaId, propuestaId)).orderBy(asc(informesMensuales.numero)),
    db.select({ periodo: informesPlan.periodo, estado: informesPlan.estado, enviadoEn: informesPlan.enviadoEn, revisadoEn: informesPlan.revisadoEn }).from(informesPlan).where(eq(informesPlan.propuestaId, propuestaId)).orderBy(desc(informesPlan.enviadoEn)),
    db.select({ estado: informesFinalesFicha.estado, entregadoEn: informesFinalesFicha.entregadoEn, aprobadoEn: informesFinalesFicha.aprobadoEn, comentarioFinal: informesFinalesFicha.comentarioFinal, presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId)),
    pasantia ? Promise.resolve(null) : fichaDePropuesta(propuestaId).catch(() => null),
  ]);
  // Fecha de aprobación: la de la propuesta o, en las anteriores que no la guardaron, la del historial
  const [aprobacionHist] = prop.fechaAprobacion
    ? []
    : await db.select({ fecha: historialEstados.creadoEn }).from(historialEstados).where(and(eq(historialEstados.propuestaId, propuestaId), eq(historialEstados.a, "aprobada"))).orderBy(desc(historialEstados.creadoEn)).limit(1);
  const aprobada = !!prop.fechaAprobacion || ["aprobada", "primer_contacto_completado", "en_ejecucion", "finalizada"].includes(prop.estado);
  const fechaAprobacion = iso(prop.fechaAprobacion) ?? iso(aprobacionHist?.fecha);

  const archivo = (tipo: string, nombre?: string): DocumentoProceso => {
    const d = docs.find((x) => x.tipo === tipo);
    const n = nombre ?? ARCHIVOS_PROCESO[tipo];
    return d
      ? { clave: tipo, nombre: n, estado: "Subido", tono: "hecho", fecha: iso(d.subidoEn), queFecha: "Subido", abrir: `/api/coordinador/documento/${propuestaId}/${tipo}` }
      : pendiente(tipo, n, null, hoy);
  };

  // Propuesta
  const enviada = !["redactando", "pend_empresa_nueva", "pend_revision_datos", "empresa_aprobada", "empresa_rechazada", "datos_aprobados", "datos_rechazados"].includes(prop.estado);
  const grupoPropuesta: GrupoDocumentos = {
    clave: "propuesta",
    nombre: "Propuesta",
    documentos: [
      {
        clave: "hoja_oficial",
        nombre: "Documento de la propuesta (hoja oficial)",
        estado: aprobada ? "Aprobada" : enviada ? "Enviada" : "En redacción",
        tono: aprobada ? "hecho" : enviada ? "accion" : "espera",
        fecha: aprobada ? fechaAprobacion : iso(prop.enviadaEn),
        queFecha: aprobada ? "Aprobada" : "Enviada",
        abrir: `/coordinador/propuestas/${propuestaId}/imprimir`,
      },
      carta?.hay
        ? { clave: "carta", nombre: ARCHIVOS_PROCESO.carta, estado: "Subida", tono: "hecho", fecha: carta.fechaEmision, queFecha: "Emitida", abrir: `/api/coordinador/documento/${propuestaId}/carta` }
        : pendiente("carta", ARCHIVOS_PROCESO.carta, null, hoy),
      archivo("propuesta_aceptada"),
      archivo("dictamen_propuesta"),
    ],
  };

  // Plan de trabajo
  const conProtocolo = !!ficha?.definicion.etapas.some(esEtapaProtocolo);
  const docPlan: DocumentoProceso = pasantia
    ? {
        clave: "plan",
        nombre: "Plan de trabajo (cronograma)",
        estado: aprobada ? "Aprobado con la propuesta" : "Con la propuesta",
        tono: aprobada ? "hecho" : "espera",
        fecha: aprobada ? fechaAprobacion : null,
        queFecha: "Aprobado",
        abrir: `/coordinador/propuestas/${propuestaId}/imprimir?ganttOnly=true`,
      }
    : plan
      ? {
          clave: "plan",
          nombre: conProtocolo ? "Protocolo y plan de trabajo" : "Plan de trabajo",
          estado: `${(ESTADO_INFORME[plan.estado] ?? { estado: plan.estado }).estado}${plan.version > 1 ? ` · versión ${plan.version}` : ""}`,
          tono: (ESTADO_INFORME[plan.estado] ?? { tono: "espera" as Tono }).tono,
          fecha: plan.estado === "aprobado" ? iso(plan.revisadoEn) : iso(plan.enviadoEn),
          queFecha: plan.estado === "aprobado" ? "Aprobado" : plan.enviadoEn ? "Enviado" : undefined,
          // Con protocolo, su documento; sin él, el plan es el cronograma de la pestaña «Cronograma y plan» (SC5)
          abrir: conProtocolo ? `/coordinador/propuestas/${propuestaId}/plan` : null,
          descargar: conProtocolo ? `/api/protocolo/${propuestaId}/word` : null,
          nota: conProtocolo ? undefined : "Se ve en la pestaña «Cronograma y plan».",
        }
      : pendiente("plan", "Plan de trabajo", null, hoy);
  const grupoPlan: GrupoDocumentos = {
    clave: "plan",
    nombre: "Plan de trabajo",
    // 6-dic-2026: el plan firmado va en las tres modalidades.
    documentos: [docPlan, archivo("plan_trabajo_firmado"), archivo("dictamen_plan_trabajo")],
  };

  // Ejecución y cierre
  const ejecucion: DocumentoProceso[] = [];
  const cierre: DocumentoProceso[] = [];
  // VP4 (specs/VER_PROGRESO_ASESOR.md): el primer contacto va en las tres modalidades, igual que en pasantía.
  ejecucion.push(
    contacto?.estado === "enviado"
      ? { clave: "primer_contacto", nombre: "Informe de primer contacto", estado: "Enviado", tono: "hecho", fecha: iso(contacto.enviadoEn), queFecha: "Enviado", abrir: null, nota: "Se lee en la pestaña «Primer contacto»." }
      : contacto?.estado === "borrador"
        ? { ...pendiente("primer_contacto", "Informe de primer contacto", iso(contacto.fechaLimite)?.slice(0, 10), hoy), estado: "En borrador" }
        : prop.supervisorId
          ? pendiente("primer_contacto", "Informe de primer contacto", contacto ? iso(contacto.fechaLimite)?.slice(0, 10) : null, hoy)
          : { clave: "primer_contacto", nombre: "Informe de primer contacto", estado: "No aplica", tono: "espera", fecha: null, abrir: null, nota: "Trabaja sin supervisor empresarial." },
  );
  // PC4 (specs/PRIMER_CONTACTO_AJUSTES.md): las fechas que el asesor acordó con el supervisor (visita y carta).
  if (contacto?.estado === "enviado" && contacto.acuerdos) {
    for (const f of fechasAcordadas(leerAcuerdos(contacto.acuerdos))) {
      const e = estadoFechaAcordada(f, hoy);
      ejecucion.push({
        clave: `fecha_acordada_${f.clave}`,
        nombre: `Fecha acordada: ${f.nombre.charAt(0).toLowerCase()}${f.nombre.slice(1)}`,
        estado: f.hechaEn ? `Hecha el ${fechaCortaSV(f.hechaEn)}` : e.estado,
        tono: e.tono,
        fecha: f.fecha,
        queFecha: "Acordada para",
        abrir: null,
        nota: f.decision || undefined,
      });
    }
  }
  if (pasantia) {
    // Informes mensuales: los que existen y los que faltan según sus etapas (el último es el informe final)
    const { numeros, final: totalFinal } = informesPasantia(etapas, mensuales.map((m) => m.numero));
    for (const n of numeros) {
      const fila = mensuales.find((m) => m.numero === n);
      const esFinal = n === totalFinal;
      const nombre = esFinal ? "Informe final" : `Informe mensual #${n}`;
      const lim = limite(esFinal ? "Informe final" : `Informe #${n}`) ?? fila?.fechaLimite ?? null;
      const doc: DocumentoProceso =
        fila && fila.estado !== "redactando"
          ? {
              clave: `informe:${n}`,
              nombre,
              ...ESTADO_INFORME[fila.estado],
              fecha: fila.estado === "aprobado" ? iso(fila.revisadoEn) : iso(fila.enviadoEn),
              queFecha: fila.estado === "aprobado" ? "Aprobado" : "Enviado",
              abrir: `/informes/${fila.id}/imprimir`,
              descargar: `/api/informes/${fila.id}/word`,
            }
          : { ...pendiente(`informe:${n}`, nombre, lim, hoy), ...(fila ? { estado: lim && lim < hoy ? "Vencido · en redacción" : "En redacción" } : {}) };
      (esFinal ? cierre : ejecucion).push(doc);
    }
    ejecucion.push(
      visita?.estado === "completado"
        ? { clave: "visita", nombre: "Informe de visita del asesor", estado: "Completado", tono: "hecho", fecha: iso(visita.completadoEn), queFecha: "Completado", abrir: `/informes/visita/${propuestaId}` }
        : { ...pendiente("visita", "Informe de visita del asesor", limite("Visita del asesor"), hoy), ...(visita ? { estado: "En borrador" } : {}) },
    );
  } else {
    // Informes de período (uno por período del plan) y, si la ficha lo pide, el informe final por capítulos
    const periodos = new Set<number>(delPlan.map((x) => x.periodo));
    for (const e of etapas) {
      const m = /^Informe del período (\d+)$/.exec(e.nombre);
      if (m) periodos.add(Number(m[1]));
    }
    for (const n of [...periodos].sort((a, b) => a - b)) {
      const filas = delPlan.filter((x) => x.periodo === n);
      const ultimo = filas[0];
      const aprobado = filas.find((x) => x.estado === "aprobado");
      const vigente = aprobado ?? ultimo;
      ejecucion.push(
        vigente
          ? {
              clave: `periodo:${n}`,
              nombre: `Informe del período ${n}`,
              ...ESTADO_INFORME[vigente.estado],
              fecha: vigente.estado === "aprobado" ? iso(vigente.revisadoEn) : iso(vigente.enviadoEn),
              queFecha: vigente.estado === "aprobado" ? "Aprobado" : "Enviado",
              abrir: `/coordinador/propuestas/${propuestaId}/informe-periodo?periodo=${n}`,
            }
          : pendiente(`periodo:${n}`, `Informe del período ${n}`, limite(`Informe del período ${n}`), hoy),
      );
    }
    if (ficha?.definicion.etapas.some(esEtapaInformeFinal)) {
      const listo = final && final.estado !== "redactando";
      cierre.push(
        listo
          ? {
              clave: "informe_final",
              nombre: "Informe final",
              ...ESTADO_INFORME[final.estado],
              fecha: final.estado === "aprobado" ? iso(final.aprobadoEn) : iso(final.entregadoEn),
              queFecha: final.estado === "aprobado" ? "Aprobado" : "Entregado",
              abrir: `/coordinador/propuestas/${propuestaId}/informe-final`,
              descargar: `/api/informe-final/${propuestaId}/word`,
            }
          : { ...pendiente("informe_final", "Informe final", limite("Informe final"), hoy), ...(final ? { estado: "En redacción" } : {}) },
      );
      cierre.push(
        final?.estado === "aprobado" && final.comentarioFinal
          ? { clave: "dictamen_final", nombre: "Dictamen del informe final", estado: "Emitido", tono: "hecho", fecha: iso(final.aprobadoEn), queFecha: "Emitido", abrir: null, texto: final.comentarioFinal }
          : pendiente("dictamen_final", "Dictamen del informe final", null, hoy, "Lo escribe el asesor al aprobar el informe final."),
      );
      // CF3 (specs/CIERRE_PROCESO.md): agenda de presentaciones y dictamen de finalización, con el informe aprobado.
      if (final?.estado === "aprobado") {
        const pres = leerPresentaciones(final.presentaciones);
        const cita = (clave: string, nombre: string, c: typeof pres.revision, quien: string): DocumentoProceso => c
          ? { clave, nombre, estado: clave === "presentacion_revision" ? "Aprobada" : "Programada", tono: "hecho", fecha: c.fijadaEn, queFecha: clave === "presentacion_revision" ? "Aprobada" : "Fijada", abrir: null, texto: `${textoCita(c)}.` }
          : pendiente(clave, nombre, null, hoy, quien);
        cierre.push(cita("presentacion_revision", "Presentación de revisión", pres.revision, "La programa el Decano y se aprueba con las evidencias del asesor."));
        cierre.push(pres.dictamen
          ? { clave: "dictamen_finalizacion", nombre: "Dictamen aprobado de finalización", estado: "Subido", tono: "hecho", fecha: pres.dictamen.subidoEn, queFecha: "Subido", abrir: `/api/informe-final/${propuestaId}/dictamen` }
          : pendiente("dictamen_finalizacion", "Dictamen aprobado de finalización", null, hoy, "Lo sube firmado el asesor."));
        cierre.push(cita("presentacion_publica", "Presentación pública", pres.publica, "La programa el asesor."));
        // CF4: el registro de la presentación pública, en los anexos del informe final
        const reg = leerRegistro(pres.registro);
        if (pres.publica) {
          cierre.push(reg?.enviadoEn
            ? { clave: "registro_publica", nombre: "Registro de la presentación pública", estado: "Enviado", tono: "accion", fecha: reg.enviadoEn, queFecha: "Enviado", abrir: `/coordinador/propuestas/${propuestaId}/informe-final` }
            : pendiente("registro_publica", "Registro de la presentación pública", null, hoy, "Lo llena el equipo después de presentar; va en los anexos del informe final."));
        }
      }
    }
  }

  // CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): revisión institucional del informe final de pasantía y dictamen final.
  let dictamenPasantia: { id: number; subidoEn: string } | null = null;
  if (pasantia) {
    const [r] = await db.select().from(revisionesPasantia).where(eq(revisionesPasantia.propuestaId, propuestaId)).orderBy(desc(revisionesPasantia.intento)).limit(1);
    if (r) {
      const estado = r.estado === "aprobada" ? "Aprobada" : r.estado === "rechazada" ? "Rechazada" : "En revisión";
      cierre.push({
        clave: "revision_institucional", nombre: `Revisión institucional (versión ${r.intento})`, estado,
        tono: r.estado === "aprobada" ? "hecho" : r.estado === "rechazada" ? "atencion" : "espera",
        fecha: (r.resueltaEn ?? r.solicitadaEn).toISOString(), queFecha: r.resueltaEn ? "Resuelta" : "Llegó", abrir: null,
        ...(r.justificacion ? { texto: r.justificacion } : {}),
      });
      const d = leerDictamenPasantia(r.dictamen);
      if (d) dictamenPasantia = { id: r.id, subidoEn: d.subidoEn };
    }
  }

  // CF5 (specs/CIERRE_PROCESO.md): la autorización de impresión y el dictamen final, cuando el proceso finalizó.
  if (dictamenPasantia) {
    cierre.push({
      clave: "autorizacion_impresion", nombre: "Dictamen final (finalización académica)",
      estado: "Cargado", tono: "hecho", fecha: dictamenPasantia.subidoEn, queFecha: "Cargado", abrir: `/api/revision-pasantia/${dictamenPasantia.id}/dictamen`,
    });
  } else if (prop.impresionAutorizadaEn) {
    cierre.push({
      clave: "autorizacion_impresion", nombre: pasantia ? "Dictamen final y autorización de impresión" : "Autorización de impresión",
      estado: "Proceso finalizado", tono: "hecho", fecha: iso(prop.impresionAutorizadaEn), queFecha: "Autorizada", abrir: null,
      ...(prop.impresionDictamen ? { texto: prop.impresionDictamen } : {}),
    });
  }
  // CR6 (specs/CIERRE_DECANO_ASISTENCIA.md): entrega del expediente físico a Asistencia Académica (cierre administrativo).
  if (prop.impresionAutorizadaEn) {
    const [e] = await db.select().from(entregasExpediente).where(eq(entregasExpediente.propuestaId, propuestaId));
    cierre.push(e
      ? { clave: "entrega_expediente", nombre: "Entrega del expediente físico", estado: "Finalizado exitosamente", tono: "hecho", fecha: e.recibidoEn.toISOString(), queFecha: "Recibido", abrir: null, texto: `Constancia ${e.numeroConstancia}. Entregó: ${e.entregadoPor}.` }
      : pendiente("entrega_expediente", "Entrega del expediente físico", null, hoy, "El egresado lo entrega en Asistencia Académica."));
  }
  const grupos: GrupoDocumentos[] = [grupoPropuesta, grupoPlan, { clave: "ejecucion", nombre: "Ejecución", documentos: ejecucion }];
  if (cierre.length) grupos.push({ clave: "cierre", nombre: "Informe final", documentos: cierre });
  return grupos;
}

// ───────────── Histórico ─────────────

export interface EntradaHistorico {
  id: string;
  /** ISO. */
  fecha: string;
  tipo: TipoHistorico;
  /** Etiqueta corta del tipo de evento («Cambio de estado», «Registro aprobado»…). */
  etiqueta: string;
  titulo: string;
  detalle: string | null;
  quien: string | null;
  rol: string | null;
}

/**
 * SC4: una sola línea de tiempo, de lo más reciente a lo más antiguo, con el historial de estados, la bitácora (sin
 * los eventos de recordatorio, que salen de su propia tabla con el mensaje completo) y los recordatorios adicionales.
 */
/**
 * Lo que el egresado no ve en su historial (specs/HISTORIAL_EGRESADO.md): los comentarios del asesor para el decanato,
 * las notas de seguimiento del asesor y los avances del informe de visita sin completar. Tampoco los recordatorios que la
 * coordinación manda al asesor.
 */
export const BITACORA_SOLO_PERSONAL = ["comentarios_asesor", "nota_seguimiento", "visita_actualizada"];

export async function historicoDelProceso(propuestaId: number, opciones: { paraEgresado?: boolean } = {}): Promise<EntradaHistorico[]> {
  const paraEgresado = !!opciones.paraEgresado;
  const [estados, eventos, recordatorios] = await Promise.all([
    db
      .select({ id: historialEstados.id, de: historialEstados.de, a: historialEstados.a, fecha: historialEstados.creadoEn, nombre: usuarios.nombreCompleto, rol: usuarios.rol })
      .from(historialEstados)
      .leftJoin(usuarios, eq(usuarios.id, historialEstados.usuarioId))
      .where(eq(historialEstados.propuestaId, propuestaId)),
    db
      .select({ id: bitacoraEventos.id, tipo: bitacoraEventos.tipo, rol: bitacoraEventos.actorRol, descripcion: bitacoraEventos.descripcion, detalle: bitacoraEventos.detalle, fecha: bitacoraEventos.creadoEn, nombre: usuarios.nombreCompleto })
      .from(bitacoraEventos)
      .leftJoin(usuarios, eq(usuarios.id, bitacoraEventos.actorId))
      .where(and(eq(bitacoraEventos.propuestaId, propuestaId), ne(bitacoraEventos.tipo, "recordatorio"))),
    recordatoriosPorPropuesta([propuestaId]).then((m) => m.get(propuestaId) ?? []),
  ]);

  const lista: EntradaHistorico[] = [];
  for (const h of estados) {
    const linea = describirHistorial(h.de, h.a);
    const extra = (h.a ?? "").split(":").slice(1).join(":").trim();
    lista.push({
      id: `estado:${h.id}`,
      fecha: (h.fecha ?? new Date(0)).toISOString(),
      tipo: "estado",
      etiqueta: linea.tipo === "cambio" ? "Cambio de estado" : "Evento",
      titulo: linea.tipo === "cambio" ? `${linea.de} → ${linea.a}` : linea.texto,
      detalle: extra || null,
      quien: h.nombre ?? "Sistema",
      rol: h.rol ? ACTORES[h.rol] ?? h.rol : "Sistema",
    });
  }
  for (const e of eventos) {
    if (paraEgresado && BITACORA_SOLO_PERSONAL.includes(e.tipo)) continue;
    lista.push({
      id: `bitacora:${e.id}`,
      fecha: e.fecha.toISOString(),
      tipo: "bitacora",
      etiqueta: TIPOS_EVENTO[e.tipo as keyof typeof TIPOS_EVENTO] ?? e.tipo,
      titulo: e.descripcion,
      detalle: e.detalle,
      quien: e.nombre ?? (e.rol === "sistema" ? "Sistema" : null),
      rol: ACTORES[e.rol] ?? e.rol,
    });
  }
  for (const r of recordatorios) {
    if (paraEgresado && r.destinatario === "asesor") continue;
    lista.push({
      id: `recordatorio:${r.id}`,
      fecha: r.fecha,
      tipo: "recordatorio",
      etiqueta: "Recordatorio adicional",
      titulo: paraEgresado
        ? `Recordatorio de la coordinación${r.motivo ? `: ${r.motivo}` : ""}`
        : `Recordatorio ${r.destinatario === "asesor" ? "al asesor" : "al egresado o equipo"}${r.motivo ? `: ${r.motivo}` : ""}`,
      detalle: r.mensaje,
      quien: r.remitente,
      rol: r.rolRemitente === "coordinador" ? "Coordinación" : r.rolRemitente === "admin" ? "Administración" : r.rolRemitente,
    });
  }
  return lista.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// ───────────── Primer contacto (VA3, specs/VER_PROCESO_COORDINADOR_AJUSTES.md) ─────────────

/** Fecha acordada con el supervisor (visita o carta), con su estado a hoy. */
export interface FechaAcordadaProceso {
  clave: string;
  nombre: string;
  fecha: string;
  decision: string;
  estado: string;
  tono: Tono;
}

/** Datos del informe enviado, con la forma que usa el componente del asesor. */
export interface PrimerContactoEnviado {
  tipo: "enviado";
  /* eslint-disable @typescript-eslint/no-explicit-any -- filas de la base, como las pasa la página del asesor */
  informe: any;
  propuesta: { id: number; tipo: string; titulo: string | null };
  egresado: { nombreCompleto: string } | null;
  supervisor: any;
  empresa: any;
  carrera: { nombre: string } | null;
  actividades: any[];
  evidencias: any[];
  /* eslint-enable @typescript-eslint/no-explicit-any */
  fechas: FechaAcordadaProceso[];
}

export type PrimerContactoProceso =
  | PrimerContactoEnviado
  | { tipo: "no_aplica"; motivo: string }
  | { tipo: "sin_enviar"; borrador: boolean; fechaLimite: string | null };

/**
 * VA3: el informe de primer contacto para la coordinación. Solo lee: nunca crea el informe ni su plazo (eso lo hace la
 * página del asesor). Respuesta 2 del 13-dic-2026: se muestra cuando el asesor ya lo envió; antes, solo un mensaje.
 * Un informe anulado se muestra igual que uno enviado, con su etiqueta.
 */
export async function primerContactoDelProceso(propuestaId: number): Promise<PrimerContactoProceso> {
  const [[prop], [informe]] = await Promise.all([
    db.select().from(propuestas).where(eq(propuestas.id, propuestaId)),
    db.select().from(informesPrimerContacto).where(eq(informesPrimerContacto.propuestaId, propuestaId)),
  ]);
  if (!prop) return { tipo: "no_aplica", motivo: "No se encontró la propuesta." };
  if (!informe || informe.estado === "borrador") {
    // Igual que la fila del Expediente: sin informe y sin supervisor, no aplica.
    if (!informe && !prop.supervisorId) {
      const validado = await trabajaSinSupervisor(propuestaId);
      return { tipo: "no_aplica", motivo: `Trabaja sin supervisor empresarial${validado ? ", validado por la administración" : ""}. El informe de primer contacto se hace con el supervisor.` };
    }
    return { tipo: "sin_enviar", borrador: !!informe, fechaLimite: iso(informe?.fechaLimite)?.slice(0, 10) ?? null };
  }
  const pasantia = prop.tipo === "pasantia";
  const [[egresado], [supervisor], [empresa], acts, evidencias] = await Promise.all([
    db.select({ nombreCompleto: usuarios.nombreCompleto, carreraId: usuarios.carreraId }).from(usuarios).where(eq(usuarios.id, prop.egresadoId)),
    db.select().from(supervisores).where(eq(supervisores.id, informe.supervisorId)),
    prop.empresaId ? db.select().from(empresas).where(eq(empresas.id, prop.empresaId)) : Promise.resolve([]),
    pasantia ? db.select().from(actividades).where(eq(actividades.propuestaId, propuestaId)).orderBy(actividades.periodo, actividades.semana, actividades.numero) : Promise.resolve([]),
    db.select().from(evidenciasInformePrimerContacto).where(eq(evidenciasInformePrimerContacto.informeId, informe.id)).orderBy(evidenciasInformePrimerContacto.id),
  ]);
  const [carrera] = egresado?.carreraId ? await db.select({ nombre: carreras.nombre }).from(carreras).where(eq(carreras.id, egresado.carreraId)) : [];
  const hoy = hoyISOElSalvador();
  const fechas = informe.estado === "enviado" && informe.acuerdos
    ? fechasAcordadas(leerAcuerdos(informe.acuerdos)).map((f) => {
        const e = estadoFechaAcordada(f, hoy);
        return { clave: f.clave, nombre: f.nombre, fecha: f.fecha, decision: f.decision, estado: f.hechaEn ? `Hecha el ${fechaCortaSV(f.hechaEn)}` : e.estado, tono: e.tono };
      })
    : [];
  return {
    tipo: "enviado",
    informe,
    propuesta: { id: prop.id, tipo: prop.tipo, titulo: prop.titulo },
    egresado: egresado ? { nombreCompleto: egresado.nombreCompleto } : null,
    supervisor: supervisor ?? null,
    empresa: empresa ?? null,
    carrera: carrera ?? null,
    actividades: acts,
    evidencias,
    fechas,
  };
}
