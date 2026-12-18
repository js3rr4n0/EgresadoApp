import "server-only";
// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): datos de la presentación de revisión. Solo servidor.
import { and, desc, eq, inArray, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  carreras,
  convocatoriasRevision,
  facultades,
  informesFinalesFicha,
  notificaciones,
  presentacionesRevision,
  propuestas,
  respuestasConvocatoria,
  usuarios,
} from "@/lib/schema";
import { facultadDePropuesta } from "@/lib/permisos";
import { getSession } from "@/lib/session";
import { puedeVerProceso } from "@/lib/procesoCoordinadorServidor";
import { configDeFacultad } from "@/lib/configCohorteServidor";
import { destinatariosPropuesta, notificarEquipo } from "@/lib/notificarEquipo";
import { registrarEvento } from "@/lib/bitacora";
import { leerPresentaciones } from "@/lib/presentaciones";
import type { AnexoDocumento } from "@/lib/fichas/documentoInformeFinal";
import { fechaCortaSV } from "@/lib/fechasTexto";
import {
  accionDecano,
  resumirRespuestas,
  textoConvocatoria,
  textoEstado,
  type EstadoIntento,
  type Modalidad,
  type Papel,
  type Respuesta,
  type ResumenRespuestas,
} from "@/lib/presentacionRevision";

/** Decano activo de la facultad de la propuesta (la del egresado), o null. */
export async function decanoDePropuesta(propuestaId: number): Promise<{ id: number; nombre: string } | null> {
  const f = await facultadDePropuesta(propuestaId);
  if (!f?.facultadId) return null;
  const [d] = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
    .from(usuarios)
    .where(and(eq(usuarios.rol, "decano"), eq(usuarios.activo, true), eq(usuarios.facultadId, f.facultadId)));
  return d ?? null;
}

/** Facultad del Decano en sesión (null si no es Decano activo con facultad). */
export async function facultadDelDecano(usuarioId: number): Promise<number | null> {
  const [u] = await db.select({ rol: usuarios.rol, activo: usuarios.activo, facultadId: usuarios.facultadId }).from(usuarios).where(eq(usuarios.id, usuarioId));
  return u && u.rol === "decano" && u.activo && u.facultadId ? u.facultadId : null;
}

/** ¿El usuario es el Decano de la facultad de esta propuesta? */
export async function esDecanoDe(usuarioId: number, propuestaId: number): Promise<boolean> {
  const fac = await facultadDelDecano(usuarioId);
  if (!fac) return false;
  const f = await facultadDePropuesta(propuestaId);
  return f?.facultadId === fac;
}

async function avisar(usuarioIds: number[], mensaje: string) {
  const ids = [...new Set(usuarioIds)];
  if (ids.length) await db.insert(notificaciones).values(ids.map((usuarioId) => ({ usuarioId, tipo: "presentacion_revision", mensaje, leida: false, creadoEn: new Date() })));
}
export { avisar as avisarUsuarios };

/**
 * CR3: quién aprueba o rechaza la revisión (respuesta 1): el Decano de la facultad, el superadministrador y el
 * administrador de facultad que lleva el proceso.
 */
export async function puedeResolverRevision(propuestaId: number): Promise<boolean> {
  const session = await getSession();
  if (!session?.userId) return false;
  if (session.rol === "decano") return esDecanoDe(session.userId, propuestaId);
  if (session.rol === "admin") return true;
  if (session.rol === "decanato") return puedeVerProceso(propuestaId);
  return false;
}

/** CR3: a quién avisar que hay evidencias por resolver: el Decano y, si la cohorte lo tiene, el administrador de facultad. */
export async function resolutoresRevision(propuestaId: number): Promise<number[]> {
  const ids: number[] = [];
  const decano = await decanoDePropuesta(propuestaId);
  if (decano) ids.push(decano.id);
  const f = await facultadDePropuesta(propuestaId);
  const config = f?.facultadId ? await configDeFacultad(f.periodoId, f.facultadId) : null;
  if (config?.administracion === "facultad" && config.adminFacultadId) ids.push(config.adminFacultadId);
  return ids;
}

/** Imágenes de evidencia guardadas en presentaciones_revision.evidencias (data URL). */
export interface EvidenciaGuardada {
  url: string;
  nombre: string;
}

export function leerEvidencias(v: unknown): EvidenciaGuardada[] {
  return Array.isArray(v) ? v.filter((x) => x && typeof x.url === "string").map((x) => ({ url: x.url, nombre: typeof x.nombre === "string" ? x.nombre : "imagen" })) : [];
}

/**
 * Crea el primer intento («solicitada») si corresponde: proyecto o investigación, informe final aprobado, impresión
 * sin autorizar, sin intento previo y sin una presentación de revisión fijada con el flujo anterior (CF3). Avisa al
 * Decano y al equipo. Devuelve true si lo creó. Se llama al aprobar el informe final y al abrir las pantallas, para
 * que los informes aprobados antes de CR2 también lleguen a la bandeja.
 */
export async function asegurarSolicitudRevision(propuestaId: number): Promise<boolean> {
  const [prop] = await db.select({ tipo: propuestas.tipo, titulo: propuestas.titulo, autorizada: propuestas.impresionAutorizadaEn }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop || prop.tipo === "pasantia" || prop.autorizada) return false;
  const [f] = await db.select({ estado: informesFinalesFicha.estado, presentaciones: informesFinalesFicha.presentaciones }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId));
  if (!f || f.estado !== "aprobado" || leerPresentaciones(f.presentaciones).revision) return false;
  const [hay] = await db.select({ id: presentacionesRevision.id }).from(presentacionesRevision).where(eq(presentacionesRevision.propuestaId, propuestaId)).limit(1);
  if (hay) return false;
  const creadas = await db.insert(presentacionesRevision).values({ propuestaId, intento: 1, estado: "solicitada" }).onConflictDoNothing().returning({ id: presentacionesRevision.id });
  if (!creadas.length) return false;
  await registrarEvento({
    propuestaId, actorRol: "sistema", tipo: "presentacion_revision_solicitada",
    descripcion: "Se solicitó al Decano la programación de la presentación de revisión.", referencia: "revision:1",
  });
  await notificarEquipo(propuestaId, "presentacion_revision", `Se está solicitando la programación de su presentación de revisión de «${prop.titulo ?? "su trabajo"}».`);
  const decano = await decanoDePropuesta(propuestaId);
  if (decano) await avisar([decano.id], `Nueva solicitud de presentación de revisión: «${prop.titulo ?? "Sin título"}». Prográmela en su bandeja.`);
  return true;
}

export interface Participante {
  usuarioId: number;
  nombre: string;
  papel: Papel;
  /** Decano, asesor y egresados van siempre; coordinación y administración se pueden quitar. */
  obligatorio: boolean;
  /** Marcado al abrir el formulario. */
  sugerido: boolean;
}

/**
 * Participantes posibles (RF-02): Decano, administración, coordinación si existe, asesor y egresados. La
 * administración es el administrador de facultad de la cohorte; sin él se ofrecen los superadministradores, sin marcar.
 */
export async function participantesPosibles(propuestaId: number): Promise<Participante[]> {
  const [prop] = await db.select({ asesorId: propuestas.asesorId, coordinadorId: propuestas.coordinadorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const lista: { usuarioId: number; papel: Papel; obligatorio: boolean; sugerido: boolean }[] = [];
  const decano = await decanoDePropuesta(propuestaId);
  if (decano) lista.push({ usuarioId: decano.id, papel: "decano", obligatorio: true, sugerido: true });
  const f = await facultadDePropuesta(propuestaId);
  const config = f?.facultadId ? await configDeFacultad(f.periodoId, f.facultadId) : null;
  if (config?.administracion === "facultad" && config.adminFacultadId) {
    lista.push({ usuarioId: config.adminFacultadId, papel: "administrador", obligatorio: false, sugerido: true });
  } else {
    const admins = await db.select({ id: usuarios.id }).from(usuarios).where(and(eq(usuarios.rol, "admin"), eq(usuarios.activo, true)));
    for (const a of admins) lista.push({ usuarioId: a.id, papel: "administrador", obligatorio: false, sugerido: false });
  }
  if (prop.coordinadorId) lista.push({ usuarioId: prop.coordinadorId, papel: "coordinador", obligatorio: false, sugerido: true });
  if (prop.asesorId) lista.push({ usuarioId: prop.asesorId, papel: "asesor", obligatorio: true, sugerido: true });
  for (const id of await destinatariosPropuesta(propuestaId)) lista.push({ usuarioId: id, papel: "egresado", obligatorio: true, sugerido: true });
  // Una misma persona no se repite (por ejemplo, el administrador de facultad que también coordina): gana el primer papel.
  const vistos = new Set<number>();
  const unicos = lista.filter((p) => (vistos.has(p.usuarioId) ? false : (vistos.add(p.usuarioId), true)));
  const nombres = unicos.length
    ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(inArray(usuarios.id, unicos.map((p) => p.usuarioId)))
    : [];
  return unicos.map((p) => ({ ...p, nombre: nombres.find((n) => n.id === p.usuarioId)?.nombre ?? "—" }));
}

export interface RespuestaVista {
  id: number;
  usuarioId: number;
  nombre: string;
  papel: Papel;
  respuesta: Respuesta;
  motivo: string | null;
  respondidaEn: string | null;
}

export interface ConvocatoriaVista {
  id: number;
  version: number;
  fecha: string;
  hora: string;
  modalidad: Modalidad;
  lugar: string;
  observaciones: string | null;
  creadaEn: string;
  creadaPor: string;
  vigente: boolean;
  respuestas: RespuestaVista[];
  resumen: ResumenRespuestas;
}

export interface IntentoVista {
  id: number;
  intento: number;
  estado: EstadoIntento;
  solicitadaEn: string;
  confirmadaEn: string | null;
  confirmadaManual: boolean;
  notaConfirmacion: string | null;
  /** La vigente primero; después las reemplazadas, de la más reciente a la más antigua. */
  convocatorias: ConvocatoriaVista[];
  /** CR3: evidencias del asesor (solo nombres; las imágenes se sirven en /api/revision/[id]/evidencia/[n]). */
  evidencias: { indice: number; nombre: string }[];
  realizadaEl: string | null;
  observacionesEvidencias: string | null;
  evidenciasEnviadasEn: string | null;
  resueltaPor: string | null;
  resueltaEn: string | null;
  justificacion: string | null;
}

async function convocatoriasDe(presentacionIds: number[]): Promise<Map<number, ConvocatoriaVista[]>> {
  const salida = new Map<number, ConvocatoriaVista[]>();
  if (!presentacionIds.length) return salida;
  const convs = await db
    .select({ c: convocatoriasRevision, autor: usuarios.nombreCompleto })
    .from(convocatoriasRevision)
    .innerJoin(usuarios, eq(usuarios.id, convocatoriasRevision.creadaPor))
    .where(inArray(convocatoriasRevision.presentacionId, presentacionIds))
    .orderBy(desc(convocatoriasRevision.version));
  const resp = convs.length
    ? await db
        .select({ r: respuestasConvocatoria, nombre: usuarios.nombreCompleto })
        .from(respuestasConvocatoria)
        .innerJoin(usuarios, eq(usuarios.id, respuestasConvocatoria.usuarioId))
        .where(inArray(respuestasConvocatoria.convocatoriaId, convs.map((x) => x.c.id)))
        .orderBy(respuestasConvocatoria.id)
    : [];
  for (const { c, autor } of convs) {
    const respuestas: RespuestaVista[] = resp
      .filter((x) => x.r.convocatoriaId === c.id)
      .map(({ r, nombre }) => ({
        id: r.id, usuarioId: r.usuarioId, nombre, papel: r.papel as Papel, respuesta: r.respuesta as Respuesta, motivo: r.motivo,
        respondidaEn: r.respondidaEn ? r.respondidaEn.toISOString() : null,
      }));
    const v: ConvocatoriaVista = {
      id: c.id, version: c.version, fecha: c.fecha, hora: c.hora, modalidad: c.modalidad as Modalidad, lugar: c.lugar, observaciones: c.observaciones,
      creadaEn: c.creadaEn.toISOString(), creadaPor: autor, vigente: c.vigente, respuestas, resumen: resumirRespuestas(respuestas),
    };
    salida.set(c.presentacionId, [...(salida.get(c.presentacionId) ?? []), v]);
  }
  for (const [k, lista] of salida) salida.set(k, [...lista.filter((x) => x.vigente), ...lista.filter((x) => !x.vigente)]);
  return salida;
}

/** Todos los intentos de la propuesta, del más reciente al más antiguo. */
export async function intentosRevision(propuestaId: number): Promise<IntentoVista[]> {
  const filas = await db.select().from(presentacionesRevision).where(eq(presentacionesRevision.propuestaId, propuestaId)).orderBy(desc(presentacionesRevision.intento));
  const convs = await convocatoriasDe(filas.map((f) => f.id));
  const idsResolutores = filas.map((f) => f.resueltaPor).filter((x): x is number => !!x);
  const resolutores = idsResolutores.length ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, rol: usuarios.rol }).from(usuarios).where(inArray(usuarios.id, idsResolutores)) : [];
  const quien = (id: number | null) => {
    const r = resolutores.find((x) => x.id === id);
    return r ? `${r.nombre} (${r.rol === "decano" ? "Decano" : "Administración"})` : null;
  };
  return filas.map((f) => ({
    id: f.id, intento: f.intento, estado: f.estado as EstadoIntento, solicitadaEn: f.solicitadaEn.toISOString(),
    confirmadaEn: f.confirmadaEn ? f.confirmadaEn.toISOString() : null, confirmadaManual: f.confirmadaManual, notaConfirmacion: f.notaConfirmacion,
    convocatorias: convs.get(f.id) ?? [],
    evidencias: leerEvidencias(f.evidencias).map((e, indice) => ({ indice, nombre: e.nombre })),
    realizadaEl: f.realizadaEl,
    observacionesEvidencias: f.observacionesEvidencias,
    evidenciasEnviadasEn: f.evidenciasEnviadasEn ? f.evidenciasEnviadasEn.toISOString() : null,
    resueltaPor: quien(f.resueltaPor),
    resueltaEn: f.resueltaEn ? f.resueltaEn.toISOString() : null,
    justificacion: f.justificacion,
  }));
}

/** Lo que ven el equipo, el asesor, la coordinación y la administración en el proceso. */
export interface VistaRevision {
  intento: IntentoVista | null;
  anteriores: number;
  /** CR3: los intentos anteriores (rechazados), del más reciente al más antiguo. */
  historial: IntentoVista[];
  /** CR3: el usuario en sesión es el asesor del trabajo (sube evidencias y pide una nueva fecha). */
  esAsesor: boolean;
  /** CR3: el usuario en sesión aprueba o rechaza la revisión (Decano o administración). */
  puedeResolver: boolean;
  decano: string | null;
  /** La respuesta del usuario en sesión en la convocatoria vigente, si fue convocado. */
  miRespuesta: RespuestaVista | null;
}

export async function vistaRevision(propuestaId: number, usuarioId: number | null): Promise<VistaRevision> {
  await asegurarSolicitudRevision(propuestaId);
  const intentos = await intentosRevision(propuestaId);
  const actual = intentos[0] ?? null;
  const vigente = actual?.convocatorias.find((c) => c.vigente) ?? null;
  const decano = await decanoDePropuesta(propuestaId);
  const session = await getSession();
  const [prop] = await db.select({ asesorId: propuestas.asesorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  return {
    intento: actual,
    anteriores: Math.max(0, intentos.length - 1),
    historial: intentos.slice(1),
    esAsesor: !!session && session.rol === "asesor" && prop?.asesorId === session.userId,
    puedeResolver: actual?.estado === "realizada" ? await puedeResolverRevision(propuestaId) : false,
    decano: decano?.nombre ?? null,
    miRespuesta: usuarioId && vigente ? vigente.respuestas.find((r) => r.usuarioId === usuarioId) ?? null : null,
  };
}

export interface FilaBandejaRevision {
  propuestaId: number;
  titulo: string;
  modalidad: string;
  carrera: string | null;
  integrantes: { nombre: string; carnet: string | null }[];
  intento: number;
  solicitadaEn: string;
  estado: EstadoIntento;
  estadoTexto: string;
  accion: string | null;
  fechaConvocatoria: string | null;
}

/**
 * Bandeja del Decano (RF-11, categoría «Presentaciones de revisión»): el último intento de cada proceso de su
 * facultad que todavía no termina la etapa (sin rechazar ni aprobar en CR2). Lo que le toca va primero.
 */
export async function bandejaRevisionDecano(facultadId: number): Promise<FilaBandejaRevision[]> {
  // Informes aprobados antes de CR2: crear su solicitud.
  const aprobados = await db
    .select({ id: propuestas.id })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .innerJoin(informesFinalesFicha, eq(informesFinalesFicha.propuestaId, propuestas.id))
    .where(and(eq(usuarios.facultadId, facultadId), ne(propuestas.tipo, "pasantia"), eq(informesFinalesFicha.estado, "aprobado"), isNull(propuestas.impresionAutorizadaEn)));
  for (const a of aprobados) await asegurarSolicitudRevision(a.id);

  const filas = await db
    .select({ p: presentacionesRevision, titulo: propuestas.titulo, tipo: propuestas.tipo, egresadoId: propuestas.egresadoId, carrera: carreras.nombre })
    .from(presentacionesRevision)
    .innerJoin(propuestas, eq(propuestas.id, presentacionesRevision.propuestaId))
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(eq(usuarios.facultadId, facultadId))
    .orderBy(desc(presentacionesRevision.intento));
  const ultimos = new Map<number, (typeof filas)[number]>();
  for (const f of filas) if (!ultimos.has(f.p.propuestaId)) ultimos.set(f.p.propuestaId, f);
  const lista = [...ultimos.values()];
  const convs = await convocatoriasDe(lista.map((f) => f.p.id));

  const salida: FilaBandejaRevision[] = [];
  for (const f of lista) {
    const ids = await destinatariosPropuesta(f.p.propuestaId);
    const integrantes = ids.length
      ? await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet }).from(usuarios).where(inArray(usuarios.id, ids))
      : [];
    const vigente = convs.get(f.p.id)?.find((c) => c.vigente) ?? null;
    const estado = f.p.estado as EstadoIntento;
    const resumen = vigente?.resumen ?? null;
    salida.push({
      propuestaId: f.p.propuestaId,
      titulo: f.titulo ?? "Sin título",
      modalidad: f.tipo,
      carrera: f.carrera,
      integrantes: ids.map((id) => integrantes.find((i) => i.id === id)).filter((x): x is NonNullable<typeof x> => !!x).map((i) => ({ nombre: i.nombre, carnet: i.carnet })),
      intento: f.p.intento,
      solicitadaEn: f.p.solicitadaEn.toISOString(),
      estado,
      estadoTexto: textoEstado(estado, resumen),
      accion: accionDecano(estado, resumen),
      fechaConvocatoria: vigente ? vigente.fecha : null,
    });
  }
  return salida.sort((a, b) => Number(!!b.accion) - Number(!!a.accion) || a.solicitadaEn.localeCompare(b.solicitadaEn));
}

/** Datos del encabezado de un proceso para el Decano. */
export async function encabezadoProceso(propuestaId: number) {
  const [p] = await db
    .select({ titulo: propuestas.titulo, tipo: propuestas.tipo, carrera: carreras.nombre, facultad: facultades.nombre, asesorId: propuestas.asesorId })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .leftJoin(facultades, eq(facultades.id, usuarios.facultadId))
    .where(eq(propuestas.id, propuestaId));
  if (!p) return null;
  const ids = await destinatariosPropuesta(propuestaId);
  const gente = await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet }).from(usuarios).where(inArray(usuarios.id, [...ids, p.asesorId ?? -1]));
  return {
    titulo: p.titulo ?? "Sin título",
    modalidad: p.tipo,
    carrera: p.carrera,
    facultad: p.facultad,
    integrantes: ids.map((id) => gente.find((g) => g.id === id)).filter((x): x is NonNullable<typeof x> => !!x),
    asesor: gente.find((g) => g.id === p.asesorId)?.nombre ?? null,
  };
}

/**
 * CR4 (RF-09): la presentación de revisión aprobada en los anexos del documento final: fecha, lugar, quién la aprobó,
 * las observaciones del asesor y las imágenes de evidencia. Vacío si no hay un intento aprobado (por ejemplo, procesos
 * cerrados con el flujo anterior a CR2).
 */
export async function anexosRevisionAprobada(propuestaId: number): Promise<AnexoDocumento[]> {
  const intentos = await intentosRevision(propuestaId);
  const aprobado = intentos.find((i) => i.estado === "aprobada");
  if (!aprobado) return [];
  const [fila] = await db.select({ evidencias: presentacionesRevision.evidencias }).from(presentacionesRevision).where(eq(presentacionesRevision.id, aprobado.id));
  const conv = aprobado.convocatorias.find((c) => c.vigente) ?? aprobado.convocatorias[0];
  const parrafos = [
    conv ? `Fecha, hora y lugar: ${textoConvocatoria({ ...conv, fecha: aprobado.realizadaEl ?? conv.fecha })}.` : null,
    aprobado.resueltaPor ? `Aprobada por ${aprobado.resueltaPor}${aprobado.resueltaEn ? ` el ${fechaCortaSV(aprobado.resueltaEn)}` : ""}.` : null,
    intentos.length > 1 ? `Intento ${aprobado.intento} de la presentación de revisión.` : null,
    aprobado.observacionesEvidencias ? `Observaciones del asesor: ${aprobado.observacionesEvidencias}` : null,
    aprobado.justificacion ? `Comentario de la aprobación: ${aprobado.justificacion}` : null,
  ].filter((x): x is string => !!x);
  const imagenes = leerEvidencias(fila?.evidencias);
  return [
    { etiqueta: "", descripcion: "Presentación de revisión", tipo: "contenido", bloques: [{ tipo: "parrafos", parrafos }], url: "", nombre: null, actividad: null, nota: null },
    ...imagenes.map((e, k) => ({ etiqueta: "", descripcion: `Presentación de revisión: evidencia ${k + 1} de ${imagenes.length}`, tipo: "imagen" as const, url: e.url, nombre: e.nombre, actividad: null, nota: null })),
  ];
}
