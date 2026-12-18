// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): respuestas de los participantes a una convocatoria de la presentación de
// revisión. Sin estado: sirve en el servidor (página del Decano) y en el cliente (proceso).
import { NOMBRE_PAPEL } from "@/lib/presentacionRevision";
import type { RespuestaVista } from "@/lib/presentacionRevisionServidor";
import Etiqueta from "@/components/ui/Etiqueta";
import type { Tono } from "@/lib/tonos";

const TONO_RESPUESTA: Record<string, Tono> = { aceptada: "hecho", rechazada: "atencion", pendiente: "espera" };
const TEXTO_RESPUESTA: Record<string, string> = { aceptada: "Aceptó", rechazada: "Rechazó", pendiente: "Sin responder" };

/** Tabla de respuestas de una convocatoria. La usan el proceso y la página del Decano. */
export default function RespuestasConvocatoria({ respuestas }: { respuestas: RespuestaVista[] }) {
  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-white">
      {respuestas.map((r) => (
        <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
          <div className="min-w-0">
            <p className="text-sm text-gray-900">{r.nombre}</p>
            <p className="text-[11px] text-gray-600">{NOMBRE_PAPEL[r.papel]}</p>
            {r.respuesta === "rechazada" && r.motivo && <p className="mt-0.5 text-xs text-gray-700">Motivo: {r.motivo}</p>}
          </div>
          <Etiqueta tono={TONO_RESPUESTA[r.respuesta]}>{TEXTO_RESPUESTA[r.respuesta]}</Etiqueta>
        </li>
      ))}
    </ul>
  );
}

