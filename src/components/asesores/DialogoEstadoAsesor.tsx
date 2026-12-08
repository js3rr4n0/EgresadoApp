"use client";

// Confirmación para habilitar o deshabilitar un asesor (entrega V5): pide el motivo, que queda en su bitácora.
// Sistema de diseño (SISTEMA_DISENO.md §7) desde U2 de specs/SUPERADMIN_AJUSTES.md: también se abre desde Usuarios.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cambiarEstadoAsesor } from "@/app/actions/asesoresAdmin";
import { MINIMO_MOTIVO } from "@/lib/bitacoraEmpresa";
import Nota from "@/components/valoraciones/Nota";
import { clasesBoton } from "@/components/ui/Boton";

export default function DialogoEstadoAsesor({
  asesor,
  onCerrar,
}: {
  asesor: { id: number; nombre: string; activo: boolean; nota: number | null; procesosActivos: number };
  onCerrar: () => void;
}) {
  const deshabilitar = asesor.activo;
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const faltan = Math.max(0, MINIMO_MOTIVO - motivo.trim().length);

  const confirmar = async () => {
    setGuardando(true);
    setError(null);
    const res = await cambiarEstadoAsesor(asesor.id, !deshabilitar, motivo);
    setGuardando(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    router.refresh();
    onCerrar();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="dialogo-asesor-titulo">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="border-b border-border px-5 py-4">
          <h3 id="dialogo-asesor-titulo" className="text-base font-bold text-gray-900">{deshabilitar ? "Deshabilitar asesor" : "Habilitar asesor"}</h3>
          <p className="text-sm text-gray-600">{asesor.nombre}</p>
        </div>
        <div className="space-y-4 px-5 py-4">
          <p className="text-sm text-gray-700">
            {deshabilitar
              ? "El asesor no podrá iniciar sesión. Sus procesos y valoraciones se conservan."
              : "El asesor podrá volver a iniciar sesión y recibir procesos."}
          </p>
          {deshabilitar && (
            <div className="space-y-2 rounded-lg border border-border bg-gray-50 p-4 text-sm">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Datos para decidir</p>
              <div className="flex justify-between"><span className="text-gray-600">Nota histórica de los egresados</span><Nota valor={asesor.nota} /></div>
              <div className="flex justify-between">
                <span className="text-gray-600">Procesos en curso</span>
                <span className="font-bold text-gray-900">{asesor.procesosActivos}</span>
              </div>
              {asesor.procesosActivos > 0 && (
                <p className="rounded-md border border-estado-atencion-borde bg-estado-atencion-fondo px-2.5 py-1.5 text-xs text-estado-atencion">
                  Tiene procesos en curso: sus egresados se quedarán sin asesor que revise mientras esté deshabilitado.
                </p>
              )}
            </div>
          )}
          <div>
            <label htmlFor="motivo-estado-asesor" className="mb-1 block text-xs font-semibold text-gray-700">Motivo o justificación (obligatorio)</label>
            <textarea
              id="motivo-estado-asesor"
              rows={4}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full rounded-lg border border-border p-3 text-sm outline-none focus:border-identidad focus:ring-1 focus:ring-identidad"
              placeholder={deshabilitar ? "Ej.: Finalizó su contrato como docente asesor..." : "Ej.: Se reincorpora como asesor para la cohorte..."}
            />
            <p className="mt-1 text-xs text-gray-600">{faltan > 0 ? `Faltan ${faltan} caracteres.` : "El motivo queda en la bitácora del asesor con la fecha de hoy."}</p>
          </div>
          {error && <p role="alert" className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo px-3 py-2 text-xs text-estado-urgente">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border bg-gray-50 px-5 py-3">
          <button type="button" onClick={onCerrar} disabled={guardando} className={clasesBoton("secundario")}>Cancelar</button>
          <button type="button" onClick={confirmar} disabled={guardando || faltan > 0} className={`${clasesBoton("principal")} disabled:opacity-50`}>
            {guardando ? "Guardando..." : deshabilitar ? "Deshabilitar asesor" : "Habilitar asesor"}
          </button>
        </div>
      </div>
    </div>
  );
}
