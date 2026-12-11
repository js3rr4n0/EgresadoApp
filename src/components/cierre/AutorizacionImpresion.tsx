"use client";

// CF5 (specs/CIERRE_PROCESO.md): la coordinación revisa lo que falta, autoriza la impresión del documento final (en
// pasantía, en nombre del decanato) y el proceso queda finalizado. En proyecto e investigación también puede devolver la
// presentación pública con observaciones. Sistema de diseño §7.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { autorizarImpresion, devolverPresentacionPublica } from "@/app/actions/autorizacionImpresion";
import { DICTAMEN_MAX, DICTAMEN_MIN_PASANTIA, listaParaAutorizar, OBSERVACION_MIN, type EstadoImpresion } from "@/lib/impresionFinal";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";

export interface DatosAutorizacion {
  propuestaId: number;
  pasantia: boolean;
  /** Un solo integrante: el diálogo nombra al egresado en vez del equipo. */
  individual: boolean;
  estado: EstadoImpresion;
  /** Enlace a la vista del documento final. */
  documento: string | null;
  /** Proyecto e investigación: el equipo envió la presentación pública (se puede devolver). */
  registroEnviado: boolean;
  autorizadaPor: string | null;
  dictamen: string | null;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric", timeZone: "America/El_Salvador" });

export default function AutorizacionImpresion({ datos }: { datos: DatosAutorizacion }) {
  const router = useRouter();
  const [dictamen, setDictamen] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [devolviendo, setDevolviendo] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState(false);
  const { estado } = datos;
  const lista = listaParaAutorizar(estado);
  const titulo = datos.pasantia ? "Revisión del decanato y autorización de impresión" : "Autorización de impresión";
  const faltaDictamen = datos.pasantia && dictamen.trim().length < DICTAMEN_MIN_PASANTIA;

  if (estado.autorizada) {
    return (
      <section aria-labelledby="autorizacion" className="rounded-xl border border-border bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="autorizacion" className="text-base font-bold text-gray-900">{titulo}</h2>
          <Etiqueta tono="hecho">Proceso finalizado con éxito</Etiqueta>
        </div>
        <div className="mt-3">
          <Aviso tono="hecho" titulo="Impresión autorizada" etiqueta={estado.autorizadaEn ? fecha(estado.autorizadaEn) : undefined}
            accion={datos.documento ? <a href={datos.documento} className={clasesBoton("secundario")}>Ver documento final</a> : undefined}>
            {datos.autorizadaPor ? `La autorizó ${datos.autorizadaPor}. ` : ""}El documento final se imprime sin marca de agua y el trabajo quedó de solo lectura.
          </Aviso>
        </div>
        {datos.dictamen && (
          <div className="mt-3">
            <h3 className="text-xs font-bold text-gray-700">{datos.pasantia ? "Dictamen final" : "Comentario para el expediente"}</h3>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-800">{datos.dictamen}</p>
          </div>
        )}
      </section>
    );
  }

  async function devolver() {
    setPendiente(true);
    setError(null);
    const r = await devolverPresentacionPublica(datos.propuestaId, observacion);
    setPendiente(false);
    if (!r.success) setError(r.error);
    else {
      setDevolviendo(false);
      setObservacion("");
      router.refresh();
    }
  }

  const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm text-gray-900";
  return (
    <section aria-labelledby="autorizacion" className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="autorizacion" className="text-base font-bold text-gray-900">{titulo}</h2>
        <Etiqueta tono={lista ? "accion" : "espera"}>{lista ? "Lista para autorizar" : "Faltan pasos"}</Etiqueta>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        {datos.pasantia
          ? "En nombre del decanato, revise los elementos del informe final aprobado por el asesor, escriba el dictamen final y autorice la impresión."
          : "Revise la presentación pública y el documento final. Al autorizar, el documento sale sin marca de agua y el proceso queda finalizado."}
      </p>
      <ol className="mt-3 space-y-1 text-sm">
        {estado.pasos.filter((p) => p.paso !== "autorizacion").map((p, i) => (
          <li key={p.paso} className={p.hecho ? "text-gray-600" : "text-gray-900"}>
            <span className="inline-block w-5 font-bold">{p.hecho ? "✓" : `${i + 1}.`}</span>{p.texto}
          </li>
        ))}
      </ol>
      {datos.documento && (
        <p className="mt-2"><a href={datos.documento} className={clasesBoton("enlace")}>Ver el documento final (con marca de agua)</a></p>
      )}

      {lista && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <label className="block text-xs font-bold text-gray-700">
            {datos.pasantia ? "Dictamen final (en nombre del decanato)" : "Comentario para el expediente (opcional)"}
            <textarea rows={3} maxLength={DICTAMEN_MAX} value={dictamen} onChange={(e) => setDictamen(e.target.value)} className={campo}
              placeholder={datos.pasantia ? "Por ejemplo: El informe final cumple con los elementos requeridos; se autoriza su impresión." : ""} />
            {datos.pasantia && <span className="mt-0.5 block text-[11px] font-normal text-gray-500">Al menos {DICTAMEN_MIN_PASANTIA} caracteres. Queda en el expediente.</span>}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={faltaDictamen || pendiente} className={clasesBoton("principal")} onClick={() => setConfirmar(true)}>Autorizar impresión</button>
            {datos.registroEnviado && !devolviendo && (
              <button type="button" className={clasesBoton("secundario")} onClick={() => setDevolviendo(true)}>Devolver la presentación pública</button>
            )}
          </div>
        </div>
      )}

      {devolviendo && (
        <div className="mt-3 space-y-2 rounded-lg border border-border bg-gray-50 p-3">
          <label className="block text-xs font-bold text-gray-700">Qué debe corregir el equipo
            <textarea rows={3} maxLength={DICTAMEN_MAX} value={observacion} onChange={(e) => setObservacion(e.target.value)} className={campo}
              placeholder="Por ejemplo: falta la segunda página de la lista de asistencia." />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pendiente || observacion.trim().length < OBSERVACION_MIN} className={clasesBoton("principal")} onClick={devolver}>
              {pendiente ? "Devolviendo…" : "Devolver con observaciones"}
            </button>
            <button type="button" className={clasesBoton("secundario")} onClick={() => setDevolviendo(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {error && <div className="mt-3"><Aviso tono="urgente" titulo={error} /></div>}

      {confirmar && (
        <DialogoConfirmar
          titulo="¿Autorizar la impresión?"
          subtitulo="Proceso finalizado con éxito"
          textoConfirmar="Sí, autorizar"
          onCerrar={() => setConfirmar(false)}
          onConfirmar={async () => {
            const r = await autorizarImpresion(datos.propuestaId, dictamen);
            if (!r.success) return r.error;
            router.refresh();
            return null;
          }}
        >
          <p>El documento final saldrá sin marca de agua y la propuesta quedará <strong>finalizada</strong>: {datos.individual ? "el egresado y el asesor" : "el equipo y el asesor"} ya no podrán modificar el trabajo.</p>
        </DialogoConfirmar>
      )}
    </section>
  );
}
