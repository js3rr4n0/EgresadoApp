// Lotes de revisión de los registros de la ejecución con fichas (R2, specs/fichas/REVISION_ASESOR.md). Módulo puro.
// El asesor revisa lo que cada integrante envió de un período, agrupado según el límite de revisión de la ficha:
// semana por semana, dos subperíodos (15 días) o el período completo. Cada registro cae en el subperíodo en que la
// actividad está planificada dentro del período (el primero con monto o marca); si no está planificada en ese período
// (viene arrastrada o se adelantó), en el primero.

import { grupoDeRevision, subperiodosPorRevision, type LimiteRevision } from "./configRevision";

interface NodoConMontos {
  id: string;
  montos: number[];
}

export interface ColumnaPlan {
  periodo: number;
  sub: number | null;
}

export interface RegistroLote {
  id: number;
  nodoId: string;
  periodo: number;
  egresadoId: number;
  estado: string;
}

export interface LoteRevision {
  /** «registros:P:E:G»: también es el ámbito del borrador de revisión. */
  clave: string;
  periodo: number;
  egresadoId: number;
  grupo: number;
  /** Subperíodos que abarca (para el título); null si el plan no tiene subperíodos. */
  subDesde: number | null;
  subHasta: number | null;
  registros: number[];
}

/** Cuántos subperíodos tiene un período en el plan (1 si el plan va por períodos). */
export function subperiodosDelPeriodo(columnas: ColumnaPlan[], periodo: number): number {
  const del = columnas.filter((c) => c.periodo === periodo);
  return del.some((c) => c.sub !== null) ? del.length : 1;
}

/** Subperíodo (1, 2…) en que la actividad está planificada dentro del período; 1 si no lo está. */
export function subperiodoPlanificado(nodo: NodoConMontos | undefined, columnas: ColumnaPlan[], periodo: number): number {
  if (!nodo) return 1;
  const i = columnas.findIndex((c, k) => c.periodo === periodo && (nodo.montos[k] ?? 0) > 0);
  return i >= 0 ? columnas[i].sub ?? 1 : 1;
}

export const claveLote = (periodo: number, egresadoId: number, grupo: number) => `registros:${periodo}:${egresadoId}:${grupo}`;

/** Lotes con registros enviados (por revisar), en orden de período, integrante y grupo. */
export function lotesDeRevision(registros: RegistroLote[], nodos: Map<string, NodoConMontos>, columnas: ColumnaPlan[], limite: LimiteRevision): LoteRevision[] {
  const lotes = new Map<string, LoteRevision>();
  for (const r of registros.filter((x) => x.estado === "enviado")) {
    const subs = subperiodosDelPeriodo(columnas, r.periodo);
    const sub = subperiodoPlanificado(nodos.get(r.nodoId), columnas, r.periodo);
    const grupo = subs > 1 ? grupoDeRevision(limite, sub, subs) : 1;
    const clave = claveLote(r.periodo, r.egresadoId, grupo);
    if (!lotes.has(clave)) {
      const n = subperiodosPorRevision(limite, subs);
      lotes.set(clave, {
        clave, periodo: r.periodo, egresadoId: r.egresadoId, grupo,
        subDesde: subs > 1 ? (grupo - 1) * n + 1 : null,
        subHasta: subs > 1 ? Math.min(grupo * n, subs) : null,
        registros: [],
      });
    }
    lotes.get(clave)!.registros.push(r.id);
  }
  return [...lotes.values()].sort((a, b) => a.periodo - b.periodo || a.egresadoId - b.egresadoId || a.grupo - b.grupo);
}

export function nombreLote(l: Pick<LoteRevision, "periodo" | "subDesde" | "subHasta">): string {
  if (l.subDesde === null) return `Período ${l.periodo}`;
  return l.subDesde === l.subHasta ? `Período ${l.periodo} · subperíodo ${l.subDesde}` : `Período ${l.periodo} · subperíodos ${l.subDesde} a ${l.subHasta}`;
}
