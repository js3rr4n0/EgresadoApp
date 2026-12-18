// CR3 (specs/CIERRE_DECANO_ASISTENCIA.md): evidencias y resolución de un intento de la presentación de revisión, y el
// historial de intentos anteriores. Sin estado: sirve en el servidor (página del Decano) y en el cliente (proceso).
// Sistema de diseño §7.
import { fechaCortaSV } from "@/lib/fechasTexto";
import { textoConvocatoria } from "@/lib/presentacionRevision";
import type { IntentoVista } from "@/lib/presentacionRevisionServidor";
import Etiqueta from "@/components/ui/Etiqueta";

const fechaDia = (iso: string) => iso.split("-").reverse().join("/");

/** Imágenes, fecha de realización y observaciones que envió el asesor. */
export function EvidenciasEnviadas({ intento }: { intento: IntentoVista }) {
  if (!intento.evidenciasEnviadasEn) return null;
  return (
    <div className="space-y-2 rounded-lg border border-border bg-gray-50 p-3">
      <p className="text-xs text-gray-700">
        <span className="font-bold">Evidencias del asesor</span> · realizada el {intento.realizadaEl ? fechaDia(intento.realizadaEl) : "—"} · enviadas el {fechaCortaSV(intento.evidenciasEnviadasEn)}
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {intento.evidencias.map((e) => (
          <li key={e.indice}>
            <a href={`/api/revision/${intento.id}/evidencia/${e.indice}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded border border-border bg-white" title={e.nombre}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/revision/${intento.id}/evidencia/${e.indice}`} alt={`Evidencia ${e.indice + 1}: ${e.nombre}`} className="h-20 w-full object-cover" />
            </a>
          </li>
        ))}
      </ul>
      {intento.observacionesEvidencias && <p className="text-xs text-gray-700">Observaciones: {intento.observacionesEvidencias}</p>}
    </div>
  );
}

/** Resultado de la revisión (aprobada o rechazada), con quién y la justificación. */
export function ResolucionRevision({ intento }: { intento: IntentoVista }) {
  if (intento.estado !== "aprobada" && intento.estado !== "rechazada") return null;
  const aprobada = intento.estado === "aprobada";
  return (
    <p className="text-xs text-gray-700">
      <Etiqueta tono={aprobada ? "hecho" : "atencion"}>{aprobada ? "Aprobada" : "Rechazada"}</Etiqueta>{" "}
      {intento.resueltaPor && <>por {intento.resueltaPor}</>}
      {intento.resueltaEn && <> el {fechaCortaSV(intento.resueltaEn)}</>}
      {intento.justificacion && <span className="mt-1 block">{aprobada ? "Comentario" : "Justificación"}: {intento.justificacion}</span>}
    </p>
  );
}

/** Intentos anteriores (rechazados), plegados. */
export function HistorialIntentos({ intentos }: { intentos: IntentoVista[] }) {
  if (!intentos.length) return null;
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-bold text-gray-700">Intentos anteriores ({intentos.length})</summary>
      <ol className="mt-2 space-y-3">
        {intentos.map((i) => {
          const conv = i.convocatorias.find((c) => c.vigente) ?? i.convocatorias[0];
          return (
            <li key={i.id} className="space-y-1.5 border-l-2 border-border pl-3">
              <p className="font-bold text-gray-800">Intento {i.intento}{conv ? ` · ${textoConvocatoria(conv)}` : ""}</p>
              <EvidenciasEnviadas intento={i} />
              <ResolucionRevision intento={i} />
            </li>
          );
        })}
      </ol>
    </details>
  );
}
