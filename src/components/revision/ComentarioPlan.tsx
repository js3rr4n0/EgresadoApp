"use client";
// R6: comentario del asesor sobre un elemento del plan de trabajo o un capítulo del protocolo; R7: sobre un paso de la
// propuesta. Mientras revisa, se guarda solo en el borrador; el equipo lo lee junto al elemento cuando vuelve con
// observaciones.
import { useEffect, useRef, useState } from "react";
import { guardarComentarioPlan } from "@/app/actions/planTrabajo";
import { guardarComentarioPropuesta } from "@/app/actions/revisionPropuestaFicha";
import { guardarComentarioCronograma } from "@/app/actions/revisionCronograma";

export interface PropsComentarioPlan {
  propuestaId: number;
  seccion: string;
  /** Qué se comenta, para el lector de pantalla ("Actividad 1.1.1.1", "capítulo Justificación"). */
  etiqueta: string;
  /** El asesor revisa (plan enviado): caja editable. */
  editable: boolean;
  /** Lo que lleva comentado (borrador). */
  inicial?: string;
  /** Comentario de la revisión anterior (el asesor lo ve como referencia; el equipo, como observación). */
  anterior?: string;
  cambio?: boolean;
  /** Abre la caja sin pulsar «Comentar» (capítulos del protocolo). */
  abierto?: boolean;
  onCambio?: (seccion: string, texto: string) => void;
  /** Dónde se guarda el borrador: el plan (R6), la propuesta (R7) o el cronograma de pasantía. */
  destino?: "plan" | "propuesta" | "cronograma";
  /** A quién va dirigido el comentario, para el texto de ayuda (por defecto, «el equipo»). */
  para?: string;
}

const GUARDAR = { plan: guardarComentarioPlan, propuesta: guardarComentarioPropuesta, cronograma: guardarComentarioCronograma };

export default function ComentarioPlan({ propuestaId, seccion, etiqueta, editable, inicial = "", anterior, cambio, abierto, onCambio, destino = "plan", para = "el equipo" }: PropsComentarioPlan) {
  const [texto, setTexto] = useState(inicial);
  const [abrir, setAbrir] = useState(!!abierto || !!inicial);
  const [estado, setEstado] = useState<"" | "guardando" | "guardado" | "error">("");
  const pendiente = useRef<string | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  const guardar = async () => {
    if (pendiente.current === null) return;
    const t = pendiente.current;
    pendiente.current = null;
    setEstado("guardando");
    const r = await GUARDAR[destino](propuestaId, seccion, t);
    setEstado(r.success ? "guardado" : "error");
  };
  // Al salir de la pantalla (otro capítulo, la otra pestaña) se guarda lo que falte.
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); void guardar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!editable) {
    if (!anterior?.trim()) return null;
    return (
      <div className="mt-1.5 rounded-lg border border-estado-atencion-borde bg-estado-atencion-fondo px-2.5 py-1.5 text-[11px] font-normal text-gray-900 whitespace-pre-wrap">
        <strong className="font-bold text-estado-atencion">Comentario del asesor: </strong>{anterior}
      </div>
    );
  }

  const cambiar = (t: string) => {
    setTexto(t);
    onCambio?.(seccion, t.trim());
    pendiente.current = t;
    setEstado("");
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => void guardar(), 900);
  };

  return (
    <div className="mt-1.5 space-y-1 font-normal">
      {cambio && <span className="inline-block text-[10px] font-bold uppercase tracking-wide rounded px-1.5 py-0.5 bg-estado-accion-fondo text-estado-accion">Cambió desde tu revisión</span>}
      {anterior?.trim() && <p className="text-[11px] text-gray-500 whitespace-pre-wrap"><strong>Tu comentario anterior:</strong> {anterior}</p>}
      {!abrir ? (
        <button type="button" onClick={() => setAbrir(true)} className="text-[11px] font-bold text-identidad hover:underline">Comentar</button>
      ) : (
        <div>
          <textarea value={texto} onChange={(e) => cambiar(e.target.value)} rows={2} maxLength={4000} aria-label={`Comentario sobre ${etiqueta}`}
            placeholder={`Comentario para ${para} sobre ${etiqueta}`}
            className="w-full rounded-md border border-border bg-white px-2 py-1 text-xs focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20 resize-y" />
          <span className="text-[10px] text-gray-400">{estado === "guardando" ? "Guardando…" : estado === "guardado" ? "Guardado en el borrador" : estado === "error" ? "No se pudo guardar" : ""}</span>
        </div>
      )}
    </div>
  );
}
