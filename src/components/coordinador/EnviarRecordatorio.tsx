"use client";
// G5 (specs/SEGUIMIENTO_COORDINADOR.md) y SC1 (SEGUIMIENTO_COORDINADOR_AJUSTES.md): enviar un recordatorio adicional
// al egresado o equipo, o al asesor, de cualquier proceso. «Adicional» porque se suma a los automáticos del sistema. El
// texto viene escrito con los atrasos y lo que le toca a cada uno, y se puede editar. Sistema de diseño: botón
// secundario en la tarjeta, «Enviar» como principal granate.

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { enviarRecordatorio } from "@/app/actions/recordatorios";
import { clasesBoton } from "@/components/ui/Boton";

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
      <button type="button" onClick={abrir} className={`${clasesBoton("secundario")} justify-center whitespace-nowrap`}>
        Enviar recordatorio adicional
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby={`rec-${propuestaId}`}>
            <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
              <div>
                <h3 id={`rec-${propuestaId}`} className="text-lg font-bold text-card-dark">Enviar recordatorio adicional</h3>
                <p className="mt-1 text-sm font-semibold text-gray-900">{proceso}</p>
                <p className="text-xs text-gray-600">{motivo}</p>
              </div>
              {enviado ? (
                <>
                  <p className="rounded-lg border border-estado-hecho-borde bg-estado-hecho-fondo p-3 text-sm text-estado-hecho">
                    Recordatorio enviado {para === "asesor" ? `a ${asesor}` : equipo ? "al equipo" : "al egresado"}. Le llega como notificación y queda en la bitácora del proceso.
                  </p>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => setAbierto(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">Cerrar</button>
                  </div>
                </>
              ) : (
                <>
                  <fieldset>
                    <legend className="text-xs font-bold text-gray-700">Para</legend>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      {(["egresado", "asesor"] as Destinatario[]).map((d) => (
                        <label key={d} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${para === d ? "border-identidad bg-identidad-suave font-bold text-identidad" : "border-border text-gray-800"}`}>
                          <input type="radio" name={`para-${propuestaId}`} checked={para === d} onChange={() => cambiarPara(d)} className="accent-identidad" />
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
                      className="mt-1 w-full resize-y rounded-lg border border-border px-3 py-2 text-sm focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20"
                    />
                  </label>
                  <p className="text-[11px] text-gray-600">Se suma a los recordatorios automáticos del sistema. Llega como notificación dentro del sistema y queda en la bitácora y en «Recordatorios» del proceso. Se puede enviar uno por día a cada destinatario.</p>
                  {error && <p className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo p-3 text-sm text-estado-urgente">{error}</p>}
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setAbierto(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold">Cancelar</button>
                    <button type="button" disabled={enviando || mensaje.trim().length < 10} onClick={enviar} className="rounded-lg bg-identidad px-4 py-2 text-sm font-bold text-white hover:bg-identidad-hover disabled:opacity-50">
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
