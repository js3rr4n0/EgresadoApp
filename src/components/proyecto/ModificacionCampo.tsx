"use client";

// Bitácora o reporte de modificaciones (notas del 13-nov-2026): campo opcional de una actividad o de un objetivo para
// dejar registrado un cambio frente a lo planificado (tiempo, recursos y costos, alcance u otro acontecimiento).
// CC5 (specs/CAMBIOS_CRONOGRAMA.md §4.6): si el cambio toca el plan, lleva a proponerlo en «Plan de trabajo» y muestra
// el estado de lo que se propuso desde aquí.
import { TIPOS_MODIFICACION } from "@/lib/fichas/bitacora";
import { CAMBIO_SUGERIDO, CLAVE_JUSTIFICACION, type TipoCambioPlan } from "@/lib/fichas/cambiosPlan";
import type { CambioDeBitacora } from "@/app/actions/cambiosPlan";
import Etiqueta from "@/components/ui/Etiqueta";

const tarjeta = "bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3";
const tituloTarjeta = "text-sm font-extrabold text-slate-900 uppercase tracking-wide";

const fechaLarga = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" });

/** CC5: estado de un cambio al plan propuesto desde la bitácora, como lo ve el equipo y el asesor. */
export function EstadoCambioBitacora({ cambio }: { cambio: CambioDeBitacora }) {
  const [tono, etiqueta, frase] =
    cambio.estado === "aprobada" ? (["hecho", "Cambio al plan aprobado", `el ${fechaLarga(cambio.fecha)}`] as const)
      : cambio.estado === "rechazada" ? (["cerrado", "Cambio al plan rechazado", `el ${fechaLarga(cambio.fecha)}`] as const)
        : (["espera", "Cambio al plan por aprobar", `pedido el ${fechaLarga(cambio.fecha)}`] as const);
  return (
    <span className="text-xs text-slate-700 flex flex-wrap items-center gap-x-2 gap-y-1">
      <Etiqueta tono={tono}>{etiqueta}</Etiqueta>
      <span>{cambio.descripcion} <span className="text-slate-500">({frase})</span></span>
    </span>
  );
}

export default function ModificacionCampo({
  idBase,
  tipo,
  texto,
  onTipo,
  onTexto,
  editable,
  de,
  proponer,
  cambios = [],
  sinGuardar = false,
}: {
  idBase: string;
  tipo: string | null;
  texto: string;
  onTipo: (v: string | null) => void;
  onTexto: (v: string) => void;
  editable: boolean;
  /** "la actividad" o "el objetivo". */
  de: string;
  /** CC5: dirección para proponer el cambio en el plan con el tipo sugerido; null si quien mira no puede solicitarlo. */
  proponer?: ((t: TipoCambioPlan) => string) | null;
  /** CC5: todavía no hay registro guardado: la solicitud no quedaría ligada a esta bitácora. */
  sinGuardar?: boolean;
  /** CC5: cambios al plan propuestos desde esta bitácora. */
  cambios?: CambioDeBitacora[];
}) {
  if (!editable && !texto.trim() && cambios.length === 0) return null;
  const sugerido = tipo ? CAMBIO_SUGERIDO[tipo] : undefined;
  const pendiente = cambios.some((c) => c.estado === "pendiente");
  return (
    <div className={tarjeta}>
      <div className="border-b border-slate-100 pb-2">
        <h2 className={tituloTarjeta}>
          ¿Hubo algún cambio o acontecimiento? <span className="normal-case font-semibold text-slate-400">(opcional)</span>
        </h2>
        <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
          Reporte lo que cambió frente a lo planificado en {de}: una reprogramación, un cambio de precio, hacer más o menos de lo previsto o un problema.
          Pasa a la bitácora (reporte de modificaciones), que se anexa a los informes.
        </p>
      </div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Tipo de cambio en ${de}`}>
        {TIPOS_MODIFICACION.map((t) => (
          <button key={t.valor} type="button" role="radio" aria-checked={tipo === t.valor} disabled={!editable} title={t.ayuda}
            onClick={() => onTipo(tipo === t.valor ? null : t.valor)}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-60 ${tipo === t.valor ? "bg-amber-600 text-white border-amber-600" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"}`}>
            {t.etiqueta}
          </button>
        ))}
      </div>
      {tipo && <p className="text-[11px] text-slate-500 font-semibold">{TIPOS_MODIFICACION.find((t) => t.valor === tipo)?.ayuda}</p>}
      <textarea id={`${idBase}-modificacion`} rows={3} value={texto} disabled={!editable} maxLength={3000} onChange={(e) => onTexto(e.target.value)}
        aria-label={`Cambio o acontecimiento en ${de}`}
        placeholder="Ejemplo: se esperaba pintar 2 puertas, pero se pintaron 4 porque…; la actividad se reprogramó para el 20/11 porque…"
        className="w-full bg-white border border-border rounded-lg px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-unicaes outline-none resize-y disabled:bg-slate-100 disabled:text-slate-600" />
      {cambios.length > 0 && (
        <div className="space-y-1.5">
          {cambios.map((c) => <EstadoCambioBitacora key={c.id} cambio={c} />)}
        </div>
      )}
      {proponer && sugerido && !pendiente && (
        <p className="text-xs text-slate-600">
          ¿Este cambio modifica el plan?{" "}
          <a href={proponer(sugerido)} target="_blank" rel="opener"
            onClick={() => { try { localStorage.setItem(CLAVE_JUSTIFICACION, texto.trim()); } catch { /* sin almacenamiento: se escribe a mano */ } }}
            className="font-bold text-identidad hover:underline">
            Proponer el cambio en el plan de trabajo →
          </a>
          <span className="block text-[11px] text-slate-500 mt-0.5">
            {sinGuardar
              ? "Guarde antes el borrador, para que la solicitud quede ligada a esta bitácora. "
              : ""}Se abre en otra pestaña con el formulario listo; esta página sigue aquí. El plan cambia cuando el asesor lo aprueba.
          </span>
        </p>
      )}
    </div>
  );
}
