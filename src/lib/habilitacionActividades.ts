import "server-only";
import { db } from "@/lib/db";
import { actividades, registrosActividad, cartasAceptacion, solicitudesCambioActividad, imagenesActividad } from "@/lib/schema";
import { eq, and, asc, inArray, max } from "drizzle-orm";
import { limiteImagenesSemana } from "@/lib/fuenteImagen";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import {
  generarPeriodosPasantia,
  fechaLocalDesdeISO,
  aISOLocal,
  hoyISOElSalvador,
  type Posicion,
} from "@/lib/periodosPasantia";
import { estimarPaginas, nivelRitmo } from "@/lib/metricaPaginas";
import { estadosDeGrupos, lotesDeSemanas } from "@/lib/revision/lotesSemanas";
import type { LimiteRevision } from "@/lib/revision/configRevision";

export {
  DESCRIPTOR_MIN_PALABRAS,
  DESCRIPTOR_MAX_PALABRAS,
  CONCLUSION_MIN_PALABRAS,
  CONCLUSION_MAX_PALABRAS,
  contarPalabras,
  validarContenidoRegistro,
} from "@/lib/reglasRegistroActividad";

export const ESTADOS_REGISTRADOS = ["enviado", "observado", "aprobado"];

type Actividad = typeof actividades.$inferSelect;
type RegistroActividad = typeof registrosActividad.$inferSelect;

export function codigoActividad(a: { periodo: number; semana: number; numero: number }) {
  return `${a.periodo}.${a.semana}.${a.numero}`;
}

/** Asegura que exista un registro (estado 'pendiente') para cada actividad vigente de la propuesta. */
export async function ensureRegistros(propuestaId: number) {
  const acts = await db
    .select()
    .from(actividades)
    .where(and(eq(actividades.propuestaId, propuestaId), eq(actividades.eliminada, false)))
    .orderBy(asc(actividades.periodo), asc(actividades.semana), asc(actividades.numero));

  if (acts.length === 0) return { actividades: [] as Actividad[], registros: [] as RegistroActividad[] };

  const actIds = acts.map((a) => a.id);
  let registros = await db.select().from(registrosActividad).where(inArray(registrosActividad.actividadId, actIds));

  const conRegistro = new Set(registros.map((r) => r.actividadId));
  const faltantes = acts.filter((a) => !conRegistro.has(a.id));

  if (faltantes.length > 0) {
    await db.insert(registrosActividad).values(faltantes.map((a) => ({ actividadId: a.id, estado: "pendiente" })));
    registros = await db.select().from(registrosActividad).where(inArray(registrosActividad.actividadId, actIds));
  }

  return { actividades: acts, registros };
}

/**
 * Agrupa actividades por (periodo, semana) en orden del Gantt. La semana N+1 se habilita cuando todas las actividades
 * de la semana N fueron aprobadas por el asesor. Una semana enviada a revisión queda "en_revision" (sin acciones del egresado).
 * Margen de una semana: cuando la semana actual ya fue enviada (en revisión o devuelta con observaciones), la siguiente queda
 * "adelantada": el egresado puede redactarla en borrador, pero solo la envía cuando el asesor aprueba la semana actual.
 */
export function calcularHabilitacion(acts: Actividad[], registrosPorActividad: Map<number, RegistroActividad>, limite: LimiteRevision = "semana") {
  const grupos: {
    periodo: number;
    semana: number;
    actividades: { actividad: Actividad; registro: RegistroActividad | undefined }[];
  }[] = [];

  const indexPorClave = new Map<string, number>();
  for (const a of acts) {
    const clave = `${a.periodo}.${a.semana}`;
    if (!indexPorClave.has(clave)) {
      indexPorClave.set(clave, grupos.length);
      grupos.push({ periodo: a.periodo, semana: a.semana, actividades: [] });
    }
    grupos[indexPorClave.get(clave)!].actividades.push({ actividad: a, registro: registrosPorActividad.get(a.id) });
  }

  const gruposConEstado = grupos.map((g) => ({
    ...g,
    completo: g.actividades.every((x) => x.registro?.estado === "aprobado"),
    enRevision: g.actividades.every((x) => x.registro?.estado === "enviado" || x.registro?.estado === "aprobado"),
    yaEnviado: g.actividades.every((x) => ESTADOS_REGISTRADOS.includes(x.registro?.estado || "")),
  }));

  // Revisión del asesor R2b: con un límite de 15 días o período, las semanas enviadas de un lote quedan «en_espera»
  // mientras el egresado envía las demás del lote (lib/revision/lotesSemanas.ts).
  return estadosDeGrupos(gruposConEstado, limite);
}

/** Límite de revisión de la ficha de la propuesta (sin ficha, por semana). */
export async function limiteRevisionDe(propuestaId: number): Promise<LimiteRevision> {
  return (await reglasPasantiaDePropuesta(propuestaId)).revision.limite;
}

type GrupoHabilitado = ReturnType<typeof calcularHabilitacion>[number];

/** Lotes de revisión del asesor: semanas del mismo lote, con todas sus actividades y su estado. */
export function lotesRevisionPasantia(grupos: GrupoHabilitado[]) {
  return lotesDeSemanas(grupos).map((l) => {
    const acts = l.grupos.flatMap((g) => g.actividades);
    return { ...l, actividades: acts, estado: estadoSemanaAsesor(acts.map((x) => x.registro?.estado || "pendiente")) };
  });
}

/** Semana siguiente que el egresado puede redactar en borrador mientras el asesor revisa la actual. */
export function grupoAdelantadoDe<T extends { estadoGrupo: string }>(grupos: T[]): T | undefined {
  return grupos.find((g) => g.estadoGrupo === "adelantada");
}

/**
 * Estado de una semana desde la perspectiva del asesor. La revisión y la aprobación son por semana completa.
 * - por_revisar: todas sus actividades fueron enviadas y al menos una espera revisión.
 * - en_correccion: el asesor devolvió la semana con observaciones y el estudiante aún no la reenvía
 *   (las actividades observadas conservan ese estado mientras se corrigen).
 * - en_redaccion: el estudiante aún no la envía completa (el asesor puede ver el borrador).
 */
export type EstadoSemanaAsesor = "aprobada" | "por_revisar" | "en_correccion" | "en_redaccion";

export function estadoSemanaAsesor(estados: string[]): EstadoSemanaAsesor {
  if (estados.every((e) => e === "aprobado")) return "aprobada";
  if (estados.every((e) => e === "enviado" || e === "aprobado")) return "por_revisar";
  if (estados.some((e) => e === "observado")) return "en_correccion";
  return "en_redaccion";
}

/** Lotes enviados que esperan la revisión del asesor (con el límite «semana», cada lote es una semana). */
export function contarSemanasPorRevisar(grupos: GrupoHabilitado[]) {
  return lotesRevisionPasantia(grupos).filter((l) => l.estado === "por_revisar").length;
}

/** Agrega a cada registro cuántas imágenes de soporte adicionales tiene (para estimar la extensión del informe). */
export async function conImagenesAdicionales<T extends { id: number }>(registros: T[]) {
  const filas = registros.length
    ? await db
        .select({ registroId: imagenesActividad.registroId })
        .from(imagenesActividad)
        .where(and(inArray(imagenesActividad.registroId, registros.map((r) => r.id)), eq(imagenesActividad.tipo, "soporte")))
    : [];
  const cuenta = new Map<number, number>();
  for (const f of filas) cuenta.set(f.registroId, (cuenta.get(f.registroId) ?? 0) + 1);
  return registros.map((r) => ({ ...r, imagenesAdicionales: cuenta.get(r.id) ?? 0 }));
}

/**
 * Imágenes de soporte de una semana: la principal de cada actividad más las adicionales. Las actividades sin imagen
 * principal tienen su espacio reservado, porque la imagen principal es obligatoria.
 */
export async function conteoImagenesSemana(propuestaId: number, periodo: number, semana: number) {
  const acts = await db
    .select({ id: actividades.id })
    .from(actividades)
    .where(
      and(
        eq(actividades.propuestaId, propuestaId),
        eq(actividades.periodo, periodo),
        eq(actividades.semana, semana),
        eq(actividades.eliminada, false)
      )
    );
  const registros = acts.length
    ? await db
        .select({ id: registrosActividad.id, imagenUrl: registrosActividad.imagenUrl })
        .from(registrosActividad)
        .where(inArray(registrosActividad.actividadId, acts.map((a) => a.id)))
    : [];
  const adicionales = registros.length
    ? await db
        .select({ id: imagenesActividad.id })
        .from(imagenesActividad)
        .where(and(inArray(imagenesActividad.registroId, registros.map((r) => r.id)), eq(imagenesActividad.tipo, "soporte")))
    : [];
  const principales = registros.filter((r) => r.imagenUrl).length;
  return {
    usadas: principales + adicionales.length,
    faltantesPrincipal: acts.length - principales,
    limite: limiteImagenesSemana(acts.length),
  };
}

/** Actividades pospuestas (con una solicitud de posponer aprobada): quedan pendientes y deben completarse o eliminarse antes de cerrar su período. */
export async function getActividadesPospuestas(propuestaId: number) {
  const filas = await db
    .select({ actividadId: solicitudesCambioActividad.actividadId })
    .from(solicitudesCambioActividad)
    .where(
      and(
        eq(solicitudesCambioActividad.propuestaId, propuestaId),
        eq(solicitudesCambioActividad.tipo, "posponer"),
        eq(solicitudesCambioActividad.estado, "aprobada")
      )
    );
  return new Set(filas.map((f) => f.actividadId).filter((id): id is number => id !== null));
}

/** Grupo (semana) en el que se encuentra el egresado: el primero no aprobado por completo, o el último si ya terminó. */
export function grupoActualDe<T extends { estadoGrupo: string }>(grupos: T[]): T | undefined {
  return grupos.find((g) => g.estadoGrupo === "habilitada" || g.estadoGrupo === "en_revision") || grupos[grupos.length - 1];
}

/** Semana en la que se encuentra el egresado (primer grupo incompleto del cronograma). */
export async function getPosicionActual(propuestaId: number): Promise<Posicion | null> {
  const { actividades: acts, registros } = await ensureRegistros(propuestaId);
  if (acts.length === 0) return null;
  const grupos = calcularHabilitacion(acts, new Map(registros.map((r) => [r.actividadId, r])), await limiteRevisionDe(propuestaId));
  const actual = grupoActualDe(grupos)!;
  return { mes: actual.periodo, semana: actual.semana };
}

export interface PeriodoPropuesta {
  num: number;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  semanas: number;
}

/**
 * Estructura de meses y semanas del cronograma de la propuesta.
 * Se calcula con la misma regla del editor del Gantt a partir de la fecha de inicio de la carta de aceptación.
 * Las semanas de un mes nunca son menos que las que ya existen en el cronograma (datos históricos).
 */
export async function getPeriodosPropuesta(propuestaId: number): Promise<PeriodoPropuesta[]> {
  const semanasEnGantt = await db
    .select({ periodo: actividades.periodo, maxSemana: max(actividades.semana) })
    .from(actividades)
    .where(and(eq(actividades.propuestaId, propuestaId), eq(actividades.eliminada, false)))
    .groupBy(actividades.periodo);
  const maxSemanaPorPeriodo = new Map(semanasEnGantt.map((s) => [s.periodo, s.maxSemana || 0]));

  const [carta] = await db
    .select({ fechaInicio: cartasAceptacion.fechaInicio })
    .from(cartasAceptacion)
    .where(eq(cartasAceptacion.propuestaId, propuestaId))
    .limit(1);

  if (carta?.fechaInicio) {
    // Entrega W2: con ficha, la duración, los días por período y las semanas de su ejecución.
    const r = await reglasPasantiaDePropuesta(propuestaId);
    return generarPeriodosPasantia(fechaLocalDesdeISO(carta.fechaInicio), r.duracionDias, r.diasPorPeriodo, r.semanasPorPeriodo).map((p) => ({
      num: p.num,
      nombre: p.nombre,
      inicio: aISOLocal(p.inicio),
      fin: aISOLocal(p.fin),
      semanas: Math.max(p.semanas, maxSemanaPorPeriodo.get(p.num) || 0),
    }));
  }

  return Array.from(maxSemanaPorPeriodo.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([num, semanas]) => ({ num, nombre: `Período ${num}`, inicio: null, fin: null, semanas }));
}

export interface MetricaPaginas {
  minimoPorInforme: number;
  porInforme: { numero: number; paginas: number; minimo: number; inicio: string | null; fin: string | null }[];
  paginasTotales: number;
  minimoTotal: number;
  paginasEsperadasHoy: number;
  nivel: "adecuado" | "atencion" | "critico";
}

/**
 * Extensión estimada de los informes (actividades enviadas o aprobadas) frente al mínimo por informe y al ritmo esperado
 * según el tiempo transcurrido desde el inicio de la pasantía.
 */
export async function calcularMetricaPaginas(
  propuestaId: number,
  acts: Actividad[],
  registros: RegistroActividad[]
): Promise<MetricaPaginas> {
  const reglas = await reglasPasantiaDePropuesta(propuestaId);
  const periodos = (await getPeriodosPropuesta(propuestaId)).filter((p) => p.num <= reglas.periodos);
  const registroPorActividad = new Map((await conImagenesAdicionales(registros)).map((r) => [r.actividadId, r]));

  const porInforme = Array.from({ length: reglas.periodos }, (_, i) => {
    const numero = i + 1;
    const registrosMes = acts
      .filter((a) => a.periodo === numero)
      .map((a) => registroPorActividad.get(a.id))
      .filter((r): r is NonNullable<typeof r> => !!r && ESTADOS_REGISTRADOS.includes(r.estado));
    const periodo = periodos.find((p) => p.num === numero);
    return {
      numero,
      paginas: estimarPaginas(registrosMes),
      minimo: reglas.paginasMinimas,
      inicio: periodo?.inicio ?? null,
      fin: periodo?.fin ?? null,
    };
  });

  const paginasTotales = Math.round(porInforme.reduce((t, i) => t + i.paginas, 0) * 10) / 10;
  const minimoTotal = reglas.paginasMinimas * reglas.periodos;

  // Ritmo esperado: proporción del tiempo transcurrido entre el inicio del primer período y el fin del último.
  const inicioPasantia = periodos[0]?.inicio;
  const finPasantia = periodos[periodos.length - 1]?.fin;
  let fraccion = 0;
  if (inicioPasantia && finPasantia) {
    const hoy = Date.parse(hoyISOElSalvador());
    const total = Date.parse(finPasantia) - Date.parse(inicioPasantia);
    fraccion = total > 0 ? Math.min(1, Math.max(0, (hoy - Date.parse(inicioPasantia)) / total)) : 0;
  }
  const paginasEsperadasHoy = Math.round(minimoTotal * fraccion * 10) / 10;

  return {
    minimoPorInforme: reglas.paginasMinimas,
    porInforme,
    paginasTotales,
    minimoTotal,
    paginasEsperadasHoy,
    nivel: nivelRitmo(paginasTotales, paginasEsperadasHoy),
  };
}
