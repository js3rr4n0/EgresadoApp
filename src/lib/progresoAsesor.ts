// VP1 (specs/VER_PROGRESO_ASESOR.md): reglas puras de «Ver progreso» del asesor (/asesor/propuestas/[id]): qué
// pestañas tiene cada modalidad, cuál se abre primero (la que espera algo del asesor) y el estado del encabezado.
// Sirve en cliente y servidor.

import { etapaDe } from "@/lib/procesosAsesor";
import type { Tono } from "@/lib/tonos";

export type PestanaProgreso = "datos" | "plan" | "primer_contacto" | "documentos";
/** Subpestañas de «Datos de la propuesta» (solo proyecto e investigación). */
export type SubDatos = "datos" | "revision";

export interface VistaProgreso {
  pestana: PestanaProgreso;
  sub: SubDatos;
}

/** Lo que el asesor tiene pendiente en cada pestaña, para marcarla con «Te toca» y para elegir la que se abre. */
export interface PendientesProgreso {
  revision: boolean;
  plan: boolean;
  primerContacto: boolean;
}

export const conFichaDe = (tipo: string) => tipo !== "pasantia";

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- hoy las tres modalidades tienen las mismas pestañas
export function pestanasProgreso(tipo: string): { id: PestanaProgreso; nombre: string }[] {
  return [
    { id: "datos", nombre: "Datos de la propuesta" },
    { id: "plan", nombre: "Plan de trabajo" },
    // VP4: en las tres modalidades, igual que en pasantía (respuesta 1 del 6-dic-2026).
    { id: "primer_contacto", nombre: "Informe de primer contacto" },
    { id: "documentos", nombre: "Documentación final" },
  ];
}

export const SUBPESTANAS_DATOS: { id: SubDatos; nombre: string }[] = [
  { id: "datos", nombre: "Datos" },
  { id: "revision", nombre: "Revisión de la propuesta" },
];

/** Pendientes del asesor según el estado de la propuesta, del plan y del informe de primer contacto. */
export function pendientesProgreso(p: { tipo: string; estado: string; estadoPlan: string | null; informeEnviado: boolean; primerContactoAplica: boolean }): PendientesProgreso {
  const etapa = etapaDe(p.estado);
  return {
    revision: etapa === "revision",
    plan: conFichaDe(p.tipo) && etapa === "pre_ejecucion" && p.estadoPlan === "enviado",
    primerContacto: etapa === "pre_ejecucion" && p.primerContactoAplica && !p.informeEnviado,
  };
}

/** Pestaña que se abre primero: la que espera algo del asesor; si nada lo espera, «Datos». */
export function vistaInicial(tipo: string, pend: PendientesProgreso): VistaProgreso {
  if (pend.revision) return conFichaDe(tipo) ? { pestana: "datos", sub: "revision" } : { pestana: "plan", sub: "datos" };
  if (pend.plan) return { pestana: "plan", sub: "datos" };
  if (pend.primerContacto) return { pestana: "primer_contacto", sub: "datos" };
  return { pestana: "datos", sub: "datos" };
}

/** Lee `?pestana=…&sub=…`; si no es válida para la modalidad, usa la inicial. */
export function leerVistaProgreso(tipo: string, pestana: string | undefined, sub: string | undefined, inicial: VistaProgreso): VistaProgreso {
  const valida = pestanasProgreso(tipo).find((p) => p.id === pestana);
  if (!valida) return inicial;
  const s: SubDatos = conFichaDe(tipo) && sub === "revision" ? "revision" : "datos";
  return { pestana: valida.id, sub: s };
}

export const hrefVista = (propuestaId: number, v: { pestana: PestanaProgreso; sub?: SubDatos }) =>
  `/asesor/propuestas/${propuestaId}?pestana=${v.pestana}${v.pestana === "datos" && v.sub === "revision" ? "&sub=revision" : ""}`;

/** Estado del proceso en el encabezado, en palabras del asesor. tono null = neutro. */
export function estadoProgreso(p: { tipo: string; estado: string; estadoPlan: string | null }, pend: PendientesProgreso): { texto: string; tono: Tono | null } {
  const queSigue = p.tipo === "investigacion" ? "el protocolo y el plan" : "el plan de trabajo";
  if (pend.revision) return { texto: "Te toca: revisar la propuesta", tono: "accion" };
  if (pend.plan) return { texto: `Te toca: revisar ${queSigue}`, tono: "accion" };
  if (pend.primerContacto) return { texto: "Te toca: informe de primer contacto", tono: "accion" };
  switch (etapaDe(p.estado)) {
    case "ajustes":
      return { texto: "Ajustes pedidos al equipo", tono: "espera" };
    case "pre_ejecucion":
      if (!conFichaDe(p.tipo)) return { texto: "Pre-ejecución: falta el inicio de la coordinación", tono: "espera" };
      if (p.estadoPlan === "aprobado") return { texto: "Plan aprobado: falta el inicio de la coordinación", tono: "espera" };
      if (p.estadoPlan === "observado") return { texto: `El equipo corrige ${queSigue}`, tono: "espera" };
      return { texto: `El equipo elabora ${queSigue}`, tono: "espera" };
    case "ejecucion":
      return { texto: "En ejecución", tono: null };
    default:
      if (p.estado === "rechazada") return { texto: "Rechazada", tono: "cerrado" };
      if (p.estado === "anulada") return { texto: "Dada de baja", tono: "cerrado" };
      return { texto: "Finalizada", tono: "hecho" };
  }
}
