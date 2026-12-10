// Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1 y G2; SEGUIMIENTO_COORDINADOR_AJUSTES.md, SC2):
// reglas puras del estado del trabajo (semáforo de finalización) y de a quién le toca moverlo. Sirve en cliente y servidor.

import { esHojaPlan, aplanar, avancePorNodo, periodosPlanificados, type NodoPlan } from "@/lib/fichas/planTrabajo";
import type { EtapaProceso, RequisitoProceso } from "@/lib/procesosAsesor";
import type { Tono } from "@/lib/tonos";

/**
 * SC2: el semáforo dice si el trabajo va a terminar en su cohorte, con las etapas obligatorias y sus fechas límite. Los
 * atrasos de actividades sueltas (una actividad del cronograma, una revisión del asesor) no lo cambian: se ven en la
 * tarjeta con quién debe moverlos.
 */
export type Semaforo = "fuera" | "atrasado" | "riesgo" | "a_tiempo";

export const NOMBRE_SEMAFORO: Record<Semaforo, string> = {
  a_tiempo: "A tiempo",
  riesgo: "En riesgo",
  atrasado: "Atrasado",
  fuera: "Fuera de proceso",
};

/** Qué significa cada estado, para la ayuda del filtro y de los indicadores. */
export const AYUDA_SEMAFORO: Record<Semaforo, string> = {
  a_tiempo: "Cumple con los plazos establecidos para su trabajo",
  riesgo: "Existe posibilidad de incumplimiento",
  atrasado: "Ya incumplió uno o varios plazos",
  fuera: "Ya no logra terminar su trabajo en esta cohorte",
};

/** Tono del sistema de diseño (specs/SISTEMA_DISENO.md) de cada estado. */
export const TONO_SEMAFORO: Record<Semaforo, Tono> = { a_tiempo: "hecho", riesgo: "atencion", atrasado: "urgente", fuera: "cerrado" };

/** Orden de la lista: fuera de proceso, atrasados, en riesgo y a tiempo. */
export const PESO_SEMAFORO: Record<Semaforo, number> = { fuera: 0, atrasado: 1, riesgo: 2, a_tiempo: 3 };

export type Responsable = "egresado" | "asesor" | "coordinacion";

export const NOMBRE_RESPONSABLE: Record<Responsable, string> = {
  egresado: "Egresado o equipo",
  asesor: "Asesor",
  coordinacion: "Coordinación",
};

/** Algo que alguien tiene que hacer para que el proceso avance, sin estar vencido ni por vencer («Le toca»). */
export interface Turno {
  quien: Responsable;
  texto: string;
  /** Días que lleva esperando, si se sabe. */
  dias?: number;
  /** Para no repetir en «Le toca» lo que ya sale como atraso (p. ej., «req:plan»). */
  clave?: string;
}

/**
 * SC3: algo vencido («urgente») o por vencer («atencion») de una persona concreta: el asesor, el egresado, el equipo o un
 * integrante. Se ve en la tarjeta con su rol y su nombre; no cambia el estado del trabajo.
 */
export interface Atraso {
  quien: Responsable;
  /** «Asesor», «Egresado», «Equipo», «Integrante» o «Coordinación». */
  rol: string;
  nombre: string;
  texto: string;
  tono: "urgente" | "atencion";
  clave: string;
}

/** Días desde la presentación en que un proceso antes de la ejecución pasa a «en riesgo» (respuesta 1, por analogía). */
export const DIA_RIESGO_PREEJECUCION = 15;
/** Días antes del cierre de un período en que una actividad sin terminar pasa a «en riesgo» (respuesta 1). */
export const DIAS_RIESGO_CRONOGRAMA = 7;

// ───────────── Antes de la ejecución ─────────────

export function turnosAntes(etapa: EtapaProceso, requisitos: RequisitoProceso[]): Turno[] {
  const turnos: Turno[] = [];
  if (etapa === "revision") turnos.push({ quien: "asesor", texto: "Revisar la propuesta: aprobarla o pedir ajustes.", clave: "aprobacion" });
  else if (etapa === "ajustes") turnos.push({ quien: "egresado", texto: "Corregir la propuesta con las observaciones del asesor.", clave: "aprobacion" });
  else {
    const faltan = requisitos.filter((r) => r.estado === null);
    for (const r of faltan) turnos.push({ quien: r.responsable === "asesor" ? "asesor" : "egresado", texto: `${r.nombre}: pendiente`, clave: `req:${r.clave}` });
    if (!faltan.length) turnos.push({ quien: "coordinacion", texto: "Requisitos completos: dar inicio a la ejecución." });
  }
  return turnos;
}

// ───────────── Cronograma de proyecto e investigación ─────────────

export interface RegistroCronograma {
  nodoId: string;
  periodo: number;
  avance: number | null;
  estado: string;
}

export interface ActividadVencida {
  codigo: string;
  titulo: string;
  /** Último período en que estaba planificada. */
  periodo: number;
  /** Integrante responsable (id de usuario), si el plan lo dice. */
  responsable: number | null;
}

/**
 * Una actividad está terminada, del lado del equipo, si su último registro enviado (o aprobado) llega al 100 % o, si la
 * ficha no pide avance, si hay registro en su último período planificado. Un registro enviado y sin revisar ya no es
 * atraso del equipo: queda como pendiente del asesor.
 */
function terminada(n: NodoPlan, ultimoPeriodo: number, registros: RegistroCronograma[]): boolean {
  const regs = registros
    .filter((r) => r.nodoId === n.id && (r.estado === "enviado" || r.estado === "aprobado"))
    .sort((a, b) => b.periodo - a.periodo);
  const u = regs[0];
  if (!u) return false;
  return u.avance === null ? u.periodo >= ultimoPeriodo : u.avance >= 100;
}

/**
 * Respuesta 1: «atrasado» si hay actividades cuyo último período planificado ya cerró y no están terminadas; «en riesgo»
 * si alguna termina su último período dentro de los próximos 7 días y todavía no lo está.
 */
export function vencimientosCronograma(entrada: {
  arbol: NodoPlan;
  columnas: { periodo: number }[];
  registros: RegistroCronograma[];
  periodoActual: number;
  /** Días que faltan para que cierre el período actual (null si no hay fechas). */
  diasParaCierre: number | null;
}): { vencidas: ActividadVencida[]; porVencer: ActividadVencida[] } {
  const vencidas: ActividadVencida[] = [];
  const porVencer: ActividadVencida[] = [];
  for (const n of aplanar(entrada.arbol)) {
    if (!esHojaPlan(n)) continue;
    const planes = periodosPlanificados(n, entrada.columnas);
    if (!planes.length) continue;
    const ultimo = planes[planes.length - 1];
    if (ultimo > entrada.periodoActual) continue;
    if (terminada(n, ultimo, entrada.registros)) continue;
    const act = { codigo: n.codigo, titulo: n.titulo || "Sin título", periodo: ultimo, responsable: n.responsable };
    if (ultimo < entrada.periodoActual) vencidas.push(act);
    else if (entrada.diasParaCierre !== null && entrada.diasParaCierre <= DIAS_RIESGO_CRONOGRAMA) porVencer.push(act);
  }
  return { vencidas, porVencer };
}

// ───────────── En ejecución ─────────────

/**
 * SC3: en ejecución, «Le toca» es lo pendiente que todavía está a tiempo: las entregas que el asesor tiene dentro del
 * plazo de revisión y la próxima etapa del trabajo, si no vence pronto. Lo vencido o por vencer va en los atrasos.
 */
export function turnosEjecucion(d: { revisiones: number[]; diasPlazo: number; proxima: EtapaTrabajo | null; hoy: string }): Turno[] {
  const turnos: Turno[] = [];
  const enPlazo = d.revisiones.filter((x) => x < d.diasPlazo);
  if (enPlazo.length) {
    // 10-dic-2026: si además hay entregas vencidas (en «Atrasos»), se aclara que estas son otras.
    const otras = d.revisiones.length > enPlazo.length;
    turnos.push({
      quien: "asesor",
      texto: otras
        ? `además, ${plural(enPlazo.length, "entrega")} todavía dentro del plazo`
        : `${plural(enPlazo.length, "entrega")} por revisar, dentro del plazo`,
      dias: Math.max(...enPlazo),
      clave: "revision",
    });
  }
  if (d.proxima && diasHasta(d.hoy, d.proxima.limite) > DIAS_RIESGO_ETAPA) {
    turnos.push({ quien: d.proxima.quien, texto: `Próxima entrega: ${d.proxima.nombre}, a más tardar el ${fechaCorta(d.proxima.limite)}`, clave: "proxima" });
  }
  return turnos;
}

// ───────────── Recordatorios automáticos previstos (SC1) ─────────────

/** Días antes de la fecha límite en que el sistema avisará (cuando exista el módulo de recordatorios automáticos). */
export const DIAS_AVISO_PREVIO = 3;

export interface RecordatorioAutomatico {
  /** AAAA-MM-DD en que se enviaría. */
  fecha: string;
  quien: Responsable;
  texto: string;
}

/**
 * SC1: el módulo de recordatorios automáticos todavía no existe; la ventana muestra, de forma estática, los que enviaría
 * según las etapas pendientes del trabajo: uno 3 días antes de la fecha límite y otro el día que vence. Solo los de hoy en
 * adelante.
 */
export function recordatoriosAutomaticos(etapas: EtapaTrabajo[], hoy: string): RecordatorioAutomatico[] {
  const lista: RecordatorioAutomatico[] = [];
  for (const e of etapas) {
    if (e.cumplida) continue;
    const previo = sumarDiasIso(e.limite, -DIAS_AVISO_PREVIO);
    if (previo >= hoy) lista.push({ fecha: previo, quien: e.quien, texto: `${e.nombre}: vence en ${DIAS_AVISO_PREVIO} días (${fechaCorta(e.limite)})` });
    if (e.limite >= hoy) lista.push({ fecha: e.limite, quien: e.quien, texto: `${e.nombre}: vence hoy` });
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

const sumarDiasIso = (iso: string, dias: number) => {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + dias));
  return d.toISOString().slice(0, 10);
};

// ───────────── Atrasos por persona (SC3) ─────────────

export interface EntradaAtrasos {
  hoy: string;
  egresados: string[];
  asesor: string;
  /** Etapas del estado del trabajo (SC2); la de la pre-ejecución se reparte por requisito. */
  etapas: EtapaTrabajo[];
  /** Antes de la ejecución: requisitos que faltan, con quién debe cumplirlos, y la fecha de los 21 días. */
  requisitos: { clave: string; nombre: string; quien: Responsable }[];
  preEjecucion: { limite: string; dia: number } | null;
  /** Actividades del cronograma vencidas o por cerrar, con el nombre del integrante responsable si lo hay. */
  actividades: { codigo: string; titulo: string; periodo: number; responsable: string | null; vencida: boolean }[];
  /** Días que lleva esperando cada entrega por revisar del asesor. */
  revisiones: number[];
  diasPlazo: number;
}

const ORDEN_QUIEN: Record<Responsable, number> = { asesor: 0, egresado: 1, coordinacion: 2 };

/** Lo vencido y lo por vencer de cada persona, lo vencido primero. */
export function atrasosDelProceso(e: EntradaAtrasos): Atraso[] {
  const equipo = e.egresados.length > 1;
  const persona = (quien: Responsable, integrante?: string | null): Pick<Atraso, "quien" | "rol" | "nombre"> =>
    quien === "asesor"
      ? { quien, rol: "Asesor", nombre: e.asesor }
      : quien === "coordinacion"
        ? { quien, rol: "Coordinación", nombre: "" }
        : integrante && equipo
          ? { quien, rol: "Integrante", nombre: integrante }
          : equipo
            ? { quien, rol: "Equipo", nombre: e.egresados.join(", ") }
            : { quien, rol: "Egresado", nombre: e.egresados[0] ?? "Egresado" };
  const lista: Atraso[] = [];

  // Etapas obligatorias con fecha límite
  for (const x of e.etapas) {
    if (x.clave === "pre" || x.cumplida) continue;
    const d = diasHasta(e.hoy, x.limite);
    // Los informes comparten la clave "informe" (finProyectado): aquí se distinguen por su nombre.
    const clave = x.clave && x.clave !== "informe" ? x.clave : `etapa:${x.nombre}`;
    if (d < 0) lista.push({ ...persona(x.quien), texto: `${x.nombre}: venció el ${fechaCorta(x.limite)}`, tono: "urgente", clave });
    else if (d <= DIAS_RIESGO_ETAPA) lista.push({ ...persona(x.quien), texto: `${x.nombre}: vence ${d === 0 ? "hoy" : `en ${plural(d, "día")}`}`, tono: "atencion", clave });
  }

  // Requisitos de la pre-ejecución: cada uno con quien debe cumplirlo
  if (e.preEjecucion) {
    const d = diasHasta(e.hoy, e.preEjecucion.limite);
    for (const r of e.requisitos) {
      if (d < 0) lista.push({ ...persona(r.quien), texto: `${r.nombre}: pendiente, pasó de los 21 días (${fechaCorta(e.preEjecucion.limite)})`, tono: "urgente", clave: `req:${r.clave}` });
      else if (e.preEjecucion.dia >= DIA_RIESGO_PREEJECUCION || d <= DIAS_RIESGO_ETAPA)
        lista.push({ ...persona(r.quien), texto: `${r.nombre}: pendiente, ${d === 0 ? "hoy se cumplen" : `faltan ${plural(d, "día")} para`} los 21 días`, tono: "atencion", clave: `req:${r.clave}` });
    }
  }

  // Actividades del cronograma, por integrante
  const grupos = new Map<string, typeof e.actividades>();
  for (const a of e.actividades) {
    const k = `${a.vencida ? "v" : "p"}|${a.responsable ?? ""}`;
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }
  for (const [k, acts] of grupos) {
    const vencida = k.startsWith("v");
    const codigos = acts.slice(0, 3).map((a) => a.codigo).join(", ") + (acts.length > 3 ? "…" : "");
    const texto =
      acts.length === 1
        ? `Actividad ${acts[0].codigo} (${acts[0].titulo}) ${vencida ? `vencida en el período ${acts[0].periodo}` : "por cerrar en el período actual"}`
        : `${acts.length} actividades ${vencida ? "vencidas" : "por cerrar en el período actual"}: ${codigos}`;
    lista.push({ ...persona("egresado", acts[0].responsable), texto, tono: vencida ? "urgente" : "atencion", clave: `act:${k}` });
  }

  // Revisiones del asesor fuera de plazo o en el límite
  const fuera = e.revisiones.filter((x) => x > e.diasPlazo);
  const limite = e.revisiones.filter((x) => x === e.diasPlazo);
  if (fuera.length) {
    lista.push({ ...persona("asesor"), texto: `${plural(fuera.length, "entrega")} sin revisar fuera de plazo, la más antigua hace ${plural(Math.max(...fuera), "día")}`, tono: "urgente", clave: "revision" });
  }
  if (limite.length) {
    lista.push({ ...persona("asesor"), texto: `${plural(limite.length, "entrega")} ${limite.length === 1 ? "llega" : "llegan"} hoy al plazo de revisión de ${plural(e.diasPlazo, "día")}`, tono: "atencion", clave: "revision-limite" });
  }

  return lista.sort((a, b) => (a.tono === b.tono ? 0 : a.tono === "urgente" ? -1 : 1) || ORDEN_QUIEN[a.quien] - ORDEN_QUIEN[b.quien]);
}

// ───────────── Estado del trabajo (SC2) ─────────────

/** Días antes de la fecha límite de una etapa en que el trabajo pasa a «en riesgo». */
export const DIAS_RIESGO_ETAPA = 7;
/** Puntos de avance por debajo de lo esperado a la fecha que ponen el trabajo «en riesgo». */
export const PUNTOS_RIESGO_AVANCE = 15;
/** Días antes del fin del período técnico desde los que, sin informe final enviado, el trabajo está «atrasado». */
export const DIAS_ULTIMO_MES = 30;

/**
 * Confirmado el 6-dic-2026 (specs/FECHAS_CRITICAS_COHORTE.md, F1): el período técnico termina en la fecha 5 de la
 * cohorte (`max_aprobacion_final`) y el administrativo en la fecha 6 (`fin_periodo_administrativo`).
 */
export function fechasPeriodos(c: { maxAprobacionFinal: string; finPeriodoAdministrativo: string }): { finTecnico: string; finAdministrativo: string } {
  return { finTecnico: String(c.maxAprobacionFinal).slice(0, 10), finAdministrativo: String(c.finPeriodoAdministrativo).slice(0, 10) };
}

/**
 * F2: fin proyectado de la ejecución. Los días que pasó el informe más atrasado (vencido y sin enviar) se arrastran a los
 * informes que siguen y al final, cuyo límite es el de la última etapa con clave «informe». null si no hay informes.
 */
export function finProyectado(etapas: EtapaTrabajo[], hoy: string): string | null {
  const informes = etapas.filter((x) => x.clave === "informe");
  if (!informes.length) return null;
  const final = informes.map((x) => x.limite).sort().at(-1)!;
  const retraso = Math.max(0, ...informes.filter((x) => !x.cumplida && x.limite < hoy).map((x) => diasHasta(x.limite, hoy)));
  if (retraso === 0) return final;
  const d = new Date(`${final}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + retraso);
  return d.toISOString().slice(0, 10);
}

/** Una etapa obligatoria con fecha límite: aprobación de la propuesta, 21 días, inicio, informes, visita, informe final. */
export interface EtapaTrabajo {
  /** "pre" para los requisitos de la pre-ejecución (los atrasos los reparten por requisito); "aprobacion" para la propuesta. */
  clave?: string;
  nombre: string;
  /** AAAA-MM-DD */
  limite: string;
  cumplida: boolean;
  /** Quién debe cumplirla. */
  quien: Responsable;
}

export interface EntradaEstadoTrabajo {
  hoy: string;
  etapas: EtapaTrabajo[];
  /** null si la cohorte no tiene fechas. */
  periodos: { finTecnico: string; finAdministrativo: string } | null;
  informeFinalEnviado: boolean;
  /** El informe final está aprobado: el trabajo terminó. */
  terminado: boolean;
  /**
   * Fin estimado del trabajo. Antes de la ejecución: corrido por los días que pasó de los 21 (seguimientoCohortes). En
   * ejecución: el final proyectado con el retraso de los informes (finProyectado).
   */
  finEstimado: string | null;
  /** Antes de la ejecución: día de los 21 y requisitos que faltan. */
  preEjecucion: { dia: number; faltan: number } | null;
  /** Avance del cronograma y el esperado a la fecha según el plan (en ejecución). */
  avance: { real: number; esperado: number } | null;
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** «3 dic 2026», sin zona horaria. */
export const fechaCorta = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES_CORTOS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
/** Días de una fecha AAAA-MM-DD a otra. */
export const diasHasta = (desde: string, hasta: string) =>
  Math.round((Date.UTC(+hasta.slice(0, 4), +hasta.slice(5, 7) - 1, +hasta.slice(8, 10)) - Date.UTC(+desde.slice(0, 4), +desde.slice(5, 7) - 1, +desde.slice(8, 10))) / 86_400_000);
const plural = (n: number, s: string, p = `${s}s`) => `${n} ${n === 1 ? s : p}`;

/**
 * Sección 2 de la spec. En orden: terminado (a tiempo), fuera de proceso, atrasado, en riesgo y a tiempo. El motivo es
 * la frase corta que acompaña a la etiqueta.
 */
export function estadoTrabajo(e: EntradaEstadoTrabajo): { semaforo: Semaforo; motivo: string } {
  if (e.terminado) return { semaforo: "a_tiempo", motivo: "Informe final aprobado" };
  const p = e.periodos;

  // Fuera de proceso: ya no alcanza a terminar en la cohorte.
  if (p && e.finEstimado && e.finEstimado > p.finAdministrativo) {
    return { semaforo: "fuera", motivo: `Con el retraso terminaría el ${fechaCorta(e.finEstimado)}, después del cierre administrativo (${fechaCorta(p.finAdministrativo)})` };
  }
  if (p && e.hoy > p.finAdministrativo) {
    return { semaforo: "fuera", motivo: `Pasó el cierre administrativo (${fechaCorta(p.finAdministrativo)}) sin informe final aprobado` };
  }

  // F2 (FECHAS_CRITICAS_COHORTE.md): el retraso de un informe se arrastra a los siguientes y al final; si el final
  // proyectado pasa del fin del período técnico, hay retraso técnico previsto.
  if (p && e.finEstimado && e.finEstimado > p.finTecnico) {
    return { semaforo: "atrasado", motivo: `Retraso técnico previsto: terminaría el ${fechaCorta(e.finEstimado)}, después del fin del período técnico (${fechaCorta(p.finTecnico)})` };
  }

  // Atrasado: una etapa obligatoria vencida sin cumplir, o el último mes del período técnico sin informe final.
  const vencidas = e.etapas.filter((x) => !x.cumplida && x.limite < e.hoy).sort((a, b) => a.limite.localeCompare(b.limite));
  if (vencidas.length) {
    const v = vencidas[0];
    return { semaforo: "atrasado", motivo: `${v.nombre}: venció el ${fechaCorta(v.limite)}${vencidas.length > 1 ? ` (y ${plural(vencidas.length - 1, "etapa")} más)` : ""}` };
  }
  if (p && !e.informeFinalEnviado && diasHasta(e.hoy, p.finTecnico) <= DIAS_ULTIMO_MES) {
    const d = diasHasta(e.hoy, p.finTecnico);
    return {
      semaforo: "atrasado",
      motivo: d < 0 ? `Pasó el período técnico (${fechaCorta(p.finTecnico)}) sin informe final` : `Último mes del período técnico sin informe final: cierra el ${fechaCorta(p.finTecnico)}`,
    };
  }

  // En riesgo: una etapa por vencer, requisitos que faltan desde el día 15 o avance por debajo de lo esperado.
  const proxima = e.etapas.filter((x) => !x.cumplida && x.limite >= e.hoy).sort((a, b) => a.limite.localeCompare(b.limite))[0];
  if (proxima && diasHasta(e.hoy, proxima.limite) <= DIAS_RIESGO_ETAPA) {
    const d = diasHasta(e.hoy, proxima.limite);
    return { semaforo: "riesgo", motivo: `${proxima.nombre}: vence ${d === 0 ? "hoy" : `en ${plural(d, "día")}`}` };
  }
  if (e.preEjecucion && e.preEjecucion.faltan > 0 && e.preEjecucion.dia >= DIA_RIESGO_PREEJECUCION) {
    return { semaforo: "riesgo", motivo: `Día ${e.preEjecucion.dia} de 21 y ${e.preEjecucion.faltan === 1 ? "falta 1 requisito" : `faltan ${e.preEjecucion.faltan} requisitos`}` };
  }
  if (e.avance && e.avance.esperado - e.avance.real >= PUNTOS_RIESGO_AVANCE) {
    return { semaforo: "riesgo", motivo: `Avance de ${e.avance.real} %, cuando a la fecha se esperaba ${e.avance.esperado} %` };
  }

  return { semaforo: "a_tiempo", motivo: proxima ? `Próxima etapa: ${proxima.nombre}, ${fechaCorta(proxima.limite)}` : "Cumple con los plazos" };
}

/**
 * Avance esperado a la fecha según el plan de proyecto o investigación: en cada actividad, la parte de sus columnas
 * planificadas que ya pasaron (la columna en curso cuenta en proporción a sus días). Se agrega igual que el avance real.
 */
export function avanceEsperadoPlan(arbol: NodoPlan, diasColumna: number[], diasTranscurridos: number): number {
  const cumplido: number[] = [];
  let acumulado = 0;
  for (const d of diasColumna) {
    cumplido.push(Math.max(0, Math.min(d, diasTranscurridos - acumulado)) / Math.max(1, d));
    acumulado += d;
  }
  const esperadoHoja = new Map<string, number>();
  for (const n of aplanar(arbol)) {
    if (!esHojaPlan(n)) continue;
    const planificadas = n.montos.map((m, i) => (m > 0 ? i : -1)).filter((i) => i >= 0 && i < diasColumna.length);
    if (!planificadas.length) continue;
    esperadoHoja.set(n.id, (planificadas.reduce((a, i) => a + cumplido[i], 0) / planificadas.length) * 100);
  }
  return Math.round(avancePorNodo(arbol, esperadoHoja).get(arbol.id) ?? 0);
}

/**
 * Avance esperado de una pasantía: la parte de las actividades cuya semana ya terminó según las fechas de cada período
 * (las semanas reparten los días del período). null si faltan fechas.
 */
export function avanceEsperadoPasantia(
  actividades: { periodo: number; semana: number }[],
  periodos: { num: number; inicio: string | null; fin: string | null; semanas: number }[],
  hoy: string,
): number | null {
  if (!actividades.length) return null;
  let vencidas = 0;
  for (const a of actividades) {
    const p = periodos.find((x) => x.num === a.periodo);
    if (!p?.inicio || !p.fin) return null;
    const dias = diasHasta(p.inicio, p.fin) + 1;
    const finSemana = Math.ceil((a.semana * dias) / Math.max(1, p.semanas)) - 1;
    if (diasHasta(p.inicio, hoy) > finSemana) vencidas++;
  }
  return Math.round((vencidas / actividades.length) * 100);
}

// ───────────── Recordatorios (G5) ─────────────

const NOMBRE_MOD: Record<string, string> = { pasantia: "pasantía", proyecto: "proyecto", investigacion: "investigación" };

/** Texto sugerido del recordatorio, con lo que le toca a cada uno. Se puede editar antes de enviar. */
export function textoRecordatorio(
  p: { tipo: string; numero: number; egresados: string[]; turnos: Turno[]; atrasos: Atraso[] },
  destinatario: "egresado" | "asesor",
  diasPlazo: number,
): string {
  const proceso = `${NOMBRE_MOD[p.tipo] ?? p.tipo} N.º ${p.numero}`;
  // Primero lo vencido y lo por vencer (SC3), luego lo que le toca
  const atrasos = p.atrasos.filter((a) => a.quien === destinatario).map((a) => `- ${a.texto}${a.rol === "Integrante" ? ` (${a.nombre})` : ""}`);
  const suyos = p.turnos.filter((t) => t.quien === destinatario);
  const lista = [...atrasos, ...suyos.map((t) => `- ${t.texto}${t.dias !== undefined ? ` (la más antigua, hace ${t.dias} día${t.dias === 1 ? "" : "s"})` : ""}`)].join("\n");
  if (destinatario === "asesor") {
    return [
      `Hola. En el proceso de ${p.egresados.join(", ")} (${proceso}) hay pendientes que dependen de ti:`,
      lista || "- Revisa el avance del proceso.",
      `Por favor, atiéndelos lo antes posible; el plazo recomendado de revisión es de ${diasPlazo} días.`,
    ].join("\n");
  }
  return [
    `Hola. Tu proceso (${proceso}) tiene pendientes:`,
    lista || "- Revisa el avance de tu proceso.",
    "Por favor, ponte al día. Si tienes algún inconveniente, coméntalo con tu asesor.",
  ].join("\n");
}

