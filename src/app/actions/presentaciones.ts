"use server";

// CF3 (specs/CIERRE_PROCESO.md): agenda de presentaciones de proyecto e investigación, después de que el asesor aprueba
// el informe final. El coordinador fija la presentación de revisión; el asesor sube el dictamen de finalización y
// programa la presentación pública. Cada paso queda en la línea de tiempo y se avisa a las partes.

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { informesFinalesFicha, notificaciones, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { trabajoHabilitado } from "@/lib/reglasCohorteServidor";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import {
  leerPresentaciones,
  textoCita,
  TAMANO_MAXIMO_DICTAMEN,
  TIPOS_DICTAMEN,
  validarCita,
  type Presentaciones,
} from "@/lib/presentaciones";
import {
  faltantesRegistro,
  leerRegistro,
  limpiarTextos,
  MAX_IMAGENES,
  registroVacio,
  TAMANO_MAXIMO_IMAGEN,
  TIPOS_IMAGEN,
  type ClaveImagenes,
  type PreguntaRespuesta,
  type RegistroPublica,
} from "@/lib/presentacionPublica";

type Resultado = { success: true } | { success: false; error: string };

interface Contexto {
  usuarioId: number;
  rol: string;
  prop: typeof propuestas.$inferSelect;
  filaId: number;
  p: Presentaciones;
}

async function contexto(propuestaId: number, quien: "coordinacion" | "asesor"): Promise<Contexto | { error: string }> {
  const session = await getSession();
  if (!session?.userId) return { error: "No autorizado" };
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop) return { error: "Propuesta no encontrada." };
  if (prop.tipo === "pasantia") return { error: "La pasantía no tiene presentaciones." };
  if (quien === "asesor" && !(session.rol === "asesor" && prop.asesorId === session.userId)) return { error: "Solo el asesor del trabajo puede hacerlo." };
  if (quien === "coordinacion" && !(await puedeVerProceso(propuestaId))) return { error: "No tiene permisos sobre este proceso." };
  const [fila] = await db.select({ id: informesFinalesFicha.id, estado: informesFinalesFicha.estado, presentaciones: informesFinalesFicha.presentaciones })
    .from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId)).limit(1);
  if (!fila || fila.estado !== "aprobado") return { error: "La agenda se habilita cuando el asesor aprueba el informe final." };
  if (prop.impresionAutorizadaEn) return { error: "La impresión ya está autorizada: el proceso terminó." };
  return { usuarioId: session.userId, rol: session.rol, prop, filaId: fila.id, p: leerPresentaciones(fila.presentaciones) };
}

async function guardar(ctx: Contexto, p: Presentaciones) {
  await db.update(informesFinalesFicha).set({ presentaciones: p, actualizadoEn: new Date() }).where(eq(informesFinalesFicha.id, ctx.filaId));
}

function revalidar(propuestaId: number) {
  revalidatePath(`/coordinador/seguimiento/${propuestaId}`);
  revalidatePath(`/coordinador/asignadas/${propuestaId}`);
  revalidatePath(`/asesor/informe-final/${propuestaId}`);
  revalidatePath("/egresado/informe-final");
}

async function avisarAsesor(prop: typeof propuestas.$inferSelect, mensaje: string) {
  if (!prop.asesorId) return;
  await db.insert(notificaciones).values({ usuarioId: prop.asesorId, tipo: "presentaciones", mensaje, leida: false, creadoEn: new Date() });
}

async function avisarCoordinador(prop: typeof propuestas.$inferSelect, mensaje: string) {
  if (!prop.coordinadorId) return;
  await db.insert(notificaciones).values({ usuarioId: prop.coordinadorId, tipo: "presentaciones", mensaje, leida: false, creadoEn: new Date() });
}

/** Coordinador: fecha, hora y lugar de la presentación de revisión. Se puede cambiar mientras la pública no esté programada. */
export async function fijarPresentacionRevision(propuestaId: number, datos: { fecha: string; hora: string; lugar: string }): Promise<Resultado> {
  try {
    const ctx = await contexto(propuestaId, "coordinacion");
    if ("error" in ctx) return { success: false, error: ctx.error };
    if (ctx.p.publica) return { success: false, error: "La presentación pública ya está programada: la de revisión ya no se cambia." };
    const error = validarCita(datos, hoyISOElSalvador());
    if (error) return { success: false, error };
    const cita = { fecha: datos.fecha, hora: datos.hora, lugar: datos.lugar.trim(), fijadaEn: new Date().toISOString(), fijadaPor: ctx.usuarioId };
    const cambio = !!ctx.p.revision;
    await guardar(ctx, { ...ctx.p, revision: cita });
    const texto = textoCita(cita);
    await registrarEvento({
      propuestaId, actorId: ctx.usuarioId, actorRol: ctx.rol === "admin" ? "admin" : "coordinador", tipo: "presentacion_revision_fijada",
      descripcion: `${cambio ? "Cambió" : "Fijó"} la presentación de revisión: ${texto}.`, referencia: "presentacion:revision",
    });
    const mensaje = `${cambio ? "Cambió la fecha de" : "Se fijó"} la presentación de revisión de «${ctx.prop.titulo}»: ${texto}.`;
    await notificarEquipo(propuestaId, "presentaciones", mensaje);
    await avisarAsesor(ctx.prop, mensaje);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("fijarPresentacionRevision:", e);
    return { success: false, error: "No se pudo guardar la presentación de revisión." };
  }
}

/** Asesor: sube el dictamen aprobado de finalización (PDF o imagen, firmado). */
export async function subirDictamenFinalizacion(propuestaId: number, formData: FormData): Promise<Resultado> {
  try {
    const ctx = await contexto(propuestaId, "asesor");
    if ("error" in ctx) return { success: false, error: ctx.error };
    const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueo) return { success: false, error: bloqueo };
    if (!ctx.p.revision) return { success: false, error: "Primero la coordinación fija la presentación de revisión." };
    if (leerRegistro(ctx.p.registro)?.enviadoEn) return { success: false, error: "El registro de la presentación pública ya se envió." };
    const archivo = formData.get("archivo");
    if (!(archivo instanceof File) || archivo.size === 0) return { success: false, error: "Elija el archivo del dictamen." };
    if (!TIPOS_DICTAMEN.includes(archivo.type)) return { success: false, error: "El dictamen debe ser PDF, PNG o JPG." };
    if (archivo.size > TAMANO_MAXIMO_DICTAMEN) return { success: false, error: "El archivo pasa de 5 MB." };
    const url = `data:${archivo.type};base64,${Buffer.from(await archivo.arrayBuffer()).toString("base64")}`;
    await guardar(ctx, { ...ctx.p, dictamen: { url, nombre: archivo.name, subidoEn: new Date().toISOString(), subidoPor: ctx.usuarioId } });
    await registrarEvento({
      propuestaId, actorId: ctx.usuarioId, actorRol: "asesor", tipo: "dictamen_finalizacion_subido",
      descripcion: `Subió el dictamen aprobado de finalización (${archivo.name}).`, referencia: "presentacion:dictamen",
    });
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("subirDictamenFinalizacion:", e);
    return { success: false, error: "No se pudo subir el dictamen." };
  }
}

/** Asesor: quita el dictamen mientras la presentación pública no esté programada. */
export async function quitarDictamenFinalizacion(propuestaId: number): Promise<Resultado> {
  const ctx = await contexto(propuestaId, "asesor");
  if ("error" in ctx) return { success: false, error: ctx.error };
  if (ctx.p.publica) return { success: false, error: "Con la presentación pública programada, el dictamen solo se reemplaza." };
  if (leerRegistro(ctx.p.registro)?.enviadoEn) return { success: false, error: "El registro de la presentación pública ya se envió." };
  const { dictamen: _quitado, ...resto } = ctx.p;
  void _quitado;
  await guardar(ctx, resto);
  revalidar(propuestaId);
  return { success: true };
}

/** Asesor: programa (o cambia) la presentación pública. Necesita el dictamen; no antes de la presentación de revisión. */
export async function programarPresentacionPublica(propuestaId: number, datos: { fecha: string; hora: string; lugar: string }): Promise<Resultado> {
  try {
    const ctx = await contexto(propuestaId, "asesor");
    if ("error" in ctx) return { success: false, error: ctx.error };
    const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueo) return { success: false, error: bloqueo };
    if (!ctx.p.revision) return { success: false, error: "Primero la coordinación fija la presentación de revisión." };
    if (!ctx.p.dictamen) return { success: false, error: "Suba primero el dictamen aprobado de finalización." };
    if (leerRegistro(ctx.p.registro)?.enviadoEn) return { success: false, error: "El equipo ya envió el registro de la presentación pública." };
    const hoy = hoyISOElSalvador();
    const desde = ctx.p.revision.fecha > hoy ? ctx.p.revision.fecha : hoy;
    const error = validarCita(datos, desde, desde === hoy ? "hoy" : "la presentación de revisión");
    if (error) return { success: false, error };
    const cita = { fecha: datos.fecha, hora: datos.hora, lugar: datos.lugar.trim(), fijadaEn: new Date().toISOString(), fijadaPor: ctx.usuarioId };
    const cambio = !!ctx.p.publica;
    await guardar(ctx, { ...ctx.p, publica: cita });
    const texto = textoCita(cita);
    await registrarEvento({
      propuestaId, actorId: ctx.usuarioId, actorRol: "asesor", tipo: "presentacion_publica_programada",
      descripcion: `${cambio ? "Cambió" : "Programó"} la presentación pública: ${texto}.`, referencia: "presentacion:publica",
    });
    const mensaje = `${cambio ? "Cambió la fecha de" : "Se programó"} la presentación pública de «${ctx.prop.titulo}»: ${texto}.`;
    await notificarEquipo(propuestaId, "presentaciones", mensaje + (cambio ? "" : " Después de presentar, llene la sección «Presentación pública»."));
    await avisarCoordinador(ctx.prop, mensaje);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("programarPresentacionPublica:", e);
    return { success: false, error: "No se pudo programar la presentación pública." };
  }
}

// ───────────── CF4: registro de la presentación pública (el líder o quien trabaja solo) ─────────────

async function contextoLider(propuestaId: number): Promise<{ ctx: Contexto; registro: RegistroPublica } | { error: string }> {
  const session = await getSession();
  if (!session?.userId || session.rol !== "egresado") return { error: "No autorizado" };
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId)).limit(1);
  if (!prop || prop.tipo === "pasantia") return { error: "Propuesta no encontrada." };
  if (prop.egresadoId !== session.userId) return { error: "La presentación pública la registra el líder del equipo." };
  if (prop.impresionAutorizadaEn) return { error: "La impresión ya está autorizada: el proceso terminó." };
  const [fila] = await db.select({ id: informesFinalesFicha.id, estado: informesFinalesFicha.estado, presentaciones: informesFinalesFicha.presentaciones })
    .from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId)).limit(1);
  if (!fila || fila.estado !== "aprobado") return { error: "El informe final todavía no está aprobado." };
  const p = leerPresentaciones(fila.presentaciones);
  if (!p.revision || !p.dictamen || !p.publica) return { error: "La presentación pública todavía no está programada." };
  const registro = leerRegistro(p.registro) ?? registroVacio(p.publica);
  if (registro.enviadoEn) return { error: "La presentación pública ya se envió a la coordinación." };
  const bloqueo = await trabajoHabilitado(propuestaId, "informe_final");
  if (bloqueo) return { error: bloqueo };
  return { ctx: { usuarioId: session.userId, rol: "egresado", prop, filaId: fila.id, p }, registro };
}

async function guardarRegistro(ctx: Contexto, registro: RegistroPublica) {
  await guardar(ctx, { ...ctx.p, registro: { ...registro, actualizadoEn: new Date().toISOString(), actualizadoPor: ctx.usuarioId } });
}

/** Guarda los textos del registro (borrador). */
export async function guardarRegistroPublica(propuestaId: number, datos: { fecha: string; hora: string; lugar: string; publico: string; descripcion: string; preguntas: PreguntaRespuesta[] }): Promise<Resultado> {
  try {
    const r = await contextoLider(propuestaId);
    if ("error" in r) return { success: false, error: r.error };
    const limpio = limpiarTextos(datos);
    if (!limpio.ok) return { success: false, error: limpio.error };
    await guardarRegistro(r.ctx, { ...r.registro, ...limpio.valor });
    await registrarEvento({
      propuestaId, actorId: r.ctx.usuarioId, actorRol: "egresado", tipo: "presentacion_publica_borrador",
      descripcion: "Guardó el registro de la presentación pública.", referencia: "presentacion:registro", agruparMinutos: 60,
    });
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("guardarRegistroPublica:", e);
    return { success: false, error: "No se pudo guardar." };
  }
}

/** Agrega fotografías o páginas de la lista de asistencia. */
export async function subirImagenesRegistro(propuestaId: number, clave: ClaveImagenes, formData: FormData): Promise<Resultado> {
  try {
    if (clave !== "fotos" && clave !== "asistencia") return { success: false, error: "Tipo de imagen no válido." };
    const r = await contextoLider(propuestaId);
    if ("error" in r) return { success: false, error: r.error };
    const archivos = formData.getAll("archivos").filter((a): a is File => a instanceof File && a.size > 0);
    if (archivos.length === 0) return { success: false, error: "Elija al menos una imagen." };
    const max = MAX_IMAGENES[clave];
    if (r.registro[clave].length + archivos.length > max) return { success: false, error: `Se admiten hasta ${max} ${clave === "fotos" ? "fotografías" : "páginas de la lista"}.` };
    for (const a of archivos) {
      if (!TIPOS_IMAGEN.includes(a.type)) return { success: false, error: `«${a.name}» no es PNG ni JPG.` };
      if (a.size > TAMANO_MAXIMO_IMAGEN) return { success: false, error: `«${a.name}» pasa de 5 MB.` };
    }
    const nuevas = await Promise.all(archivos.map(async (a) => ({ url: `data:${a.type};base64,${Buffer.from(await a.arrayBuffer()).toString("base64")}`, nombre: a.name })));
    await guardarRegistro(r.ctx, { ...r.registro, [clave]: [...r.registro[clave], ...nuevas] });
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("subirImagenesRegistro:", e);
    return { success: false, error: "No se pudieron subir las imágenes." };
  }
}

export async function quitarImagenRegistro(propuestaId: number, clave: ClaveImagenes, indice: number): Promise<Resultado> {
  if (clave !== "fotos" && clave !== "asistencia") return { success: false, error: "Tipo de imagen no válido." };
  const r = await contextoLider(propuestaId);
  if ("error" in r) return { success: false, error: r.error };
  if (!Number.isInteger(indice) || indice < 0 || indice >= r.registro[clave].length) return { success: false, error: "La imagen no existe." };
  await guardarRegistro(r.ctx, { ...r.registro, [clave]: r.registro[clave].filter((_, i) => i !== indice) });
  revalidar(propuestaId);
  return { success: true };
}

/** Envía el registro a la coordinación, que revisa y autoriza la impresión (CF5). */
export async function enviarRegistroPublica(propuestaId: number): Promise<Resultado> {
  try {
    const r = await contextoLider(propuestaId);
    if ("error" in r) return { success: false, error: r.error };
    const faltan = faltantesRegistro(r.registro, hoyISOElSalvador());
    if (faltan.length) return { success: false, error: `Falta: ${faltan.join("; ")}.` };
    await guardarRegistro(r.ctx, { ...r.registro, enviadoEn: new Date().toISOString(), enviadoPor: r.ctx.usuarioId, observacion: null });
    await registrarEvento({
      propuestaId, actorId: r.ctx.usuarioId, actorRol: "egresado", tipo: "presentacion_publica_enviada",
      descripcion: `Envió el registro de la presentación pública (${r.registro.fotos.length} fotografías, ${r.registro.preguntas.length} preguntas).`, referencia: "presentacion:registro",
    });
    const mensaje = `El equipo de «${r.ctx.prop.titulo}» envió el registro de la presentación pública. Revíselo para autorizar la impresión.`;
    await avisarCoordinador(r.ctx.prop, mensaje);
    await avisarAsesor(r.ctx.prop, `El equipo de «${r.ctx.prop.titulo}» envió el registro de la presentación pública a la coordinación.`);
    await notificarEquipo(propuestaId, "presentaciones", `Se envió a la coordinación el registro de la presentación pública de «${r.ctx.prop.titulo}».`);
    revalidar(propuestaId);
    return { success: true };
  } catch (e) {
    console.error("enviarRegistroPublica:", e);
    return { success: false, error: "No se pudo enviar." };
  }
}
