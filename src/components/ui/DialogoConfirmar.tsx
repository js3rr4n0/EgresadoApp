"use client";

// Sistema de diseño (specs/SISTEMA_DISENO.md §7): ventana para confirmar una acción en lugar del confirm() del
// navegador (specs/SUPERADMIN_AJUSTES.md, U1 y U2). La acción devuelve un error para mostrarlo sin cerrar.

import { useEffect, useState } from "react";
import { clasesBoton } from "@/components/ui/Boton";

export default function DialogoConfirmar({
  titulo,
  subtitulo,
  textoConfirmar,
  onConfirmar,
  onCerrar,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  textoConfirmar: string;
  /** Devuelve un mensaje de error, o null si salió bien (entonces se cierra). */
  onConfirmar: () => Promise<string | null>;
  onCerrar: () => void;
  children: React.ReactNode;
}) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && !guardando && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [guardando, onCerrar]);

  const confirmar = async () => {
    setGuardando(true);
    setError(null);
    const e = await onConfirmar();
    setGuardando(false);
    if (e) setError(e);
    else onCerrar();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="dialogo-confirmar-titulo">
      <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="border-b border-border px-5 py-4">
          <h3 id="dialogo-confirmar-titulo" className="text-base font-bold text-gray-900">{titulo}</h3>
          {subtitulo && <p className="text-sm text-gray-600">{subtitulo}</p>}
        </div>
        <div className="space-y-3 px-5 py-4 text-sm text-gray-700">
          {children}
          {error && (
            <p role="alert" className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo px-3 py-2 text-xs text-estado-urgente">
              {error}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-gray-50 px-5 py-3">
          <button type="button" onClick={onCerrar} disabled={guardando} className={clasesBoton("secundario")}>
            Cancelar
          </button>
          <button type="button" onClick={confirmar} disabled={guardando} autoFocus className={`${clasesBoton("principal")} disabled:opacity-50`}>
            {guardando ? "Guardando..." : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
