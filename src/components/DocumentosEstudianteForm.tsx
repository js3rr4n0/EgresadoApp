"use client";

import { useState } from "react";
import { uploadDocumento, deleteDocumento } from "@/app/actions/documentos";
import { enviarPropuesta } from "@/app/actions/propuestas";
import { useRouter } from "next/navigation";
import { openDocument } from "@/lib/pdfViewer";
import TablaDocumentosEquipo from "@/components/proyecto/TablaDocumentosEquipo";
import type { DocumentosIntegrante } from "@/lib/revisionPropuestaServidor";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { CLASES_TONO } from "@/lib/tonos";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): tarjeta, pie y colores comunes (antes este paso no tenía tarjeta).

interface DocumentosEstudianteFormProps {
  propuestaId: number;
  isLocked: boolean;
  documentosSubidos: { tipo: string; archivoUrl: string }[];
  prevStep?: number;
  /** R6 (proyecto e investigación): documentos de cada integrante. */
  equipo?: DocumentosIntegrante[];
  /** R6: con paso siguiente, este paso ya no envía; se envía en «Revisión y envío». */
  pasoSiguiente?: number;
  /** EL4: título y descripción del paso, de la ficha. */
  titulo?: string;
  descripcion?: string | null;
}

export default function DocumentosEstudianteForm({ propuestaId, isLocked, documentosSubidos, prevStep = 6, equipo, pasoSiguiente, titulo = "Documentos del estudiante", descripcion }: DocumentosEstudianteFormProps) {
  const router = useRouter();
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // H14: los mismos 3 documentos obligatorios del panel principal (mismos tipos en la BD), con los mismos nombres.
  const docs = [
    {
      id: "pago_tg",
      title: "Comprobante de inscripción del trabajo de graduación",
      desc: "Documento oficial de inscripción al proceso de graduación.",
    },
    {
      id: "servicio_social",
      title: "Constancia de servicio social",
      desc: "Documento oficial que certifica la finalización de tus horas de servicio social.",
    },
    {
      id: "certificacion_notas",
      title: "Certificación global de notas",
      desc: "Si Registro Académico ya te entregó la certificación global de notas, súbela; si aún no te la entrega, sube el recibo de pago correspondiente.",
    }
  ];

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>, tipo: string) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError("El archivo no debe superar los 10MB.");
      return;
    }

    setUploading(tipo);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("tipo", tipo);

    const result = await uploadDocumento(formData);
    if (!result.success) {
      setError(result.error || "Error al subir el archivo.");
    } else {
      router.refresh();
    }
    setUploading(null);
  };

  const handleDelete = async (tipo: string) => {
    if (!confirm("¿Seguro que deseas eliminar este documento?")) return;
    setError(null);
    setUploading(tipo);
    const result = await deleteDocumento(tipo);
    if (!result.success) {
      setError(result.error || "Error al eliminar el archivo.");
    } else {
      router.refresh();
    }
    setUploading(null);
  };

  const openBase64Pdf = (base64Url: string) => {
    openDocument(base64Url);
  };

  const uploadedTypes = documentosSubidos.map(d => d.tipo);
  const allUploaded = docs.every(d => uploadedTypes.includes(d.id));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pasoSiguiente) {
      router.push(`?id=${propuestaId}&step=${pasoSiguiente}`);
      return;
    }
    if (!allUploaded) {
      setError("Debes adjuntar todos los documentos requeridos antes de mandar la propuesta.");
      return;
    }

    if (confirm("¿Estás seguro de mandar la propuesta? Una vez enviada, no podrás editarla hasta que sea revisada.")) {
      setPending(true);
      const res = await enviarPropuesta(propuestaId);
      if (res.success) {
        router.push("/egresado"); // Redirect back to dashboard where it shows status
      } else {
        setError(res.error || "Error al enviar la propuesta.");
        setPending(false);
      }
    }
  };

  return (
    <TarjetaPaso titulo={titulo} descripcion={descripcion || "Sube los documentos que pide la universidad (PDF o imagen)."}>
    <form onSubmit={handleSubmit} className="w-full space-y-8">

      <div className="space-y-4">
        {docs.map(doc => {
          const uploadedDoc = documentosSubidos.find(d => d.tipo === doc.id);
          const isDone = !!uploadedDoc;
          
          return (
            <div key={doc.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-border bg-white">
              <div className="flex items-start gap-4 mb-4 sm:mb-0">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isDone ? `${CLASES_TONO.hecho.fondo} ${CLASES_TONO.hecho.texto}` : 'bg-slate-100 text-slate-400'}`}>
                  {isDone ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-card-dark">{doc.title} {isDone && <Etiqueta tono="hecho">Subido</Etiqueta>}</h3>
                  <p className="text-xs text-muted mt-1">{doc.desc}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 sm:ml-4 shrink-0">
                {isDone ? (
                  <>
                    <button 
                      onClick={() => openBase64Pdf(uploadedDoc.archivoUrl)}
                      type="button"
                      className={BOTON_PASO.chico}
                    >
                      Ver
                    </button>
                    {!isLocked && (
                      <>
                        <label className={`${BOTON_PASO.chico} cursor-pointer ${uploading === doc.id ? 'opacity-50 pointer-events-none' : ''}`}>
                          <input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => handleUpload(e, doc.id)} disabled={uploading === doc.id} />
                          {uploading === doc.id ? "Subiendo..." : "Reemplazar"}
                        </label>
                        <button 
                          onClick={() => handleDelete(doc.id)}
                          disabled={uploading === doc.id}
                          type="button"
                          className={BOTON_PASO.chico}
                        >
                          Borrar
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <div>
                    <label className={`${BOTON_PASO.chico} cursor-pointer ${uploading === doc.id || isLocked ? 'opacity-50 pointer-events-none' : ''}`}>
                      <input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => handleUpload(e, doc.id)} disabled={uploading === doc.id || isLocked} />
                      {uploading === doc.id ? "Subiendo..." : "Seleccionar archivo"}
                    </label>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!allUploaded && !isLocked && (
        <Aviso tono="atencion" titulo="Faltan documentos">
          Sube todos los archivos requeridos para habilitar el envío de tu propuesta.
        </Aviso>
      )}

      {equipo && equipo.length > 0 && (
        <section>
          <h3 className="font-bold text-card-dark mb-1">Documentos del equipo</h3>
          <p className="text-xs text-muted mb-2">
            Para enviar la propuesta, cada integrante necesita sus tres documentos. Cada uno los sube desde su panel principal.
          </p>
          <TablaDocumentosEquipo equipo={equipo} />
        </section>
      )}

      {error && <Aviso tono="urgente" titulo={error} />}

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={prevStep} bloqueado={isLocked}>
        <button type="button" onClick={() => window.open(`/egresado/redactar/imprimir?id=${propuestaId}`, "_blank")} className={BOTON_PASO.secundario}>
          Vista previa
        </button>
        {pasoSiguiente ? (
          <button type="submit" className={BOTON_PASO.principal}>Continuar</button>
        ) : (
          <button type="submit" disabled={pending || !allUploaded} className={BOTON_PASO.principal}>
            {pending ? "Enviando..." : "Mandar propuesta"}
          </button>
        )}
      </PieRedaccion>
    </form>
    </TarjetaPaso>
  );
}
