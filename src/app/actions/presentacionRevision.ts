"use server";

// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): el Decano programa la presentación de revisión y los participantes
// responden la convocatoria. Con todas las respuestas aceptadas queda confirmada; si alguien rechaza, el Decano la
// reprograma y la convocatoria anterior queda en el historial. Los avisos van dentro del sistema; el correo se agrega
// con el módulo de correo.
//
// CR3: el asesor envía las evidencias (fotos, fecha de realización y observaciones); el Decano o la administración
// aprueba o rechaza con justificación. Rechazada, el asesor solicita una nueva fecha y se abre el intento siguiente, sin
// límite. Solo la revisión aprobada se copia a informes_finales_ficha.presentaciones.revision: de eso dependen el
// dictamen, la presentación pública y la autorización (CF3–CF5).

import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { convocatoriasRevision, informesFinalesFicha, presentacionesRevision, propuestas, respuestasConvocatoria } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { fechaISOElSalvador, hoyISOElSalvador } from "@/lib/periodosPasantia";
import { leerPresentaciones, textoCita } from "@/lib/presentaciones";
import {
  MIN_MOTIVO_RECHAZO,
  MIN_JUSTIFICACION,
  MIN_NOTA_CONFIRMACION,
  EVIDENCIAS_MAX,
  TAMANO_MAXIMO_EVIDENCIA,
  TAMANO_MAXIMO_TOTAL_EVIDENCIAS,
  TIPOS_EVIDENCIA,
  validarEvidencias,
  NOMBRE_PAPEL,
  resumirRespuestas,
  textoLugar,
  todosAceptaron,
  validarConvocatoria,
  type DatosConvocatoria,
  type Papel,
} from "@/lib/presentacionRevision";
import { avisarUsuarios, decanoDePropuesta, esDecanoDe, participantesPosibles, puedeResolverRevision, resolutoresRevision } from "@/lib/presentacionRevisionServidor";
import { destinatariosPropuesta } from "@/lib/notificarEquipo";


type Resultado = { success: true } | { success: false; error: string };

function revalidar(propuestaId: number) {
  revalidatePath("/decano", "layout");
  revalidatePath(`/decano/revision/${propuestaId}`);
  revalidatePath(`/coordinador/propuestas/${propuestaId}`);
  revalidatePath(`/coordinador/seguimiento/${propuestaId}`);
  revalidatePath(`/admin/propuestas/${propuestaId}`);
  revalidatePath(`/asesor/informe-final/${propuestaId}`);
  revalidatePath("/egresado/informe-final");
}

async function intentoActual(propuestaId: number) {
  const [i] = await db.select().from(presentacionesRevision).where(eq(presentacionesRevision.propuestaId, propuestaId)).orderBy(desc(presentacionesRevision.intento)).limit(1);
  return i ?? null;
}

async function convocatoriaVigente(presentacionId: number) {
  const [c] = await db.select().from(convocatoriasRevision).where(and(eq(convocatoriasRevision.presentacionId, presentacionId), eq(convocatoriasRevision.vigente, true))).limit(1);
  return c ?? null;
}

/** Lo que el dictamen ya usa (CF3): la presentación de revisión aprobada (CR3) se copia a informes_finales_ficha.presentaciones. */
async function copiarAgenda(propuestaId: number, cita: { fecha: string; hora: string; lugar: string } | null, decanoId: number) {
  const [f] = await db.select({ id: informesFinalesFicha.id, presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
  if (!f) return;
  const p = leerPresentaciones(f.presentaciones);
  const { revision: _quitada, ...resto } = p;
  void _quitada;
  const nuevo = cita ? { ...p, revision: { ...cita, fijadaEn: new Date().toISOString(), fijadaPor: decanoId } } : resto;
  await db.update(informesFinalesFicha).set({ presentaciones: nuevo, actualizadoEn: new Date() }).where(eq(informesFinalesFicha.id, f.id));
}

async function confirmar(propuestaId: number, intentoId: number, convocatoria: typeof convocatoriasRevision.$inferSelect, actorId: number, manual: { nota: string } | null) {
  await db.update(presentacionesRevision).set({
    estado: "confirmada", confirmadaEn: new Date(), confirmadaManual: !!manual, notaConfirmacion: manual?.nota ?? null, actualizadoEn: new Date(),
  }).where(eq(presentacionesRevision.id, intentoId));
  const lugar = textoLugar(convocatoria.modalidad, convocatoria.lugar);
  const texto = textoCita({ fecha: convocatoria.fecha, hora: convocatoria.hora, lugar });
  await registrarEvento({
    propuestaId, actorId: manual ? actorId : null, actorRol: manual ? "decano" : "sistema", tipo: "presentacion_revision_confirmada",
    descripcion: manual ? `El Decano confirmó la presentación de revisión sin todas las respuestas: ${texto}.` : `Todos los participantes aceptaron. Presentación de revisión confirmada: ${texto}.`,
    detalle: manual?.nota ?? null, referencia: `revision:${intentoId}`,
  });
  const [prop] = await db.select({ titulo: propuestas.titulo }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const participantes = await db.select({ usuarioId: respuestasConvocatoria.usuarioId }).from(respuestasConvocatoria).where(eq(respuestasConvocatoria.convocatoriaId, convocatoria.id));
  const obs = convocatoria.observaciones?.trim() ? ` Observaciones: ${convocatoria.observaciones.trim()}` : "";
  await avisarUsuarios(participantes.map((p) => p.usuarioId), `Presentación de revisión confirmada de «${prop?.titulo ?? "Sin título"}»: ${texto}.${obs}`);
}

/**
 * Decano: programa la presentación (o la reprograma). Los participantes obligatorios van siempre; la coordinación y la
 * administración, si el Decano los deja marcados. El Decano queda aceptado al programar.
 */
export async function programarPresentacionRevision(propuestaId: number, datos: DatosConvocatoria, participantes: number[]): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId || session.rol !== "decano" || !(await esDecanoDe(session.userId, propuestaId))) return { success: false, error: "Solo el Decano de la facultad programa la presentación de revisión." };
    const intento = await intentoActual(propuestaId);
    if (!intento || !["solicitada", "programada", "confirmada"].includes(intento.estado)) return { success: false, error: "No hay una solicitud de presentación de revisión por programar." };
    const [f] = await db.select({ presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
    if (f && leerPresentaciones(f.presentaciones).dictamen) return { success: false, error: "El asesor ya subió el dictamen: la presentación de revisión ya no se reprograma." };
    const error = validarConvocatoria(datos, hoyISOElSalvador());
    if (error) return { success: false, error };

    const posibles = await participantesPosibles(propuestaId);
    const elegidos = posibles.filter((p) => p.obligatorio || participantes.includes(p.usuarioId));
    if (!elegidos.some((p) => p.papel === "egresado") || !elegidos.some((p) => p.papel === "asesor")) return { success: false, error: "El trabajo no tiene asesor o equipo asignado." };

    const anterior = await convocatoriaVigente(intento.id);
    const [ultima] = await db.select({ version: convocatoriasRevision.version }).from(convocatoriasRevision).where(eq(convocatoriasRevision.presentacionId, intento.id)).orderBy(desc(convocatoriasRevision.version)).limit(1);
    if (anterior) await db.update(convocatoriasRevision).set({ vigente: false }).where(eq(convocatoriasRevision.id, anterior.id));
    const [conv] = await db.insert(convocatoriasRevision).values({
      presentacionId: intento.id, version: (ultima?.version ?? 0) + 1, fecha: datos.fecha, hora: datos.hora, modalidad: datos.modalidad,
      lugar: datos.lugar.trim(), observaciones: datos.observaciones.trim() || null, creadaPor: session.userId, vigente: true,
    }).returning();
    await db.insert(respuestasConvocatoria).values(elegidos.map((p) => ({
      convocatoriaId: conv.id, usuarioId: p.usuarioId, papel: p.papel,
      respuesta: p.usuarioId === session.userId ? "aceptada" : "pendiente",
      respondidaEn: p.usuarioId === session.userId ? new Date() : null,
    })));
    await db.update(presentacionesRevision).set({ estado: "programada", confirmadaEn: null, confirmadaManual: false, notaConfirmacion: null, actualizadoEn: new Date() }).where(eq(presentacionesRevision.id, intento.id));

    const lugar = textoLugar(conv.modalidad, conv.lugar);
    const texto = textoCita({ fecha: conv.fecha, hora: conv.hora, lugar });
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: "decano", tipo: anterior ? "presentacion_revision_reprogramada" : "presentacion_revision_programada",
      descripcion: `${anterior ? "Reprogramó" : "Programó"} la presentación de revisión: ${texto}. Convocó a ${elegidos.length} participantes.`,
      detalle: conv.observaciones, referencia: `revision:${intento.id}`,
    });
    const [prop] = await db.select({ titulo: propuestas.titulo }).from(propuestas).where(eq(propuestas.id, propuestaId));
    await avisarUsuarios(
      elegidos.filter((p) => p.usuarioId !== session.userId).map((p) => p.usuarioId),
      `${anterior ? "Cambió la convocatoria de" : "Convocatoria a"} la presentación de revisión de «${prop?.titulo ?? "Sin título"}»: ${texto}. Confirme si asistirá en la sección «Presentación de resultados» del proceso.`,
    );
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("programarPresentacionRevision:", e);
    return { success: false, error: "No se pudo programar la presentación de revisión." };
  }
}

/** Participante: acepta o rechaza la convocatoria vigente. Puede cambiar su respuesta mientras no esté confirmada. */
export async function responderConvocatoriaRevision(convocatoriaId: number, aceptar: boolean, motivo: string): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId) return { success: false, error: "No autorizado" };
    const [conv] = await db.select().from(convocatoriasRevision).where(eq(convocatoriasRevision.id, convocatoriaId));
    if (!conv || !conv.vigente) return { success: false, error: "Esta convocatoria ya fue reemplazada por otra." };
    const [intento] = await db.select().from(presentacionesRevision).where(eq(presentacionesRevision.id, conv.presentacionId));
    if (!intento || intento.estado !== "programada") return { success: false, error: "La convocatoria ya no admite respuestas." };
    const [mia] = await db.select().from(respuestasConvocatoria).where(and(eq(respuestasConvocatoria.convocatoriaId, conv.id), eq(respuestasConvocatoria.usuarioId, session.userId)));
    if (!mia) return { success: false, error: "No está convocado a esta presentación." };
    const texto = motivo.trim();
    if (!aceptar && texto.length < MIN_MOTIVO_RECHAZO) return { success: false, error: `Indique por qué no puede asistir (al menos ${MIN_MOTIVO_RECHAZO} caracteres).` };

    await db.update(respuestasConvocatoria).set({ respuesta: aceptar ? "aceptada" : "rechazada", motivo: aceptar ? null : texto, respondidaEn: new Date() }).where(eq(respuestasConvocatoria.id, mia.id));
    const propuestaId = intento.propuestaId;
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol, tipo: "convocatoria_revision_respondida",
      descripcion: `${NOMBRE_PAPEL[mia.papel as Papel]}: ${aceptar ? "aceptó" : "rechazó"} la convocatoria a la presentación de revisión.`,
      detalle: aceptar ? null : texto, referencia: `revision:${intento.id}`,
    });

    const todas = await db.select({ respuesta: respuestasConvocatoria.respuesta }).from(respuestasConvocatoria).where(eq(respuestasConvocatoria.convocatoriaId, conv.id));
    if (todosAceptaron(resumirRespuestas(todas))) {
      await confirmar(propuestaId, intento.id, conv, session.userId, null);
    } else if (!aceptar) {
      const [prop] = await db.select({ titulo: propuestas.titulo }).from(propuestas).where(eq(propuestas.id, propuestaId));
      await avisarUsuarios([conv.creadaPor], `${session.nombreCompleto} no puede asistir a la presentación de revisión de «${prop?.titulo ?? "Sin título"}»: ${texto}. Reprograme la convocatoria.`);
    }
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("responderConvocatoriaRevision:", e);
    return { success: false, error: "No se pudo guardar su respuesta." };
  }
}

/** Decano: confirma la convocatoria aunque falten respuestas (nadie la rechazó). Queda anotado con su nota. */
export async function confirmarRevisionSinTodas(propuestaId: number, nota: string): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId || session.rol !== "decano" || !(await esDecanoDe(session.userId, propuestaId))) return { success: false, error: "Solo el Decano de la facultad confirma la presentación." };
    const intento = await intentoActual(propuestaId);
    if (!intento || intento.estado !== "programada") return { success: false, error: "No hay una convocatoria enviada por confirmar." };
    const conv = await convocatoriaVigente(intento.id);
    if (!conv) return { success: false, error: "No hay una convocatoria enviada por confirmar." };
    const resumen = resumirRespuestas(await db.select({ respuesta: respuestasConvocatoria.respuesta }).from(respuestasConvocatoria).where(eq(respuestasConvocatoria.convocatoriaId, conv.id)));
    if (resumen.rechazadas > 0) return { success: false, error: "Alguien rechazó la convocatoria: reprográmela." };
    const texto = nota.trim();
    if (texto.length < MIN_NOTA_CONFIRMACION) return { success: false, error: `Explique por qué confirma sin todas las respuestas (al menos ${MIN_NOTA_CONFIRMACION} caracteres).` };
    await confirmar(propuestaId, intento.id, conv, session.userId, { nota: texto });
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("confirmarRevisionSinTodas:", e);
    return { success: false, error: "No se pudo confirmar la presentación." };
  }
}

// ───────────── CR3: evidencias y resolución ─────────────

/** Asesor: envía las evidencias de la presentación ya realizada (imágenes, fecha y observaciones) para autorizar. */
export async function enviarEvidenciasRevision(propuestaId: number, formData: FormData): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId) return { success: false, error: "No autorizado" };
    const [prop] = await db.select({ asesorId: propuestas.asesorId, titulo: propuestas.titulo, autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
    if (!prop || session.rol !== "asesor" || prop.asesorId !== session.userId) return { success: false, error: "Solo el asesor del trabajo envía las evidencias." };
    if (prop.autorizada) return { success: false, error: "La impresión ya está autorizada: el proceso terminó." };
    const intento = await intentoActual(propuestaId);
    if (!intento || intento.estado !== "confirmada") return { success: false, error: "Las evidencias se envían cuando la presentación de revisión está confirmada." };

    const realizadaEl = String(formData.get("realizadaEl") ?? "");
    const observaciones = String(formData.get("observaciones") ?? "").trim();
    const archivos = formData.getAll("imagenes").filter((a): a is File => a instanceof File && a.size > 0);
    const error = validarEvidencias({ realizadaEl, imagenes: archivos.length, observaciones }, hoyISOElSalvador(), fechaISOElSalvador(intento.solicitadaEn));
    if (error) return { success: false, error };
    if (archivos.length > EVIDENCIAS_MAX) return { success: false, error: `Se admiten hasta ${EVIDENCIAS_MAX} imágenes.` };
    for (const a of archivos) {
      if (!TIPOS_EVIDENCIA.includes(a.type)) return { success: false, error: `«${a.name}» no es PNG ni JPG.` };
      if (a.size > TAMANO_MAXIMO_EVIDENCIA) return { success: false, error: `«${a.name}» pasa de 5 MB.` };
    }
    if (archivos.reduce((s, a) => s + a.size, 0) > TAMANO_MAXIMO_TOTAL_EVIDENCIAS) return { success: false, error: "Las imágenes juntas pasan de 14 MB." };
    const evidencias = await Promise.all(archivos.map(async (a) => ({ url: `data:${a.type};base64,${Buffer.from(await a.arrayBuffer()).toString("base64")}`, nombre: a.name })));

    await db.update(presentacionesRevision).set({
      estado: "realizada", evidencias, realizadaEl, observacionesEvidencias: observaciones || null, evidenciasEnviadasEn: new Date(), actualizadoEn: new Date(),
    }).where(eq(presentacionesRevision.id, intento.id));
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: "asesor", tipo: "presentacion_revision_evidencias",
      descripcion: `Envió las evidencias de la presentación de revisión (${archivos.length} ${archivos.length === 1 ? "imagen" : "imágenes"}), realizada el ${realizadaEl.split("-").reverse().join("/")}.`,
      detalle: observaciones || null, referencia: `revision:${intento.id}`,
    });
    await avisarUsuarios(await resolutoresRevision(propuestaId), `El asesor envió las evidencias de la presentación de revisión de «${prop.titulo ?? "Sin título"}». Apruébela o recházela.`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("enviarEvidenciasRevision:", e);
    return { success: false, error: "No se pudieron enviar las evidencias." };
  }
}

/** Decano o administración: aprueba la revisión (comentario opcional) o la rechaza con justificación. */
export async function resolverRevision(propuestaId: number, aprobar: boolean, justificacion: string): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId || !(await puedeResolverRevision(propuestaId))) return { success: false, error: "Solo el Decano o la administración aprueba la presentación de revisión." };
    const intento = await intentoActual(propuestaId);
    if (!intento || intento.estado !== "realizada") return { success: false, error: "No hay evidencias por resolver." };
    const texto = justificacion.trim();
    if (!aprobar && texto.length < MIN_JUSTIFICACION) return { success: false, error: `Justifique el rechazo (al menos ${MIN_JUSTIFICACION} caracteres).` };
    if (texto.length > 2000) return { success: false, error: "La justificación admite hasta 2000 caracteres." };

    await db.update(presentacionesRevision).set({
      estado: aprobar ? "aprobada" : "rechazada", resueltaPor: session.userId, resueltaEn: new Date(), justificacion: texto || null, actualizadoEn: new Date(),
    }).where(eq(presentacionesRevision.id, intento.id));
    if (aprobar) {
      const conv = await convocatoriaVigente(intento.id);
      if (conv) await copiarAgenda(propuestaId, { fecha: intento.realizadaEl ?? conv.fecha, hora: conv.hora, lugar: textoLugar(conv.modalidad, conv.lugar) }, session.userId);
    }
    const quien = session.rol === "decano" ? "El Decano" : "La administración";
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: session.rol, tipo: aprobar ? "presentacion_revision_aprobada" : "presentacion_revision_rechazada",
      descripcion: aprobar
        ? `${quien} aprobó la presentación de revisión (intento ${intento.intento}).`
        : `${quien} rechazó la presentación de revisión (intento ${intento.intento}). El asesor debe solicitar una nueva fecha.`,
      detalle: texto || null, referencia: `revision:${intento.id}`,
    });
    const [prop] = await db.select({ titulo: propuestas.titulo, asesorId: propuestas.asesorId, coordinadorId: propuestas.coordinadorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
    const titulo = prop?.titulo ?? "Sin título";
    const equipo = await destinatariosPropuesta(propuestaId);
    const destinatarios = [...equipo, prop?.asesorId, prop?.coordinadorId].filter((x): x is number => !!x && x !== session.userId);
    await avisarUsuarios(destinatarios, aprobar
      ? `Se aprobó la presentación de revisión de «${titulo}». El asesor ya puede subir el dictamen de finalización.`
      : `Se rechazó la presentación de revisión de «${titulo}»: ${texto} El asesor debe solicitar una nueva fecha de revisión.`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("resolverRevision:", e);
    return { success: false, error: "No se pudo guardar la resolución." };
  }
}

/** Asesor: con la revisión rechazada, solicita una nueva fecha. Se crea el intento siguiente y llega al Decano. */
export async function solicitarNuevaRevision(propuestaId: number): Promise<Resultado> {
  try {
    const session = await getSession();
    if (!session?.userId) return { success: false, error: "No autorizado" };
    const [prop] = await db.select({ asesorId: propuestas.asesorId, titulo: propuestas.titulo }).from(propuestas).where(eq(propuestas.id, propuestaId));
    if (!prop || session.rol !== "asesor" || prop.asesorId !== session.userId) return { success: false, error: "Solo el asesor del trabajo solicita una nueva fecha." };
    const intento = await intentoActual(propuestaId);
    if (!intento || intento.estado !== "rechazada") return { success: false, error: "Solo se solicita una nueva fecha cuando la revisión fue rechazada." };
    const numero = intento.intento + 1;
    const creadas = await db.insert(presentacionesRevision).values({ propuestaId, intento: numero, estado: "solicitada", solicitadaPor: session.userId }).onConflictDoNothing().returning({ id: presentacionesRevision.id });
    if (!creadas.length) return { success: false, error: "La nueva fecha ya se solicitó." };
    await registrarEvento({
      propuestaId, actorId: session.userId, actorRol: "asesor", tipo: "presentacion_revision_solicitada",
      descripcion: `Solicitó una nueva fecha para la presentación de revisión (intento ${numero}).`, referencia: `revision:${creadas[0].id}`,
    });
    const titulo = prop.titulo ?? "Sin título";
    await avisarUsuarios(await destinatariosPropuesta(propuestaId), `Se está solicitando una nueva fecha para su presentación de revisión de «${titulo}» (intento ${numero}).`);
    const decano = await decanoDePropuesta(propuestaId);
    if (decano) await avisarUsuarios([decano.id], `Nueva solicitud de presentación de revisión (intento ${numero}): «${titulo}». Prográmela en su bandeja.`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("solicitarNuevaRevision:", e);
    return { success: false, error: "No se pudo solicitar la nueva fecha." };
  }
}
