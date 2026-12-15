"use server";

// Cambios al cronograma de proyecto e investigación (CC3, specs/CAMBIOS_CRONOGRAMA.md). Durante la ejecución, el líder
// (sobre cualquier nodo) o el responsable (sobre lo suyo) solicita reprogramar, agregar, quitar o modificar; el asesor
// lo aprueba o lo rechaza (CC4). Las reglas están en lib/fichas/cambiosPlan.ts.
import { randomUUID } from "crypto";
import { and, desc, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { entregasObjetivo, notificaciones, planesTrabajo, propuestas, registrosPlan, solicitudesCambioPlan, usuarios } from "@/lib/schema";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { getSession } from "@/lib/session";
import { registrarEvento } from "@/lib/bitacora";
import { trabajoHabilitado } from "@/lib/reglasCohorteServidor";
import { aISOLocal } from "@/lib/periodosPasantia";
import {
  columnasAbiertas, describirCambio, validarPedido, type ContextoCambio, type DetalleCambioPlan, type PedidoCambio, type TipoCambioPlan,
} from "@/lib/fichas/cambiosPlan";
import { getEjecucionProyecto, type DatosEjecucion } from "./ejecucionProyecto";
import { getPlanTrabajo } from "./planTrabajo";

export interface SolicitudCambioPlan {
  id: number;
  tipo: TipoCambioPlan;
  estado: "pendiente" | "aprobada" | "rechazada";
  nodoId: string;
  descripcion: string;
  detalle: DetalleCambioPlan;
  justificacion: string;
  documentoNombre: string;
  solicitante: string;
  creadaEn: string;
  respuestaAsesor: string | null;
  revisadoEn: string | null;
}

export interface DatosCambiosPlan {
  solicitudes: SolicitudCambioPlan[];
  /** El equipo puede solicitar ahora; si no, el motivo (null si no le corresponde). */
  puedeSolicitar: boolean;
  /** CC4: el asesor asignado puede aprobar o rechazar ahora. */
  puedeRevisar: boolean;
  motivo: string | null;
  /** Por columna del cronograma: se puede planificar en ella. */
  abiertas: boolean[];
  conRegistro: string[];
  informados: string[];
  pendientes: string[];
}

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string };

const TAMANO_MAXIMO_DOCUMENTO = 5 * 1024 * 1024;
const TIPOS_DOCUMENTO = ["application/pdf", "image/png", "image/jpeg"];

/** Documento de respaldo (respuesta 11): lo mismo que la nota del supervisor en pasantía. */
function errorDocumento(doc: { nombre?: unknown; dataUrl?: unknown } | null | undefined): string | null {
  if (!doc || typeof doc.dataUrl !== "string" || typeof doc.nombre !== "string" || !doc.nombre.trim()) {
    return "Adjunta el documento que respalda el cambio (nota de solicitud o de aprobación).";
  }
  const m = /^data:([a-z/+.-]+);base64,(.+)$/i.exec(doc.dataUrl);
  if (!m || !TIPOS_DOCUMENTO.includes(m[1].toLowerCase())) return "El documento de respaldo debe ser un PDF, PNG o JPG.";
  if (Math.floor((m[2].length * 3) / 4) > TAMANO_MAXIMO_DOCUMENTO) return "El documento de respaldo pasa de 5 MB.";
  return null;
}

/** Nodos con una solicitud pendiente (sin las de agregar). Al aprobar, sin la que se está aprobando. */
async function pendientesDe(propuestaId: number, excepto?: number): Promise<Set<string>> {
  const filas = await db
    .select({ nodoId: solicitudesCambioPlan.nodoId, tipo: solicitudesCambioPlan.tipo })
    .from(solicitudesCambioPlan)
    .where(and(eq(solicitudesCambioPlan.propuestaId, propuestaId), eq(solicitudesCambioPlan.estado, "pendiente"), ...(excepto ? [ne(solicitudesCambioPlan.id, excepto)] : [])));
  return new Set(filas.filter((f) => f.tipo !== "agregar").map((f) => f.nodoId));
}

/** Contexto de las reglas: columnas abiertas por calendario e informes, y el trabajo ya registrado por nodo. */
function contextoDe(d: DatosEjecucion, pendientes: Set<string>, comoLider = false): ContextoCambio {
  const cerrados = new Set(d.informes.filter((i) => i.estado === "enviado" || i.estado === "aprobado").map((i) => i.periodo));
  const { plan } = d;
  return {
    etapa: plan.etapa,
    columnas: plan.columnas,
    abiertas: columnasAbiertas(plan.columnas, d.diasColumna, d.periodos, d.periodoActual, cerrados, aISOLocal(new Date())),
    equipo: plan.equipo.map((i) => i.id),
    // Al aprobar (CC4) se revalida todo menos quién lo pidió, que ya se comprobó al solicitar.
    rol: comoLider || plan.rol === "lider" ? "lider" : "integrante",
    miId: plan.miId,
    conRegistro: new Set(d.registros.map((r) => r.nodoId)),
    informados: new Set(d.registros.filter((r) => r.estado !== "borrador").map((r) => r.nodoId)),
    pendientes,
  };
}

/** Solicitudes de la propuesta y lo que el formulario necesita. Para el equipo, el asesor y quien puede ver el plan. */
export async function getCambiosPlan(propuestaId: number): Promise<Resultado<{ datos: DatosCambiosPlan }>> {
  const res = await getEjecucionProyecto(propuestaId, { lectura: true });
  if (!res.success) return res;
  const d = res.datos;
  const equipo = d.plan.rol === "lider" || d.plan.rol === "integrante";
  const asesor = d.plan.rol === "asesor";
  const pendientes = await pendientesDe(propuestaId);
  const ctx = contextoDe(d, pendientes);
  const bloqueo = equipo || asesor ? (d.soloLectura ? "El proceso finalizó: el cronograma ya no cambia." : await trabajoHabilitado(propuestaId)) : null;

  const filas = await db
    .select({
      id: solicitudesCambioPlan.id, tipo: solicitudesCambioPlan.tipo, estado: solicitudesCambioPlan.estado, nodoId: solicitudesCambioPlan.nodoId,
      detalle: solicitudesCambioPlan.detalle, justificacion: solicitudesCambioPlan.justificacion, documentoNombre: solicitudesCambioPlan.documentoNombre,
      solicitante: usuarios.nombreCompleto, creadaEn: solicitudesCambioPlan.creadaEn, respuestaAsesor: solicitudesCambioPlan.respuestaAsesor,
      revisadoEn: solicitudesCambioPlan.revisadoEn,
    })
    .from(solicitudesCambioPlan)
    .innerJoin(usuarios, eq(solicitudesCambioPlan.solicitadoPor, usuarios.id))
    .where(eq(solicitudesCambioPlan.propuestaId, propuestaId))
    .orderBy(desc(solicitudesCambioPlan.creadaEn));

  return {
    success: true,
    datos: {
      solicitudes: filas.map((f) => {
        const detalle = f.detalle as DetalleCambioPlan;
        return {
          ...f,
          tipo: f.tipo as TipoCambioPlan,
          estado: f.estado as SolicitudCambioPlan["estado"],
          detalle,
          descripcion: describirCambio(detalle, d.plan.columnas),
          creadaEn: f.creadaEn.toISOString(),
          revisadoEn: f.revisadoEn?.toISOString() ?? null,
        };
      }),
      puedeSolicitar: equipo && !bloqueo,
      puedeRevisar: asesor && !bloqueo,
      motivo: bloqueo,
      abiertas: ctx.abiertas,
      conRegistro: [...ctx.conRegistro],
      informados: [...ctx.informados],
      pendientes: [...pendientes],
    },
  };
}

const numeros = (x: unknown): number[] | null => (Array.isArray(x) && x.length <= 200 && x.every((m) => typeof m === "number") ? (x as number[]) : null);
const texto = (x: unknown, max = 500) => (typeof x === "string" ? x.slice(0, max) : "");
const id = (x: unknown) => (typeof x === "string" && x.length > 0 && x.length <= 64 ? x : null);
const responsable = (x: unknown) => (typeof x === "number" && Number.isInteger(x) ? x : null);

/** Pedido recibido del navegador, con su forma comprobada. Los id de lo nuevo los pone el servidor. */
function leerPedido(x: unknown): PedidoCambio | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  switch (o.tipo) {
    case "reprogramar": {
      const nodoId = id(o.nodoId), montos = numeros(o.montos);
      return nodoId && montos ? { tipo: "reprogramar", nodoId, montos } : null;
    }
    case "quitar": {
      const nodoId = id(o.nodoId);
      return nodoId ? { tipo: "quitar", nodoId } : null;
    }
    case "modificar": {
      const nodoId = id(o.nodoId);
      const montos = o.montos == null ? null : numeros(o.montos);
      if (!nodoId || (o.montos != null && !montos)) return null;
      return { tipo: "modificar", nodoId, titulo: typeof o.titulo === "string" ? texto(o.titulo) : null, montos };
    }
    case "agregar": {
      const padreId = id(o.padreId);
      const n = (o.nuevo ?? {}) as Record<string, unknown>;
      const a = n.actividad as Record<string, unknown> | undefined;
      const montos = numeros(n.montos ?? []);
      if (!padreId || !montos) return null;
      const actividad = a
        ? { id: randomUUID(), titulo: texto(a.titulo), responsable: responsable(a.responsable), montos: numeros(a.montos) ?? [], documento: texto(a.documento, 300) || undefined }
        : undefined;
      return {
        tipo: "agregar",
        padreId,
        nuevo: { id: randomUUID(), titulo: texto(n.titulo), responsable: responsable(n.responsable), montos, documento: texto(n.documento, 300) || undefined, actividad },
      };
    }
    default:
      return null;
  }
}

export async function solicitarCambioPlan(
  propuestaId: number,
  entrada: { pedido: unknown; justificacion: string; documento: { nombre: string; dataUrl: string } | null; registroId?: number | null; entregaId?: number | null },
): Promise<Resultado> {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueo = await trabajoHabilitado(propuestaId);
    if (bloqueo) return { success: false, error: bloqueo };
    const res = await getEjecucionProyecto(propuestaId);
    if (!res.success) return res;
    const d = res.datos;
    if (d.plan.rol !== "lider" && d.plan.rol !== "integrante") return { success: false, error: "Solo el equipo solicita cambios a su cronograma." };

    const justificacion = typeof entrada.justificacion === "string" ? entrada.justificacion.trim() : "";
    if (justificacion.length < 15) return { success: false, error: "Justifica el cambio con al menos 15 caracteres." };
    if (justificacion.length > 4000) return { success: false, error: "La justificación pasa de 4000 caracteres." };
    const errDoc = errorDocumento(entrada.documento);
    if (errDoc) return { success: false, error: errDoc };
    const pedido = leerPedido(entrada.pedido);
    if (!pedido) return { success: false, error: "La solicitud recibida no tiene una forma válida. Recarga la página." };

    let registroId: number | null = null;
    if (entrada.registroId != null) {
      const [r] = await db.select({ id: registrosPlan.id }).from(registrosPlan)
        .where(and(eq(registrosPlan.id, Number(entrada.registroId)), eq(registrosPlan.propuestaId, propuestaId)));
      registroId = r?.id ?? null;
    }
    // CC5: la entrega por objetivo de la que nació la solicitud (su bitácora).
    let entregaId: number | null = null;
    if (entrada.entregaId != null) {
      const [e] = await db.select({ id: entregasObjetivo.id }).from(entregasObjetivo)
        .where(and(eq(entregasObjetivo.id, Number(entrada.entregaId)), eq(entregasObjetivo.propuestaId, propuestaId)));
      entregaId = e?.id ?? null;
    }

    const validado = validarPedido(d.plan.plan.completo, pedido, contextoDe(d, await pendientesDe(propuestaId)));
    if ("error" in validado) return { success: false, error: validado.error };
    const { detalle } = validado;

    await db.insert(solicitudesCambioPlan).values({
      propuestaId,
      nodoId: pedido.tipo === "agregar" ? pedido.padreId : pedido.nodoId,
      tipo: pedido.tipo,
      detalle,
      justificacion,
      documentoUrl: entrada.documento!.dataUrl,
      documentoNombre: entrada.documento!.nombre.trim().slice(0, 255),
      registroId,
      entregaId,
      solicitadoPor: d.plan.miId,
    });

    const frase = describirCambio(detalle, d.plan.columnas);
    await registrarEvento({
      propuestaId,
      actorId: d.plan.miId,
      actorRol: "egresado",
      tipo: "cambio_solicitado",
      descripcion: `Solicitó un cambio al cronograma: ${frase}.`,
      detalle: justificacion,
    });
    const [prop] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
    if (prop?.asesorId) {
      await db.insert(notificaciones).values({
        usuarioId: prop.asesorId,
        tipo: "solicitud_cambio_plan",
        mensaje: `El equipo de la propuesta #${propuestaId} solicitó un cambio al cronograma: ${frase}. Requiere tu revisión.`,
      });
    }
    revalidatePath("/egresado/plan");
    return { success: true };
  } catch (error) {
    console.error("Error solicitarCambioPlan:", error);
    return { success: false, error: "No se pudo guardar la solicitud." };
  }
}

/** Documento de respaldo de una solicitud: para quien puede ver el plan de la propuesta. */
export async function getDocumentoCambioPlan(solicitudId: number): Promise<Resultado<{ nombre: string; dataUrl: string }>> {
  const session = await getSession();
  if (!session) return { success: false, error: "No autorizado" };
  const [s] = await db
    .select({ propuestaId: solicitudesCambioPlan.propuestaId, nombre: solicitudesCambioPlan.documentoNombre, dataUrl: solicitudesCambioPlan.documentoUrl })
    .from(solicitudesCambioPlan)
    .where(eq(solicitudesCambioPlan.id, solicitudId));
  if (!s) return { success: false, error: "La solicitud no existe." };
  const acceso = await getPlanTrabajo(s.propuestaId);
  if (!acceso.success) return { success: false, error: acceso.error };
  return { success: true, nombre: s.nombre, dataUrl: s.dataUrl };
}

/**
 * CC4: el asesor asignado aprueba o rechaza. Al aprobar se vuelve a validar contra el cronograma de ese momento (pudo
 * cambiar desde que se pidió: otro cambio aprobado, un registro enviado, un período cerrado) y se aplica al árbol
 * vigente con la misma protección de versión que el plan. El original no cambia.
 */
export async function revisarCambioPlan(solicitudId: number, decision: "aprobar" | "rechazar", respuesta: string): Promise<Resultado> {
  try {
    const [s] = await db.select().from(solicitudesCambioPlan).where(eq(solicitudesCambioPlan.id, solicitudId));
    if (!s) return { success: false, error: "La solicitud no existe." };
    if (s.estado !== "pendiente") return { success: false, error: "Esta solicitud ya fue revisada. Recarga la página." };
    const bloqueo = await trabajoHabilitado(s.propuestaId);
    if (bloqueo) return { success: false, error: bloqueo };
    const res = await getEjecucionProyecto(s.propuestaId);
    if (!res.success) return res;
    const d = res.datos;
    if (d.plan.rol !== "asesor") return { success: false, error: "Solo el asesor asignado revisa los cambios al cronograma." };
    const texto = typeof respuesta === "string" ? respuesta.trim() : "";
    if (decision === "rechazar" && texto.length < 10) return { success: false, error: "Explica al equipo por qué rechazas el cambio (al menos 10 caracteres)." };
    if (texto.length > 4000) return { success: false, error: "La respuesta pasa de 4000 caracteres." };

    const detalle = s.detalle as DetalleCambioPlan;
    const frase = describirCambio(detalle, d.plan.columnas);
    const marcar = (estado: "aprobada" | "rechazada" | "pendiente", desde: "pendiente" | "aprobada") =>
      db.update(solicitudesCambioPlan)
        .set(estado === "pendiente"
          ? { estado, respuestaAsesor: null, revisadoPor: null, revisadoEn: null }
          : { estado, respuestaAsesor: texto || null, revisadoPor: d.plan.miId, revisadoEn: new Date() })
        .where(and(eq(solicitudesCambioPlan.id, solicitudId), eq(solicitudesCambioPlan.estado, desde)))
        .returning({ id: solicitudesCambioPlan.id });

    if (decision === "aprobar") {
      const validado = validarPedido(d.plan.plan.completo, detalle.pedido, contextoDe(d, await pendientesDe(s.propuestaId, solicitudId), true));
      if ("error" in validado) {
        return { success: false, error: `El cronograma cambió desde que se pidió y el cambio ya no procede: ${validado.error} Recházalo con esa explicación para que el equipo lo pida de nuevo.` };
      }
      // Sin transacciones (Neon http): primero se toma la solicitud y, si el plan no se pudo guardar, se devuelve.
      if ((await marcar("aprobada", "pendiente")).length === 0) return { success: false, error: "Esta solicitud ya fue revisada. Recarga la página." };
      const version = d.plan.plan.version;
      const [act] = await db
        .update(planesTrabajo)
        .set({ arbol: validado.arbol, version: version + 1, actualizadoPor: d.plan.miId, actualizadoEn: new Date() })
        .where(and(eq(planesTrabajo.propuestaId, s.propuestaId), eq(planesTrabajo.version, version), eq(planesTrabajo.estado, "aprobado")))
        .returning({ version: planesTrabajo.version });
      if (!act) {
        await marcar("pendiente", "aprobada");
        return { success: false, error: "El cronograma se actualizó mientras revisabas. Recarga la página e inténtalo de nuevo." };
      }
    } else if ((await marcar("rechazada", "pendiente")).length === 0) {
      return { success: false, error: "Esta solicitud ya fue revisada. Recarga la página." };
    }

    const aprobado = decision === "aprobar";
    await registrarEvento({
      propuestaId: s.propuestaId,
      actorId: d.plan.miId,
      actorRol: "asesor",
      tipo: aprobado ? "cambio_aprobado" : "cambio_rechazado",
      descripcion: `${aprobado ? "Aprobó" : "Rechazó"} el cambio al cronograma: ${frase}.`,
      detalle: texto || null,
    });
    await notificarEquipo(
      s.propuestaId,
      aprobado ? "cambio_plan_aprobado" : "cambio_plan_rechazado",
      aprobado
        ? `El asesor aprobó el cambio al cronograma: ${frase}. Ya está en el cronograma actual.`
        : `El asesor rechazó el cambio al cronograma: ${frase}. Motivo: ${texto}`,
    );
    for (const ruta of ["/egresado/plan", "/egresado/ejecucion", `/asesor/propuestas/${s.propuestaId}`, `/asesor/ejecucion/${s.propuestaId}`, "/asesor"]) revalidatePath(ruta);
    return { success: true };
  } catch (error) {
    console.error("Error revisarCambioPlan:", error);
    return { success: false, error: "No se pudo guardar la revisión." };
  }
}

/** CC5: un cambio al plan que nació de la bitácora de un registro o de una entrega por objetivo. */
export interface CambioDeBitacora {
  id: number;
  registroId: number | null;
  entregaId: number | null;
  estado: "pendiente" | "aprobada" | "rechazada";
  descripcion: string;
  /** Fecha de la solicitud o, ya revisada, de la revisión (AAAA-MM-DD). */
  fecha: string;
}

/**
 * CC5: los cambios al plan pedidos desde la bitácora de la propuesta, para mostrar su estado en el registro, en la
 * entrega por objetivo y en el reporte de modificaciones. Mismo acceso que la ejecución (equipo, asesor y lectura).
 */
export async function getCambiosDeBitacora(propuestaId: number): Promise<CambioDeBitacora[]> {
  const res = await getEjecucionProyecto(propuestaId, { lectura: true });
  if (!res.success) return [];
  const filas = await db.select().from(solicitudesCambioPlan).where(eq(solicitudesCambioPlan.propuestaId, propuestaId)).orderBy(desc(solicitudesCambioPlan.creadaEn));
  return filas
    .filter((s) => s.registroId != null || s.entregaId != null)
    .map((s) => ({
      id: s.id,
      registroId: s.registroId,
      entregaId: s.entregaId,
      estado: s.estado as CambioDeBitacora["estado"],
      descripcion: describirCambio(s.detalle as DetalleCambioPlan, res.datos.plan.columnas),
      fecha: aISOLocal(s.revisadoEn ?? s.creadaEn),
    }));
}
