"use client";

// CF4 (specs/CIERRE_PROCESO.md): registro de la presentación pública. El líder (o quien trabaja solo) lo llena después
// de presentar y lo envía; el resto del equipo, el asesor y la coordinación lo ven de solo lectura.
// CR4 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-08): se envía al asesor, que lo aprueba (finalización académica: se habilita
// la impresión) o lo devuelve con observaciones. Sistema de diseño §7.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enviarRegistroPublica, guardarRegistroPublica, quitarImagenRegistro, subirImagenesRegistro } from "@/app/actions/presentaciones";
import { autorizarImpresion, devolverPresentacionPublica } from "@/app/actions/autorizacionImpresion";
import { DICTAMEN_MAX, OBSERVACION_MIN } from "@/lib/impresionFinal";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import {
  DESCRIPCION_MAX,
  DESCRIPCION_MIN,
  faltantesRegistro,
  FOTOS_MAX,
  FOTOS_MIN,
  MAX_IMAGENES,
  PUBLICO_MAX,
  type ClaveImagenes,
  type ImagenRegistro,
  type PreguntaRespuesta,
  type RegistroPublica,
} from "@/lib/presentacionPublica";
import { textoCita } from "@/lib/presentaciones";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

type Modo = "lider" | "integrante" | "asesor" | "coordinador";

export default function RegistroPresentacionPublica({ propuestaId, registro, modo, hoy, autorizada = false }: {
  propuestaId: number;
  registro: RegistroPublica;
  modo: Modo;
  hoy: string;
  /** CF5: la impresión ya está autorizada (la presentación quedó en el documento final). */
  autorizada?: boolean;
}) {
  const enviado = !!registro.enviadoEn;
  const editable = modo === "lider" && !enviado;
  const etiqueta = autorizada
    ? <Etiqueta tono="hecho">En el documento final</Etiqueta>
    : enviado
    ? <Etiqueta tono={modo === "asesor" ? "accion" : "espera"}>{modo === "asesor" ? "Revísela y apruébela" : "Enviada al asesor"}</Etiqueta>
    : <Etiqueta tono={modo === "lider" ? "accion" : "espera"}>{modo === "lider" ? "Llénela después de presentar" : "En preparación por el equipo"}</Etiqueta>;

  return (
    <section aria-labelledby="registro-publica" className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="registro-publica" className="text-base font-bold text-gray-900">Presentación pública</h2>
        {etiqueta}
      </div>
      <p className="mt-1 text-xs text-gray-600">
        {editable
          ? "Registre cómo fue la presentación: datos, público, descripción, fotografías, preguntas del público y la lista de asistencia firmada. Todo entra en los anexos del documento final."
          : "Datos, fotografías, preguntas y lista de asistencia de la presentación. Entran en los anexos del documento final."}
      </p>
      {registro.observacion && !enviado && (
        <div className="mt-3"><Aviso tono="atencion" titulo="Observaciones del asesor">{registro.observacion}</Aviso></div>
      )}
      {editable ? <Formulario propuestaId={propuestaId} registro={registro} hoy={hoy} /> : <Lectura registro={registro} modo={modo} />}
      {modo === "asesor" && enviado && !autorizada && <AprobacionAsesor propuestaId={propuestaId} />}
    </section>
  );
}

function useAccion() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  function ejecutar(accion: () => Promise<{ success: boolean; error?: string }>, alTerminar?: () => void) {
    setError(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) setError(r.error ?? "No se pudo guardar.");
      else {
        alTerminar?.();
        router.refresh();
      }
    });
  }
  return { error, pendiente, ejecutar };
}

function Formulario({ propuestaId, registro, hoy }: { propuestaId: number; registro: RegistroPublica; hoy: string }) {
  const [fecha, setFecha] = useState(registro.fecha);
  const [hora, setHora] = useState(registro.hora);
  const [lugar, setLugar] = useState(registro.lugar);
  const [publico, setPublico] = useState(registro.publico);
  const [descripcion, setDescripcion] = useState(registro.descripcion);
  const [preguntas, setPreguntas] = useState<PreguntaRespuesta[]>(registro.preguntas.length ? registro.preguntas : [{ pregunta: "", respuesta: "" }]);
  const [cambios, setCambios] = useState(false);
  const guardado = useAccion();
  const envio = useAccion();

  const cambiar = <T,>(f: (v: T) => void) => (v: T) => { f(v); setCambios(true); };
  const borrador: RegistroPublica = { ...registro, fecha, hora, lugar, publico, descripcion, preguntas: preguntas.filter((p) => p.pregunta.trim() || p.respuesta.trim()) };
  const faltan = faltantesRegistro(borrador, hoy);
  const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm text-gray-900";
  const etiquetaCampo = "text-xs font-bold text-gray-700";

  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-2 sm:grid-cols-[10rem_8rem_1fr]">
        <label className={etiquetaCampo}>Fecha
          <input type="date" max={hoy} value={fecha} onChange={(e) => cambiar(setFecha)(e.target.value)} className={campo} />
        </label>
        <label className={etiquetaCampo}>Hora
          <input type="time" value={hora} onChange={(e) => cambiar(setHora)(e.target.value)} className={campo} />
        </label>
        <label className={etiquetaCampo}>Lugar
          <input type="text" maxLength={200} value={lugar} onChange={(e) => cambiar(setLugar)(e.target.value)} className={campo} />
        </label>
      </div>
      <p className="-mt-3 text-[11px] text-gray-500">Vienen de lo que programó el asesor; corríjalos si la presentación cambió.</p>

      <label className={`block ${etiquetaCampo}`}>Público
        <textarea rows={2} maxLength={PUBLICO_MAX} value={publico} onChange={(e) => cambiar(setPublico)(e.target.value)}
          placeholder="Quiénes asistieron: docentes, estudiantes, personas de la institución beneficiada… y cuántos, aproximadamente." className={campo} />
      </label>

      <label className={`block ${etiquetaCampo}`}>Descripción de la presentación
        <textarea rows={5} maxLength={DESCRIPCION_MAX} value={descripcion} onChange={(e) => cambiar(setDescripcion)(e.target.value)}
          placeholder="Cómo se desarrolló: quiénes presentaron, qué se expuso, cuánto duró y cómo respondió el público." className={campo} />
        <span className={`mt-0.5 block text-right text-[11px] font-normal ${descripcion.trim().length < DESCRIPCION_MIN ? "text-gray-500" : "text-gray-700"}`}>
          {descripcion.trim().length} caracteres (mínimo {DESCRIPCION_MIN})
        </span>
      </label>

      <fieldset className="space-y-2">
        <legend className={etiquetaCampo}>Preguntas y respuestas</legend>
        <p className="text-[11px] text-gray-600">Las preguntas que hizo el público y lo que respondió el equipo.</p>
        {preguntas.map((p, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-border p-2 sm:grid-cols-[2rem_1fr_1fr_auto]">
            <span className="pt-2 text-xs font-bold text-gray-500">{i + 1}.</span>
            <textarea rows={2} aria-label={`Pregunta ${i + 1}`} placeholder="Pregunta" value={p.pregunta}
              onChange={(e) => cambiar(setPreguntas)(preguntas.map((x, k) => (k === i ? { ...x, pregunta: e.target.value } : x)))} className={`${campo} mt-0`} />
            <textarea rows={2} aria-label={`Respuesta ${i + 1}`} placeholder="Respuesta" value={p.respuesta}
              onChange={(e) => cambiar(setPreguntas)(preguntas.map((x, k) => (k === i ? { ...x, respuesta: e.target.value } : x)))} className={`${campo} mt-0`} />
            <button type="button" className={`${clasesBoton("enlace")} self-start pt-2`} disabled={preguntas.length === 1}
              onClick={() => cambiar(setPreguntas)(preguntas.filter((_, k) => k !== i))}>Quitar</button>
          </div>
        ))}
        <button type="button" className={clasesBoton("secundario")} onClick={() => cambiar(setPreguntas)([...preguntas, { pregunta: "", respuesta: "" }])}>Agregar pregunta</button>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <button type="button" disabled={guardado.pendiente || !cambios} className={clasesBoton("secundario")}
          onClick={() => guardado.ejecutar(() => guardarRegistroPublica(propuestaId, { fecha, hora, lugar, publico, descripcion, preguntas }), () => setCambios(false))}>
          {guardado.pendiente ? "Guardando…" : cambios ? "Guardar cambios" : "Cambios guardados"}
        </button>
        {registro.actualizadoEn && !cambios && <span className="text-[11px] text-gray-500">Se guarda como borrador hasta que lo envíe.</span>}
      </div>
      {guardado.error && <Aviso tono="urgente" titulo={guardado.error} />}

      <Imagenes propuestaId={propuestaId} clave="fotos" titulo="Fotografías" ayuda={`Entre ${FOTOS_MIN} y ${FOTOS_MAX} fotografías de la presentación (PNG o JPG, hasta 5 MB cada una).`} imagenes={registro.fotos} editable />
      <Imagenes propuestaId={propuestaId} clave="asistencia" titulo="Lista de asistencia" ayuda="Foto de la lista que firmó el público (hasta 3 páginas)." imagenes={registro.asistencia} editable />

      <div className="space-y-2 border-t border-border pt-4">
        {faltan.length > 0 ? (
          <Aviso tono="espera" titulo="Falta para enviar">
            <ul className="list-disc pl-4">{faltan.map((f) => <li key={f}>{f}</li>)}</ul>
          </Aviso>
        ) : cambios ? (
          <Aviso tono="atencion" titulo="Guarde los cambios antes de enviar" />
        ) : (
          <Aviso tono="accion" titulo="Lista para enviar">Al enviarla ya no se puede editar; el asesor la revisa y, al aprobarla, se habilita la impresión del documento final.</Aviso>
        )}
        <button type="button" disabled={envio.pendiente || faltan.length > 0 || cambios} className={clasesBoton("principal")}
          onClick={() => envio.ejecutar(() => enviarRegistroPublica(propuestaId))}>
          {envio.pendiente ? "Enviando…" : "Enviar al asesor"}
        </button>
        {envio.error && <Aviso tono="urgente" titulo={envio.error} />}
      </div>
    </div>
  );
}

function Imagenes({ propuestaId, clave, titulo, ayuda, imagenes, editable }: {
  propuestaId: number; clave: ClaveImagenes; titulo: string; ayuda: string; imagenes: ImagenRegistro[]; editable: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const { error, pendiente, ejecutar } = useAccion();
  const lleno = imagenes.length >= MAX_IMAGENES[clave];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-gray-700">{titulo} <span className="font-normal text-gray-500">({imagenes.length} de {MAX_IMAGENES[clave]})</span></h3>
        {editable && (
          <>
            <button type="button" disabled={pendiente || lleno} onClick={() => ref.current?.click()} className={clasesBoton("secundario")}>
              {pendiente ? "Subiendo…" : clave === "fotos" ? "Agregar fotografías" : "Subir lista de asistencia"}
            </button>
            <input ref={ref} type="file" accept="image/png,image/jpeg" multiple className="hidden" data-clave={clave}
              onChange={(e) => {
                const archivos = [...(e.target.files ?? [])];
                e.target.value = "";
                if (!archivos.length) return;
                const fd = new FormData();
                archivos.forEach((a) => fd.append("archivos", a));
                ejecutar(() => subirImagenesRegistro(propuestaId, clave, fd));
              }} />
          </>
        )}
      </div>
      {editable && <p className="text-[11px] text-gray-600">{ayuda}</p>}
      {imagenes.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {imagenes.map((img, i) => (
            <li key={i} className="space-y-1">
              <a href={img.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={`${titulo} ${i + 1}`} className="h-24 w-full object-cover" />
              </a>
              {editable && (
                <button type="button" disabled={pendiente} className={clasesBoton("enlace")} onClick={() => ejecutar(() => quitarImagenRegistro(propuestaId, clave, i))}>Quitar</button>
              )}
            </li>
          ))}
        </ul>
      ) : !editable && <p className="text-xs text-gray-500">Sin imágenes.</p>}
      {error && <Aviso tono="urgente" titulo={error} />}
    </div>
  );
}

function Lectura({ registro, modo }: { registro: RegistroPublica; modo: Modo }) {
  const vacio = !registro.publico && !registro.descripcion && registro.fotos.length === 0 && registro.preguntas.length === 0;
  if (!registro.enviadoEn && vacio) {
    return <p className="mt-3 text-xs text-gray-600">{modo === "integrante" ? "El líder del equipo la registra después de presentar." : "El equipo todavía no la registra."}</p>;
  }
  return (
    <div className="mt-4 space-y-4 text-sm text-gray-800">
      {registro.fecha && registro.hora && registro.lugar && <p><span className="font-bold">Fecha, hora y lugar:</span> {textoCita(registro)}.</p>}
      {registro.publico && <p><span className="font-bold">Público:</span> {registro.publico}</p>}
      {registro.descripcion && (
        <div>
          <h3 className="text-xs font-bold text-gray-700">Descripción de la presentación</h3>
          {registro.descripcion.split(/\n+/).map((p, i) => <p key={i} className="mt-1">{p}</p>)}
        </div>
      )}
      {registro.preguntas.length > 0 && (
        <div>
          <h3 className="text-xs font-bold text-gray-700">Preguntas y respuestas</h3>
          <table className="mt-1 w-full border-collapse text-xs">
            <thead><tr className="bg-gray-50 text-left"><th className="border border-border p-1.5">N.º</th><th className="border border-border p-1.5">Pregunta</th><th className="border border-border p-1.5">Respuesta</th></tr></thead>
            <tbody>
              {registro.preguntas.map((p, i) => (
                <tr key={i}><td className="border border-border p-1.5 align-top">{i + 1}</td><td className="border border-border p-1.5 align-top">{p.pregunta}</td><td className="border border-border p-1.5 align-top">{p.respuesta}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Imagenes propuestaId={0} clave="fotos" titulo="Fotografías" ayuda="" imagenes={registro.fotos} editable={false} />
      <Imagenes propuestaId={0} clave="asistencia" titulo="Lista de asistencia" ayuda="" imagenes={registro.asistencia} editable={false} />
    </div>
  );
}

/** CR4 (RF-08, RN-07): el asesor aprueba el registro (finalización académica) o lo devuelve con observaciones. */
function AprobacionAsesor({ propuestaId }: { propuestaId: number }) {
  const router = useRouter();
  const [comentario, setComentario] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [devolviendo, setDevolviendo] = useState(false);
  const [observacion, setObservacion] = useState("");
  const { error, pendiente, ejecutar } = useAccion();
  const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";
  return (
    <div className="mt-4 space-y-3 border-t border-border pt-4">
      <Aviso tono="accion" titulo="Apruebe la presentación pública o devuélvala">
        Al aprobarla, el proceso llega a la finalización académica: el documento final sale sin marca de agua y el trabajo queda de solo lectura.
      </Aviso>
      {!devolviendo ? (
        <>
          <label className="block text-xs font-bold text-gray-700">Comentario (opcional)
            <textarea rows={2} maxLength={DICTAMEN_MAX} value={comentario} onChange={(e) => setComentario(e.target.value)} className={campo} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pendiente} className={clasesBoton("principal")} onClick={() => setConfirmar(true)}>Aprobar la presentación pública</button>
            <button type="button" disabled={pendiente} className={clasesBoton("secundario")} onClick={() => setDevolviendo(true)}>Devolver con observaciones</button>
          </div>
        </>
      ) : (
        <div className="space-y-2 rounded-lg border border-border bg-gray-50 p-3">
          <label className="block text-xs font-bold text-gray-700">Qué debe corregir el equipo
            <textarea rows={3} maxLength={DICTAMEN_MAX} value={observacion} onChange={(e) => setObservacion(e.target.value)} className={campo}
              placeholder="Por ejemplo: falta la segunda página de la lista de asistencia." />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pendiente || observacion.trim().length < OBSERVACION_MIN} className={clasesBoton("principal")}
              onClick={() => ejecutar(() => devolverPresentacionPublica(propuestaId, observacion), () => { setDevolviendo(false); setObservacion(""); })}>
              {pendiente ? "Devolviendo…" : "Devolver al equipo"}
            </button>
            <button type="button" className={clasesBoton("secundario")} onClick={() => setDevolviendo(false)}>Cancelar</button>
          </div>
        </div>
      )}
      {error && <Aviso tono="urgente" titulo={error} />}
      {confirmar && (
        <DialogoConfirmar
          titulo="¿Aprobar la presentación pública?"
          subtitulo="Finalización académica"
          textoConfirmar="Sí, aprobar"
          onCerrar={() => setConfirmar(false)}
          onConfirmar={async () => {
            const r = await autorizarImpresion(propuestaId, comentario);
            if (!r.success) return r.error;
            router.refresh();
            return null;
          }}
        >
          <p>El documento final saldrá sin marca de agua y la propuesta quedará <strong>finalizada</strong>: el equipo y usted ya no podrán modificar el trabajo.</p>
        </DialogoConfirmar>
      )}
    </div>
  );
}
