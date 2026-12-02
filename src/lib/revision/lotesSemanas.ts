import type { LimiteRevision } from "./configRevision";

/**
 * Revisión del asesor R2b (specs/fichas/REVISION_ASESOR.md): lotes de revisión de la pasantía. El egresado sigue
 * enviando semana por semana, pero el asesor revisa según el límite de la ficha: cada semana, cada 15 días (dos
 * subperíodos) o el período completo. Dentro de un lote el egresado envía una semana y sigue con la siguiente sin
 * esperar la revisión; el asesor revisa el lote cuando todas sus semanas están enviadas.
 */

/** Clave del lote al que pertenece una semana. */
export function loteDeSemana(limite: LimiteRevision, periodo: number, semana: number): string {
  const grupo = limite === "semana" ? semana : limite === "quincena" ? Math.ceil(semana / 2) : 0;
  return `${periodo}:${grupo}`;
}

export type EstadoGrupo = "completada" | "en_revision" | "en_espera" | "habilitada" | "adelantada" | "bloqueada";

interface GrupoBase {
  periodo: number;
  semana: number;
  completo: boolean;
  enRevision: boolean;
  yaEnviado: boolean;
}

/**
 * Estado de cada semana para el egresado. "en_espera": la semana ya se envió, pero su lote tiene semanas posteriores
 * que el egresado aún debe enviar; mientras tanto avanza con ellas. Con el límite «semana» no hay semanas en espera y
 * el comportamiento es el de la fase 1 (una semana a la vez, con la siguiente en borrador).
 */
export function estadosDeGrupos<T extends GrupoBase>(grupos: T[], limite: LimiteRevision = "semana") {
  const lotes = grupos.map((g) => loteDeSemana(limite, g.periodo, g.semana));
  const enEspera = grupos.map(
    (g, i) => !g.completo && g.enRevision && grupos.some((h, j) => j > i && lotes[j] === lotes[i] && !h.completo)
  );
  let actual = grupos.findIndex((g, i) => !g.completo && !enEspera[i]);
  if (actual === -1) actual = grupos.length - 1;
  const adelantado = grupos[actual]?.yaEnviado ? actual + 1 : -1;
  return grupos.map((g, i) => ({
    ...g,
    lote: lotes[i],
    estadoGrupo: (g.completo
      ? "completada"
      : enEspera[i]
        ? "en_espera"
        : i === actual
          ? g.enRevision
            ? "en_revision"
            : "habilitada"
          : i === adelantado
            ? "adelantada"
            : "bloqueada") as EstadoGrupo,
  }));
}

/** Semanas del mismo lote, en orden. */
export function semanasDelLote<T extends { lote: string }>(grupos: T[], lote: string): T[] {
  return grupos.filter((g) => g.lote === lote);
}

/** «Subperíodo 3» o «Subperíodos 1 y 2» / «Subperíodos 1 a 4». */
export function nombreSemanas(semanas: number[]): string {
  if (semanas.length <= 1) return `Subperíodo ${semanas[0] ?? ""}`.trim();
  if (semanas.length === 2) return `Subperíodos ${semanas[0]} y ${semanas[1]}`;
  return `Subperíodos ${semanas[0]} a ${semanas[semanas.length - 1]}`;
}

/** Lotes de revisión en orden, con sus semanas. */
export function lotesDeSemanas<T extends { lote: string; periodo: number; semana: number }>(grupos: T[]) {
  const lotes: { lote: string; periodo: number; semanas: number[]; grupos: T[] }[] = [];
  for (const g of grupos) {
    const ultimo = lotes[lotes.length - 1];
    if (ultimo && ultimo.lote === g.lote) {
      ultimo.semanas.push(g.semana);
      ultimo.grupos.push(g);
    } else lotes.push({ lote: g.lote, periodo: g.periodo, semanas: [g.semana], grupos: [g] });
  }
  return lotes;
}
