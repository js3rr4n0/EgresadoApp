"use client";

// Sistema de diseño (specs/SISTEMA_DISENO.md §7): paginado de tablas que se filtran en el navegador
// (specs/SUPERADMIN_AJUSTES.md, U1). Para tablas que pagina el servidor con enlaces está components/Paginacion.tsx.

/** Corta la lista en la página pedida (la ajusta si quedó fuera de rango al filtrar). */
export function paginarLista<T>(lista: T[], pagina: number, porPagina: number) {
  const paginas = Math.max(1, Math.ceil(lista.length / porPagina));
  const actual = Math.min(Math.max(1, pagina), paginas);
  return { items: lista.slice((actual - 1) * porPagina, actual * porPagina), actual, paginas };
}

/** Números a mostrar: la primera, la última y las vecinas de la actual; null = «…». */
function numeros(actual: number, paginas: number): (number | null)[] {
  const set = new Set([1, paginas, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= paginas));
  const orden = [...set].sort((a, b) => a - b);
  const salida: (number | null)[] = [];
  orden.forEach((n, i) => {
    if (i > 0 && n - orden[i - 1] > 1) salida.push(null);
    salida.push(n);
  });
  return salida;
}

export default function PaginadorCliente({
  actual,
  paginas,
  total,
  porPagina,
  nombre,
  onCambiar,
}: {
  actual: number;
  paginas: number;
  total: number;
  porPagina: number;
  /** En plural: «carreras», «usuarios». */
  nombre: string;
  onCambiar: (pagina: number) => void;
}) {
  const desde = total === 0 ? 0 : (actual - 1) * porPagina + 1;
  const hasta = Math.min(actual * porPagina, total);
  const base = "min-w-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-bold";
  return (
    <nav aria-label={`Páginas de ${nombre}`} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <p className="text-[11px] text-gray-600">
        {total === 0 ? `Sin ${nombre}` : `${desde}–${hasta} de ${total} ${nombre}`}
      </p>
      {paginas > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" disabled={actual === 1} onClick={() => onCambiar(actual - 1)} className={`${base} border-border bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40`}>
            Anterior
          </button>
          {numeros(actual, paginas).map((n, i) =>
            n === null ? (
              <span key={`h${i}`} className="px-1 text-[11px] text-gray-400">…</span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === actual ? "page" : undefined}
                onClick={() => onCambiar(n)}
                className={`${base} ${n === actual ? "border-identidad bg-identidad text-white" : "border-border bg-white text-gray-700 hover:bg-gray-50"}`}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" disabled={actual === paginas} onClick={() => onCambiar(actual + 1)} className={`${base} border-border bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40`}>
            Siguiente
          </button>
        </div>
      )}
    </nav>
  );
}
