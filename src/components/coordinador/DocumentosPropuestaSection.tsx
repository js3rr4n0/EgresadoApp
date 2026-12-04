"use client";

import { useState, useEffect } from "react";
import {
  getDocumentosPropuesta,
  uploadDocumentoPropuesta,
  deleteDocumentoPropuesta,
} from "@/app/actions/documentosPropuesta";
import { openDocument } from "@/lib/pdfViewer";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

import { getRequiredDocsForTipo } from "@/lib/proposalUtils";
import { estadoPlanDePropuesta } from "@/app/actions/planTrabajo";

export const TIPOS_DOCUMENTOS_REQUERIDOS = [
  { tipo: "propuesta_aceptada", label: "Propuesta Aceptada / Modificada" },
  { tipo: "plan_trabajo_firmado", label: "Plan de Trabajo Firmado" },
  { tipo: "dictamen_plan_trabajo", label: "Dictamen de Plan de Trabajo" },
  { tipo: "dictamen_propuesta", label: "Dictamen de Propuesta" },
] as const;

interface Props {
  propuestaId: number;
  propuestaEstado?: string;
  propuestaTipo?: string;
  onStatusChange?: (allUploaded: boolean) => void;
  canUpload?: boolean;
  canStartPlan?: boolean;
}

export default function DocumentosPropuestaSection({
  propuestaId,
  propuestaEstado,
  propuestaTipo,
  onStatusChange,
  canUpload = true,
  canStartPlan = false,
}: Props) {
  const [currentEstado, setCurrentEstado] = useState<string | undefined>(propuestaEstado);
  const [startingPlan, setStartingPlan] = useState(false);
  // Proyecto e investigación (H17): el inicio también espera que el asesor apruebe el plan de trabajo (y el protocolo),
  // que se elaboran en el sistema después de aprobada la propuesta. null = la ficha no tiene plan (pasantía).
  const conFicha = !!propuestaTipo && propuestaTipo !== "pasantia";
  const queSigue = propuestaTipo === "investigacion" ? "el protocolo y el plan de trabajo" : "el plan de trabajo";
  const [estadoPlan, setEstadoPlan] = useState<string | null>(null);
  useEffect(() => {
    if (!conFicha) return;
    estadoPlanDePropuesta(Number(propuestaId)).then(setEstadoPlan).catch(() => setEstadoPlan(null));
  }, [conFicha, propuestaId]);
  const TEXTO_PLAN: Record<string, string> = {
    sin_plan: "el equipo todavía no lo empieza",
    redactando: "el equipo lo está elaborando",
    enviado: "está en revisión del asesor",
    observado: "el asesor pidió ajustes",
  };
  const planPendiente = conFicha && estadoPlan !== null && estadoPlan !== "aprobado";

  // Si cambia el estado que llega de afuera, manda ese (se ajusta durante el render, sin efecto)
  const [estadoRecibido, setEstadoRecibido] = useState(propuestaEstado);
  if (propuestaEstado !== estadoRecibido) {
    setEstadoRecibido(propuestaEstado);
    setCurrentEstado(propuestaEstado);
  }

  const initialDocs = getRequiredDocsForTipo(propuestaTipo);

  const [loading, setLoading] = useState(true);
  const [docsData, setDocsData] = useState<{
    tipo?: string;
    requiredDocs?: Array<{ tipo: string; label: string }>;
    docs: Record<string, { archivoUrl?: string | null; nombreArchivo?: string | null } | undefined>;
    missingDocs: string[];
    allRequiredUploaded: boolean;
  }>({
    requiredDocs: initialDocs,
    docs: {},
    missingDocs: initialDocs.map((t) => t.label),
    allRequiredUploaded: false,
  });

  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [deletingType, setDeletingType] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleDarInicioPlan = async () => {
    if (!confirm("¿Está seguro de dar inicio oficial al Plan de Trabajo? El estado cambiará a 'En ejecución'.")) return;
    setStartingPlan(true);
    setMessage(null);
    try {
      const { darInicioPlanTrabajo } = await import("@/app/actions/coordinador");
      const res = await darInicioPlanTrabajo(Number(propuestaId));
      if (res && res.success) {
        setMessage({ type: "success", text: res.message || "Plan de Trabajo iniciado correctamente." });
        setCurrentEstado("en_ejecucion");
        if (typeof window !== "undefined") {
          window.location.reload();
        }
      } else {
        setMessage({ type: "error", text: res?.error || "Error al iniciar el Plan de Trabajo." });
      }
    } catch (err) {
      setMessage({ type: "error", text: (err instanceof Error && err.message) || "Error al procesar la solicitud." });
    } finally {
      setStartingPlan(false);
    }
  };

  const idValido = !!propuestaId && !isNaN(Number(propuestaId));
  // Lee los documentos y aplica el resultado. El efecto solo cambia estado en el callback de la promesa; el compilador
  // de React se encarga de memorizar las funciones.
  const leerDocs = () =>
    getDocumentosPropuesta(Number(propuestaId)).catch((err) => {
      console.error("Error obteniendo documentos:", err);
      return null;
    });
  const aplicarDocs = (res: Awaited<ReturnType<typeof getDocumentosPropuesta>> | null) => {
    if (res && res.success && res.data) {
      setDocsData(res.data);
      if (onStatusChange) onStatusChange(res.data.allRequiredUploaded);
    } else if (res && !res.success) {
      console.warn("No se pudieron cargar documentos:", res.error);
    }
    setLoading(false);
  };
  const fetchDocs = async () => aplicarDocs(await leerDocs());

  useEffect(() => {
    if (!idValido) return;
    let vigente = true;
    getDocumentosPropuesta(Number(propuestaId))
      .then((res) => {
        if (!vigente) return;
        if (res && res.success && res.data) {
          setDocsData(res.data);
          if (onStatusChange) onStatusChange(res.data.allRequiredUploaded);
        }
        else if (res && !res.success) console.warn("No se pudieron cargar documentos:", res.error);
      })
      .catch((err) => console.error("Error obteniendo documentos:", err))
      .finally(() => {
        if (vigente) setLoading(false);
      });
    return () => {
      vigente = false;
    };
  }, [idValido, propuestaId, onStatusChange]);

  const handleFileUpload = async (tipo: string, file: File) => {
    setUploadingType(tipo);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("propuestaId", propuestaId.toString());
      formData.append("tipo", tipo);
      formData.append("file", file);

      const res = await uploadDocumentoPropuesta(formData);
      if (res && res.success) {
        setMessage({ type: "success", text: `Documento subido correctamente.` });
        await fetchDocs();
      } else {
        setMessage({ type: "error", text: res?.error || "Error al subir documento." });
      }
    } catch (err) {
      setMessage({ type: "error", text: (err instanceof Error && err.message) || "Error al subir el archivo." });
    } finally {
      setUploadingType(null);
    }
  };

  const handleDelete = async (tipo: string) => {
    if (!confirm("¿Está seguro de eliminar o reemplazar este documento?")) return;
    setDeletingType(tipo);
    setMessage(null);

    try {
      const res = await deleteDocumentoPropuesta(Number(propuestaId), tipo);
      if (res && res.success) {
        setMessage({ type: "success", text: "Documento eliminado." });
        await fetchDocs();
      } else {
        setMessage({ type: "error", text: res?.error || "Error al eliminar documento." });
      }
    } catch (err) {
      setMessage({ type: "error", text: (err instanceof Error && err.message) || "Error al procesar la solicitud." });
    } finally {
      setDeletingType(null);
    }
  };

  if (idValido && loading) {
    return (
      <div className="p-8 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-3">
        <div className="w-8 h-8 border-3 border-brand-red border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-bold text-slate-600">Cargando estado de documentos de la propuesta...</p>
      </div>
    );
  }

  const currentRequiredDocs = docsData.requiredDocs || Array.from(TIPOS_DOCUMENTOS_REQUERIDOS);
  const totalRequiredCount = currentRequiredDocs.length;
  const subidos = totalRequiredCount - docsData.missingDocs.length;
  // SC7 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): tonos del sistema de diseño. Lo que falta le toca a quien puede
  // subirlo; para los demás está en espera. Lo completo va en verde y el botón principal de cada tarjeta, en granate.
  const tonoFalta = canUpload ? "accion" : "espera";
  const iconoCheck = <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>;
  const iconoReloj = <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-xs">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
            <span>Documentos de validación obligatorios</span>
            <Etiqueta tono={docsData.allRequiredUploaded ? "hecho" : tonoFalta}>
              {docsData.allRequiredUploaded ? `Completos (${totalRequiredCount}/${totalRequiredCount})` : `Pendientes (${subidos}/${totalRequiredCount})`}
            </Etiqueta>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {conFicha
              ? `Los sube el asesor cuando aprueba ${queSigue}. La coordinación los necesita para dar inicio a la ejecución.`
              : `Se requiere que los ${totalRequiredCount} documentos estén subidos y verificados para habilitar la aprobación final del expediente.`}
          </p>
        </div>
      </div>

      {message && (
        <div
          role={message.type === "error" ? "alert" : "status"}
          className={`p-3 rounded-lg text-xs font-bold flex items-center justify-between border ${
            message.type === "success"
              ? "bg-estado-hecho-fondo border-estado-hecho-borde text-estado-hecho"
              : "bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente"
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="text-slate-400 hover:text-slate-600" aria-label="Cerrar"><svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
        </div>
      )}

      {/* Estado general */}
      {docsData.allRequiredUploaded ? (
        <Aviso tono="hecho" titulo={`Requisitos documentales cumplidos (${totalRequiredCount}/${totalRequiredCount})`}>
          Se subieron todos los documentos requeridos. Las acciones de resolución están habilitadas.
        </Aviso>
      ) : (
        <Aviso tono={tonoFalta} titulo="Revisión documental incompleta">
          Faltan: <span className="font-bold">{docsData.missingDocs.join(", ")}</span>.
          {canUpload ? " Sube los archivos en los recuadros de abajo para habilitar la aprobación del expediente." : ""}
        </Aviso>
      )}

      {/* Tarjetas de documentos */}
      <div className={`grid grid-cols-1 ${totalRequiredCount === 3 ? "md:grid-cols-3" : "md:grid-cols-2"} gap-4`}>
        {currentRequiredDocs.map((docItem) => {
          const cleanTipoKey = (docItem.tipo || "").trim().toLowerCase();
          const doc = docsData.docs[docItem.tipo] || docsData.docs[cleanTipoKey];
          const isUploaded = !!doc && !!doc.archivoUrl;
          const isUploading = uploadingType === docItem.tipo;
          const isDeleting = deletingType === docItem.tipo;

          return (
            <div key={docItem.tipo} className="p-4 rounded-xl border border-border bg-white">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 text-sm">{docItem.label}</h4>
                  {doc?.nombreArchivo && (
                    <p className="text-[11px] text-slate-500 truncate max-w-[220px] mt-0.5 font-mono">{doc.nombreArchivo}</p>
                  )}
                </div>
                <Etiqueta tono={isUploaded ? "hecho" : tonoFalta}>{isUploaded ? "Subido" : "Pendiente"}</Etiqueta>
              </div>

              {isUploaded && doc ? (
                <div className="space-y-3 pt-3 border-t border-border">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openDocument(doc.archivoUrl ?? "", docItem.label)}
                      className={`${clasesBoton("principal")} flex-1 justify-center py-2`}
                    >
                      Ver PDF
                    </button>
                    {canUpload && (
                      <button
                        type="button"
                        onClick={() => handleDelete(docItem.tipo)}
                        disabled={isDeleting}
                        className="inline-flex shrink-0 items-center rounded-lg border border-border bg-white px-3 py-2 text-xs font-bold text-estado-urgente hover:bg-estado-urgente-fondo disabled:opacity-50"
                        title="Eliminar documento"
                      >
                        {isDeleting ? "Eliminando…" : "Eliminar"}
                      </button>
                    )}
                  </div>

                  {canUpload && (
                    <div className="pt-2 border-t border-border">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Reemplazar por un nuevo PDF:</label>
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        disabled={isUploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(docItem.tipo, f);
                        }}
                        className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-solid file:border-border file:bg-white file:text-[11px] file:font-bold file:text-gray-800 hover:file:bg-gray-50 cursor-pointer"
                      />
                      {isUploading && <p className="text-[11px] text-slate-600 font-bold mt-1">Actualizando archivo…</p>}
                    </div>
                  )}
                </div>
              ) : (
                canUpload && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <label className="block text-xs font-bold text-slate-700">Subir archivo PDF de {docItem.label}:</label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      disabled={isUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(docItem.tipo, f);
                      }}
                      className="block w-full text-xs text-slate-500 file:mr-2 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-identidad file:text-white hover:file:bg-identidad-hover cursor-pointer"
                    />
                    {isUploading && <p className="text-[11px] text-slate-600 font-bold">Subiendo archivo…</p>}
                  </div>
                )
              )}
            </div>
          );
        })}
      </div>

      {/* Inicio del plan de trabajo */}
      {currentEstado === "en_ejecucion" ? (
        <div className="border border-estado-hecho-borde bg-estado-hecho-fondo p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-estado-hecho-solido text-white">{iconoCheck}</span>
            <div className="text-left">
              <p className="text-sm font-bold text-estado-hecho">Esta propuesta ya está en ejecución.</p>
              <p className="text-xs text-gray-700">El plan de trabajo inició oficialmente para el egresado y el asesor.</p>
            </div>
          </div>
          <Etiqueta tono="hecho">En ejecución</Etiqueta>
        </div>
      ) : canStartPlan ? (
        <div className="bg-slate-50 border border-border p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">Dar inicio al plan de trabajo</h4>
            <p className="text-xs text-slate-600 mt-0.5">
              Al hacer clic en este botón, el estado de la propuesta cambiará a <strong className="text-gray-900 font-bold">En ejecución</strong> para el egresado y el asesor.
            </p>
            {planPendiente && (
              <p className="text-[11px] text-estado-espera font-bold mt-1.5">
                Falta que el asesor apruebe {queSigue}: {TEXTO_PLAN[estadoPlan ?? ""] ?? estadoPlan}.
              </p>
            )}
            {!docsData.allRequiredUploaded && (
              <p className="text-[11px] text-estado-espera font-bold mt-1.5">
                Se requiere subir todos los documentos obligatorios ({totalRequiredCount}/{totalRequiredCount}) para habilitar el inicio del plan.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleDarInicioPlan}
            disabled={!docsData.allRequiredUploaded || planPendiente || startingPlan}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-identidad hover:bg-identidad-hover disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs shadow-sm transition-colors shrink-0"
          >
            {startingPlan ? "Procesando…" : "Dar inicio al plan de trabajo"}
          </button>
        </div>
      ) : (
        <div className="border border-estado-espera-borde bg-estado-espera-fondo p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-estado-espera-solido text-white">{iconoReloj}</span>
            <div>
              <h4 className="font-bold text-gray-900 text-sm">Estado del plan de trabajo</h4>
              <p className="text-xs text-gray-700 mt-0.5">
                El plan de trabajo aún no está en ejecución. El <strong>coordinador</strong> le dará inicio cuando estén validados los dictámenes y la documentación requerida.
              </p>
            </div>
          </div>
          <Etiqueta tono="espera">Pendiente de inicio (coordinador)</Etiqueta>
        </div>
      )}
    </div>
  );
}
