"use client";
// Rúbrica de un informe de proyecto o investigación (R4f y R5, specs/fichas/REVISION_ASESOR.md §6): los puntos con su
// origen y las casillas del informe que marca el asesor. Al marcar, la rúbrica se recalcula en pantalla y la casilla se
// guarda; con una casilla marcada el informe no se aprueba.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { conCasillas, NOMBRE_ORIGEN, type PuntoRubrica } from "@/lib/revision/rubricaPasantia";
import type { ObservacionRubrica } from "@/lib/revision/configRevision";
import { guardarCasillasInformePeriodo } from "@/app/actions/revisionInformeFicha";
import { guardarCasillasInformeFinalFicha } from "@/app/actions/informeFinalFicha";

export type DestinoRubrica = { tipo: "periodo"; propuestaId: number; periodo: number } | { tipo: "final"; propuestaId: number };

const COLOR: Record<PuntoRubrica["estado"], string> = {
  cumple: "bg-emerald-50 text-emerald-800 border-emerald-200",
  revisar: "bg-amber-50 text-amber-900 border-amber-300",
  pendiente: "bg-slate-50 text-slate-600 border-slate-200",
};
const ETIQUETA: Record<PuntoRubrica["estado"], string> = { cumple: "Cumple", revisar: "Revisar", pendiente: "Pendiente" };

export default function RubricaInforme({ titulo, rubrica, opciones, marcadasIniciales, editable, destino, onMarcadas }: {
  titulo: string;
  rubrica: PuntoRubrica[];
  opciones: ObservacionRubrica[];
  marcadasIniciales: string[];
  editable: boolean;
  destino: DestinoRubrica;
  onMarcadas?: (ids: string[]) => void;
}) {
  const router = useRouter();
  const [marcadas, setMarcadas] = useState(marcadasIniciales);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const vista = rubrica.map((p) => conCasillas(p, opciones, marcadas));

  const marcar = async (id: string, valor: boolean) => {
    const nuevas = valor ? [...marcadas, id] : marcadas.filter((x) => x !== id);
    setMarcadas(nuevas);
    onMarcadas?.(nuevas);
    setGuardando(true);
    setError(null);
    const res = destino.tipo === "periodo"
      ? await guardarCasillasInformePeriodo(destino.propuestaId, destino.periodo, nuevas)
      : await guardarCasillasInformeFinalFicha(destino.propuestaId, nuevas);
    setGuardando(false);
    if (!res.success) setError(res.error);
    else router.refresh();
  };

  return (
    <div className="space-y-3">
      <div className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-card-dark">{titulo}</h2>
            <p className="text-[11px] text-muted font-semibold mt-0.5">
              El sistema comprueba la mayoría de los puntos, porque todo se hace dentro de él. Los de criterio salen de las casillas que usted
              marcó al revisar las actividades{opciones.length ? " y de las casillas del informe, más abajo" : ""}.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border bg-slate-50 text-slate-700 border-slate-200 shrink-0">
            {vista.filter((p) => p.estado === "cumple").length} de {vista.length} cumplen
          </span>
        </div>
        <ul className="divide-y divide-slate-100">
          {vista.map((p) => (
            <li key={p.id} className="py-2 flex items-start gap-3">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shrink-0 ${COLOR[p.estado]}`}>{ETIQUETA[p.estado]}</span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800">
                  <span className="text-slate-400 mr-1">{p.numero}.</span>{p.titulo}
                  <span className="ml-2 text-[9px] font-extrabold uppercase text-slate-400">{NOMBRE_ORIGEN[p.origen]}</span>
                </p>
                <p className="text-[11px] text-slate-600 font-medium">{p.detalle}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {opciones.length > 0 && (
        <div className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-3">
          <div>
            <h2 className="text-sm font-extrabold text-card-dark">Casillas del informe</h2>
            <p className="text-[11px] text-muted font-semibold mt-0.5">
              Marque lo que no cumple: es lo que el sistema no puede comprobar. Se refleja en la rúbrica; con una casilla marcada el informe no se
              aprueba, y si lo devuelve, la indicación se envía al equipo.{guardando ? " Guardando…" : ""}
            </p>
          </div>
          <ul className="space-y-2">
            {opciones.map((o) => (
              <li key={o.id}>
                <label className="flex items-start gap-2 text-xs cursor-pointer">
                  <input type="checkbox" className="mt-0.5" checked={marcadas.includes(o.id)} disabled={!editable || guardando}
                    onChange={(e) => marcar(o.id, e.target.checked)} />
                  <span>
                    <span className="font-bold text-slate-800">{o.label}</span>
                    {marcadas.includes(o.id) && <span className="block text-[11px] text-amber-800 font-semibold">{o.detalle}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {error && <p className="text-[11px] text-red-600 font-bold">{error}</p>}
        </div>
      )}
    </div>
  );
}

/** Texto de las casillas marcadas para enviarlo al equipo al devolver el informe. */
export function textoCasillas(opciones: ObservacionRubrica[], marcadas: string[]): string {
  return opciones.filter((o) => marcadas.includes(o.id)).map((o) => `${o.label}. ${o.detalle}`).join("\n");
}
