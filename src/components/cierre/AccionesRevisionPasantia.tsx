"use client";

// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19): el Decano o la administración resuelve la revisión institucional del
// informe final de pasantía; el asesor carga después el dictamen final. Sistema de diseño §7.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cargarDictamenFinalPasantia, resolverRevisionPasantia } from "@/app/actions/revisionPasantia";
import { MAX_JUSTIFICACION_PASANTIA, MIN_JUSTIFICACION_PASANTIA, TAMANO_MAXIMO_DICTAMEN_PASANTIA, TIPOS_DICTAMEN_PASANTIA } from "@/lib/revisionPasantia";
import Aviso from "@/components/ui/Aviso";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";

const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

/** Decano o administración: aprueba el informe final, o lo rechaza con justificación. */
export function ResolverRevisionPasantia({ propuestaId, documento }: { propuestaId: number; documento: string | null }) {
  const router = useRouter();
  const [modo, setModo] = useState<null | "aprobar" | "rechazar">(null);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  if (!modo) {
    return (
      <Aviso
        tono="accion"
        titulo="Revise el informe final y resuelva la revisión institucional"
        accion={
          <span className="flex flex-wrap gap-2">
            {documento && <a href={documento} target="_blank" rel="noreferrer" className={clasesBoton("secundario")}>Ver el informe final</a>}
            <button type="button" className={clasesBoton("principal")} onClick={() => setModo("aprobar")}>Aprobar</button>
            <button type="button" className={clasesBoton("secundario")} onClick={() => setModo("rechazar")}>Rechazar</button>
          </span>
        }
      >
        Si lo aprueba, el asesor cargará el dictamen final. Si lo rechaza, el informe vuelve al egresado con su justificación y pasa otra vez por esta revisión.
      </Aviso>
    );
  }
  const rechazar = modo === "rechazar";
  return (
    <form
      className="space-y-2 rounded-lg border border-border bg-gray-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        iniciar(async () => {
          const r = await resolverRevisionPasantia(propuestaId, !rechazar, texto);
          if (!r.success) setError(r.error);
          else {
            setModo(null);
            router.refresh();
          }
        });
      }}
    >
      <label className="block text-xs font-bold text-gray-700">
        {rechazar ? `¿Por qué lo rechaza? El egresado y el asesor lo verán (al menos ${MIN_JUSTIFICACION_PASANTIA} caracteres).` : "Comentario (opcional)"}
        <textarea required={rechazar} minLength={rechazar ? MIN_JUSTIFICACION_PASANTIA : undefined} maxLength={MAX_JUSTIFICACION_PASANTIA} rows={3}
          value={texto} onChange={(e) => setTexto(e.target.value)} className={campo} />
      </label>
      {error && <Aviso tono="urgente" titulo={error} />}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendiente} className={clasesBoton("principal")}>
          {pendiente ? "Guardando…" : rechazar ? "Rechazar el informe final" : "Aprobar el informe final"}
        </button>
        <button type="button" className={clasesBoton("secundario")} onClick={() => setModo(null)}>Cancelar</button>
      </div>
    </form>
  );
}

/** Asesor: carga el dictamen final firmado; con eso se llega a la finalización académica. */
export function CargarDictamenPasantia({ propuestaId }: { propuestaId: number }) {
  const router = useRouter();
  const entrada = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);

  function elegir(f: File | null) {
    setError(null);
    if (f && !TIPOS_DICTAMEN_PASANTIA.includes(f.type)) return setError("El dictamen debe ser PDF, PNG o JPG.");
    if (f && f.size > TAMANO_MAXIMO_DICTAMEN_PASANTIA) return setError("El archivo pasa de 5 MB.");
    setArchivo(f);
  }

  return (
    <div className="space-y-2">
      <Aviso tono="accion" titulo="Cargue el dictamen final firmado">
        El Decano o la administración aprobó el informe final. Al cargar el dictamen, el proceso llega a la finalización académica: el documento final sale
        sin marca de agua y el trabajo queda de solo lectura.
      </Aviso>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={entrada} type="file" accept={TIPOS_DICTAMEN_PASANTIA.join(",")} className="hidden" onChange={(e) => elegir(e.target.files?.[0] ?? null)} />
        <button type="button" className={clasesBoton("secundario")} onClick={() => entrada.current?.click()}>{archivo ? "Cambiar archivo" : "Elegir archivo"}</button>
        <span className="text-xs text-gray-600">{archivo ? archivo.name : "PDF, PNG o JPG, hasta 5 MB."}</span>
        <button type="button" disabled={!archivo} className={clasesBoton("principal")} onClick={() => setConfirmar(true)}>Cargar dictamen final</button>
      </div>
      {error && <Aviso tono="urgente" titulo={error} />}
      {confirmar && archivo && (
        <DialogoConfirmar
          titulo="¿Cargar el dictamen final?"
          subtitulo="Finalización académica"
          textoConfirmar="Sí, cargar"
          onCerrar={() => setConfirmar(false)}
          onConfirmar={async () => {
            const fd = new FormData();
            fd.append("archivo", archivo);
            const r = await cargarDictamenFinalPasantia(propuestaId, fd);
            if (!r.success) return r.error;
            router.refresh();
            return null;
          }}
        >
          <p>Se cargará <strong>{archivo.name}</strong>. El documento final saldrá sin marca de agua y la propuesta quedará <strong>finalizada</strong>: el egresado y usted ya no podrán modificar el trabajo.</p>
        </DialogoConfirmar>
      )}
    </div>
  );
}
