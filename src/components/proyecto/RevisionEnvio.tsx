"use client";
// Paso final «Revisión y envío» (R6): lo que falta para enviar, los documentos de soporte de cada integrante, el
// documento completo y la confirmación del líder. Sin confirmación (o si la propuesta cambió después) no se envía.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { enviarPropuesta } from "@/app/actions/propuestas";
import { confirmarRevision } from "@/app/actions/revisionPropuesta";
import { fechaCortaSV, horaSV } from "@/lib/fechasTexto";
import type { DocumentosIntegrante, EstadoRevision } from "@/lib/revisionPropuestaServidor";
import TablaDocumentosEquipo from "./TablaDocumentosEquipo";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Seccion from "@/components/redaccion/Seccion";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco, secciones y pie comunes, colores del sistema de diseño.

export default function RevisionEnvio({
  propuestaId,
  pendientes,
  equipo,
  revision,
  esLider,
  bloqueada,
  pasoAnterior,
}: {
  propuestaId: number;
  /** Lo que falta para enviar, sin contar la confirmación. */
  pendientes: string[];
  equipo: DocumentosIntegrante[];
  revision: EstadoRevision;
  esLider: boolean;
  bloqueada: boolean;
  pasoAnterior: number;
}) {
  const router = useRouter();
  const [guardando, setGuardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlDocumento = `/egresado/redactar/imprimir?id=${propuestaId}`;
  // Se actualiza al momento; el servidor la vuelve a calcular al recargar
  const [confirmada, setConfirmada] = useState(revision.confirmada);
  const puedeEnviar = confirmada && pendientes.length === 0 && esLider && !bloqueada;

  const alternar = async (valor: boolean) => {
    setGuardando(true);
    setError(null);
    const r = await confirmarRevision(propuestaId, valor);
    if (!r.success) setError(r.error ?? "No se pudo guardar la confirmación.");
    else setConfirmada(valor);
    router.refresh();
    setGuardando(false);
  };

  const enviar = async () => {
    if (!confirm("¿Enviar la propuesta? Una vez enviada, no podrás editarla hasta que sea revisada.")) return;
    setEnviando(true);
    setError(null);
    const r = await enviarPropuesta(propuestaId);
    if (r.success) {
      router.push("/egresado");
      router.refresh();
    } else {
      setError(r.error ?? "No se pudo enviar la propuesta.");
      setEnviando(false);
    }
  };

  return (
    <TarjetaPaso
      titulo="Revisión y envío"
      descripcion="Revisa el documento completo tal como lo recibirá la universidad. Para enviar, confirma que lo revisaste; si cambias algo después, tendrás que confirmarlo de nuevo."
    >
      <div className="space-y-6">
      {/* Lo que falta */}
      {pendientes.length === 0 ? (
        <Aviso tono="hecho" titulo="Todo lo necesario está completo." />
      ) : (
        <Aviso tono="atencion" titulo="Antes de enviar falta">
          <ul className="list-disc space-y-1 pl-5">{pendientes.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </Aviso>
      )}

      <Seccion titulo="Documentos de soporte por integrante" ayuda="Cada integrante sube los suyos desde su panel principal.">
        <TablaDocumentosEquipo equipo={equipo} />
      </Seccion>

      <Seccion
        titulo="Documento completo"
        accion={<a href={urlDocumento} target="_blank" rel="noopener" className={BOTON_PASO.chico}>Abrir en otra pestaña</a>}
      >
        <iframe src={`${urlDocumento}&embebido=1`} title="Documento completo de la propuesta" className="w-full h-[70vh] rounded-lg border border-border bg-gray-50" />
      </Seccion>

      {/* Confirmación */}
      <Seccion titulo="Confirmación">
        {revision.cambioDespues && !confirmada && (
          <div className="mb-4">
            <Aviso tono="atencion" titulo="La propuesta cambió después de tu última confirmación">
              {revision.confirmadaEn ? `Confirmaste el ${fechaCortaSV(revision.confirmadaEn)}, ${horaSV(revision.confirmadaEn)}. ` : ""}Revisa el documento otra vez y confirma de nuevo.
            </Aviso>
          </div>
        )}
        <label className={`flex items-start gap-3 ${esLider && !bloqueada ? "cursor-pointer" : "cursor-not-allowed opacity-75"}`}>
          <input
            type="checkbox"
            className="mt-1 h-4 w-4 accent-identidad"
            checked={confirmada}
            disabled={!esLider || bloqueada || guardando}
            onChange={(e) => alternar(e.target.checked)}
          />
          <span className="text-sm">
            <span className="font-bold text-card-dark">Revisé el documento y confirmo que está listo</span>
            {confirmada && revision.confirmada && revision.confirmadaEn && (
              <span className="block text-xs text-muted">Confirmado el {fechaCortaSV(revision.confirmadaEn)} a las {horaSV(revision.confirmadaEn)}</span>
            )}
            {!esLider && <span className="block text-xs text-muted">Lo confirma el líder del equipo.</span>}
          </span>
        </label>
      </Seccion>

      {error && <Aviso tono="urgente" titulo={error} />}
      </div>

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior}>
        {esLider && (
          <button
            type="button"
            onClick={enviar}
            disabled={!puedeEnviar || enviando}
            title={!confirmada ? "Primero confirma que revisaste el documento" : pendientes.length ? "Completa lo que falta antes de enviar" : undefined}
            className={BOTON_PASO.principal}
          >
            {enviando ? "Enviando..." : "Enviar propuesta"}
          </button>
        )}
      </PieRedaccion>
    </TarjetaPaso>
  );
}
