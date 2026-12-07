"use client";
// VP2/VP5 (specs/VER_PROGRESO_ASESOR.md): tarjeta «Aprobación y dictámenes», igual en las tres modalidades. Mientras la
// propuesta espera al asesor, un aviso con el único botón principal «Aprobar propuesta»; después, los dos dictámenes.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { aprobarPropuestaAsesor } from "@/app/actions/asesor";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";

export default function AprobacionPropuesta({
  propuestaId,
  pendiente,
  aprobada,
  confirmacion,
  ayuda,
  accionExtra,
}: {
  propuestaId: number;
  /** La propuesta espera la revisión del asesor. */
  pendiente: boolean;
  /** El asesor ya la aprobó (los dictámenes se habilitan). */
  aprobada: boolean;
  /** Pregunta antes de aprobar. */
  confirmacion: string;
  /** Texto bajo el título del aviso. */
  ayuda: string;
  /** Otra acción junto a «Aprobar propuesta» (secundaria). */
  accionExtra?: React.ReactNode;
}) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const aprobar = async () => {
    if (!window.confirm(confirmacion)) return;
    setEnviando(true);
    setMensaje(null);
    const r = await aprobarPropuestaAsesor(propuestaId);
    setEnviando(false);
    if (r.success) {
      setMensaje({ ok: true, texto: r.message ?? "Propuesta aprobada." });
      router.refresh();
    } else setMensaje({ ok: false, texto: r.error ?? "No se pudo aprobar la propuesta." });
  };

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
        <h2 className="text-sm font-bold text-card-dark">Aprobación y dictámenes</h2>
        {aprobada && <Etiqueta tono="hecho">Propuesta aprobada</Etiqueta>}
      </header>
      <div className="space-y-3 px-5 py-4">
        {pendiente && (
          <Aviso
            tono="accion"
            titulo="Aprobar la propuesta"
            accion={
              <span className="flex flex-wrap items-center gap-2">
                {accionExtra}
                <button type="button" onClick={aprobar} disabled={enviando} className={`${clasesBoton("principal")} disabled:opacity-50`}>
                  {enviando ? "Aprobando…" : "Aprobar propuesta"}
                </button>
              </span>
            }
          >
            {ayuda}
          </Aviso>
        )}
        {mensaje && <p role="status" className={`text-xs font-semibold ${mensaje.ok ? "text-estado-hecho" : "text-estado-urgente"}`}>{mensaje.texto}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {aprobada ? (
            <>
              <a href={`/asesor/propuestas/${propuestaId}/dictamen?tipo=propuesta`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
                Dictamen de la propuesta (PDF)
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
              <a href={`/asesor/propuestas/${propuestaId}/dictamen?tipo=plan`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
                Dictamen del plan de trabajo (PDF)
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
            </>
          ) : (
            <p className="text-xs text-gray-600">Los dictámenes de la propuesta y del plan de trabajo se habilitan al aprobar la propuesta.</p>
          )}
        </div>
      </div>
    </section>
  );
}
