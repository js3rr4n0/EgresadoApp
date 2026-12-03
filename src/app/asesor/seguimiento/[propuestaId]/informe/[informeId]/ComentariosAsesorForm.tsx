"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { guardarComentariosInforme } from "@/app/actions/comentariosAsesor";
import { guardarComentariosDecanatoPeriodo } from "@/app/actions/revisionInformeFicha";
import { contarPalabras } from "@/lib/reglasRegistroActividad";
import {
  CATEGORIAS_COMENTARIO,
  categoriasComentario,
  COMENTARIO_MIN_PALABRAS,
  EJEMPLO_COMENTARIOS,
  EJEMPLO_COMENTARIOS_FICHAS,
  PROPOSITO_COMENTARIOS,
  validarComentariosCompletos,
  tieneComentarios,
  acumularNotasSemanales,
  type ComentariosDecanato,
  type NotaSemanal,
} from "@/lib/comentariosAsesor";
import AyudaEjemplo from "@/components/AyudaEjemplo";

const areaTexto =
  "w-full bg-white border border-border rounded-lg px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-unicaes outline-none resize-none disabled:bg-slate-50 disabled:text-slate-600";

/** Comentarios del asesor para el decanato: una respuesta por categoría del documento institucional y un comentario general opcional. */
export default function ComentariosAsesorForm({
  informeId,
  inicial,
  editable,
  notasSemanales,
  periodoFicha,
}: {
  /** R4f: informe de período de proyecto o investigación (se guarda en ese informe en lugar del mensual). */
  periodoFicha?: { propuestaId: number; periodo: number; modalidad: string };
  informeId: number;
  inicial: ComentariosDecanato;
  editable: boolean;
  notasSemanales: NotaSemanal[];
}) {
  const router = useRouter();
  // Si aún no hay comentarios guardados, se precargan las notas semanales del período en orden para revisarlas y completarlas.
  const precargado = editable && !tieneComentarios(inicial) && notasSemanales.length > 0;
  const base = precargado ? acumularNotasSemanales(notasSemanales) : inicial;
  const [respuestas, setRespuestas] = useState<Record<string, string>>(() =>
    Object.fromEntries(CATEGORIAS_COMENTARIO.map((c) => [c.id, base.respuestas[c.id] || ""]))
  );
  const [general, setGeneral] = useState(base.general || "");
  const notasOrdenadas = [...notasSemanales].sort((a, b) => a.semana - b.semana);
  const notasDe = (id: string) =>
    notasOrdenadas
      .map((n) => ({ semana: n.semana, texto: id === "general" ? n.general : n.respuestas[id as keyof NotaSemanal["respuestas"]] || "" }))
      .filter((n) => n.texto);
  /** Agrega al texto las notas semanales que todavía no contiene. */
  const insertarNotas = (actual: string, id: string) =>
    [actual.trim(), ...notasDe(id).map((n) => n.texto).filter((t) => !actual.includes(t))].filter(Boolean).join("\n");
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const pendientes = validarComentariosCompletos({ respuestas, general }, periodoFicha?.modalidad);
  // Proyecto e investigación: preguntas sin empresa ni supervisor.
  const categorias = periodoFicha ? categoriasComentario(periodoFicha.modalidad) : CATEGORIAS_COMENTARIO;
  const completos = pendientes.length === 0;

  const guardar = async () => {
    setMensaje(null);
    setGuardando(true);
    const res = periodoFicha
      ? await guardarComentariosDecanatoPeriodo(periodoFicha.propuestaId, periodoFicha.periodo, { respuestas, general })
      : await guardarComentariosInforme(informeId, { respuestas, general });
    setGuardando(false);
    if (res.success) {
      setMensaje({ tipo: "ok", texto: completos ? "Comentarios guardados y completos." : "Borrador de comentarios guardado." });
      router.refresh();
    } else {
      setMensaje({ tipo: "error", texto: res.error || "No se pudieron guardar los comentarios." });
    }
  };

  return (
    <div className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-card-dark">Comentarios del asesor para el decanato</h2>
          <p className="text-[11px] text-muted font-semibold mt-0.5">{PROPOSITO_COMENTARIOS}</p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase border w-fit shrink-0 ${
            completos ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-300"
          }`}
        >
          {completos ? "Completos" : "Pendientes"}
        </span>
      </div>

      <AyudaEjemplo ejemplo={periodoFicha ? EJEMPLO_COMENTARIOS_FICHAS : EJEMPLO_COMENTARIOS} />

      {precargado && (
        <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 text-[11px] text-blue-900 font-semibold">
          Se precargaron sus notas de seguimiento por subperíodo de este período ({notasSemanales.length}), en orden. Revíselas, complételas y
          guarde los comentarios.
        </div>
      )}

      <div className="space-y-4">
        {categorias.map((c, i) => {
          const n = contarPalabras(respuestas[c.id] || "");
          const ok = n >= COMENTARIO_MIN_PALABRAS;
          return (
            <div key={c.id} className="space-y-1">
              <div className="flex items-start justify-between gap-3">
                <label htmlFor={`cat-${c.id}`} className="text-xs font-bold text-slate-800">
                  {i + 1}. {c.pregunta}
                </label>
                <span className={`text-[11px] font-extrabold shrink-0 ${ok ? "text-emerald-600" : "text-amber-600"}`}>
                  {n} palabras{ok ? "" : ` · mínimo ${COMENTARIO_MIN_PALABRAS}`}
                </span>
              </div>
              <textarea
                id={`cat-${c.id}`}
                rows={3}
                value={respuestas[c.id] || ""}
                disabled={!editable}
                onChange={(e) => setRespuestas((prev) => ({ ...prev, [c.id]: e.target.value }))}
                lang="es"
                spellCheck
                className={areaTexto}
              />
              {notasDe(c.id).length > 0 && (
                <details className="text-[11px]">
                  <summary className="cursor-pointer select-none font-bold text-slate-500">
                    Sus notas por subperíodo sobre esta pregunta ({notasDe(c.id).length})
                  </summary>
                  <ul className="mt-1.5 space-y-1 text-slate-600 font-medium">
                    {notasDe(c.id).map((n) => (
                      <li key={n.semana}>
                        <span className="font-bold text-slate-700">Subperíodo {n.semana}:</span> {n.texto}
                      </li>
                    ))}
                  </ul>
                  {editable && (
                    <button
                      type="button"
                      onClick={() => setRespuestas((prev) => ({ ...prev, [c.id]: insertarNotas(prev[c.id] || "", c.id) }))}
                      className="mt-1.5 text-[11px] font-bold text-unicaes hover:underline"
                    >
                      Agregar las notas que faltan al texto
                    </button>
                  )}
                </details>
              )}
            </div>
          );
        })}

        <div className="space-y-1">
          <div className="flex items-start justify-between gap-3">
            <label htmlFor="cat-general" className="text-xs font-bold text-slate-800">
              Comentario general (opcional): información importante adicional que desee comunicar
            </label>
            <span className="text-[11px] font-extrabold shrink-0 text-slate-500">{contarPalabras(general)} palabras</span>
          </div>
          <textarea
            id="cat-general"
            rows={5}
            value={general}
            disabled={!editable}
            onChange={(e) => setGeneral(e.target.value)}
            lang="es"
            spellCheck
            className={areaTexto}
          />
        </div>
      </div>

      {mensaje && (
        <div
          className={`p-3 rounded-lg border text-xs font-bold ${
            mensaje.tipo === "ok" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
          }`}
        >
          {mensaje.texto}
        </div>
      )}

      {editable && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-[11px] text-muted font-semibold">
            {completos
              ? "Los comentarios están completos. Guárdelos antes de aprobar el informe."
              : `Para aprobar el informe, cada pregunta debe tener al menos ${COMENTARIO_MIN_PALABRAS} palabras.`}
          </p>
          <button
            type="button"
            onClick={guardar}
            disabled={guardando}
            className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs disabled:opacity-50 shrink-0"
          >
            {guardando ? "Guardando..." : "Guardar comentarios"}
          </button>
        </div>
      )}
    </div>
  );
}
