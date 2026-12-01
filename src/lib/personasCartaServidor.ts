import "server-only";
// Firmantes y supervisor de la carta (R5): lo que necesitan el formulario, el paso y el envío.

import { and, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { cartasAceptacion, firmantes, propuestas, solicitudesEmpresa, supervisores } from "@/lib/schema";
import { estadoPersonasCarta, nombrePersona, type DatosSolicitudCarta, type EstadoPersonasCarta, type EstadoSolicitudCarta } from "@/lib/personasCarta";

export interface OpcionPersona {
  id: number;
  nombre: string;
  cargo: string | null;
  correo: string | null;
  telefono: string | null;
}

export interface DatosPersonasCarta {
  empresaId: number | null;
  /** Empresa nueva en revisión: la carta solo deja agregar personas nuevas, que se aprueban con ella. */
  empresaPendiente: { solicitudId: number; nombre: string } | null;
  firmantes: OpcionPersona[];
  supervisores: OpcionPersona[];
  seleccion: { firmanteIds: number[]; supervisorId: number | null; sinSupervisor: boolean; motivoSinSupervisor: string };
  ultima: EstadoSolicitudCarta | null;
  estado: EstadoPersonasCarta;
}

export async function ultimaSolicitudCarta(propuestaId: number): Promise<EstadoSolicitudCarta | null> {
  const [s] = await db
    .select()
    .from(solicitudesEmpresa)
    .where(and(eq(solicitudesEmpresa.propuestaId, propuestaId), eq(solicitudesEmpresa.tipo, "carta")))
    .orderBy(desc(solicitudesEmpresa.creadaEn), desc(solicitudesEmpresa.id))
    .limit(1);
  if (!s) return null;
  return {
    id: s.id,
    estado: s.estado as EstadoSolicitudCarta["estado"],
    datos: s.datos as DatosSolicitudCarta,
    motivoRechazo: s.justificacionRechazo,
    fecha: (s.revisadoEn ?? s.creadaEn)?.toISOString() ?? null,
  };
}

const opcion = (p: { id: number; titulo: string | null; nombres: string; apellidos: string; cargo: string | null; correo: string | null; telefono: string | null }): OpcionPersona => ({
  id: p.id,
  nombre: nombrePersona(p),
  cargo: p.cargo,
  correo: p.correo,
  telefono: p.telefono,
});

/**
 * Solicitud de empresa nueva todavía sin revisar (EMPRESA_SUPERVISOR_FIRMANTE, pregunta 2). Mientras tanto la propuesta
 * sigue en redacción y la carta junta a los firmantes y al supervisor que se aprueban con la empresa.
 */
export async function empresaNuevaPendiente(propuestaId: number): Promise<{ solicitudId: number; nombre: string } | null> {
  const [s] = await db
    .select({ id: solicitudesEmpresa.id, datos: solicitudesEmpresa.datos })
    .from(solicitudesEmpresa)
    .where(and(eq(solicitudesEmpresa.propuestaId, propuestaId), eq(solicitudesEmpresa.tipo, "nueva"), eq(solicitudesEmpresa.estado, "pendiente"), isNull(solicitudesEmpresa.empresaId)))
    .orderBy(desc(solicitudesEmpresa.creadaEn))
    .limit(1);
  if (!s) return null;
  const d = s.datos as { empresa?: { nombre?: string; targetEmpresaId?: number } } | null;
  if (d?.empresa?.targetEmpresaId) return null;
  return { solicitudId: s.id, nombre: String(d?.empresa?.nombre ?? "Empresa nueva").replace(/(\s*\((Matriz|Sucursal[^)]*)\))+$/gi, "").trim() };
}

/** Opciones de la empresa (de la sucursal de la propuesta o de la empresa en general) y lo elegido en la carta. */
export async function datosPersonasCarta(propuestaId: number): Promise<DatosPersonasCarta> {
  const [prop] = await db.select({ empresaId: propuestas.empresaId, sucursalId: propuestas.sucursalId, supervisorId: propuestas.supervisorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  const [carta] = await db.select().from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId));
  const ultima = await ultimaSolicitudCarta(propuestaId);
  let listaFirmantes: OpcionPersona[] = [];
  let listaSupervisores: OpcionPersona[] = [];
  if (prop?.empresaId) {
    const deSucursal = (col: typeof firmantes.sucursalId | typeof supervisores.sucursalId) =>
      prop.sucursalId ? or(isNull(col), eq(col, prop.sucursalId)) : undefined;
    listaFirmantes = (await db.select().from(firmantes).where(and(eq(firmantes.empresaId, prop.empresaId), deSucursal(firmantes.sucursalId))).orderBy(firmantes.nombres)).map(opcion);
    listaSupervisores = (await db.select().from(supervisores).where(and(eq(supervisores.empresaId, prop.empresaId), deSucursal(supervisores.sucursalId))).orderBy(supervisores.nombres)).map(opcion);
  }
  const idsFirmantes = new Set(listaFirmantes.map((f) => f.id));
  const idsSupervisores = new Set(listaSupervisores.map((s) => s.id));
  // Si la ficha tiene el paso «Datos del supervisor», ese supervisor llega ya elegido
  const supervisorId = carta?.supervisorId ?? (carta?.sinSupervisor ? null : prop?.supervisorId ?? null);
  const seleccion = {
    firmanteIds: (carta?.firmanteIds ?? []).filter((id) => idsFirmantes.has(id)),
    supervisorId: supervisorId != null && idsSupervisores.has(supervisorId) ? supervisorId : null,
    sinSupervisor: !!carta?.sinSupervisor,
    motivoSinSupervisor: carta?.motivoSinSupervisor ?? "",
  };
  return {
    empresaId: prop?.empresaId ?? null,
    empresaPendiente: prop?.empresaId ? null : await empresaNuevaPendiente(propuestaId),
    firmantes: listaFirmantes,
    supervisores: listaSupervisores,
    seleccion,
    ultima,
    estado: estadoPersonasCarta(carta ?? null, ultima),
  };
}

/** Estado para el paso y el envío, sin cargar las listas. */
export async function estadoPersonasCartaDe(propuestaId: number): Promise<EstadoPersonasCarta> {
  const [carta] = await db.select().from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, propuestaId));
  return estadoPersonasCarta(carta ?? null, await ultimaSolicitudCarta(propuestaId));
}
