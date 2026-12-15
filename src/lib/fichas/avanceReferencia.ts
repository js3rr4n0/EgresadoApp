// Porcentaje de referencia del avance de una actividad (notas del 3-dic-2026). El plan de trabajo dice en cuántos
// subperíodos (o períodos) se ejecuta cada actividad; el porcentaje de referencia es la parte de ese tiempo que cubren las
// fechas en que el egresado dice que trabajó la actividad. Es solo una guía (el avance real lo indica el egresado), con
// un tope: lo que se suma en un registro no puede pasar del equivalente a 2 subperíodos de la actividad (o de lo que
// cubren las fechas, si es más).
//
// Ejemplos: planificada en 2 semanas y registrada 1 → 50 %; en 1 semana → 100 %; en 3 semanas → 33.33 %, 66.67 % y
// 100 % (el último compensa, porque se calcula sobre los días acumulados); 3 días de una semana de 7 → 42.86 %.
import { diasSubperiodos } from "./tipos";

/** Días de cada columna del cronograma: un subperíodo o un período completo. Los meses se cuentan de 30 días. */
export function diasPorColumna(
  columnas: { periodo: number; sub: number | null }[],
  ejec: { unidad: "dias" | "meses"; duracionPeriodo: number; subperiodos: number }
): number[] {
  const diasPeriodo = Math.max(1, ejec.unidad === "meses" ? ejec.duracionPeriodo * 30 : ejec.duracionPeriodo);
  const subs = diasSubperiodos(diasPeriodo, Math.max(1, ejec.subperiodos));
  return columnas.map((c) => (c.sub == null ? diasPeriodo : Math.max(1, subs[c.sub - 1] ?? 1)));
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
/** Número de día (desde 1970) de una fecha AAAA-MM-DD, sin depender de la zona horaria. */
const dia = (f: string) => Math.round(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) / 86_400_000);

/** Días de un rango del… al… (ambos incluidos); 0 si falta una fecha o están al revés. */
export function diasRango(inicio: string | null | undefined, fin: string | null | undefined): number {
  if (!inicio || !fin || !FECHA.test(inicio) || !FECHA.test(fin)) return 0;
  return Math.max(0, dia(fin) - dia(inicio) + 1);
}

/** Días distintos que cubren varios rangos (si dos registros se traslapan, los días comunes cuentan una vez). */
function diasUnion(rangos: { inicio: string | null | undefined; fin: string | null | undefined }[]): number {
  const tramos = rangos.filter((r) => diasRango(r.inicio, r.fin) > 0).map((r) => [dia(r.inicio!), dia(r.fin!)] as const).sort((a, b) => a[0] - b[0]);
  let total = 0;
  let hasta = -Infinity;
  for (const [a, b] of tramos) {
    if (b <= hasta) continue;
    total += b - Math.max(a, hasta + 1) + 1;
    hasta = b;
  }
  return total;
}

const dosDecimales = (n: number) => Math.round(n * 100) / 100;

export interface ReferenciaAvance {
  /** Subperíodos (o períodos) en que el plan ejecuta la actividad. */
  unidades: number;
  /** "subperíodo" o "período", para los textos. */
  nombreUnidad: string;
  /** Lo que vale cada unidad planificada (100 / unidades). */
  porUnidad: number;
  diasPlan: number;
  /** Días de los registros anteriores (enviados) y los nuevos de este registro. */
  diasAnteriores: number;
  diasRegistro: number;
  /** Lo que suman las fechas de este registro y el acumulado de referencia con él (100 si ya se cubrió todo el tiempo). */
  incremento: number;
  acumulada: number;
  /** Avance enviado antes de este período y tope que puede indicar ahora. */
  avanceAnterior: number;
  maximo: number;
  /**
   * Avance que se sugiere indicar (entero): el anterior más lo que suman las fechas; 100 si las fechas ya cubren todo el
   * tiempo planificado (el último registro compensa el redondeo).
   */
  sugerida: number;
}

/**
 * Referencia del avance de una actividad para el registro de un período. `montos` son las columnas del plan (> 0 =
 * planificada); `anteriores`, los registros enviados de la actividad en otros períodos. Null si la actividad no tiene
 * nada planificado.
 */
export function referenciaAvance(a: {
  montos: number[];
  diasColumna: number[];
  granularidad: "subperiodo" | "periodo";
  anteriores: { fechaInicio: string | null; fechaFin: string | null }[];
  avanceAnterior: number;
  fechaInicio: string | null | undefined;
  fechaFin: string | null | undefined;
}): ReferenciaAvance | null {
  const planificadas = a.diasColumna.map((d, i) => ((a.montos[i] ?? 0) > 0 ? d : 0)).filter((d) => d > 0);
  if (planificadas.length === 0) return null;
  const unidades = planificadas.length;
  const diasPlan = planificadas.reduce((s, d) => s + d, 0);
  const porUnidad = 100 / unidades;
  const diasAnteriores = diasUnion(a.anteriores.map((r) => ({ inicio: r.fechaInicio, fin: r.fechaFin })));
  const diasConEste = diasUnion([...a.anteriores.map((r) => ({ inicio: r.fechaInicio, fin: r.fechaFin })), { inicio: a.fechaInicio, fin: a.fechaFin }]);
  const pct = (d: number) => (d >= diasPlan ? 100 : dosDecimales((d / diasPlan) * 100));
  const acumulada = pct(diasConEste);
  const incremento = dosDecimales(acumulada - pct(diasAnteriores));
  // Tope (validación extra de las notas): en un registro no se suma más que 2 subperíodos de la actividad, salvo que
  // las fechas cubran más tiempo; nunca más de 100 %.
  const permitido = Math.max(2 * porUnidad, incremento);
  const maximo = Math.min(100, Math.ceil(a.avanceAnterior + permitido - 1e-9));
  return {
    unidades,
    nombreUnidad: a.granularidad === "subperiodo" ? "subperíodo" : "período",
    porUnidad: dosDecimales(porUnidad),
    diasPlan,
    diasAnteriores,
    diasRegistro: diasConEste - diasAnteriores,
    incremento,
    acumulada,
    avanceAnterior: a.avanceAnterior,
    maximo,
    sugerida: acumulada >= 100 ? 100 : Math.min(100, Math.round(a.avanceAnterior + incremento)),
  };
}

/** Problema del avance indicado frente al tope de la referencia (null si está bien). */
export function problemaTopeAvance(avance: number | null, ref: ReferenciaAvance | null): string | null {
  if (avance === null || !ref || avance <= ref.maximo) return null;
  return `El avance no puede pasar de ${ref.maximo} %: en un registro se suma como máximo el equivalente a 2 ${ref.nombreUnidad}s de la actividad (o el tiempo que cubren sus fechas), y el avance anterior era ${ref.avanceAnterior} %.`;
}

/**
 * El porcentaje de referencia y su tope solo se usan en la modalidad de proyecto (indicación del 14-dic-2026): en
 * investigación el avance se lleva por los elementos del proceso de cada objetivo.
 */
export const usaReferenciaAvance = (tipo: string | null | undefined) => tipo === "proyecto";

/**
 * Referencia del registro de una actividad en un período, con los registros de la ejecución: cuentan los enviados de
 * períodos anteriores (los borradores no). Las subactividades (nivel 5) se registran como terminadas o no: sin referencia.
 */
export function referenciaRegistro(a: {
  nodo: { id: string; nivel: number; montos: number[] };
  periodo: number;
  registros: { nodoId: string; periodo: number; estado: string; avance: number | null; fechaInicio: string | null; fechaFin: string | null }[];
  diasColumna: number[];
  granularidad: "subperiodo" | "periodo";
  fechaInicio: string | null | undefined;
  fechaFin: string | null | undefined;
}): ReferenciaAvance | null {
  if (a.nodo.nivel === 5) return null;
  const anteriores = a.registros.filter((r) => r.nodoId === a.nodo.id && r.periodo < a.periodo && r.estado !== "borrador");
  const ultimo = anteriores.filter((r) => r.avance !== null).sort((x, y) => y.periodo - x.periodo)[0];
  return referenciaAvance({
    montos: a.nodo.montos, diasColumna: a.diasColumna, granularidad: a.granularidad, anteriores,
    avanceAnterior: ultimo?.avance ?? 0, fechaInicio: a.fechaInicio, fechaFin: a.fechaFin,
  });
}
