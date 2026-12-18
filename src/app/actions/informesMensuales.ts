"use server";

import { vistaDocumentosCierre } from "@/lib/documentosCierreServidor";
import { asegurarRevisionPasantia } from "@/lib/revisionPasantiaServidor";
import { NOMBRE_DOCUMENTO_CIERRE, sinVerificarCierre } from "@/lib/documentosCierre";
import { fechaEntregaInforme as entregaConMargen } from "@/lib/entregaInforme";
import { trabajoHabilitadoInformeMensual } from "@/lib/reglasCohorteServidor";
import { contarPalabras } from "@/lib/reglasRegistroActividad";
import { db } from "@/lib/db";
import {
  informesMensuales,
  propuestas,
  periodos,
  usuarios,
  supervisores,
  empresas,
  notificaciones,
  solicitudesCambioActividad,
  informesVisita,
} from "@/lib/schema";
import { getSession } from "@/lib/session";
import { eq, asc, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  ensureRegistros,
  codigoActividad,
  validarContenidoRegistro,
  getPeriodosPropuesta,
  getActividadesPospuestas,
  conImagenesAdicionales,
  ESTADOS_REGISTRADOS,
} from "@/lib/habilitacionActividades";
import { estimarPaginas } from "@/lib/metricaPaginas";
import { leerComentarios, validarComentariosCompletos } from "@/lib/comentariosAsesor";
import { registrarEvento } from "@/lib/bitacora";
import { palabrasDudosas } from "@/lib/ortografia";
import { leerComentariosSecciones } from "@/lib/comentariosRevision";

/** El informe del tercer período (alrededor de los 90 días) incluye la visita del asesor a la empresa. */
const NUMERO_INFORME_VISITA = 3;
import { hoyISOElSalvador, formatearFechaLarga, esInformeFinal, nombreInforme, sumarDiasISO } from "@/lib/periodosPasantia";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { fechasMaximasInformes } from "@/lib/fechasCohorte";
import { esCapituloExtra, leerApartadosExtra, problemasCapituloExtra } from "@/lib/fichas/documentoFinalPasantia";
import { leerCartaFinalizacion, validarAgradecimientos, leerIntroduccion, validarIntroduccion, introduccionCompleta } from "@/lib/informeFinal";
import { balanceDe, rubricaFinal, rubricaPeriodo, type PuntoRubrica } from "@/lib/revision/rubricaPasantia";

async function assertAccesoPropuesta(propuestaId: number) {
  const session = await getSession();
  if (!session || !session.userId) {
    return { ok: false as const, error: "No autenticado" };
  }

  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) {
    return { ok: false as const, error: "Propuesta no encontrada" };
  }

  const isOwner = session.rol === "egresado" && prop.egresadoId === session.userId;
  const isAsesor = session.rol === "asesor" && prop.asesorId === session.userId;
  const isAdmin = session.rol === "admin" || session.rol === "coordinador";

  if (!isOwner && !isAsesor && !isAdmin) {
    return { ok: false as const, error: "No tiene permisos sobre esta propuesta." };
  }

  return { ok: true as const, session, prop };
}

/**
 * Asegura que exista el "contenedor" de informe (numero 1-5) para cada período de 30 días de la pasantía.
 * fechaLimite guarda la fecha máxima de aprobación (F2: hacia atrás desde el fin técnico de la cohorte): al vencer, el período
 * se cierra. La fecha de entrega esperada es el último día de cada período (día 30, y día 150 para el quinto); ver fechaEntregaInforme.
 */
export async function ensureInformesMensuales(propuestaId: number) {
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) return { error: "Propuesta no encontrada" as const };

  if (prop.tipo !== "pasantia") {
    return { error: "Los informes de período están disponibles por ahora únicamente para propuestas de Pasantía." as const };
  }

  const [periodo] = await db.select().from(periodos).where(eq(periodos.id, prop.periodoId)).limit(1);
  if (!periodo) return { error: "Periodo académico no encontrado." as const };

  // Un informe por período de la ficha. F2 (FECHAS_CRITICAS_COHORTE.md): su fecha máxima se calcula hacia atrás desde
  // la finalización del período técnico de la cohorte, con los períodos y días de la ficha; el último es el final.
  const reglas = await reglasPasantiaDePropuesta(propuestaId);
  const deadlines = fechasMaximasInformes(periodo.maxAprobacionFinal, reglas).map((i) => i.limite);

  let existentes = await db
    .select()
    .from(informesMensuales)
    .where(eq(informesMensuales.propuestaId, propuestaId))
    .orderBy(asc(informesMensuales.numero));

  const existentesPorNumero = new Set(existentes.map((i) => i.numero));
  const faltantes = Array.from({ length: reglas.periodos }, (_, i) => i + 1).filter((n) => !existentesPorNumero.has(n));

  if (faltantes.length > 0) {
    await db.insert(informesMensuales).values(
      faltantes.map((n) => ({
        propuestaId,
        numero: n,
        fechaLimite: deadlines[n - 1],
        estado: "redactando",
      }))
    );
    existentes = await db
      .select()
      .from(informesMensuales)
      .where(eq(informesMensuales.propuestaId, propuestaId))
      .orderBy(asc(informesMensuales.numero));
  }

  return { prop, informes: existentes };
}

/**
 * Fecha de entrega esperada del informe: el último día de su período de 30 días (día 150 para el quinto). Desde esa fecha
 * corre el retraso. Sin fecha de inicio de la pasantía se usa el límite de la cohorte.
 */
async function fechaEntregaInforme(propuestaId: number, numero: number, fechaLimiteCohorte: string) {
  const periodo = (await getPeriodosPropuesta(propuestaId)).find((p) => p.num === numero);
  // 10-dic-2026: con margen después del cierre del período (lib/entregaInforme.ts).
  return periodo?.fin ? entregaConMargen(periodo.fin, fechaLimiteCohorte) : fechaLimiteCohorte;
}

export async function getInformesMensuales(propuestaId: number) {
  try {
    const access = await assertAccesoPropuesta(propuestaId);
    if (!access.ok) return { success: false, error: access.error };

    const result = await ensureInformesMensuales(propuestaId);
    if ("error" in result) return { success: false, error: result.error };
    const { prop, informes } = result;

    const [egresado] = await db.select().from(usuarios).where(eq(usuarios.id, prop.egresadoId)).limit(1);
    const asesor = prop.asesorId
      ? (await db.select().from(usuarios).where(eq(usuarios.id, prop.asesorId)).limit(1))[0] || null
      : null;
    const empresa = prop.empresaId
      ? (await db.select().from(empresas).where(eq(empresas.id, prop.empresaId)).limit(1))[0] || null
      : null;
    const supervisor = prop.supervisorId
      ? (await db.select().from(supervisores).where(eq(supervisores.id, prop.supervisorId)).limit(1))[0] || null
      : null;

    return { success: true, propuesta: prop, egresado, asesor, empresa, supervisor, informes };
  } catch (err: any) {
    console.error("Error en getInformesMensuales:", err);
    return { success: false, error: err.message || "Error al obtener los informes de período" };
  }
}

export async function getInformesMensualesAsesor(propuestaId: number) {
  try {
    const session = await getSession();
    if (!session || !session.userId || session.rol !== "asesor") {
      return { success: false, error: "No autorizado" };
    }

    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
    if (!prop || prop.asesorId !== session.userId) {
      return { success: false, error: "No tiene permisos sobre esta propuesta." };
    }

    const result = await ensureInformesMensuales(propuestaId);
    if ("error" in result) return { success: false, error: result.error };

    const [egresado] = await db.select().from(usuarios).where(eq(usuarios.id, prop.egresadoId)).limit(1);

    return { success: true, propuesta: prop, egresado, informes: result.informes };
  } catch (err: any) {
    console.error("Error en getInformesMensualesAsesor:", err);
    return { success: false, error: err.message || "Error al obtener los informes de período" };
  }
}

/**
 * Fase 4 — Notificación 3 días antes del cierre + detección de cierre del periodo de 30 días.
 * Se invoca de forma perezosa cada vez que el egresado abre su pantalla de seguimiento
 * (el proyecto no cuenta con un scheduler/cron; esta verificación cumple el mismo propósito
 * observable ya que el egresado necesariamente visita la pantalla para trabajar).
 */
export async function verificarCierrePeriodo(
  propuestaId: number,
  mesActual: number,
  actividadesPendientesMes: number,
  porcentajeAvanceGeneral?: number
) {
  try {
    const session = await getSession();
    if (!session || !session.userId || session.rol !== "egresado") {
      return { success: false, error: "No autorizado" };
    }

    const result = await ensureInformesMensuales(propuestaId);
    if ("error" in result) return { success: false, error: result.error };
    const { prop, informes } = result;

    const informeMes = informes.find((i) => i.numero === mesActual);
    if (!informeMes) return { success: false, error: "Informe del período no encontrado." };

    const hoy = new Date();
    const fechaLimite = new Date(`${informeMes.fechaLimite}T23:59:59`);
    const fechaEntrega = await fechaEntregaInforme(propuestaId, mesActual, informeMes.fechaLimite);
    const diasRestantes = Math.round((Date.parse(fechaEntrega) - Date.parse(hoyISOElSalvador())) / (1000 * 60 * 60 * 24));
    const informePresentado = informeMes.estado === "enviado" || informeMes.estado === "aprobado";

    // Aviso 3 días antes de la fecha de entrega (día 30 del período), una sola vez por informe
    if (diasRestantes <= 3 && diasRestantes >= 0 && !informeMes.alertaCierreEnviada && !informePresentado) {
      const pendientesTexto =
        actividadesPendientesMes > 0
          ? `Tiene ${actividadesPendientesMes} actividad${actividadesPendientesMes > 1 ? "es" : ""} pendiente${actividadesPendientesMes > 1 ? "s" : ""} de registrar/enviar.`
          : "No tiene actividades pendientes por registrar.";

      await db.insert(notificaciones).values({
        usuarioId: prop.egresadoId,
        tipo: "cierre_periodo_proximo",
        mensaje: `Faltan ${diasRestantes} día(s) para la fecha de entrega del informe del Período ${mesActual} de su pasantía (${formatearFechaLarga(fechaEntrega)}). ${pendientesTexto}`,
      });

      await db
        .update(informesMensuales)
        .set({ alertaCierreEnviada: true })
        .where(eq(informesMensuales.id, informeMes.id));

      await registrarEvento({
        propuestaId,
        actorRol: "sistema",
        tipo: "alerta_cierre",
        descripcion: `Se notificó al egresado que faltan ${diasRestantes} día(s) para la fecha de entrega del Informe #${mesActual}. ${pendientesTexto}`,
        referencia: `informe:${informeMes.id}`,
      });
    }

    // Cierre del periodo al vencer el límite de la cohorte: el informe se considera cerrado con lo que haya registrado hasta
    // la fecha, aunque existan actividades incompletas. La entrega formal al asesor sigue dependiendo de la
    // revisión (Fase 2) y de la generación del documento (Fase 5).
    let cerrado = informeMes.cerrado;
    if (hoy.getTime() > fechaLimite.getTime() && !informeMes.cerrado) {
      await db
        .update(informesMensuales)
        .set({ cerrado: true, cerradoEn: new Date() })
        .where(eq(informesMensuales.id, informeMes.id));
      cerrado = true;

      await registrarEvento({
        propuestaId,
        actorRol: "sistema",
        tipo: "periodo_cerrado",
        descripcion: `Venció el límite de la cohorte del Informe #${mesActual} (${formatearFechaLarga(informeMes.fechaLimite)}) con ${actividadesPendientesMes} actividad(es) sin completar.`,
        referencia: `informe:${informeMes.id}`,
      });

      if (prop.asesorId) {
        await db.insert(notificaciones).values({
          usuarioId: prop.asesorId,
          tipo: "periodo_cerrado",
          mensaje: `El Período ${mesActual} de la propuesta #${prop.id} cerró con la información registrada hasta la fecha límite.`,
        });
      }

      // Fase 6 — el coordinador también recibe el estado de llenado y porcentaje de avance al cierre.
      if (prop.coordinadorId) {
        const avanceTexto =
          porcentajeAvanceGeneral !== undefined ? ` El avance general del estudiante es de ${porcentajeAvanceGeneral}%.` : "";
        await db.insert(notificaciones).values({
          usuarioId: prop.coordinadorId,
          tipo: "periodo_cerrado_coordinador",
          mensaje: `El Período ${mesActual} de la propuesta #${prop.id} cerró con ${actividadesPendientesMes} actividad(es) sin completar.${avanceTexto}`,
        });
      }
    }

    return {
      success: true,
      diasRestantes,
      fechaEntrega,
      cerrado,
      fechaLimite: informeMes.fechaLimite,
      estadoInforme: informeMes.estado,
    };
  } catch (err: any) {
    console.error("Error en verificarCierrePeriodo:", err);
    return { success: false, error: err.message || "Error al verificar el cierre del periodo" };
  }
}

// ─────────────────────────── Envío y revisión del informe mensual ───────────────────────────

type InformeMensual = typeof informesMensuales.$inferSelect;
type Propuesta = typeof propuestas.$inferSelect;

export interface RequisitoInforme {
  id: string;
  titulo: string;
  cumplido: boolean;
  detalles: string[];
}

const ETIQUETA_ESTADO_ACTIVIDAD: Record<string, string> = {
  pendiente: "sin registrar",
  guardado: "guardada como borrador; falta enviarla",
  enviado: "enviada; falta que su asesor designado apruebe el subperíodo",
  observado: "tiene observaciones del asesor pendientes de corregir",
};

/**
 * La aprobación es acumulativa: si el asesor aprobó todas las semanas del período, el informe mensual ya está validado.
 * Por eso el informe solo se envía y se aprueba con todas las actividades del período aprobadas.
 */
async function actividadesSinAprobar(propuestaId: number, numero: number) {
  const { actividades: acts, registros } = await ensureRegistros(propuestaId);
  const estadoPorActividad = new Map(registros.map((r) => [r.actividadId, r.estado]));
  return acts
    .filter((a) => a.periodo === numero && estadoPorActividad.get(a.id) !== "aprobado")
    .map((a) => codigoActividad(a));
}

/** Evalúa en servidor si el informe mensual cumple todas las condiciones para enviarse. */
async function evaluarRequisitosInforme(informe: InformeMensual, prop: Propuesta) {
  const requisitos: RequisitoInforme[] = [];
  // El informe puede enviarse antes de que termine el período, en cuanto el asesor apruebe todas sus semanas;
  // la fecha de entrega esperada es el último día del período (día 30).
  const periodosProp = await getPeriodosPropuesta(prop.id);
  const periodo = periodosProp.find((p) => p.num === informe.numero) || null;
  const reglas = await reglasPasantiaDePropuesta(prop.id);

  // 1. Datos generales de la portada
  const faltantesPortada: string[] = [];
  if (!prop.asesorId) faltantesPortada.push("No hay asesor designado.");
  if (!prop.empresaId) faltantesPortada.push("No hay empresa registrada en la propuesta.");
  if (!prop.supervisorId) {
    const { trabajaSinSupervisor } = await import("@/lib/constanciaSinSupervisorServidor");
    if (!(await trabajaSinSupervisor(prop.id))) faltantesPortada.push("No hay supervisor empresarial registrado en la propuesta.");
  }
  requisitos.push({
    id: "portada",
    titulo: "Datos generales de la portada",
    cumplido: faltantesPortada.length === 0,
    detalles: faltantesPortada,
  });

  // 2. Actividades del mes aprobadas por el asesor (todas sus semanas)
  const { actividades: acts, registros } = await ensureRegistros(prop.id);
  const actsMes = acts.filter((a) => a.periodo === informe.numero);
  const registroPorActividad = new Map(registros.map((r) => [r.actividadId, r]));

  const pospuestas = await getActividadesPospuestas(prop.id);
  const pendientesActividad: string[] = [];
  const problemasContenido: string[] = [];
  if (actsMes.length === 0) {
    pendientesActividad.push(`El Período ${informe.numero} no tiene actividades en el cronograma.`);
  }
  for (const a of actsMes) {
    const r = registroPorActividad.get(a.id);
    const estado = r?.estado ?? "pendiente";
    const nombre = `${codigoActividad(a)} — ${a.titulo || a.descripcion}`;
    if (ETIQUETA_ESTADO_ACTIVIDAD[estado]) {
      pendientesActividad.push(
        pospuestas.has(a.id)
          ? `${nombre}: actividad pospuesta; debe completarla o solicitar su eliminación para enviar el informe.`
          : `${nombre}: ${ETIQUETA_ESTADO_ACTIVIDAD[estado]}.`
      );
    }
    // El contenido se valida en toda actividad ya enviada a revisión (enviada o aprobada).
    if (r && (estado === "enviado" || estado === "aprobado")) {
      for (const problema of validarContenidoRegistro(r, reglas)) {
        problemasContenido.push(`${codigoActividad(a)}: ${problema}`);
      }
    }
  }
  requisitos.push({
    id: "actividades",
    titulo: "Actividades del período aprobadas por su asesor designado",
    cumplido: pendientesActividad.length === 0,
    detalles: pendientesActividad,
  });
  requisitos.push({
    id: "contenido",
    titulo: "Contenido obligatorio de cada actividad (marco teórico con cita APA 7, descripción de 200 a 300 palabras, pie de imagen y conclusión técnica de 40 a 60 palabras)",
    cumplido: problemasContenido.length === 0,
    detalles: problemasContenido,
  });

  // 3. Sin cambios pendientes en el cronograma del mes
  const actIdsMes = new Set(actsMes.map((a) => a.id));
  const solicitudesPendientes = await db
    .select()
    .from(solicitudesCambioActividad)
    .where(and(eq(solicitudesCambioActividad.propuestaId, prop.id), eq(solicitudesCambioActividad.estado, "pendiente")));
  const cambiosDelMes = solicitudesPendientes.filter(
    (s) =>
      (s.actividadId && actIdsMes.has(s.actividadId)) ||
      (s.actividadIntercambioId && actIdsMes.has(s.actividadIntercambioId)) ||
      s.periodoDestino === informe.numero
  );
  requisitos.push({
    id: "cambios",
    titulo: "Cronograma del período sin solicitudes de cambio pendientes",
    cumplido: cambiosDelMes.length === 0,
    detalles: cambiosDelMes.map((s) => {
      const act = acts.find((a) => a.id === s.actividadId);
      return `Solicitud de tipo "${s.tipo}"${act ? ` sobre la actividad ${codigoActividad(act)}` : ""} pendiente de respuesta del asesor.`;
    }),
  });

  // 4. Extensión mínima del informe: impide el envío si no alcanza las páginas requeridas.
  const advertencias: string[] = [];
  const registrosRegistrados = actsMes
    .map((a) => registroPorActividad.get(a.id))
    .filter((r): r is NonNullable<typeof r> => !!r && ESTADOS_REGISTRADOS.includes(r.estado));
  const paginasEstimadas = estimarPaginas(await conImagenesAdicionales(registrosRegistrados));
  requisitos.push({
    id: "extension",
    titulo: `Extensión mínima de ${reglas.paginasMinimas} páginas`,
    cumplido: paginasEstimadas >= reglas.paginasMinimas,
    detalles:
      paginasEstimadas >= reglas.paginasMinimas
        ? []
        : [
            `La extensión estimada es de ${Math.round(paginasEstimadas)} páginas. Complete el período con actividades adicionales mediante una solicitud de cambio al cronograma.`,
          ],
  });

  // 5. Elementos propios del informe final: agradecimientos (opcionales) y carta de finalización satisfactoria.
  if (esInformeFinal(informe.numero, reglas.periodos)) {
    // Entrega W3: lo que pide el documento final de la ficha (fase 1: todo).
    const doc = reglas.documentoFinal;
    const conIntroduccion = doc.capitulos.some((c) => c.clave === "introduccion" && c.activo);
    const conCarta = doc.anexos.some((a) => a.clave === "carta" && a.activo);
    const problemasIntroduccion = conIntroduccion ? validarIntroduccion(leerIntroduccion(informe.introduccion)) : [];
    if (conIntroduccion) requisitos.push({
      id: "introduccion",
      titulo: "Introducción: cuatro párrafos de no más de cinco renglones",
      cumplido: problemasIntroduccion.length === 0,
      detalles: problemasIntroduccion,
    });
    const extras = leerApartadosExtra(informe.apartadosExtra);
    for (const cap of doc.capitulos.filter((c) => c.activo && esCapituloExtra(c.clave))) {
      const problemasCap = problemasCapituloExtra(cap, extras[cap.clave] ?? "", contarPalabras);
      requisitos.push({ id: `capitulo-${cap.clave}`, titulo: cap.titulo, cumplido: problemasCap.length === 0, detalles: problemasCap });
    }
    const problemasAgradecimientos = doc.agradecimientos ? validarAgradecimientos(informe.agradecimientos || "") : [];
    if (doc.agradecimientos) requisitos.push({
      id: "agradecimientos",
      titulo: "Agradecimientos (opcionales): una página, máximo 4 párrafos",
      cumplido: problemasAgradecimientos.length === 0,
      detalles: problemasAgradecimientos,
    });
    // CF1 (specs/CIERRE_PROCESO.md): cronograma final firmado.
    const cierre = await vistaDocumentosCierre(prop.id);
    for (const d of cierre.documentos) requisitos.push({
      id: `cierre-${d.clave}`,
      titulo: d.nombre,
      cumplido: d.estado !== "falta",
      detalles: d.estado !== "falta" ? [] : [`Descargue el cronograma, fírmelo con ${d.firmantes ?? "las personas indicadas"} y súbalo en «Cronograma final firmado», en la pestaña «Informe final».`],
    });
    const carta = leerCartaFinalizacion(informe.cartaFinalizacion);
    if (conCarta) requisitos.push({
      id: "carta",
      titulo: "Carta de finalización satisfactoria emitida por la empresa",
      cumplido: !!carta,
      detalles: carta ? [] : ["Adjunte la imagen de la carta de finalización satisfactoria emitida por la empresa."],
    });
  }

  return {
    requisitos,
    advertencias,
    paginasEstimadas,
    periodo,
    actividadesMes: actsMes.map((a) => ({
      id: a.id,
      codigo: codigoActividad(a),
      titulo: a.titulo || a.descripcion,
      estado: registroPorActividad.get(a.id)?.estado ?? "pendiente",
    })),
  };
}

export type { PuntoRubrica } from "@/lib/revision/rubricaPasantia";

/**
 * Rúbrica del informe (R4, specs/fichas/REVISION_ASESOR.md §5): el sistema comprueba lo que puede, porque todo se
 * redacta dentro de él; lo demás sale de las casillas que marca el asesor al revisar las actividades y, en el informe
 * final, al revisar el informe. El informe de período usa la rúbrica de 11 puntos y el final la de 16.
 */
async function verificarRubrica(
  informe: InformeMensual,
  prop: Propuesta,
  requisitos: RequisitoInforme[],
  paginasEstimadas: number
): Promise<PuntoRubrica[]> {
  const { actividades: acts, registros } = await ensureRegistros(prop.id);
  const reglas = await reglasPasantiaDePropuesta(prop.id);
  const final = esInformeFinal(informe.numero, reglas.periodos);
  const registroPorActividad = new Map(registros.map((r) => [r.actividadId, r]));
  // El informe final evalúa el documento completo; el de período, sus actividades.
  const actsEvaluadas = final ? acts : acts.filter((a) => a.periodo === informe.numero);
  const evaluados = actsEvaluadas.map((a) => ({ a, r: registroPorActividad.get(a.id) }));
  const registrados = evaluados.map((x) => x.r).filter((r): r is NonNullable<typeof r> => !!r && ESTADOS_REGISTRADOS.includes(r.estado));
  const conImagenes = await conImagenesAdicionales(registrados);
  const sinAprobar = evaluados.filter((x) => x.r?.estado !== "aprobado").length;

  // Casillas de las actividades (las de la ficha; sin ficha, las de la fase 1) y en qué actividades se marcaron.
  const observaciones = reglas.revision.observaciones;
  const idsObservaciones = observaciones.map((o) => o.id);
  const observadas: Record<string, string[]> = {};
  for (const x of evaluados) {
    for (const id of leerComentariosSecciones(x.r?.comentariosSecciones, idsObservaciones).estandar ?? []) (observadas[id] ??= []).push(codigoActividad(x.a));
  }

  const agradecimientos = final && reglas.documentoFinal.agradecimientos ? informe.agradecimientos || "" : "";
  const introduccion = final ? leerIntroduccion(informe.introduccion) : [];
  const extras = final ? Object.values(leerApartadosExtra(informe.apartadosExtra)) : [];
  const dudosas = [
    ...new Set(
      (await Promise.all([
        ...evaluados.map((x) => palabrasDudosas(x.r?.marcoTeorico, x.r?.descriptor, x.r?.conclusionTecnica)),
        ...(final ? [palabrasDudosas(agradecimientos, ...introduccion, ...extras)] : []),
      ])).flat()
    ),
  ];
  const balance = balanceDe(conImagenes);

  if (!final) {
    const idsPeriodo = new Set(actsEvaluadas.map((a) => a.id));
    const cambios = await db.select().from(solicitudesCambioActividad)
      .where(and(eq(solicitudesCambioActividad.propuestaId, prop.id), eq(solicitudesCambioActividad.estado, "aprobada")));
    return rubricaPeriodo({
      cumplimiento: informe.cumplimiento,
      paginas: paginasEstimadas,
      paginasMinimas: reglas.paginasMinimas,
      balance,
      dudosas,
      sinAprobar,
      cambiosAprobados: cambios.filter((s) => (s.actividadId && idsPeriodo.has(s.actividadId)) || s.periodoDestino === informe.numero).length,
      sinDeclaracion: evaluados.filter((x) => !x.r?.declaracionAutoriaEn).length,
      observadas,
      observaciones,
    });
  }

  const doc = reglas.documentoFinal;
  const conIntroduccion = doc.capitulos.some((c) => c.clave === "introduccion" && c.activo);
  const conCarta = doc.anexos.some((a) => a.clave === "carta" && a.activo);
  const carta = leerCartaFinalizacion(informe.cartaFinalizacion);
  const casillasFinal = reglas.revision.observacionesFinal;
  return rubricaFinal({
    cumplimiento: informe.cumplimiento,
    // Estructura: lo que el documento final de la ficha pide y todavía falta (portada, capítulos de texto, carta…).
    faltantesEstructura: requisitos.filter((r) => !r.cumplido && r.id !== "extension" && r.id !== "cambios" && r.id !== "actividades" && r.id !== "contenido").map((r) => r.titulo),
    agradecimientos: doc.agradecimientos ? { texto: agradecimientos, problemas: validarAgradecimientos(agradecimientos) } : null,
    introduccion: conIntroduccion ? { completa: introduccionCompleta(introduccion), problemas: validarIntroduccion(introduccion) } : null,
    observadas,
    observaciones,
    casillasFinal,
    marcadasFinal: leerCasillasAsesor(informe.casillasAsesor, casillasFinal.map((o) => o.id)),
    dudosas,
    paginas: estimarPaginas(conImagenes),
    // Métrica mínima del documento: las páginas de cada informe por el número de períodos (fase 1: 20 × 5 = 100).
    paginasMinimas: reglas.paginasMinimas * reglas.periodos,
    balance,
    // La métrica y el balance del final se derivan de los períodos: si cada uno cumple, el documento cumple.
    porPeriodo: Array.from({ length: reglas.periodos }, (_, i) => {
      const ids = new Set(acts.filter((a) => a.periodo === i + 1).map((a) => a.id));
      const delPeriodo = conImagenes.filter((r) => ids.has(r.actividadId));
      return { numero: i + 1, paginas: estimarPaginas(delPeriodo), balance: balanceDe(delPeriodo) };
    }),
    paginasMinimasPeriodo: reglas.paginasMinimas,
    actividades: { total: acts.length, sinAprobar, periodos: reglas.periodos, dias: reglas.duracionDias },
    carta: { activa: conCarta, adjunta: !!carta, verificada: !!informe.cartaFinalizacionVerificadaEn },
  });
}

/** Casillas del informe final marcadas por el asesor (solo las que la ficha tiene). */
function leerCasillasAsesor(v: unknown, ids: string[]): string[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ids.includes(x)))] : [];
}

/**
 * Revisión del asesor R4: guarda las casillas del informe final que marcó (lo que el sistema no puede comprobar). Solo el
 * asesor asignado, mientras el informe está enviado.
 */
export async function guardarCasillasInformeFinal(informeId: number, ids: string[]) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoInformeMensual(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId || session.rol !== "asesor") return { success: false, error: "No autorizado" };
    const [informe] = await db.select().from(informesMensuales).where(eq(informesMensuales.id, informeId)).limit(1);
    if (!informe) return { success: false, error: "Informe no encontrado" };
    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, informe.propuestaId)).limit(1);
    if (!prop || prop.asesorId !== session.userId) return { success: false, error: "No tiene permisos sobre este informe." };
    const reglas = await reglasPasantiaDePropuesta(prop.id);
    if (!esInformeFinal(informe.numero, reglas.periodos)) return { success: false, error: "Estas casillas son del informe final." };
    if (informe.estado !== "enviado") return { success: false, error: "El informe no está pendiente de revisión." };
    const casillas = leerCasillasAsesor(ids, reglas.revision.observacionesFinal.map((o) => o.id));
    await db.update(informesMensuales).set({ casillasAsesor: casillas }).where(eq(informesMensuales.id, informeId));
    revalidatePath(`/asesor/seguimiento/${prop.id}/informe/${informeId}`);
    return { success: true, casillas };
  } catch (err: unknown) {
    console.error("Error al guardar las casillas del informe final:", err);
    return { success: false, error: err instanceof Error ? err.message : "No se pudieron guardar las casillas." };
  }
}

export async function getEnvioInformeMensual(informeId: number) {
  try {
    const [informe] = await db.select().from(informesMensuales).where(eq(informesMensuales.id, informeId)).limit(1);
    if (!informe) return { success: false, error: "Informe no encontrado" };

    const access = await assertAccesoPropuesta(informe.propuestaId);
    if (!access.ok) return { success: false, error: access.error };

    const { requisitos, advertencias, paginasEstimadas, periodo, actividadesMes } = await evaluarRequisitosInforme(informe, access.prop);
    const estadoPermiteEnvio = informe.estado === "redactando" || informe.estado === "observado";
    // La lista de verificación de la rúbrica es para quien revisa el informe.
    const rubrica = access.session.rol === "egresado" ? [] : await verificarRubrica(informe, access.prop, requisitos, paginasEstimadas);

    return {
      success: true,
      informe,
      rubrica,
      propuestaId: access.prop.id,
      periodo,
      fechaEntrega: periodo?.fin ? entregaConMargen(periodo.fin, informe.fechaLimite) : informe.fechaLimite,
      requisitos,
      advertencias,
      paginasEstimadas,
      actividadesMes,
      puedeEnviar: estadoPermiteEnvio && requisitos.every((r) => r.cumplido),
      rol: access.session.rol,
    };
  } catch (err: any) {
    console.error("Error en getEnvioInformeMensual:", err);
    return { success: false, error: err.message || "Error al obtener el estado del informe" };
  }
}

export async function enviarInformeMensual(informeId: number) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoInformeMensual(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId || session.rol !== "egresado") {
      return { success: false, error: "No autorizado" };
    }

    const [informe] = await db.select().from(informesMensuales).where(eq(informesMensuales.id, informeId)).limit(1);
    if (!informe) return { success: false, error: "Informe no encontrado" };

    const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, informe.propuestaId)).limit(1);
    if (!prop || prop.egresadoId !== session.userId) {
      return { success: false, error: "No tiene permisos sobre este informe." };
    }
    if (informe.estado === "enviado") {
      return { success: false, error: "El informe ya fue enviado y se encuentra en revisión." };
    }
    if (informe.estado === "aprobado") {
      return { success: false, error: "El informe ya fue aprobado por su asesor designado." };
    }

    const { requisitos } = await evaluarRequisitosInforme(informe, prop);
    const incompletos = requisitos.filter((r) => !r.cumplido);
    if (incompletos.length > 0) {
      return {
        success: false,
        error: `El informe no puede enviarse. Apartados incompletos: ${incompletos.map((r) => r.titulo).join("; ")}.`,
        requisitos,
      };
    }

    const ahora = new Date();
    const hoy = hoyISOElSalvador();
    const fechaEntrega = await fechaEntregaInforme(prop.id, informe.numero, informe.fechaLimite);
    const aTiempo = hoy <= fechaEntrega;
    const desviacionDias = Math.round((Date.parse(hoy) - Date.parse(fechaEntrega)) / (1000 * 60 * 60 * 24));

    await db
      .update(informesMensuales)
      .set({
        estado: "enviado",
        enviadoEn: ahora,
        fechaPresentacion: hoy,
        cumplimiento: aTiempo ? "a_tiempo" : "fuera_de_tiempo",
        desviacionDias,
        comentarioAsesor: null,
        revisadoPor: null,
        revisadoEn: null,
        actualizadoEn: ahora,
      })
      .where(eq(informesMensuales.id, informeId));

    await registrarEvento({
      propuestaId: prop.id,
      actorId: session.userId,
      actorRol: "egresado",
      tipo: "informe_enviado",
      descripcion: `Envió el Informe #${informe.numero} al asesor (${aTiempo ? "a tiempo" : "fuera de tiempo"}).`,
      referencia: `informe:${informeId}`,
    });

    if (prop.asesorId) {
      await db.insert(notificaciones).values({
        usuarioId: prop.asesorId,
        tipo: "informe_mensual_enviado",
        mensaje: `El estudiante de la propuesta #${prop.id} envió el Informe #${informe.numero} para su revisión.`,
      });
    }

    revalidatePath(`/egresado/reportes`);
    revalidatePath(`/egresado/reportes/informe/${informeId}`);
    revalidatePath(`/asesor/seguimiento/${prop.id}`);
    return { success: true };
  } catch (err: any) {
    console.error("Error al enviar informe mensual:", err);
    return { success: false, error: err.message || "Error al enviar el informe" };
  }
}

async function cargarInformeParaAsesor(informeId: number) {
  const session = await getSession();
  if (!session || !session.userId || session.rol !== "asesor") {
    return { error: "No autorizado" as const };
  }
  const [informe] = await db.select().from(informesMensuales).where(eq(informesMensuales.id, informeId)).limit(1);
  if (!informe) return { error: "Informe no encontrado" as const };
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, informe.propuestaId)).limit(1);
  if (!prop || prop.asesorId !== session.userId) {
    return { error: "No tiene permisos sobre este informe." as const };
  }
  if (informe.estado !== "enviado") {
    return { error: "El informe no está pendiente de revisión." as const };
  }
  return { session, informe, prop };
}

/**
 * Lo que debe cumplirse antes de que el asesor apruebe: todas las semanas del período aprobadas, sus comentarios para el
 * decanato y, en el Informe #3, el informe de visita.
 */
async function requisitosAprobacionAsesor(informe: InformeMensual) {
  const pendientes: string[] = [];
  const sinAprobar = await actividadesSinAprobar(informe.propuestaId, informe.numero);
  if (sinAprobar.length > 0) {
    pendientes.push(
      `Debe aprobar todos los subperíodos del Período ${informe.numero} antes de aprobar el informe. Actividades sin aprobar: ${sinAprobar.join(", ")}.`
    );
  }
  if (validarComentariosCompletos(leerComentarios(informe.comentariosDecanato)).length > 0) {
    pendientes.push("Debe completar los comentarios del asesor para el decanato antes de aprobar el informe.");
  }
  const reglasAprobacion = await reglasPasantiaDePropuesta(informe.propuestaId);
  // Entrega W3: sin el anexo de la carta en la ficha, no hay carta que verificar.
  if (esInformeFinal(informe.numero, reglasAprobacion.periodos) && reglasAprobacion.documentoFinal.anexos.some((a) => a.clave === "carta" && a.activo) && !informe.cartaFinalizacionVerificadaEn) {
    pendientes.push("Debe verificar la carta de finalización satisfactoria antes de aprobar el informe final.");
  }
  // CF1 (specs/CIERRE_PROCESO.md): documentos firmados verificados.
  if (esInformeFinal(informe.numero, reglasAprobacion.periodos)) {
    const cierre = await vistaDocumentosCierre(informe.propuestaId);
    for (const c of sinVerificarCierre(cierre.requeridos, cierre.docs)) {
      pendientes.push(`Debe verificar el ${NOMBRE_DOCUMENTO_CIERRE[c].charAt(0).toLowerCase()}${NOMBRE_DOCUMENTO_CIERRE[c].slice(1)} antes de aprobar el informe final.`);
    }
  }
  // R4: una casilla del informe final marcada es algo que no cumple; se corrige antes de aprobar.
  if (esInformeFinal(informe.numero, reglasAprobacion.periodos)) {
    const opciones = reglasAprobacion.revision.observacionesFinal;
    const marcadas = leerCasillasAsesor(informe.casillasAsesor, opciones.map((o) => o.id));
    if (marcadas.length > 0) {
      pendientes.push(
        `No puede aprobar el informe final con casillas marcadas (${opciones.filter((o) => marcadas.includes(o.id)).map((o) => o.label).join("; ")}). Devuélvalo para corrección o desmárquelas si ya se corrigió.`
      );
    }
  }
  if (informe.numero === NUMERO_INFORME_VISITA) {
    const [visita] = await db
      .select({ estado: informesVisita.estado })
      .from(informesVisita)
      .where(eq(informesVisita.propuestaId, informe.propuestaId))
      .limit(1);
    if (visita?.estado !== "completado") {
      pendientes.push(`Debe completar el informe de visita a la empresa antes de aprobar el Informe #${NUMERO_INFORME_VISITA}.`);
    }
  }
  return pendientes;
}

export async function aprobarInformeMensual(informeId: number, comentario?: string) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoInformeMensual(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const ctx = await cargarInformeParaAsesor(informeId);
    if ("error" in ctx) return { success: false, error: ctx.error };
    const { session, informe, prop } = ctx;

    const pendientes = await requisitosAprobacionAsesor(informe);
    if (pendientes.length > 0) {
      return { success: false, error: pendientes.join(" ") };
    }

    await db
      .update(informesMensuales)
      .set({
        estado: "aprobado",
        comentarioAsesor: comentario?.trim() || null,
        revisadoPor: session.userId,
        revisadoEn: new Date(),
        actualizadoEn: new Date(),
      })
      .where(eq(informesMensuales.id, informeId));

    await db.insert(notificaciones).values({
      usuarioId: prop.egresadoId,
      tipo: "informe_mensual_aprobado",
      mensaje: `Su asesor designado aprobó el Informe #${informe.numero}.`,
    });
    await registrarEvento({
      propuestaId: prop.id,
      actorId: session.userId,
      actorRol: "asesor",
      tipo: "informe_aprobado",
      descripcion: `Aprobó el Informe #${informe.numero}.`,
      detalle: comentario,
      referencia: `informe:${informeId}`,
    });
    if (prop.coordinadorId) {
      await db.insert(notificaciones).values({
        usuarioId: prop.coordinadorId,
        tipo: "informe_mensual_aprobado_coordinador",
        mensaje: `El Informe #${informe.numero} de la propuesta #${prop.id} fue aprobado por el asesor designado.`,
      });
    }

    // CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): el informe final aprobado pasa a la revisión institucional del Decano.
    await asegurarRevisionPasantia(prop.id);

    revalidatePath(`/asesor/seguimiento/${prop.id}`);
    revalidatePath(`/egresado/reportes`);
    revalidatePath("/decano", "layout");
    return { success: true };
  } catch (err: any) {
    console.error("Error al aprobar informe mensual:", err);
    return { success: false, error: err.message || "Error al aprobar el informe" };
  }
}

/**
 * Devuelve el informe final al estudiante con observaciones sobre los elementos que él aporta (agradecimientos y carta de
 * finalización). Las actividades no se reabren: ya fueron aprobadas en la revisión de cada subperíodo, y la aprobación es
 * acumulativa. Los informes de período no se devuelven: se aprueban cuando cumplen sus requisitos.
 */
export async function solicitarCorreccionInformeMensual(informeId: number, comentario: string) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoInformeMensual(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    if (!comentario || comentario.trim().length < 5) {
      return { success: false, error: "Debe escribir las observaciones para el estudiante." };
    }

    const ctx = await cargarInformeParaAsesor(informeId);
    if ("error" in ctx) return { success: false, error: ctx.error };
    const { session, informe, prop } = ctx;
    const totalInformes = (await reglasPasantiaDePropuesta(prop.id)).periodos;
    if (!esInformeFinal(informe.numero, totalInformes)) {
      return {
        success: false,
        error: "Las actividades de este informe ya fueron aprobadas en la revisión de cada subperíodo; el informe de período solo se aprueba.",
      };
    }

    const ahora = new Date();
    await db
      .update(informesMensuales)
      .set({
        estado: "observado",
        comentarioAsesor: comentario.trim(),
        revisadoPor: session.userId,
        revisadoEn: ahora,
        actualizadoEn: ahora,
      })
      .where(eq(informesMensuales.id, informeId));

    const nombre = nombreInforme(informe.numero, totalInformes);
    await db.insert(notificaciones).values({
      usuarioId: prop.egresadoId,
      tipo: "informe_mensual_observado",
      mensaje: `Su asesor designado solicitó correcciones en el ${nombre.toLowerCase()}. Revise las observaciones, corrija lo indicado y vuelva a enviarlo.`,
    });

    await registrarEvento({
      propuestaId: prop.id,
      actorId: session.userId,
      actorRol: "asesor",
      tipo: "informe_observado",
      descripcion: `Solicitó correcciones en el ${nombre.toLowerCase()}.`,
      detalle: comentario,
      referencia: `informe:${informeId}`,
    });

    revalidatePath(`/asesor/seguimiento/${prop.id}`);
    revalidatePath(`/egresado/reportes`);
    return { success: true };
  } catch (err) {
    console.error("Error al solicitar correcciones del informe:", err);
    return { success: false, error: err instanceof Error ? err.message : "Error al registrar las observaciones" };
  }
}
