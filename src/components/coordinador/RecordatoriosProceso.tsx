"use client";
// SC1 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): ventana con los recordatorios de un proceso.
//   - Automáticos: el módulo todavía no existe; se muestran, estáticos, los que enviaría según las etapas pendientes.
//   - Adicionales: los que la coordinación o la administración enviaron desde el seguimiento (recordatorios_seguimiento).

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { RecordatorioAutomatico } from "@/lib/seguimientoCoordinacion";
import type { RecordatorioEnviado } from "@/lib/recordatoriosServidor";
import Etiqueta from "@/components/ui/Etiqueta";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fechaCorta = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

const ROL_REMITENTE: Record<string, string> = { coordinador: "Coordinación", admin: "Administración", decanato: "Decanato" };

export default function RecordatoriosProceso({
  propuestaId,
  proceso,
  enviados,
  automaticos,
  asesor,
  egresados,
  ultimoTexto,
}: {
  propuestaId: number;
  /** «Proyecto N.º 1 · Nombre del egresado». */
  proceso: string;
  enviados: RecordatorioEnviado[];
  automaticos: RecordatorioAutomatico[];
  asesor: string;
  egresados: string[];
  /** «Último hace 3 días, al asesor», calculado en el servidor. */
  ultimoTexto: string | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const equipo = egresados.length > 1;
  const para = (d: "egresado" | "asesor" | "coordinacion") =>
    d === "asesor" ? `Asesor · ${asesor}` : d === "coordinacion" ? "Coordinación" : `${equipo ? "Equipo" : "Egresado"} · ${egresados.join(", ")}`;

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [abierto]);

  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="text-left text-[11px] font-bold text-gray-700 underline-offset-2 hover:text-identidad hover:underline">
        Recordatorios ({enviados.length})
        {ultimoTexto && <span className="block max-w-[10rem] font-normal leading-tight text-gray-500">{ultimoTexto}</span>}
      </button>
      {abierto &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`recs-${propuestaId}`}
            onClick={(e) => e.target === e.currentTarget && setAbierto(false)}
          >
            <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
              <header className="border-b border-border px-6 py-4">
                <h3 id={`recs-${propuestaId}`} className="text-lg font-bold text-card-dark">Recordatorios del proceso</h3>
                <p className="text-sm text-gray-700">{proceso}</p>
              </header>

              <div className="space-y-6 overflow-y-auto px-6 py-5">
                {/* Adicionales: los reales */}
                <section className="space-y-2">
                  <h4 className="text-sm font-bold text-gray-900">
                    Recordatorios adicionales <span className="font-semibold text-gray-500">· {enviados.length}</span>
                  </h4>
                  <p className="text-xs text-gray-600">Los que envió la coordinación o la administración desde el seguimiento.</p>
                  {enviados.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">
                      Todavía no se ha enviado ningún recordatorio adicional en este proceso.
                    </p>
                  ) : (
                    <ol className="space-y-2">
                      {enviados.map((r) => (
                        <li key={r.id} className="rounded-lg border border-border px-4 py-3">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-bold text-gray-900">Para: {para(r.destinatario)}</p>
                            <p className="text-xs text-gray-600">{r.fechaTexto}</p>
                          </div>
                          <p className="text-xs text-gray-600">
                            Lo envió {r.remitente} ({ROL_REMITENTE[r.rolRemitente] ?? r.rolRemitente})
                          </p>
                          {r.motivo && <p className="mt-1 text-xs text-gray-800"><span className="font-semibold">Motivo:</span> {r.motivo}</p>}
                          <details className="mt-1">
                            <summary className="cursor-pointer text-xs font-bold text-gray-700 underline">Ver el mensaje</summary>
                            <p className="mt-1 whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-800">{r.mensaje}</p>
                          </details>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>

                {/* Automáticos: estáticos hasta que exista el módulo */}
                <section className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-gray-900">Recordatorios automáticos</h4>
                    <Etiqueta tono="espera">Próximamente</Etiqueta>
                  </div>
                  <p className="text-xs text-gray-600">
                    El módulo de recordatorios automáticos todavía no está activo. Cuando lo esté, el sistema avisará 3 días
                    antes de cada fecha límite y el día que vence. Estos son los que enviaría en este proceso:
                  </p>
                  {automaticos.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">
                      No hay etapas pendientes con fecha límite por delante.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border rounded-lg border border-border">
                      {automaticos.map((a, i) => (
                        <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2 text-xs">
                          <span className="min-w-0">
                            <span className="block font-semibold text-gray-900">{a.texto}</span>
                            <span className="block text-gray-500">Para: {para(a.quien)}</span>
                          </span>
                          <span className="shrink-0 text-gray-600">{fechaCorta(a.fecha)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              <footer className="flex justify-end border-t border-border px-6 py-3">
                <button type="button" onClick={() => setAbierto(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">
                  Cerrar
                </button>
              </footer>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
