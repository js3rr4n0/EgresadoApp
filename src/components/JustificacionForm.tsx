"use client";

import { useState } from "react";
import { saveJustificacion } from "@/app/actions/justificacion";
import { useRouter, useSearchParams } from "next/navigation";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
// EL4: pie común y colores del sistema de diseño (solo versiones de ficha anteriores a RP4 tienen este paso).

interface JustificacionFormProps {
  /** Pasos siguiente y anterior (por defecto, los de la fase 1; con ficha, los de la ficha). */
  pasoSiguiente?: number;
  pasoAnterior?: number;
  propuestaId: number;
  initialData: string | null;
  isLocked: boolean;
}

export default function JustificacionForm({ propuestaId, initialData, isLocked, pasoSiguiente = 7, pasoAnterior = 5 }: JustificacionFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [justificacion, setJustificacion] = useState(initialData || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justificacion.trim()) {
      setError("Debes ingresar una justificación.");
      return;
    }
    
    setPending(true);
    setError(null);
    
    const res = await saveJustificacion(propuestaId, justificacion);
    if (res.success) {
      const params = new URLSearchParams(searchParams.toString());
      params.set("id", propuestaId.toString());
      params.set("step", String(pasoSiguiente));
      router.push(`?${params.toString()}`);
    } else {
      setError(res.error || "Error al guardar");
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-6">
      {error && <Aviso tono="urgente" titulo={error} />}

      <div>
        <label className="block text-sm font-bold text-card-dark mb-2">Justificación y Objetivos</label>
        <p className="text-xs text-muted mb-4">
          Redacta los motivos, el problema que se resolverá y los objetivos esperados de este proyecto. Se requiere suficiente información (aproximadamente 2 páginas).
        </p>
        <textarea
          value={justificacion}
          onChange={(e) => setJustificacion(e.target.value)}
          disabled={isLocked}
          required
          rows={25}
          placeholder="Escribe aquí tu justificación..."
          className="w-full bg-white border border-border rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-identidad/20 focus:border-identidad outline-none disabled:bg-slate-50 resize-y"
        />
      </div>

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} bloqueado={isLocked}>
        <button type="submit" disabled={pending} className={BOTON_PASO.principal}>
          {pending ? "Guardando..." : "Guardar y continuar"}
        </button>
      </PieRedaccion>
    </form>
  );
}
