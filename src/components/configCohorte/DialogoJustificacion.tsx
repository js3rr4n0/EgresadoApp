"use client";

// Confirmación de un cambio en la configuración cuando la cohorte ya inició (entrega C1, respuesta 6).
// CH4 (specs/COHORTES_AJUSTES.md): con el sistema de diseño, igual que ui/DialogoConfirmar.

import { useState } from "react";
import { MINIMO_JUSTIFICACION } from "@/lib/configCohorte";
import { clasesBoton } from "@/components/ui/Boton";

export default function DialogoJustificacion({
  titulo,
  cambios,
  guardando,
  error,
  onConfirmar,
  onCancelar,
}: {
  titulo: string;
  cambios: string[];
  guardando: boolean;
  error: string | null;
  onConfirmar: (justificacion: string) => void;
  onCancelar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const faltan = Math.max(0, MINIMO_JUSTIFICACION - texto.trim().length);
  return (
    <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="dialogo-justificacion-titulo">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h3 id="dialogo-justificacion-titulo" className="text-base font-bold text-gray-900">Confirmar cambio en la cohorte</h3>
          <p className="text-sm text-gray-600">{titulo}</p>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-gray-700">
            La cohorte ya inició. El cambio no modifica las propuestas que ya tienen coordinador o asesor asignado, y queda en la
            bitácora de la configuración con la justificación.
          </p>
          {cambios.length > 0 && (
            <ul className="text-sm text-gray-700 bg-gray-50 border border-border rounded-lg p-3 space-y-1 max-h-40 overflow-y-auto">
              {cambios.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          )}
          <div>
            <label htmlFor="justificacion-cambio" className="block text-sm font-bold text-gray-700 mb-1">Justificación (obligatoria)</label>
            <textarea
              id="justificacion-cambio"
              rows={3}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="w-full border border-border p-3 rounded-lg text-sm focus:border-identidad focus:ring-1 focus:ring-identidad outline-none"
              placeholder="Ej. La facultad solicitó un segundo coordinador por la cantidad de propuestas recibidas..."
            />
            <p className="text-xs text-muted mt-1">{faltan > 0 ? `Faltan ${faltan} caracteres.` : "Lista para confirmar."}</p>
          </div>
          {error && <p role="alert" className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo px-3 py-2 text-xs text-estado-urgente">{error}</p>}
        </div>
        <div className="px-5 py-3 border-t border-border bg-gray-50 flex justify-end gap-2">
          <button type="button" onClick={onCancelar} disabled={guardando} className={clasesBoton("secundario")}>Cancelar</button>
          <button
            type="button"
            onClick={() => onConfirmar(texto)}
            disabled={guardando || faltan > 0}
            className={clasesBoton("principal")}
          >
            {guardando ? "Guardando..." : "Confirmar cambio"}
          </button>
        </div>
      </div>
    </div>
  );
}
