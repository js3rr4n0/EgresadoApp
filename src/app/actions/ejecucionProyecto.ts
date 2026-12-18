"use server";

// Ejecución del proyecto en equipo (entrega P4). Cada integrante registra, período a período, las actividades de su
// plan individual (avance, acciones, resultado y marco teórico opcional) con las reglas de la ficha. El asesor revisa
// cada registro y ve quién hizo qué. No toca la ejecución de pasantía (registrosActividad.ts), que sigue igual.
import type { ConfigRevision } from "@/lib/revision/configRevision";
import { lotesDeRevision } from "@/lib/revision/lotesRegistros";
import { contarComentariosRevision, leerComentariosRevision, problemasComentarios, resumenComentariosRevision, type ComentariosRevision } from "@/lib/revision/comentarios";
import { configRevisionDePropuesta } from "@/lib/revision/configRevisionPropuesta";
import { db } from "@/lib/db";
import { borradoresRevisionFicha, cartasAceptacion, entregasObjetivo, evidenciasPlan, informesPlan, notificaciones, productosObjetivo as productosObjetivoTabla, registrosPlan } from "@/lib/schema";
import type { EntregaObjetivo } from "@/lib/fichas/entregasObjetivo";
import { limpiarModificacion } from "@/lib/fichas/bitacora";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, opcionesRegistro, productosObjetivo } from "@/lib/fichas/tipos";
import { actividadesDelPeriodo, adelantable, aplanar, faltaParaAvance, fechaValida, responsables, validarRegistroProyecto, type ReglasRegistroProyecto } from "@/lib/fichas/planTrabajo";
import { aISOLocal, fechaLocalDesdeISO, sumarDiasISO } from "@/lib/periodosPasantia";
import { getPlanTrabajo, type DatosPlan } from "./planTrabajo";
import { diasPorColumna, problemaTopeAvance, referenciaRegistro, usaReferenciaAvance } from "@/lib/fichas/avanceReferencia";
import { armarInformePeriodo } from "@/lib/fichas/informePeriodo";
import { formaDeEjecucion, type AmbitoTrabajo } from "@/lib/fechasCohorte";
import { trabajoHabilitado } from "@/lib/reglasCohorteServidor";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { leerComentarios, validarComentariosCompletos } from "@/lib/comentariosAsesor";
import { elementoDe, TEXTOS_ELEMENTO } from "@/lib/fichas/elementosEjecucion";
import { leerVersionEntrega, revisarConclusionObjetivo } from "@/lib/fichas/entregasObjetivo";

export interface RegistroPlan {
  id: number;
  nodoId: string;
  periodo: number;
  egresadoId: number;
  avance: number | null;
  acciones: string;
  resultado: string;
  marcoTeorico: string;
  /** Fechas reales en que se ejecutó (AAAA-MM-DD); null si todavía no se indican. */
  fechaInicio: string | null;
  fechaFin: string | null;
  /** Bitácora: cambio o acontecimiento reportado (null si no hubo). */
  modificacionTipo: string | null;
  modificacion: string | null;
  estado: string;
  comentarioAsesor: string | null;
  /** Revisión del asesor R2: comentarios por apartado, sobre frases y casillas de la última revisión. */
  comentariosRevision: ComentariosRevision | null;
  /** Lo que el asesor revisó la última vez (para resaltar los cambios del reenvío). */
  versionRevisada: VersionRegistro | null;
  enviadoEn: string | null;
  /** Declaración de autoría al enviar (rúbrica, punto 12 del informe de período). */
  declaracionAutoriaEn: string | null;
  /** Evidencias adjuntas (sin el contenido del archivo; ver getEvidenciasRegistro). */
  evidencias: EvidenciaResumen[];
}

export interface EvidenciaResumen {
  id: number;
  tipo: "imagen" | "documento" | "enlace";
  nombre: string | null;
  leyenda: string;
  /** Solo los enlaces traen su dirección aquí. */
  enlace: string | null;
}

/** Texto de un registro tal como lo revisó el asesor (R2). */
export interface VersionRegistro {
  acciones: string;
  resultado: string;
  marcoTeorico: string;
  modificacion: string;
}

export interface DatosEjecucion {
  plan: DatosPlan;
  /** Revisión del asesor (R1, R2): casillas de la rúbrica y límite de revisión de la ficha. */
  revision: ConfigRevision;
  reglas: ReglasRegistroProyecto;
  /** Evidencias por actividad que pide la ficha (máximo 0: no se piden). */
  evidencias: { min: number; max: number };
  informe: "unico" | "individual_y_general";
  periodos: { numero: number; desde: string | null; hasta: string | null }[];
  periodoActual: number;
  /**
   * F2 (FECHAS_CRITICAS_COHORTE.md, D3): número del período cuyo informe va dentro del informe final (el último), cuando
   * la ficha tiene la etapa «Informe final»; null si el informe del último período es el final.
   */
  periodoEnFinal: number | null;
  registros: RegistroPlan[];
  /** Informes del período ya entregados. egresadoId null = informe general del equipo. */
  /** enviado: fecha (AAAA-MM-DD, El Salvador) del último envío, para decir si fue a tiempo (10-dic-2026). */
  informes: { periodo: number; egresadoId: number | null; estado: string; comentarioAsesor: string | null; enviado: string | null }[];
  /** La ficha exige que las actividades estén aprobadas antes de entregar el informe. */
  exigirAprobadas: boolean;
  /** Productos por objetivo específico (notas del 13-nov-2026): "no" si la ficha no los pide. */
  productos: "no" | "opcional" | "obligatorio";
  entregas: EntregaObjetivo[];
  /** La ficha pide la bitácora o reporte de modificaciones (notas del 13-nov-2026). */
  modificaciones: boolean;
  /** Se pueden adelantar actividades de períodos siguientes al período abierto (notas del 13-nov-2026). */
  adelantar: boolean;
  /** Días de cada columna del plan, para el porcentaje de referencia del avance (notas del 3-dic-2026). */
  diasColumna: number[];
  /** Proceso finalizado (11-dic-2026): la ejecución se consulta, pero ya no se registra ni se revisa. */
  soloLectura: boolean;
}

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string; problemas?: string[] };

const hoyISO = () => aISOLocal(new Date());

/** F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización bloquean al equipo y al asesor. */
async function bloqueoCierre(propuestaId: number, ambito: AmbitoTrabajo = "trabajo"): Promise<{ success: false; error: string } | null> {
  const motivo = await trabajoHabilitado(propuestaId, ambito);
  return motivo ? { success: false, error: motivo } : null;
}

/** El informe del último período es el informe final cuando la ficha no tiene la etapa «Informe final» (D3). */
const ambitoInforme = (d: DatosEjecucion, periodo: number): AmbitoTrabajo => (d.periodoEnFinal === null && periodo === d.periodos.length ? "informe_final" : "trabajo");

/**
 * La actividad se puede registrar en el período: está en él (planificada, arrastrada o ya con registro) o, si la ficha lo
 * permite, se adelanta desde un período siguiente al período abierto. También la usan las evidencias.
 */
export async function registrable(datos: DatosEjecucion, nodoId: string, periodo: number): Promise<boolean> {
  const { plan, reglas, registros, periodoActual } = datos;
  if (actividadesDelPeriodo(plan.plan.arbol, periodo, plan.columnas, reglas.avance ? registros : null).some((n) => n.id === nodoId)) return true;
  return datos.adelantar && periodo === periodoActual && adelantable(plan.plan.arbol, nodoId, periodoActual, plan.columnas, registros);
}

/** Entregas de productos por objetivo, con sus archivos sin el contenido (solo los enlaces traen su dirección). */
async function leerEntregas(propuestaId: number): Promise<EntregaObjetivo[]> {
  const filas = await db.select().from(entregasObjetivo).where(eq(entregasObjetivo.propuestaId, propuestaId));
  if (filas.length === 0) return [];
  const archivos = await db
    .select({ id: productosObjetivoTabla.id, entregaId: productosObjetivoTabla.entregaId, producto: productosObjetivoTabla.producto, tipo: productosObjetivoTabla.tipo, nombre: productosObjetivoTabla.nombre, leyenda: productosObjetivoTabla.leyenda })
    .from(productosObjetivoTabla)
    .where(inArray(productosObjetivoTabla.entregaId, filas.map((f) => f.id)))
    .orderBy(asc(productosObjetivoTabla.id));
  const enlaces = await db
    .select({ id: productosObjetivoTabla.id, url: productosObjetivoTabla.url })
    .from(productosObjetivoTabla)
    .where(and(inArray(productosObjetivoTabla.entregaId, filas.map((f) => f.id)), eq(productosObjetivoTabla.tipo, "enlace")));
  const url = new Map(enlaces.map((e) => [e.id, e.url]));
  return filas.map((f) => ({
    id: f.id, nodoId: f.nodoId, egresadoId: f.egresadoId, conclusion: f.conclusion ?? "", modificacionTipo: f.modificacionTipo ?? null, modificacion: f.modificacion ?? null, estado: f.estado as EntregaObjetivo["estado"], periodo: f.periodo,
    comentarioAsesor: f.comentarioAsesor,
    comentariosRevision: f.comentariosRevision ?? null, versionRevisada: leerVersionEntrega(f.comentariosRevision), enviadoEn: f.enviadoEn?.toISOString() ?? null,
    archivos: archivos.filter((a) => a.entregaId === f.id).map((a) => ({ id: a.id, producto: a.producto, tipo: a.tipo as "imagen" | "documento" | "enlace", nombre: a.nombre, leyenda: a.leyenda, enlace: url.get(a.id) ?? null })),
  }));
}

/**
 * Datos de la ejecución. Con `lectura` (las pantallas), también de un proceso finalizado, en solo lectura; sin ella (las
 * acciones que registran, revisan o envían), solo en ejecución.
 */
export async function getEjecucionProyecto(propuestaId: number, opciones: { lectura?: boolean } = {}): Promise<Resultado<{ datos: DatosEjecucion }>> {
  const res = await getPlanTrabajo(propuestaId);
  if (!res.success) return { success: false, error: res.error };
  const plan = res.datos;
  const finalizada = plan.propuesta.estado === "finalizada";
  if (finalizada && !opciones.lectura) return { success: false, error: "El trabajo llegó a la finalización académica: es de solo lectura." };
  if (plan.propuesta.estado !== "en_ejecucion" && !finalizada) return { success: false, error: "La ejecución inicia sola al cumplirse los 21 días y los requisitos (documentos, dictámenes y primer contacto)." };
  if (plan.plan.estado !== "aprobado") return { success: false, error: "El plan de trabajo todavía no está aprobado." };

  const ficha = await fichaDePropuesta(propuestaId);
  const ejec = ficha?.definicion.etapas.find(esEtapaEjecucion);
  if (!ejec) return { success: false, error: "La ficha de esta propuesta no tiene etapa de ejecución." };
  const op = opcionesRegistro(ejec);
  if (op.modo !== "actividad") return { success: false, error: "La ficha de esta propuesta registra por subperíodo (flujo de pasantía)." };

  // Fechas de cada período desde el inicio de la carta (en días). Sin carta: el período 1 queda abierto.
  const [carta] = await db.select({ inicio: cartasAceptacion.fechaInicio }).from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId));
  const inicio = carta?.inicio ? String(carta.inicio).slice(0, 10) : null;
  // F2: la unidad «meses» cuenta 30 días por mes, igual que la pasantía (antes quedaba sin fechas).
  const dias = formaDeEjecucion(ejec).diasPorPeriodo;
  const periodos = Array.from({ length: Math.min(ejec.periodos, 36) }, (_, i) => ({
    numero: i + 1,
    desde: inicio ? sumarDiasISO(inicio, i * dias) : null,
    hasta: inicio ? sumarDiasISO(inicio, (i + 1) * dias - 1) : null,
  }));
  const hoy = hoyISO();
  const transcurridos = inicio ? Math.floor((fechaLocalDesdeISO(hoy).getTime() - fechaLocalDesdeISO(inicio).getTime()) / 86_400_000) : 0;
  // El período 1 está abierto desde que inicia la ejecución, aunque la fecha de la carta sea posterior.
  const periodoActual = Math.min(periodos.length, Math.max(1, Math.floor(transcurridos / dias) + 1));

  const filas = await db.select().from(registrosPlan).where(eq(registrosPlan.propuestaId, propuestaId));
  const configRevision = await configRevisionDePropuesta(propuestaId);
  const evs = filas.length
    ? await db
        .select({ id: evidenciasPlan.id, registroId: evidenciasPlan.registroId, tipo: evidenciasPlan.tipo, nombre: evidenciasPlan.nombre, leyenda: evidenciasPlan.leyenda, url: evidenciasPlan.url })
        .from(evidenciasPlan)
        .where(and(inArray(evidenciasPlan.registroId, filas.map((f) => f.id)), eq(evidenciasPlan.tipo, "enlace")))
        .orderBy(asc(evidenciasPlan.id))
    : [];
  // Los archivos (imagen o documento) se listan sin su contenido, que puede pesar varios MB.
  const archivos = filas.length
    ? await db
        .select({ id: evidenciasPlan.id, registroId: evidenciasPlan.registroId, tipo: evidenciasPlan.tipo, nombre: evidenciasPlan.nombre, leyenda: evidenciasPlan.leyenda })
        .from(evidenciasPlan)
        .where(and(inArray(evidenciasPlan.registroId, filas.map((f) => f.id)), inArray(evidenciasPlan.tipo, ["imagen", "documento"])))
        .orderBy(asc(evidenciasPlan.id))
    : [];
  const resumen = [...evs.map((e) => ({ ...e, enlace: e.url })), ...archivos.map((e) => ({ ...e, enlace: null }))].sort((a, b) => a.id - b.id);
  const informes = await db.select().from(informesPlan).where(eq(informesPlan.propuestaId, propuestaId));
  const entregas = await leerEntregas(propuestaId);
  return {
    success: true,
    datos: {
      plan,
      reglas: { acciones: ejec.registro.descripcion, resultado: ejec.registro.conclusion, marcoTeorico: op.marcoTeorico, avance: op.avance },
      evidencias: op.evidencias,
      // Con un solo integrante no hay informe individual y general: se entrega uno solo.
      informe: plan.equipo.length === 1 ? "unico" : op.informe,
      periodos,
      periodoActual,
      periodoEnFinal: plan.informeFinal ? periodos.length : null,
      informes: informes.map((i) => ({
        periodo: i.periodo, egresadoId: i.egresadoId, estado: i.estado, comentarioAsesor: i.comentarioAsesor,
        enviado: i.enviadoEn ? i.enviadoEn.toLocaleDateString("en-CA", { timeZone: "America/El_Salvador" }) : null,
      })),
      exigirAprobadas: ejec.informe.exigirActividadesAprobadas,
      productos: productosObjetivo(plan.etapa),
      modificaciones: op.modo === "actividad" && op.modificaciones,
      adelantar: op.modo === "actividad" && op.adelantar,
      entregas,
      diasColumna: diasPorColumna(plan.columnas, ejec),
      soloLectura: finalizada,
      revision: configRevision,
      registros: filas.map((f) => ({
        id: f.id, nodoId: f.nodoId, periodo: f.periodo, egresadoId: f.egresadoId, avance: f.avance,
        acciones: f.acciones ?? "", resultado: f.resultado ?? "", marcoTeorico: f.marcoTeorico ?? "",
        fechaInicio: f.fechaInicio ?? null, fechaFin: f.fechaFin ?? null, modificacionTipo: f.modificacionTipo ?? null, modificacion: f.modificacion ?? null,
        estado: f.estado, comentarioAsesor: f.comentarioAsesor, enviadoEn: f.enviadoEn?.toISOString() ?? null, declaracionAutoriaEn: f.declaracionAutoriaEn?.toISOString() ?? null,
        comentariosRevision: f.comentariosRevision ? leerComentariosRevision(f.comentariosRevision, { observaciones: configRevision.observaciones.map((o) => o.id) }) : null,
        versionRevisada: leerVersion(f.comentariosRevision),
        evidencias: resumen
          .filter((e) => e.registroId === f.id)
          .map((e) => ({ id: e.id, tipo: e.tipo as EvidenciaResumen["tipo"], nombre: e.nombre, leyenda: e.leyenda, enlace: e.enlace })),
      })),
    },
  };
}

export async function guardarRegistroPlan(
  propuestaId: number,
  nodoId: string,
  periodo: number,
  datos: { avance: number | null; acciones: string; resultado: string; marcoTeorico: string; fechaInicio: string | null; fechaFin: string | null; modificacionTipo?: string | null; modificacion?: string | null },
  enviar: boolean,
  declaraAutoria = false
): Promise<Resultado> {
  try {
    // Rúbrica (punto 12): sin la declaración de autoría no se envía el registro.
    if (enviar && declaraAutoria !== true) return { success: false, error: "Para enviar la actividad debe declarar que todo el contenido es de su autoría." };
    const res = await getEjecucionProyecto(propuestaId);
    if (!res.success) return res;
    const { plan, reglas, periodoActual, registros, evidencias } = res.datos;
    if (plan.rol !== "lider" && plan.rol !== "integrante") return { success: false, error: "Solo los integrantes registran actividades." };
    const bloqueo = await bloqueoCierre(propuestaId);
    if (bloqueo) return bloqueo;
    if (!Number.isInteger(periodo) || periodo < 1 || periodo > periodoActual) return { success: false, error: "Ese período todavía no está abierto." };

    const nodo = aplanar(plan.plan.arbol).find((n) => n.id === nodoId);
    if (!nodo || !(await registrable(res.datos, nodoId, periodo))) {
      return { success: false, error: "Esa actividad no está planificada en este período." };
    }
    if (responsables(plan.plan.arbol).get(nodoId) !== plan.miId) return { success: false, error: "Esta actividad está a cargo de otro integrante." };

    const previo = registros.find((r) => r.nodoId === nodoId && r.periodo === periodo);
    if (previo && (previo.estado === "enviado" || previo.estado === "aprobado")) return { success: false, error: "El registro ya fue enviado al asesor." };

    const limpio = {
      avance: datos.avance === null || Number.isNaN(datos.avance) ? null : Math.round(datos.avance),
      acciones: datos.acciones.trim().slice(0, 20000),
      resultado: datos.resultado.trim().slice(0, 20000),
      marcoTeorico: reglas.marcoTeorico === "no" ? "" : datos.marcoTeorico.trim().slice(0, 20000),
      fechaInicio: fechaValida(datos.fechaInicio) ? datos.fechaInicio : null,
      fechaFin: fechaValida(datos.fechaFin) ? datos.fechaFin : null,
      ...(res.datos.modificaciones ? limpiarModificacion(datos.modificacionTipo, datos.modificacion) : { modificacionTipo: null, modificacion: null }),
    };
    if (limpio.fechaFin && limpio.fechaFin > aISOLocal(new Date())) return { success: false, error: "La fecha final de la actividad no puede ser posterior a hoy." };
    // El avance va al final (notas del 13-nov-2026): sin fechas, lo que se hizo, el resultado y las evidencias, no se guarda.
    if (limpio.avance !== null && faltaParaAvance(limpio, { adjuntas: previo?.evidencias.length ?? 0, ...evidencias }).length > 0) limpio.avance = null;
    if (limpio.avance !== null && (limpio.avance < 0 || limpio.avance > 100)) return { success: false, error: "El avance va de 0 a 100 %." };
    if (nodo.nivel === 5 && limpio.avance !== null && limpio.avance !== 0 && limpio.avance !== 100) return { success: false, error: "Una subactividad se registra como terminada o no terminada." };
    // Tope del avance (notas del 3-dic-2026): no más que 2 subperíodos de la actividad (o lo que cubren sus fechas).
    // Solo en proyecto (14-dic-2026).
    if (reglas.avance && usaReferenciaAvance(plan.propuesta.tipo)) {
      const ref = referenciaRegistro({ nodo, periodo, registros, diasColumna: res.datos.diasColumna, granularidad: plan.etapa.granularidad, fechaInicio: limpio.fechaInicio, fechaFin: limpio.fechaFin });
      const tope = problemaTopeAvance(limpio.avance, ref);
      if (tope) return { success: false, error: tope };
    }
    if (enviar) {
      const problemas = validarRegistroProyecto(limpio, reglas, nodo.nivel === 5);
      const adjuntas = previo?.evidencias.length ?? 0;
      if (evidencias.max > 0 && adjuntas < evidencias.min) problemas.push(`Adjunta al menos ${evidencias.min} evidencia(s) de la actividad (imagen, documento o enlace).`);
      // Cronograma de investigación (E3): las conclusiones (preliminares o finales) se revisan como apartado de informe.
      const elemento = elementoDe(plan.plan.arbol, nodoId);
      if (elemento?.componente && TEXTOS_ELEMENTO[elemento.componente].conclusion && limpio.resultado) {
        for (const r of revisarConclusionObjetivo(limpio.resultado)) if (r.nivel === "falta") problemas.push(r.mensaje);
      }
      if (problemas.length > 0) return { success: false, error: "El registro todavía no cumple las reglas de la ficha.", problemas };
    }

    const ahora = new Date();
    const valores = {
      ...limpio, estado: enviar ? "enviado" : previo?.estado === "observado" ? "observado" : "borrador", enviadoEn: enviar ? ahora : null, actualizadoEn: ahora,
      ...(enviar ? { declaracionAutoriaEn: ahora } : {}),
    };
    await db
      .insert(registrosPlan)
      .values({ propuestaId, nodoId, periodo, egresadoId: plan.miId, ...valores })
      .onConflictDoUpdate({ target: [registrosPlan.propuestaId, registrosPlan.nodoId, registrosPlan.periodo], set: { ...valores, egresadoId: plan.miId } });

    if (enviar) {
      await registrarEvento({
        propuestaId,
        actorId: plan.miId,
        actorRol: "egresado",
        tipo: "registro_enviado",
        descripcion: `Envió el registro de ${nodo.codigo} "${nodo.titulo || "Sin título"}" (período ${periodo}${limpio.avance !== null ? `, ${limpio.avance} %` : ""}). Declaró que el contenido es de su autoría.`,
        referencia: `registro:${nodoId}:${periodo}`,
      });
      const [prop] = await db.select().from(registrosPlan).where(and(eq(registrosPlan.propuestaId, propuestaId), eq(registrosPlan.nodoId, nodoId), eq(registrosPlan.periodo, periodo)));
      const { propuestas } = await import("@/lib/schema");
      const [p] = await db.select({ id: propuestas.id, asesorId: propuestas.asesorId, numero: propuestas.numero }).from(propuestas).where(eq(propuestas.id, propuestaId));
      if (p?.asesorId && prop) {
        await db.insert(notificaciones).values({ usuarioId: p.asesorId, tipo: "registro_plan_enviado", mensaje: `Propuesta #${p.id}: se envió el registro de "${nodo.titulo}" (período ${periodo}).` });
      }
    }
    revalidatePath("/egresado/ejecucion");
    return { success: true };
  } catch (error) {
    console.error("Error guardarRegistroPlan:", error);
    return { success: false, error: "No se pudo guardar el registro." };
  }
}

export async function revisarRegistroPlan(
  propuestaId: number,
  registroId: number,
  decision: "aprobar" | "observar",
  comentario: string,
  // Revisión del asesor R1: comentarios por apartado, sobre frases y casillas de la rúbrica, con el nombre de cada apartado.
  estructurados?: { comentarios: ComentariosRevision; etiquetas: Record<string, string> }
): Promise<Resultado> {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return { success: false, error: "No autorizado" };
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return res;
  if (res.datos.plan.rol !== "asesor") return { success: false, error: "Solo el asesor asignado revisa los registros." };
  const bloqueo = await bloqueoCierre(propuestaId);
  if (bloqueo) return bloqueo;
  const reg = res.datos.registros.find((r) => r.id === registroId);
  if (!reg) return { success: false, error: "El registro no existe." };
  if (reg.estado !== "enviado") return { success: false, error: "El registro no está pendiente de revisión." };
  const config = await configRevisionDePropuesta(propuestaId);
  const comentarios = estructurados ? leerComentariosRevision(estructurados.comentarios, { observaciones: config.observaciones.map((o) => o.id) }) : null;
  const problemas = comentarios ? problemasComentarios(comentarios) : [];
  if (problemas.length) return { success: false, error: problemas[0] };
  // El texto que lee el egresado y que va a la bitácora: el comentario escrito o el resumen de los comentarios.
  const texto = comentario.trim() || (comentarios ? resumenComentariosRevision(comentarios, estructurados!.etiquetas, config.observaciones) : "");
  if (decision === "observar" && texto.length < 10) return { success: false, error: "Escribe la observación (al menos 10 caracteres)." };

  await db
    .update(registrosPlan)
    .set({
      estado: decision === "aprobar" ? "aprobado" : "observado", comentarioAsesor: texto || null,
      // Se guarda también lo que se revisó, para resaltar los cambios cuando el integrante lo reenvíe (R2).
      comentariosRevision: {
        ...(comentarios && contarComentariosRevision(comentarios) > 0 ? comentarios : {}),
        version: { acciones: reg.acciones, resultado: reg.resultado, marcoTeorico: reg.marcoTeorico, modificacion: reg.modificacion ?? "" },
      },
      revisadoPor: session.userId, revisadoEn: new Date(),
    })
    .where(eq(registrosPlan.id, registroId));
  const nodo = aplanar(res.datos.plan.plan.arbol).find((n) => n.id === reg.nodoId);
  await registrarEvento({
    propuestaId,
    actorId: session.userId,
    actorRol: "asesor",
    tipo: decision === "aprobar" ? "registro_aprobado" : "registro_observado",
    descripcion: `${decision === "aprobar" ? "Aprobó" : "Hizo observaciones a"} el registro de ${nodo?.codigo ?? ""} "${nodo?.titulo ?? "actividad"}" (período ${reg.periodo}).`.replace("a el ", "al "),
    detalle: texto || null,
    referencia: `registro:${reg.nodoId}:${reg.periodo}`,
  });
  await db.insert(notificaciones).values({
    usuarioId: reg.egresadoId,
    tipo: decision === "aprobar" ? "registro_plan_aprobado" : "registro_plan_observado",
    mensaje: decision === "aprobar" ? `El asesor aprobó tu registro de "${nodo?.titulo ?? "actividad"}" (período ${reg.periodo}).` : `El asesor hizo observaciones a tu registro de "${nodo?.titulo ?? "actividad"}" (período ${reg.periodo}): ${texto}`,
  });
  revalidatePath(`/asesor/ejecucion/${propuestaId}`);
  return { success: true };
}

/** Versión revisada guardada junto a los comentarios (R2). */
function leerVersion(v: unknown): VersionRegistro | null {
  const x = (v as { version?: Partial<VersionRegistro> } | null)?.version;
  if (!x || typeof x !== "object") return null;
  const s = (t: unknown) => (typeof t === "string" ? t : "");
  return { acciones: s(x.acciones), resultado: s(x.resultado), marcoTeorico: s(x.marcoTeorico), modificacion: s(x.modificacion) };
}

/**
 * Revisión del asesor R2: registra de una vez la revisión de un lote (lo que un integrante envió en un período, según el
 * límite de revisión de la ficha). Cada registro lleva su decisión y sus comentarios; al terminar se borra el borrador.
 */
export async function revisarLoteRegistros(
  propuestaId: number,
  clave: string,
  decisiones: { registroId: number; decision: "aprobar" | "observar"; comentarios: ComentariosRevision; etiquetas: Record<string, string> }[]
): Promise<Resultado<{ aprobados: number; observados: number }>> {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return { success: false, error: "No autorizado" };
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return res;
  if (res.datos.plan.rol !== "asesor") return { success: false, error: "Solo el asesor asignado revisa los registros." };
  const bloqueo = await bloqueoCierre(propuestaId);
  if (bloqueo) return bloqueo;
  const nodos = new Map(aplanar(res.datos.plan.plan.arbol).map((n) => [n.id, n]));
  const lote = lotesDeRevision(res.datos.registros, nodos, res.datos.plan.columnas, res.datos.revision.limite).find((l) => l.clave === clave);
  if (!lote) return { success: false, error: "Este lote ya no tiene registros por revisar." };
  const faltan = lote.registros.filter((id) => !decisiones.some((d) => d.registroId === id));
  if (faltan.length) return { success: false, error: "Falta decidir sobre todas las actividades del lote." };
  for (const d of decisiones) {
    if (!lote.registros.includes(d.registroId)) continue;
    const r = await revisarRegistroPlan(propuestaId, d.registroId, d.decision, "", { comentarios: d.comentarios, etiquetas: d.etiquetas });
    if (!r.success) return { success: false, error: r.error };
  }
  await db.delete(borradoresRevisionFicha).where(and(eq(borradoresRevisionFicha.propuestaId, propuestaId), eq(borradoresRevisionFicha.ambito, clave)));
  revalidatePath(`/asesor/ejecucion/${propuestaId}`);
  return { success: true, aprobados: decisiones.filter((d) => d.decision === "aprobar").length, observados: decisiones.filter((d) => d.decision === "observar").length };
}

// ─────────────── Informes del período (entrega P5) ───────────────

/** F2 (D3): el último período no tiene informe propio cuando la ficha tiene la etapa «Informe final». */
const MENSAJE_PERIODO_EN_FINAL = "Lo trabajado en el último período va dentro del informe final: este período no tiene informe propio.";

async function guardarInforme(propuestaId: number, periodo: number, egresadoId: number | null) {
  const cond = and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, periodo), egresadoId === null ? isNull(informesPlan.egresadoId) : eq(informesPlan.egresadoId, egresadoId));
  const [previo] = await db.select().from(informesPlan).where(cond);
  if (previo) {
    await db.update(informesPlan).set({ estado: "enviado", enviadoEn: new Date(), comentarioAsesor: null, revisadoPor: null, revisadoEn: null }).where(eq(informesPlan.id, previo.id));
  } else {
    await db.insert(informesPlan).values({ propuestaId, periodo, egresadoId, estado: "enviado" });
  }
}

/** El integrante entrega su informe individual del período (se arma con sus registros). */
export async function enviarInformeIndividual(propuestaId: number, periodo: number): Promise<Resultado> {
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return res;
  const { plan, registros, periodoActual, informes, exigirAprobadas, reglas, periodoEnFinal } = res.datos;
  if (plan.rol !== "lider" && plan.rol !== "integrante") return { success: false, error: "Solo los integrantes entregan informes." };
  const bloqueo = await bloqueoCierre(propuestaId, ambitoInforme(res.datos, periodo));
  if (bloqueo) return bloqueo;
  if (periodo === periodoEnFinal) return { success: false, error: MENSAJE_PERIODO_EN_FINAL };
  if (periodo < 1 || periodo > periodoActual) return { success: false, error: "Ese período todavía no está abierto." };
  const previo = informes.find((i) => i.periodo === periodo && i.egresadoId === plan.miId);
  if (previo && previo.estado !== "observado") return { success: false, error: "Ya entregaste tu informe de este período." };
  const general = informes.find((i) => i.periodo === periodo && i.egresadoId === null);
  if (general && general.estado !== "observado") return { success: false, error: "El informe general del período ya fue enviado." };

  const inf = armarInformePeriodo({ arbol: plan.plan.arbol, columnas: plan.columnas, periodo, registros, integrante: plan.miId, arrastre: reglas.avance });
  if (inf.filas.length === 0) return { success: false, error: "No tienes actividades planificadas en este período." };
  if (inf.sinRegistro > 0) return { success: false, error: `Te faltan ${inf.sinRegistro} actividad(es) del período por registrar y enviar.` };
  if (exigirAprobadas && inf.filas.some((f) => f.registro && f.registro.estado !== "aprobado")) {
    return { success: false, error: "La ficha exige que el asesor apruebe todas tus actividades del período antes del informe." };
  }
  await guardarInforme(propuestaId, periodo, plan.miId);
  await registrarEvento({ propuestaId, actorId: plan.miId, actorRol: "egresado", tipo: "informe_enviado", descripcion: `Entregó su informe individual del período ${periodo}.`, referencia: `informe:${periodo}:${plan.miId}` });
  revalidatePath("/egresado/ejecucion");
  return { success: true };
}

/** El líder envía el informe general del período cuando todos los integrantes con actividades entregaron el suyo. */
export async function enviarInformeGeneral(propuestaId: number, periodo: number): Promise<Resultado> {
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return res;
  const { plan, registros, informes, informe: modoInforme, reglas, periodoEnFinal } = res.datos;
  if (plan.rol !== "lider") return { success: false, error: "Solo el líder envía el informe general." };
  const bloqueo = await bloqueoCierre(propuestaId, ambitoInforme(res.datos, periodo));
  if (bloqueo) return bloqueo;
  if (periodo === periodoEnFinal) return { success: false, error: MENSAJE_PERIODO_EN_FINAL };
  const general = informes.find((i) => i.periodo === periodo && i.egresadoId === null);
  if (general && general.estado !== "observado") return { success: false, error: "El informe general ya fue enviado." };
  // Con informe "unico" no hay informes individuales: el líder envía directamente el del trabajo.
  const faltan = modoInforme === "unico" ? [] : plan.equipo.filter((i) => {
    const suyo = armarInformePeriodo({ arbol: plan.plan.arbol, columnas: plan.columnas, periodo, registros, integrante: i.id, arrastre: reglas.avance });
    if (suyo.filas.length === 0) return false;
    const inf = informes.find((x) => x.periodo === periodo && x.egresadoId === i.id);
    return !inf || inf.estado === "observado";
  });
  if (faltan.length > 0) return { success: false, error: `Falta el informe individual de: ${faltan.map((i) => i.nombre).join(", ")}.` };

  await guardarInforme(propuestaId, periodo, null);
  await registrarEvento({ propuestaId, actorId: plan.miId, actorRol: "egresado", tipo: "informe_enviado", descripcion: `Envió el informe ${modoInforme === "unico" ? "" : "general "}del período ${periodo} al asesor.`, referencia: `informe:${periodo}` });
  const { propuestas } = await import("@/lib/schema");
  const [p] = await db.select({ id: propuestas.id, asesorId: propuestas.asesorId, numero: propuestas.numero }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (p?.asesorId) await db.insert(notificaciones).values({ usuarioId: p.asesorId, tipo: "informe_plan_enviado", mensaje: `Propuesta #${p.id}: el equipo envió el informe general del período ${periodo}.` });
  await notificarEquipo(propuestaId, "informe_plan_enviado", `Se envió al asesor el informe general del período ${periodo}.`);
  revalidatePath("/egresado/ejecucion");
  return { success: true };
}

/** El asesor aprueba u observa el informe general del período. */
export async function revisarInformeGeneral(propuestaId: number, periodo: number, decision: "aprobar" | "observar", comentario: string): Promise<Resultado> {
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return res;
  const { plan, informes } = res.datos;
  if (plan.rol !== "asesor") return { success: false, error: "Solo el asesor asignado revisa el informe." };
  const bloqueo = await bloqueoCierre(propuestaId, ambitoInforme(res.datos, periodo));
  if (bloqueo) return bloqueo;
  const general = informes.find((i) => i.periodo === periodo && i.egresadoId === null);
  if (!general || general.estado !== "enviado") return { success: false, error: "El informe general no está pendiente de revisión." };
  const texto = comentario.trim();
  if (decision === "observar" && texto.length < 10) return { success: false, error: "Escribe la observación (al menos 10 caracteres)." };
  if (decision === "aprobar") {
    // R4f: con casillas del informe marcadas no se aprueba; y, si la ficha las pide, faltan las preguntas para el decanato.
    const [fila] = await db.select().from(informesPlan).where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, periodo), isNull(informesPlan.egresadoId)));
    const opciones = res.datos.revision.observacionesInforme;
    const marcadas = Array.isArray(fila?.casillasAsesor) ? opciones.filter((o) => (fila.casillasAsesor as unknown[]).includes(o.id)) : [];
    if (marcadas.length) return { success: false, error: `No puede aprobar el informe con casillas marcadas (${marcadas.map((o) => o.label).join("; ")}). Devuélvalo para corrección o desmárquelas si ya se corrigió.` };
    const ficha = await fichaDePropuesta(propuestaId);
    const pideDecanato = !!ficha?.definicion.etapas.find(esEtapaEjecucion)?.informe.comentariosDecanato?.activo;
    if (pideDecanato && validarComentariosCompletos(leerComentarios(fila?.comentariosDecanato), plan.propuesta.tipo).length > 0) {
      return { success: false, error: "Complete y guarde los comentarios del asesor para el decanato antes de aprobar el informe." };
    }
  }
  await db
    .update(informesPlan)
    .set({ estado: decision === "aprobar" ? "aprobado" : "observado", comentarioAsesor: texto || null, revisadoPor: plan.miId, revisadoEn: new Date() })
    .where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, periodo), isNull(informesPlan.egresadoId)));
  await registrarEvento({
    propuestaId,
    actorId: plan.miId,
    actorRol: "asesor",
    tipo: decision === "aprobar" ? "informe_aprobado" : "informe_observado",
    descripcion: `${decision === "aprobar" ? "Aprobó" : "Hizo observaciones a"} el informe del período ${periodo}.`.replace("a el ", "al "),
    detalle: texto || null,
    referencia: `informe:${periodo}`,
  });
  if (decision === "aprobar") {
    // El general aprueba también los individuales con los que se armó.
    await db
      .update(informesPlan)
      .set({ estado: "aprobado", revisadoPor: plan.miId, revisadoEn: new Date() })
      .where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, periodo), isNotNull(informesPlan.egresadoId)));
  }
  await notificarEquipo(
    propuestaId,
    decision === "aprobar" ? "informe_plan_aprobado" : "informe_plan_observado",
    decision === "aprobar" ? `El asesor aprobó el informe general del período ${periodo}.` : `El asesor hizo observaciones al informe general del período ${periodo}: ${texto}`
  );
  revalidatePath(`/asesor/ejecucion/${propuestaId}`);
  return { success: true };
}
