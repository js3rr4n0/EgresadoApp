"use client";

// CR7 (specs/CIERRE_DECANO_ASISTENCIA.md): el Decano aprueba (anula el proceso) o rechaza con justificación la baja que
// pidió el asesor. Sistema de diseño §7.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolverBajaDecano } from "@/app/actions/bajaDecano";
import { MAX_RESPUESTA_BAJA, MIN_JUSTIFICACION_BAJA } from "@/lib/bajaDecano";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";

const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

export default function ResolverBajaDecano({ id, titulo, asesor, motivo }: { id: number; titulo: string; asesor: string; motivo: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState<"aprobada" | "rechazada" | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const cerrar = () => { setDecision(null); setRespuesta(""); };
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={clasesBoton("secundario")} onClick={() => setDecision("rechazada")}>Rechazar</button>
      <button type="button" className={clasesBoton("principal")} onClick={() => setDecision("aprobada")}>Aprobar la baja</button>
      {decision && (
        // text-left: la ventana se abre dentro de una celda alineada a la derecha
        <div className="text-left">
        <DialogoConfirmar
          titulo={decision === "aprobada" ? "¿Aprobar la baja y anular el proceso?" : "¿Rechazar la baja?"}
          subtitulo={titulo}
          textoConfirmar={decision === "aprobada" ? "Sí, anular el proceso" : "Rechazar la baja"}
          onCerrar={cerrar}
          onConfirmar={async () => {
            const r = await resolverBajaDecano(id, decision, respuesta);
            if (!r.success) return r.error ?? "No se pudo guardar.";
            router.refresh();
            return null;
          }}
        >
          <div className="space-y-2 text-left">
            <div className="rounded-lg border border-border bg-gray-50 px-3 py-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Motivo del asesor ({asesor})</p>
              <p className="whitespace-pre-wrap text-sm text-gray-800">{motivo}</p>
            </div>
            <p>
              {decision === "aprobada"
                ? "El proceso quedará anulado y no se puede deshacer. Se avisa al equipo, al asesor y a la coordinación."
                : "El proceso sigue igual. El asesor y la coordinación reciben su justificación."}
            </p>
            <label className="block text-xs font-bold text-gray-700">
              {decision === "aprobada" ? "Nota (opcional)" : "Justificación"}
              <textarea rows={3} maxLength={MAX_RESPUESTA_BAJA} value={respuesta} onChange={(e) => setRespuesta(e.target.value)} className={campo}
                placeholder={decision === "aprobada" ? "" : `Al menos ${MIN_JUSTIFICACION_BAJA} caracteres.`} />
            </label>
          </div>
        </DialogoConfirmar>
        </div>
      )}
    </div>
  );
}
