// Fechas críticas de la cohorte (specs/FECHAS_CRITICAS_COHORTE.md, entrega F1). Módulo puro.
// La cohorte pone los límites (fechas 1 a 6); la ficha pone el ritmo (cuántos informes y cada cuánto). Las fechas
// máximas de aprobación de los informes (fecha 7) se calculan hacia atrás desde la finalización del período técnico.

/** Las seis fechas que se configuran en la cohorte, con los nombres de la tabla `periodos`. */
export interface FechasCriticas {
  /** 1. Inicio de recepción de propuestas. */
  inicioRecepcion: string;
  /** 2. Fin de recepción de propuestas. */
  finRecepcion: string;
  /** 3. Fecha límite para aprobar propuestas. */
  maxAprobacionPropuesta: string;
  /** 4. Fecha mínima para iniciar la ejecución (el campo se llama «max» por historia). */
  maxInicioProceso: string;
  /** 5. Finalización del período técnico. */
  maxAprobacionFinal: string;
  /** 6. Finalización del período administrativo: cierre de la cohorte. */
  finPeriodoAdministrativo: string;
}

/**
 * Forma de la ejecución de una ficha: cuántos períodos y cuántos días cada uno. En las tres modalidades el informe del
 * último período es el informe final (D3, aclarado el 6-dic-2026): en proyecto e investigación no hay un informe del
 * último período aparte del final.
 */
export interface FormaInformes {
  periodos: number;
  diasPorPeriodo: number;
}

/** La forma más común: cinco períodos de 30 días; el quinto informe es el final. */
export const FORMA_COMUN: FormaInformes = { periodos: 5, diasPorPeriodo: 30 };
/** Un mes de la ficha cuenta como 30 días, en las tres modalidades (como la pasantía). */
export const DIAS_POR_MES = 30;

/** Forma de una etapa de ejecución de la ficha (unidad «meses» = 30 días). */
export function formaDeEjecucion(ejec: { periodos: number; duracionPeriodo: number; unidad: "dias" | "meses" }): FormaInformes {
  return { periodos: Math.max(1, Math.floor(ejec.periodos)), diasPorPeriodo: Math.max(1, Math.floor(ejec.duracionPeriodo)) * (ejec.unidad === "meses" ? DIAS_POR_MES : 1) };
}
/** Días recomendados entre el fin del período técnico y el del administrativo. */
export const CIERRE_RECOMENDADO = { min: 10, max: 15 } as const;
/** Días después del cierre administrativo en que corre el informe de cierre para el administrador. */
export const DIAS_INFORME_CIERRE = 10;

export function sumarDiasFecha(fecha: string, dias: number): string {
  const d = new Date(`${fecha.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasEntreFechas(desde: string, hasta: string): number {
  const a = new Date(`${desde.slice(0, 10)}T00:00:00Z`).getTime();
  const b = new Date(`${hasta.slice(0, 10)}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

const esFecha = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export interface InformeMaximo {
  /** 1..N; el N es el informe final. */
  numero: number;
  nombre: string;
  final: boolean;
  /** Fecha máxima de aprobación (AAAA-MM-DD). */
  limite: string;
}

/**
 * Fecha 7: fechas máximas de aprobación de los informes, hacia atrás desde el fin del período técnico (§3.3), igual en
 * las tres modalidades: el informe N (el final) = fin técnico; el informe k = fin técnico − (N − k) × D.
 */
export function fechasMaximasInformes(finTecnico: string, forma: FormaInformes): InformeMaximo[] {
  const n = Math.max(1, Math.floor(forma.periodos));
  const d = Math.max(1, Math.floor(forma.diasPorPeriodo));
  return Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    const final = k === n;
    return { numero: k, nombre: final ? "Informe final" : `Informe del período ${k}`, final, limite: sumarDiasFecha(finTecnico, -(n - k) * d) };
  });
}

/** Fecha máxima del informe k (1..N) de una forma; el N es el final. */
export const limiteInforme = (finTecnico: string, forma: FormaInformes, numero: number) =>
  fechasMaximasInformes(finTecnico, forma)[Math.min(Math.max(1, numero), forma.periodos) - 1].limite;

/** Las cinco fechas de informes que guarda la cohorte (forma común) y la ventana de la visita de la pasantía. */
export function fechasInformesCohorte(finTecnico: string) {
  const [p1, p2, p3, p4, fin] = fechasMaximasInformes(finTecnico, FORMA_COMUN).map((i) => i.limite);
  return {
    maxPrimerInforme: p1,
    maxSegundoInforme: p2,
    maxTercerInforme: p3,
    maxCuartoInforme: p4,
    maxInformeFinal: fin,
    // Columnas obligatorias de la cohorte que ya no se usan: la visita sale del hito de la ficha (D5).
    visitaAsesorInicio: p2,
    visitaAsesorFin: p3,
  };
}

/** Días que tiene un trabajo entre el inicio mínimo de la ejecución y el fin del período técnico. */
export const diasDisponiblesEjecucion = (f: Pick<FechasCriticas, "maxInicioProceso" | "maxAprobacionFinal">) =>
  diasEntreFechas(f.maxInicioProceso, f.maxAprobacionFinal);

export interface RevisionFechas {
  /** Impiden guardar. */
  errores: string[];
  /** Se puede guardar, pero conviene revisar. */
  avisos: string[];
}

export const NOMBRE_FECHA: Record<keyof FechasCriticas, string> = {
  inicioRecepcion: "Inicio de recepción de propuestas",
  finRecepcion: "Fin de recepción de propuestas",
  maxAprobacionPropuesta: "Fecha límite para aprobar propuestas",
  maxInicioProceso: "Fecha mínima para iniciar la ejecución",
  maxAprobacionFinal: "Finalización del período técnico",
  finPeriodoAdministrativo: "Finalización del período administrativo",
};

/**
 * Revisa el orden de las seis fechas. Errores: 1 < 2, 2 ≤ 3, 2 ≤ 4, 4 < 5, 5 < 6. Avisos: la distancia entre 5 y 6
 * fuera de 10 a 15 días, la forma común que no cabe entre 4 y 5, y una propuesta aprobada el último día que no alcanza.
 */
export function revisarFechasCohorte(f: Partial<FechasCriticas>): RevisionFechas {
  const errores: string[] = [];
  const avisos: string[] = [];
  const claves = Object.keys(NOMBRE_FECHA) as (keyof FechasCriticas)[];
  const faltan = claves.filter((k) => !esFecha(f[k]));
  if (faltan.length) {
    errores.push(`Falta${faltan.length > 1 ? "n" : ""}: ${faltan.map((k) => NOMBRE_FECHA[k].toLowerCase()).join(", ")}.`);
    return { errores, avisos };
  }
  const c = f as FechasCriticas;
  const regla = (ok: boolean, texto: string) => { if (!ok) errores.push(texto); };
  regla(c.inicioRecepcion < c.finRecepcion, "El fin de recepción debe ser posterior al inicio de recepción.");
  regla(c.finRecepcion <= c.maxAprobacionPropuesta, "La fecha límite para aprobar propuestas no puede ser anterior al fin de recepción.");
  regla(c.finRecepcion <= c.maxInicioProceso, "La fecha mínima para iniciar la ejecución no puede ser anterior al fin de recepción.");
  regla(c.maxInicioProceso < c.maxAprobacionFinal, "La finalización del período técnico debe ser posterior a la fecha mínima para iniciar la ejecución.");
  regla(c.maxAprobacionFinal < c.finPeriodoAdministrativo, "La finalización del período administrativo debe ser posterior a la del período técnico.");
  if (errores.length) return { errores, avisos };

  const cierre = diasEntreFechas(c.maxAprobacionFinal, c.finPeriodoAdministrativo);
  if (cierre < CIERRE_RECOMENDADO.min || cierre > CIERRE_RECOMENDADO.max) {
    avisos.push(`Entre el fin del período técnico y el del administrativo hay ${cierre} días; lo normal es de ${CIERRE_RECOMENDADO.min} a ${CIERRE_RECOMENDADO.max}.`);
  }
  const duracion = FORMA_COMUN.periodos * FORMA_COMUN.diasPorPeriodo;
  const disponibles = diasDisponiblesEjecucion(c);
  if (disponibles < duracion) {
    avisos.push(`Entre el inicio mínimo de la ejecución y el fin del período técnico hay ${disponibles} días; un trabajo de ${FORMA_COMUN.periodos} períodos de ${FORMA_COMUN.diasPorPeriodo} días necesita ${duracion}.`);
  } else if (diasEntreFechas(c.maxAprobacionPropuesta, c.maxAprobacionFinal) < duracion) {
    avisos.push(`Una propuesta aprobada el último día (${c.maxAprobacionPropuesta}) no alcanza a terminar ${duracion} días de ejecución antes del fin del período técnico.`);
  }
  return { errores, avisos };
}

/** Las fechas que cambiaron entre dos versiones de la cohorte, en texto para la bitácora. */
export function cambiosDeFechas(antes: Partial<FechasCriticas> & { nombre?: string }, despues: Partial<FechasCriticas> & { nombre?: string }): string[] {
  const cambios: string[] = [];
  if (antes.nombre !== undefined && antes.nombre !== despues.nombre) cambios.push(`Nombre: ${antes.nombre} → ${despues.nombre}`);
  for (const k of Object.keys(NOMBRE_FECHA) as (keyof FechasCriticas)[]) {
    const a = antes[k]?.slice(0, 10);
    const b = despues[k]?.slice(0, 10);
    if (a !== b) cambios.push(`${NOMBRE_FECHA[k]}: ${a ?? "—"} → ${b ?? "—"}`);
  }
  return cambios;
}

interface EtapaLeida {
  tipo?: string;
  periodos?: number;
  duracionPeriodo?: number;
  unidad?: "dias" | "meses";
  hitos?: { nombre?: string; momento?: string; hasta?: number }[];
}

/**
 * F2 / D4: avisos al habilitar una ficha para una cohorte (no bloquean). La ejecución no cabe entre la fecha mínima de
 * inicio y el fin técnico, un hito termina después de la ejecución o hay varias etapas de ejecución (las fechas de los
 * informes se calculan con la primera, que es la que usa el sistema).
 */
export function avisosFichaEnCohorte(
  def: { etapas?: unknown[] } | null | undefined,
  cohorte: { nombre: string; maxInicioProceso: string; maxAprobacionFinal: string },
): string[] {
  const ejecuciones = ((def?.etapas ?? []) as EtapaLeida[]).filter((e) => e?.tipo === "ejecucion");
  const e = ejecuciones[0];
  if (!e || !Number.isInteger(e.periodos) || !Number.isInteger(e.duracionPeriodo)) return [];
  const forma = formaDeEjecucion({ periodos: e.periodos!, duracionPeriodo: e.duracionPeriodo!, unidad: e.unidad === "meses" ? "meses" : "dias" });
  const duracion = forma.periodos * forma.diasPorPeriodo;
  const disponibles = diasDisponiblesEjecucion(cohorte);
  const avisos: string[] = [];
  if (duracion > disponibles) {
    avisos.push(`${cohorte.nombre}: la ejecución de la ficha dura ${duracion} días (${forma.periodos} × ${forma.diasPorPeriodo}) y la cohorte deja ${disponibles} entre la fecha mínima de inicio y el fin del período técnico.`);
  }
  const porDia = e.unidad === "meses" ? DIAS_POR_MES : 1;
  for (const h of e.hitos ?? []) {
    if (h?.momento === "antes" || !Number.isInteger(h?.hasta)) continue;
    if (h.hasta! * porDia > duracion) avisos.push(`El hito «${h.nombre ?? "sin nombre"}» termina el día ${h.hasta! * porDia}, después del fin de la ejecución (día ${duracion}).`);
  }
  if (ejecuciones.length > 1) avisos.push(`La ficha tiene ${ejecuciones.length} etapas de ejecución: las fechas de los informes se calculan solo con la primera.`);
  return avisos;
}

// ── F3: reglas de entrada (recepción, aprobación e inicio) ────────────────────────────────────────────────────────

/** Casos especiales que autoriza el superadministrador (D6). */
export type TipoAutorizacion = "aprobacion_tardia" | "continuar_retraso_tecnico" | "continuar_fuera_proceso";
export const TIPOS_AUTORIZACION: TipoAutorizacion[] = ["aprobacion_tardia", "continuar_retraso_tecnico", "continuar_fuera_proceso"];
export const NOMBRE_AUTORIZACION: Record<TipoAutorizacion, string> = {
  aprobacion_tardia: "Aprobación fuera de fecha",
  continuar_retraso_tecnico: "Continuar con retraso técnico",
  continuar_fuera_proceso: "Continuar después del cierre administrativo",
};
/** Solo seguir después del cierre administrativo pide la referencia del aval de la universidad (D8). */
export const PIDE_AVAL: Record<TipoAutorizacion, boolean> = { aprobacion_tardia: false, continuar_retraso_tecnico: false, continuar_fuera_proceso: true };

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** «15 de abril de 2027», sin zona horaria. */
export const fechaTexto = (iso: string) => `${Number(iso.slice(8, 10))} de ${MESES_LARGOS[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;

type CohorteConNombre = Pick<FechasCriticas, "inicioRecepcion" | "finRecepcion" | "maxAprobacionPropuesta" | "maxInicioProceso"> & { nombre: string };

/**
 * Fechas 1 y 2 (D2): antes de la 1 y después de la 2 no se inicia ni se envía por primera vez una propuesta. Los
 * reenvíos (con ajustes, o después de un rechazo) siguen hasta la fecha 3, o después con una aprobación fuera de fecha
 * autorizada. Devuelve el motivo del rechazo o null.
 */
export function reglaRecepcion(c: CohorteConNombre, hoy: string, accion: "iniciar" | "primer_envio" | "reenvio", autorizada = false): string | null {
  if (accion === "reenvio") {
    if (hoy > c.maxAprobacionPropuesta && !autorizada) {
      return `Pasó la fecha límite para aprobar propuestas de la cohorte ${c.nombre} (${fechaTexto(c.maxAprobacionPropuesta)}): ya no se reciben reenvíos. Solo el superadministrador puede autorizar un caso especial.`;
    }
    return null;
  }
  if (hoy < c.inicioRecepcion) return `La recepción de propuestas de la cohorte ${c.nombre} abre el ${fechaTexto(c.inicioRecepcion)}.`;
  if (hoy > c.finRecepcion) return `La recepción de propuestas de la cohorte ${c.nombre} cerró el ${fechaTexto(c.finRecepcion)}.`;
  return null;
}

/** Fecha 3: después de ella no se aprueba ninguna propuesta, salvo una aprobación fuera de fecha autorizada. */
export function reglaAprobacion(c: CohorteConNombre, hoy: string, autorizada: boolean): string | null {
  if (hoy <= c.maxAprobacionPropuesta || autorizada) return null;
  return `Pasó la fecha límite para aprobar propuestas de la cohorte ${c.nombre} (${fechaTexto(c.maxAprobacionPropuesta)}). Solo el superadministrador puede autorizar una aprobación fuera de fecha.`;
}

// ── F4: retraso técnico y fuera de proceso ────────────────────────────────────────────────────────────────────────

/** Situación de un trabajo frente a las fechas 5 y 6. No es un estado de la propuesta: se calcula. */
export type SituacionCierre = "en_plazo" | "terminado" | "retraso_tecnico" | "fuera_proceso";
/** Qué se puede hacer: todo, solo lo del informe final (que se envió a tiempo) o nada (solo consulta). */
export type PermisoCierre = "todo" | "informe_final" | "nada";
/** Lo que una acción modifica: el trabajo en general o el informe final. */
export type AmbitoTrabajo = "trabajo" | "informe_final";

export interface EntradaCierre {
  hoy: string;
  /** Fecha 5 y fecha 6; null si la cohorte no las tiene. */
  finTecnico: string | null;
  finAdministrativo: string | null;
  /** El informe final está aprobado. */
  terminado: boolean;
  /** El informe final ya se envió (y espera revisión o corrección). Sin autorización solo pudo enviarse a tiempo. */
  finalEnviado: boolean;
  autorizaRetraso: boolean;
  autorizaFuera: boolean;
}

export interface Cierre {
  situacion: SituacionCierre;
  permiso: PermisoCierre;
  /** Sigue gracias a una autorización vigente del superadministrador. */
  autorizada: boolean;
}

/**
 * F4 con D8 y D9 (y las respuestas del 6-dic-2026):
 * - fuera de proceso (pasó la fecha 6 sin informe final aprobado): solo lectura, salvo «continuar después del cierre»;
 * - retraso técnico (pasó la fecha 5): sin autorización se bloquean el egresado y el asesor; si el informe final se
 *   envió a tiempo, los dos pueden seguir con él (el retraso es de la revisión);
 * - las dos autorizaciones de continuar valen en retraso técnico; después de la fecha 6 solo vale la del aval.
 */
export function situacionCierre(e: EntradaCierre): Cierre {
  if (e.terminado) return { situacion: "terminado", permiso: "todo", autorizada: false };
  if (e.finAdministrativo && e.hoy > e.finAdministrativo) {
    return { situacion: "fuera_proceso", permiso: e.autorizaFuera ? "todo" : "nada", autorizada: e.autorizaFuera };
  }
  if (e.finTecnico && e.hoy > e.finTecnico) {
    const autorizada = e.autorizaRetraso || e.autorizaFuera;
    return { situacion: "retraso_tecnico", permiso: autorizada ? "todo" : e.finalEnviado ? "informe_final" : "nada", autorizada };
  }
  return { situacion: "en_plazo", permiso: "todo", autorizada: false };
}

/** Motivo del bloqueo de una acción, o null si se puede hacer. */
export function reglaTrabajo(c: Cierre, ambito: AmbitoTrabajo, fechas: { finTecnico: string | null; finAdministrativo: string | null }): string | null {
  if (c.permiso === "todo" || (c.permiso === "informe_final" && ambito === "informe_final")) return null;
  if (c.situacion === "fuera_proceso") {
    return `El trabajo quedó fuera de proceso al cierre administrativo (${fechaTexto(fechas.finAdministrativo!)}): es de solo lectura. Para seguir hace falta el aval de la universidad y la autorización del superadministrador.`;
  }
  if (c.permiso === "informe_final") {
    return `Pasó el fin del período técnico (${fechaTexto(fechas.finTecnico!)}): solo se puede seguir con el informe final, que se envió a tiempo.`;
  }
  return `Pasó el fin del período técnico (${fechaTexto(fechas.finTecnico!)}) sin informe final aprobado: el trabajo está en retraso técnico. Para seguir hace falta la autorización del superadministrador.`;
}
