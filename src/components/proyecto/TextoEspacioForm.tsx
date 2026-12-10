"use client";

// Paso de texto definido en la ficha que no existía en la fase 1 (entrega P2). Título, ayuda y límites de palabras
// salen del espacio de la ficha; la respuesta se guarda en respuestas_espacios.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { guardarRespuestaEspacio } from "@/app/actions/respuestasEspacios";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import { CLASES_TONO } from "@/lib/tonos";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco y pie comunes, colores del sistema de diseño.

interface Props {
  propuestaId: number;
  espacioId: string;
  titulo: string;
  descripcion: string;
  obligatorio: boolean;
  minPalabras: number;
  maxPalabras: number;
  initialData?: string | null;
  isLocked: boolean;
  isReadOnly?: boolean;
  pasoSiguiente: number;
  pasoAnterior: number | null;
  /** Dirección de cada paso; por defecto, el asistente de la propuesta (?id=…&step=n). El protocolo usa la suya. */
  hrefPaso?: (n: number) => string;
  /** Aviso sobre el contenido inicial (por ejemplo, que se precargó desde la propuesta). */
  aviso?: string;
}

const contar = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

export default function TextoEspacioForm({
  propuestaId, espacioId, titulo, descripcion, obligatorio, minPalabras, maxPalabras, initialData, isLocked, isReadOnly = false, pasoSiguiente, pasoAnterior, hrefPaso, aviso,
}: Props) {
  const router = useRouter();
  const ir = hrefPaso ?? ((n: number) => `?id=${propuestaId}&step=${n}`);
  const [texto, setTexto] = useState(initialData || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const disabled = isLocked || isReadOnly;
  const n = contar(texto);
  const limite = minPalabras && maxPalabras ? `Entre ${minPalabras} y ${maxPalabras} palabras.` : minPalabras ? `Al menos ${minPalabras} palabras.` : maxPalabras ? `Hasta ${maxPalabras} palabras.` : "";
  const fuera = (minPalabras > 0 && n > 0 && n < minPalabras) || (maxPalabras > 0 && n > maxPalabras);

  const guardar = async (avanzar: boolean) => {
    if (disabled) return;
    setPending(true);
    setError(null);
    setSuccess(null);
    const res = await guardarRespuestaEspacio(propuestaId, espacioId, texto);
    if (!res.success) setError(res.error || "No se pudo guardar.");
    else {
      setSuccess(`${titulo} guardado correctamente.`);
      if (avanzar) {
        router.push(ir(pasoSiguiente));
      }
      router.refresh();
    }
    setPending(false);
  };

  return (
    <TarjetaPaso titulo={titulo} descripcion={descripcion}>
      {aviso && <div className="mb-6"><Aviso tono="espera" titulo={aviso} /></div>}

      <div className="space-y-6">
        <div>
          <label htmlFor={`esp-${espacioId}`} className="block text-sm font-bold text-card-dark mb-2">
            {titulo} {obligatorio ? <span className="text-identidad">*</span> : <span className="text-xs font-medium text-muted">(opcional)</span>}
          </label>
          <textarea id={`esp-${espacioId}`} rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} disabled={disabled}
            className="w-full p-4 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm leading-relaxed disabled:opacity-75" />
          <div className={`flex justify-between text-xs mt-1 ${fuera ? `${CLASES_TONO.urgente.texto} font-bold` : "text-muted"}`}>
            <span>{limite}</span>
            <span>{n} palabra{n === 1 ? "" : "s"}</span>
          </div>
        </div>

      </div>

      {error && <div className="mt-6"><Aviso tono="urgente" titulo={error} /></div>}
      {success && <div className="mt-6"><Aviso tono="hecho" titulo={success} /></div>}

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado={disabled} hrefPaso={ir}>
        <button type="button" disabled={pending} onClick={() => guardar(false)} className={BOTON_PASO.secundario}>
          Guardar borrador
        </button>
        <button type="button" disabled={pending} onClick={() => guardar(true)} className={BOTON_PASO.principal}>
          {pending ? "Guardando..." : "Guardar y continuar"}
        </button>
      </PieRedaccion>
    </TarjetaPaso>
  );
}
