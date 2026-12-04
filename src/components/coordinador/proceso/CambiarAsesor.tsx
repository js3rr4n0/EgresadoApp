"use client";
// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): cambiar el asesor de un proceso desde la pestaña «Actores». Antes
// estaba en el encabezado de la vista anterior. Sistema de diseño: botón secundario; «Confirmar» como principal.

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { asignarAsesorCoordinador } from "@/app/actions/coordinador";
import { clasesBoton } from "@/components/ui/Boton";

export interface OpcionAsesor {
  id: number;
  nombreCompleto: string;
  correo: string;
  carga?: number;
  deLaCarrera?: boolean;
  prioritario?: string | null;
}

export default function CambiarAsesor({ propuestaId, actual, asesores }: { propuestaId: number; actual: string; asesores: OpcionAsesor[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && !enviando && setAbierto(false);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [abierto, enviando]);

  const confirmar = async () => {
    if (!elegido) return;
    setEnviando(true);
    setError(null);
    const res = await asignarAsesorCoordinador(propuestaId, Number(elegido));
    setEnviando(false);
    if (res?.success) {
      setAbierto(false);
      router.refresh();
    } else setError(res?.error ?? "No se pudo cambiar el asesor.");
  };

  return (
    <>
      <button type="button" onClick={() => { setElegido(""); setError(null); setAbierto(true); }} className={clasesBoton("secundario")}>
        Cambiar asesor
      </button>
      {abierto &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`cambiar-${propuestaId}`}
            onClick={(e) => e.target === e.currentTarget && !enviando && setAbierto(false)}
          >
            <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
              <div>
                <h3 id={`cambiar-${propuestaId}`} className="text-lg font-bold text-card-dark">Cambiar el asesor</h3>
                <p className="text-sm text-gray-700">Asesor actual: <span className="font-semibold">{actual}</span></p>
              </div>
              <label className="block space-y-1 text-sm">
                <span className="font-bold text-gray-900">Nuevo asesor</span>
                <select
                  value={elegido}
                  onChange={(e) => setElegido(e.target.value)}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20"
                >
                  <option value="">Elige un asesor</option>
                  {asesores.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombreCompleto} ({a.correo})
                      {typeof a.carga === "number" ? ` · ${a.carga} en curso o pendientes` : ""}
                      {a.deLaCarrera ? " · de la carrera" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {asesores.length === 0 && (
                <p className="rounded-lg border border-estado-atencion-borde bg-estado-atencion-fondo p-3 text-xs text-estado-atencion">
                  No hay asesores habilitados para la carrera de esta propuesta en su cohorte. Pide a la administración que los configure.
                </p>
              )}
              <p className="text-xs text-gray-600">El nuevo asesor recibe el proceso tal como está; queda registrado en el histórico.</p>
              {error && <p className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo p-3 text-sm text-estado-urgente">{error}</p>}
              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button type="button" disabled={enviando} onClick={() => setAbierto(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={enviando || !elegido}
                  onClick={confirmar}
                  className="rounded-lg bg-identidad px-4 py-2 text-sm font-bold text-white hover:bg-identidad-hover disabled:opacity-50"
                >
                  {enviando ? "Cambiando…" : "Confirmar el cambio"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
