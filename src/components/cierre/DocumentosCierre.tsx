"use client";

// CF1 (specs/CIERRE_PROCESO.md): documentos firmados del cierre del informe final. El egresado los sube (una imagen por
// página) y el asesor los verifica. Mismo componente en las tres modalidades. Sistema de diseño §7.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { quitarDocumentoCierre, subirDocumentoCierre, verificarDocumentoCierre } from "@/app/actions/documentosCierre";
import { MAX_PAGINAS_DOCUMENTO, TEXTO_ESTADO_DOCUMENTO, type ClaveDocumentoCierre, type EstadoDocumentoCierre } from "@/lib/documentosCierre";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";

export interface DocumentoCierreVista {
  clave: ClaveDocumentoCierre;
  nombre: string;
  ayuda: string;
  estado: EstadoDocumentoCierre;
  paginas: { url: string; nombre: string }[];
  /** Enlace para descargar el documento que se firma (el cronograma). */
  descarga?: string;
  /** Quiénes firman, en texto. */
  firmantes?: string;
}

export default function DocumentosCierre({ propuestaId, documentos, modo, editable, puedeVerificar }: {
  propuestaId: number;
  documentos: DocumentoCierreVista[];
  modo: "egresado" | "asesor" | "lectura";
  /** El egresado puede subir, reemplazar o quitar. */
  editable: boolean;
  /** El asesor puede verificar (informe en revisión). */
  puedeVerificar: boolean;
}) {
  if (documentos.length === 0) return null;
  return (
    <div className="space-y-4">
      {documentos.map((d) => (
        <Documento key={d.clave} propuestaId={propuestaId} doc={d} modo={modo} editable={editable} puedeVerificar={puedeVerificar} />
      ))}
    </div>
  );
}

function tonoDe(estado: EstadoDocumentoCierre, modo: "egresado" | "asesor" | "lectura"): Tono {
  if (estado === "verificado") return "hecho";
  if (estado === "falta") return modo === "egresado" ? "accion" : "espera";
  return modo === "asesor" ? "accion" : "espera";
}

function Documento({ propuestaId, doc, modo, editable, puedeVerificar }: {
  propuestaId: number; doc: DocumentoCierreVista; modo: "egresado" | "asesor" | "lectura"; editable: boolean; puedeVerificar: boolean;
}) {
  const router = useRouter();
  const archivoRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function ejecutar(accion: () => Promise<{ success: boolean; error?: string }>) {
    setError(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) setError(r.error ?? "No se pudo completar.");
      else router.refresh();
    });
  }

  function subir(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const datos = new FormData();
    for (const f of Array.from(lista)) datos.append("archivos", f);
    ejecutar(() => subirDocumentoCierre(propuestaId, doc.clave, datos));
    if (archivoRef.current) archivoRef.current.value = "";
  }

  return (
    <div className="rounded-xl border border-border bg-white p-4 space-y-3" id={`documento-${doc.clave}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-card-dark">{doc.nombre} <span className="text-xs font-semibold text-muted">(obligatorio)</span></h3>
        <Etiqueta tono={tonoDe(doc.estado, modo)}>{TEXTO_ESTADO_DOCUMENTO[doc.estado]}</Etiqueta>
      </div>
      {modo === "egresado" ? <p className="text-xs text-gray-700">{doc.ayuda}</p> : <p className="text-xs text-gray-700">Revise que estén todas las páginas y todas las firmas. Abra cada página para verla completa.</p>}
      {doc.firmantes && <p className="text-xs text-gray-700"><span className="font-semibold">Firman:</span> {doc.firmantes}.</p>}

      {doc.paginas.length > 0 ? (
        <ul className="flex flex-wrap gap-3">
          {doc.paginas.map((p, i) => (
            <li key={i} className="w-36">
              <a href={p.url} target="_blank" rel="noreferrer" title="Abrir la imagen completa">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`${doc.nombre}, página ${i + 1}`} className="h-44 w-36 rounded-lg border border-border bg-gray-50 object-contain" />
              </a>
              <p className="mt-1 truncate text-[11px] text-muted" title={p.nombre}>Página {i + 1} · {p.nombre}</p>
            </li>
          ))}
        </ul>
      ) : modo !== "egresado" ? (
        <p className="text-xs text-muted">{modo === "asesor" ? "El egresado todavía no lo sube." : "Todavía no se sube."}</p>
      ) : null}

      {error && <Aviso tono="urgente" titulo="No se pudo completar">{error}</Aviso>}

      <div className="flex flex-wrap items-center gap-2">
        {modo === "egresado" && doc.descarga && (
          <a href={doc.descarga} target="_blank" rel="noreferrer" className={clasesBoton("secundario")}>Descargar para firmar</a>
        )}
        {modo === "egresado" && editable && (
          <>
            <button type="button" disabled={pendiente} onClick={() => archivoRef.current?.click()} className={clasesBoton(doc.paginas.length ? "secundario" : "principal")}>
              {pendiente ? "Subiendo..." : doc.paginas.length ? "Reemplazar" : "Subir documento firmado"}
            </button>
            {doc.paginas.length > 0 && (
              <button type="button" disabled={pendiente} onClick={() => { if (window.confirm(`¿Quitar el ${doc.nombre.toLowerCase()}?`)) ejecutar(() => quitarDocumentoCierre(propuestaId, doc.clave)); }} className={clasesBoton("secundario")}>
                Quitar
              </button>
            )}
            <span className="text-[11px] text-muted">PNG o JPG, hasta {MAX_PAGINAS_DOCUMENTO} páginas de 5 MB. Al reemplazarlo, el asesor lo vuelve a verificar.</span>
          </>
        )}
        {modo === "asesor" && puedeVerificar && doc.estado === "por_verificar" && (
          <button type="button" disabled={pendiente} onClick={() => ejecutar(() => verificarDocumentoCierre(propuestaId, doc.clave))} className={clasesBoton("principal")}>
            {pendiente ? "Verificando..." : "Verificar: está completo y firmado"}
          </button>
        )}
      </div>
      <input ref={archivoRef} type="file" multiple accept="image/png,image/jpeg" className="hidden" onChange={(e) => subir(e.target.files)} />
    </div>
  );
}
