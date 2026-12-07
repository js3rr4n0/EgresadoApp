"use client";
// VP5 (specs/VER_PROGRESO_ASESOR.md): pestaña «Plan de trabajo» de pasantía con el diseño. En orden: la fortaleza
// (respuesta 3 del 6-dic-2026), el cronograma con la corrección por actividad, el diagrama de Gantt y la aprobación con
// los dictámenes, igual que en proyecto e investigación.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { solicitarAjustesPropuestaAsesor } from "@/app/actions/asesor";
import RevisionCronogramaPasantia from "@/components/revision/RevisionCronogramaPasantia";
import type { RevisionCronograma } from "@/app/actions/revisionCronograma";
import { clasesBoton } from "@/components/ui/Boton";
import AprobacionPropuesta from "./AprobacionPropuesta";

interface ActividadPasantia {
  id: number;
  periodo: number;
  semana: number;
  numero: number;
  titulo?: string | null;
  descripcion?: string | null;
  tituloAnterior?: string | null;
  descripcionAnterior?: string | null;
  esNueva?: boolean | null;
  esModificada?: boolean | null;
}

const mesDe = (base: string | null, periodo: number) => {
  const d = base ? new Date(base) : new Date();
  const ok = !isNaN(d.getTime()) ? d : new Date();
  const t = new Date(ok.getFullYear(), ok.getMonth() + (periodo - 1), 1);
  const m = t.toLocaleDateString("es-SV", { month: "long" });
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${t.getFullYear()}`;
};

export default function PlanPasantia({
  propuestaId,
  actividades,
  revision,
  fechaBase,
  fortaleza,
  pendiente,
  aprobada,
}: {
  propuestaId: number;
  actividades: ActividadPasantia[];
  revision: RevisionCronograma | null;
  fechaBase: string | null;
  fortaleza: React.ReactNode;
  /** La propuesta espera la revisión del asesor. */
  pendiente: boolean;
  aprobada: boolean;
}) {
  const [pidiendo, setPidiendo] = useState(false);
  const puedeRevisar = !!revision?.puedeRevisar;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        {pendiente
          ? "Revisa las actividades mes por mes. Para pedir una corrección, haz clic en el código de la actividad y escribe la observación: el egresado la ve marcada en su cronograma. Al final, aprueba la propuesta o solicita los ajustes."
          : "El cronograma de la propuesta, solo para consultar."}
      </p>

      {fortaleza}

      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
          <div>
            <h2 className="text-sm font-bold text-card-dark">Cronograma de actividades</h2>
            <p className="text-xs text-muted">Por mes y semana de trabajo.</p>
          </div>
          <span className="rounded-md border border-border bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
            {actividades.length} actividad{actividades.length === 1 ? "" : "es"}
          </span>
        </header>
        <div className="p-4">
          {actividades.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-gray-600">Aún no hay actividades registradas en el plan de trabajo.</p>
          ) : (
            <RevisionCronogramaPasantia propuestaId={propuestaId} actividades={actividades} revision={revision} fechaBase={fechaBase} />
          )}
        </div>
      </section>

      {actividades.length > 0 && <GanttPasantia propuestaId={propuestaId} actividades={actividades} fechaBase={fechaBase} />}

      <AprobacionPropuesta
        propuestaId={propuestaId}
        pendiente={pendiente}
        aprobada={aprobada}
        confirmacion="¿Aprobar la propuesta y su plan de trabajo? Después sigue el informe de primer contacto con el supervisor."
        ayuda={puedeRevisar ? "Cuando hayas revisado las actividades. Los ajustes se solicitan en el cronograma, arriba." : "Cuando hayas revisado las actividades."}
        accionExtra={
          !pendiente ? null : puedeRevisar ? (
            <a href="#decision-cronograma" className={clasesBoton("secundario")}>Solicitar ajustes</a>
          ) : (
            <button type="button" onClick={() => setPidiendo(true)} className={clasesBoton("secundario")}>Solicitar ajustes</button>
          )
        }
      />

      {pidiendo && <VentanaAjustes propuestaId={propuestaId} onCerrar={() => setPidiendo(false)} />}
    </div>
  );
}

/** Diagrama de Gantt por mes y semana (vista general del cronograma). */
function GanttPasantia({ propuestaId, actividades, fechaBase }: { propuestaId: number; actividades: ActividadPasantia[]; fechaBase: string | null }) {
  const periodos = [...new Set(actividades.map((a) => a.periodo || 1))].sort((a, b) => a - b);
  const ordenadas = [...actividades].sort((a, b) => a.periodo - b.periodo || a.semana - b.semana || a.numero - b.numero);
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <div>
          <h2 className="text-sm font-bold text-card-dark">Diagrama de Gantt</h2>
          <p className="text-xs text-muted">Vista general: cada marca es la semana en que se programó la actividad.</p>
        </div>
        <a href={`/asesor/propuestas/${propuestaId}/imprimir?ganttOnly=true`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
          Exportar Gantt (PDF)
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-border bg-gray-50 text-gray-700">
              <th scope="col" rowSpan={2} className="w-14 border-r border-border px-2 py-2 text-center font-bold">Código</th>
              <th scope="col" rowSpan={2} className="border-r border-border px-3 py-2 text-left font-bold">Actividad</th>
              {periodos.map((p) => (
                <th key={p} scope="colgroup" colSpan={4} className="border-r border-border px-1 py-1.5 text-center">
                  <span className="block font-bold text-gray-900">Mes {p}</span>
                  <span className="block text-[10px] font-normal text-gray-500">{mesDe(fechaBase, p)}</span>
                </th>
              ))}
            </tr>
            <tr className="border-b border-border bg-gray-50 text-[10px] text-gray-500">
              {periodos.flatMap((p) =>
                [1, 2, 3, 4].map((s) => (
                  <th key={`${p}-${s}`} scope="col" className={`w-7 py-1 text-center font-semibold ${s === 4 ? "border-r border-border" : ""}`}>
                    S{s}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ordenadas.map((a) => (
              <tr key={a.id}>
                <td className="border-r border-border px-2 py-1.5 text-center font-mono font-bold text-gray-700">
                  {a.periodo}.{a.semana}
                </td>
                <td className="border-r border-border px-3 py-1.5 leading-tight text-gray-900">{a.titulo || a.descripcion}</td>
                {periodos.flatMap((p) =>
                  [1, 2, 3, 4].map((s) => {
                    const activa = a.periodo === p && a.semana === s;
                    return (
                      <td key={`${a.id}-${p}-${s}`} className={`h-6 p-0.5 ${s === 4 ? "border-r border-border" : ""}`}>
                        {activa && <span className="block h-3 rounded-sm bg-gray-700" title={`Mes ${p}, semana ${s}`} />}
                      </td>
                    );
                  }),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Ajustes generales cuando la revisión por actividad no está disponible (por ejemplo, si el asesor no es el asignado).
 * El texto llega al egresado tal cual, sin emojis.
 */
function VentanaAjustes({ propuestaId, onCerrar }: { propuestaId: number; onCerrar: () => void }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (texto.trim().length < 10) return setError("Escribe qué debe corregir el egresado (al menos 10 caracteres).");
    setEnviando(true);
    setError(null);
    const r = await solicitarAjustesPropuestaAsesor(propuestaId, texto.trim());
    setEnviando(false);
    if (!r.success) return setError(r.error || "No se pudieron solicitar los ajustes.");
    onCerrar();
    router.refresh();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-ajustes">
      <form onSubmit={enviar} className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-white p-5 shadow-xl">
        <div>
          <h3 id="titulo-ajustes" className="text-base font-bold text-card-dark">Solicitar ajustes al egresado</h3>
          <p className="text-xs text-muted">La propuesta vuelve a redacción y el egresado recibe este texto.</p>
        </div>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={5}
          maxLength={4000}
          aria-label="Ajustes para el egresado"
          placeholder="Por ejemplo: revisar las fechas del mes 2 y detallar la actividad 2.3."
          className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-gray-500 focus:outline-none"
        />
        {error && <p role="alert" className="text-xs font-semibold text-estado-urgente">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className={clasesBoton("secundario")}>Cancelar</button>
          <button type="submit" disabled={enviando} className={`${clasesBoton("principal")} disabled:opacity-50`}>
            {enviando ? "Enviando…" : "Enviar ajustes"}
          </button>
        </div>
      </form>
    </div>
  );
}
