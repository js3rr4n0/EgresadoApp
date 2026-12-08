// Línea de tiempo del proceso, de lo más reciente a lo más antiguo, con filtros por tipo y páginas. La usan el «Ver
// proceso» del coordinador (pestaña Histórico, SC4) y el historial del egresado (specs/HISTORIAL_EGRESADO.md).
// Sistema de diseño (specs/SISTEMA_DISENO.md §7): neutros; granate solo en el filtro activo.

import Link from "next/link";
import type { EntradaHistorico } from "@/lib/procesoCoordinadorServidor";
import { FILTROS_HISTORICO, leerFiltroHistorico, type TipoHistorico } from "@/lib/procesoCoordinador";
import { fechaCortaSV, horaSV } from "@/lib/fechasTexto";
import { clasesBoton } from "@/components/ui/Boton";

export const POR_PAGINA_HISTORICO = 30;

const NOMBRE_TIPO: Record<TipoHistorico, string> = { estado: "Estado", bitacora: "Bitácora", recordatorio: "Recordatorio" };

export default function LineaTiempo({
  entradas,
  ver,
  pagina,
  href,
  nombresFiltro = {},
}: {
  entradas: EntradaHistorico[];
  ver?: string;
  pagina: number;
  /** Enlace a un filtro y una página. */
  href: (filtro: string, pagina?: number) => string;
  /** Otros nombres para los filtros (por ejemplo, «Actividad» en vez de «Bitácora»). */
  nombresFiltro?: Partial<Record<"todo" | TipoHistorico, string>>;
}) {
  const filtro = leerFiltroHistorico(ver);
  const lista = filtro === "todo" ? entradas : entradas.filter((e) => e.tipo === filtro);
  const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA_HISTORICO));
  const actual = Math.min(Math.max(1, pagina), totalPaginas);
  const visibles = lista.slice((actual - 1) * POR_PAGINA_HISTORICO, actual * POR_PAGINA_HISTORICO);
  const cuenta = (f: string) => (f === "todo" ? entradas.length : entradas.filter((e) => e.tipo === f).length);
  const nombreTipo = (t: TipoHistorico) => nombresFiltro[t] ?? NOMBRE_TIPO[t];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar el historial">
        {FILTROS_HISTORICO.map((f) => {
          const activo = f.id === filtro;
          return (
            <Link
              key={f.id}
              href={href(f.id)}
              scroll={false}
              aria-current={activo ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-bold ${activo ? "border-identidad bg-identidad-suave text-identidad" : "border-border text-gray-700 hover:bg-gray-50"}`}
            >
              {nombresFiltro[f.id] ?? f.label} <span className="font-semibold text-gray-500">{cuenta(f.id)}</span>
            </Link>
          );
        })}
      </div>
      {visibles.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">No hay eventos de este tipo.</p>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {visibles.map((e) => (
            <li key={e.id} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[8.5rem_1fr] sm:gap-4">
              <div className="text-xs text-gray-600">
                <p className="font-semibold text-gray-800">{fechaCortaSV(e.fecha)}</p>
                <p>{horaSV(e.fecha)}</p>
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-gray-600">
                  <span className="rounded border border-border bg-gray-50 px-1.5 py-px">{nombreTipo(e.tipo)}</span>
                  <span>{e.etiqueta}</span>
                </p>
                <p className="text-sm font-semibold text-gray-900">{e.titulo}</p>
                {(e.quien || e.rol) && <p className="text-xs text-gray-600">{[e.rol, e.quien && e.quien !== e.rol ? e.quien : null].filter(Boolean).join(" · ")}</p>}
                {e.detalle && (
                  <details>
                    <summary className="cursor-pointer text-xs font-bold text-gray-700 underline">Ver el detalle</summary>
                    <p className="mt-1 whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-800">{e.detalle}</p>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {totalPaginas > 1 && (
        <nav className="flex items-center justify-between text-xs" aria-label="Páginas del historial">
          {actual > 1 ? <Link href={href(filtro, actual - 1)} scroll={false} className={clasesBoton("secundario")}>Más recientes</Link> : <span />}
          <span className="text-gray-600">Página {actual} de {totalPaginas}</span>
          {actual < totalPaginas ? <Link href={href(filtro, actual + 1)} scroll={false} className={clasesBoton("secundario")}>Más antiguos</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
