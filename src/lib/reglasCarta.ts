// FE2 y FE3 (specs/REDACTAR_FECHAS_ELEMENTOS.md, 10-dic-2026): reglas de las fechas de la carta de aceptación, en un
// solo lugar para el formulario y el servidor, en las tres modalidades. Módulo puro.
//
// - Días mínimos entre la emisión y el inicio, y duración entre el inicio y el fin: parámetros del elemento «Carta» de
//   la ficha. Si la ficha tiene etapa de ejecución, la duración es la de la ejecución (ayuda del catálogo).
// - Imagen de la firma de quien emite la carta: parámetro del elemento; sin él, solo en pasantía (respuesta 3).
// - Fechas de la cohorte (respuestas 1 y 2): inicio antes de la fecha 4 y fin después de la fecha 5, aviso; fin después
//   de la fecha 6, no se puede guardar. La ejecución inicia en la fecha más tardía entre el inicio de la carta, los 21
//   días después del envío y la fecha 4.

import { sumarDiasISO } from "./periodosPasantia";
import { fechaLargaSV } from "./fechasTexto";

export const DIAS_ANTICIPACION_FASE1 = 21;
export const DURACION_CARTA_FASE1 = 150;
/** Días entre el envío de la propuesta y el inicio de la ejecución, como pronto (pre-ejecución, F3b). */
export const DIAS_PREEJECUCION_CARTA = 21;
/** Tolerancia del servidor sobre el fin calculado (el formulario lo calcula exacto). */
export const TOLERANCIA_FIN_DIAS = 5;

export interface ReglasCarta {
  diasAnticipacion: number;
  duracionDias: number;
  pedirFirma: boolean;
  /** La duración sale de la etapa de ejecución de la ficha (no del parámetro de la carta). */
  duracionDeEjecucion: boolean;
}

export interface FechasCohorteCarta {
  /** 4. Fecha mínima para iniciar la ejecución. */
  inicioMinimo: string | null;
  /** 5. Fin del período técnico. */
  finTecnico: string | null;
  /** 6. Cierre administrativo de la cohorte. */
  cierre: string | null;
}

const entero = (v: unknown, min: number): number | null => (typeof v === "number" && Number.isInteger(v) && v >= min ? v : null);

/**
 * Reglas a partir de los parámetros del elemento «Carta» de la ficha, la duración de su ejecución (null si no tiene) y la
 * modalidad. Sin parámetros, los valores de la fase 1 (21 y 150).
 */
export function reglasCartaDe(
  parametros: Record<string, unknown> | null | undefined,
  duracionEjecucion: number | null,
  modalidad: string,
): ReglasCarta {
  const p = parametros ?? {};
  const duracionEj = entero(duracionEjecucion, 1);
  return {
    diasAnticipacion: entero(p.diasAnticipacion, 0) ?? DIAS_ANTICIPACION_FASE1,
    duracionDias: duracionEj ?? entero(p.duracionDias, 1) ?? DURACION_CARTA_FASE1,
    pedirFirma: typeof p.pedirFirmaEmisor === "boolean" ? p.pedirFirmaEmisor : modalidad === "pasantia",
    duracionDeEjecucion: duracionEj !== null,
  };
}

/** Inicio mínimo según la emisión. */
export const inicioMinimoCarta = (emision: string, r: ReglasCarta) => sumarDiasISO(emision, r.diasAnticipacion);
/** Fin que corresponde al inicio. */
export const finDeCarta = (inicio: string, r: ReglasCarta) => sumarDiasISO(inicio, r.duracionDias);

const diasEntre = (a: string, b: string) => {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Errores que impiden guardar (vacío = se puede). Las mismas reglas en el formulario y en el servidor. */
export function erroresFechasCarta(
  f: { emision: string; inicio: string; fin: string },
  r: ReglasCarta,
  hoy: string,
  cohorte: FechasCohorteCarta | null,
): string[] {
  const errores: string[] = [];
  if (!ISO.test(f.emision) || !ISO.test(f.inicio) || !ISO.test(f.fin)) return ["Completa la emisión, el inicio y el fin de la carta."];
  if (f.emision > hoy) errores.push("La fecha de emisión de la carta no puede ser posterior a hoy.");
  if (f.inicio < inicioMinimoCarta(f.emision, r)) {
    errores.push(`El inicio debe ser al menos ${r.diasAnticipacion} días después de la emisión de la carta.`);
  }
  const dias = diasEntre(f.inicio, f.fin);
  if (dias < r.duracionDias || dias > r.duracionDias + TOLERANCIA_FIN_DIAS) {
    errores.push(`Entre el inicio y el fin deben pasar ${r.duracionDias} días.`);
  }
  if (cohorte?.cierre && f.fin > cohorte.cierre) {
    errores.push(`El fin no puede ser posterior al cierre de la cohorte (${fechaLargaSV(cohorte.cierre)}).`);
  }
  return errores;
}

export interface AvisoCarta {
  clave: "antes_fecha4" | "despues_fecha5";
  titulo: string;
  texto: string;
}

/** Avisos de la cohorte que no impiden guardar, y la fecha en que iniciaría la ejecución si se envía en `envio`. */
export function avisosFechasCarta(
  f: { inicio: string; fin: string },
  cohorte: FechasCohorteCarta | null,
  envio: string,
): { avisos: AvisoCarta[]; inicioEjecucion: string | null } {
  if (!ISO.test(f.inicio)) return { avisos: [], inicioEjecucion: null };
  const avisos: AvisoCarta[] = [];
  if (cohorte?.inicioMinimo && f.inicio < cohorte.inicioMinimo) {
    avisos.push({
      clave: "antes_fecha4",
      titulo: "El inicio es anterior al inicio de la ejecución de la cohorte",
      texto: `La ejecución no puede empezar antes del ${fechaLargaSV(cohorte.inicioMinimo)}. La carta se acepta, pero el trabajo empezará en esa fecha.`,
    });
  }
  if (ISO.test(f.fin) && cohorte?.finTecnico && f.fin > cohorte.finTecnico && !(cohorte.cierre && f.fin > cohorte.cierre)) {
    avisos.push({
      clave: "despues_fecha5",
      titulo: "El fin es posterior al fin del período técnico",
      texto: `El período técnico de la cohorte termina el ${fechaLargaSV(cohorte.finTecnico)}. El trabajo terminaría con retraso técnico.`,
    });
  }
  const candidatas = [f.inicio, sumarDiasISO(envio, DIAS_PREEJECUCION_CARTA), cohorte?.inicioMinimo ?? ""].filter(Boolean).sort();
  return { avisos, inicioEjecucion: candidatas.at(-1) ?? null };
}
