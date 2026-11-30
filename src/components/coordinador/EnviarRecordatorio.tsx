"use client";
// G5 (specs/SEGUIMIENTO_COORDINADOR.md): enviar un recordatorio al egresado o equipo, o al asesor, de un proceso
// atrasado o en riesgo. El texto viene escrito con lo que le toca a cada uno y se puede editar.

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { enviarRecordatorio } from "@/app/actions/recordatorios";

type Destinatario = "egresado" | "asesor";

export default function EnviarRecordatorio({
  propuestaId,
  proceso,
  motivo,
  textos,
  sugerido,
  equipo,
  asesor,
}: {
  propuestaId: number;
  /** «Proyecto N.º 1 · Nombre del egresado». */
  proceso: string;
  motivo: string;
  textos: Record<Destinatario, string>;
  /** A quién le toca primero. */
  sugerido: Destinatario;
  equipo: boolean;
  asesor: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [para, setPara] = useState<Destinatario>(sugerido);
  const [mensaje, setMensaje] = useState(textos[sugerido]);
  const [editado, setEditado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);

  const abrir = () => {
    setPara(sugerido);
    setMensaje(textos[sugerido]);
    setEditado(false);
    setError(null);
    setEnviado(false);
    setAbierto(true);
  };
  const cambiarPara = (d: Destinatario) => {
    setPara(d);
    if (!editado) setMensaje(textos[d]);
  };
  const enviar = async () => {
    setEnviando(true);
    setError(null);
    const r = await enviarRecordatorio(propuestaId, para, mensaje, motivo);
    setEnviando(false);
    if (r.success) {
      setEnviado(true);
      router.refresh();
    } else setError(r.error);
  };

  return (
    <>
      <button type="button" onClick={abrir} className="whitespace-nowrap rounded-lg border border-brand-red px-3 py-1.5 text-center text-xs font-bold text-brand-red hover:bg-red-50">
        Enviar recordatorio
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby={`rec-${propuestaId}`}>
            <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
              <div>
                <h3 id={`rec-${propuestaId}`} className="text-lg font-bold text-card-dark">Enviar recordatorio</h3>
                <p className="mt-1 text-sm font-semibold text-gray-900">{proceso}</p>
                <p className="text-xs text-muted">{motivo}</p>
              </div>
              {enviado ? (
                <>
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                    Recordatorio enviado {para === "asesor" ? `a ${asesor}` : equipo ? "al equipo" : "al egresado"}. Le llega como notificación y queda en la bitácora del proceso.
                  </p>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setAbierto(false)} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-bold text-white hover:bg-gray-800">Cerrar</button>
                  </div>
                </>
              ) : (
                <>
                  <fieldset>
                    <legend className="text-xs font-bold text-gray-700">Para</legend>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      {(["egresado", "asesor"] as Destinatario[]).map((d) => (
                        <label key={d} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${para === d ? "border-brand-red bg-red-50 font-bold text-brand-red" : "border-border text-gray-800"}`}>
                          <input type="radio" name={`para-${propuestaId}`} checked={para === d} onChange={() => cambiarPara(d)} className="accent-brand-red" />
                          {d === "asesor" ? `Asesor (${asesor})` : equipo ? "Equipo" : "Egresado"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="block">
                    <span className="text-xs font-bold text-gray-700">Mensaje</span>
                    <textarea
                      value={mensaje}
                      onChange={(e) => { setMensaje(e.target.value); setEditado(true); }}
                      rows={7}
                      maxLength={2000}
                      className="mt-1 w-full resize-y rounded-lg border border-border px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20"
                    />
                  </label>
                  <p className="text-[11px] text-muted">Llega como notificación dentro del sistema y queda en la bitácora del proceso. Se puede enviar uno por día a cada destinatario.</p>
                  {error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setAbierto(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold">Cancelar</button>
                    <button type="button" disabled={enviando || mensaje.trim().length < 10} onClick={enviar} className="rounded-lg bg-brand-red px-4 py-2 text-sm font-bold text-white hover:bg-brand-red-hover disabled:opacity-50">
                      {enviando ? "Enviando…" : "Enviar"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
