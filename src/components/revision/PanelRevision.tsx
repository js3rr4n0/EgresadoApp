"use client";
// Panel de revisión del asesor (R1, specs/fichas/REVISION_ASESOR.md): el elemento se muestra para leer (no el formulario
// del egresado), con comentarios por apartado y sobre frases, casillas de la rúbrica y un comentario general. Lo usan la
// revisión de registros, productos, informes y capítulos de las fichas (R2 a R7).

import { useState, type ReactNode } from "react";
import TextoRevisable from "./TextoRevisable";
import { SECCION_GENERAL, type ComentariosRevision } from "@/lib/revision/comentarios";
import type { ObservacionRubrica } from "@/lib/revision/configRevision";

export interface SeccionRevisable {
  id: string;
  titulo: string;
  /** Texto del apartado: se puede seleccionar una frase para comentarla. */
  texto?: string | null;
  /** Texto de la versión revisada antes (para resaltar los cambios). */
  anterior?: string | null;
  /** Contenido que no es texto (imágenes, tablas, archivos, enlaces, avance…). */
  contenido?: ReactNode;
  /** Verificación automática del apartado (palabras, formato…). */
  avisos?: { texto: string; nivel: "ok" | "aviso" }[];
}

export default function PanelRevision({ secciones, observaciones, valor, onChange, editable, mostrarCambios = true }: {
  secciones: SeccionRevisable[];
  observaciones: ObservacionRubrica[];
  valor: ComentariosRevision;
  onChange: (c: ComentariosRevision) => void;
  editable: boolean;
  mostrarCambios?: boolean;
}) {
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());
  const setSeccion = (id: string, texto: string) => onChange({ ...valor, secciones: { ...valor.secciones, [id]: texto } });
  const numerar = (id: string) => valor.marcas.map((m, i) => ({ ...m, numero: i + 1 })).filter((m) => m.seccion === id);

  return (
    <div className="space-y-4">
      {secciones.map((s) => {
        const marcas = numerar(s.id);
        const abierto = abiertos.has(s.id) || !!valor.secciones[s.id]?.trim();
        return (
          <section key={s.id} className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">{s.titulo}</h3>
              {editable && !abierto && (
                <button type="button" onClick={() => setAbiertos(new Set([...abiertos, s.id]))} className="text-[11px] font-bold text-unicaes hover:underline">
                  Agregar comentario
                </button>
              )}
            </div>
            {s.avisos && s.avisos.length > 0 && (
              <ul className="space-y-0.5">
                {s.avisos.map((a, i) => (
                  <li key={i} className={`text-[11px] font-semibold ${a.nivel === "ok" ? "text-emerald-700" : "text-amber-700"}`}>{a.nivel === "ok" ? "✓" : "!"} {a.texto}</li>
                ))}
              </ul>
            )}
            {s.texto !== undefined && (
              <TextoRevisable texto={s.texto} anterior={s.anterior ?? undefined} mostrarCambios={mostrarCambios} marcas={marcas} editable={editable}
                onComentarSeleccion={(fragmento) => onChange({ ...valor, marcas: [...valor.marcas, { id: `m${Date.now()}`, seccion: s.id, fragmento, texto: "" }] })} />
            )}
            {s.contenido}
            {marcas.length > 0 && (
              <ol className="space-y-1.5 border-t border-slate-100 pt-2">
                {marcas.map((m) => (
                  <li key={m.id} className="text-xs">
                    <div className="flex items-start gap-2">
                      <sup className="text-[9px] font-extrabold text-amber-900 mt-1.5">{m.numero}</sup>
                      <div className="flex-1 space-y-1">
                        <p className="text-[11px] text-slate-500 italic">«{m.fragmento}»</p>
                        <textarea aria-label={`Comentario sobre «${m.fragmento.slice(0, 40)}»`} rows={2} disabled={!editable} value={m.texto}
                          onChange={(e) => onChange({ ...valor, marcas: valor.marcas.map((x) => (x.id === m.id ? { ...x, texto: e.target.value } : x)) })}
                          className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs disabled:bg-slate-50" />
                      </div>
                      {editable && (
                        <button type="button" onClick={() => onChange({ ...valor, marcas: valor.marcas.filter((x) => x.id !== m.id) })}
                          className="text-[11px] font-bold text-slate-400 hover:text-red-700 mt-1">Quitar</button>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {abierto && (
              <textarea aria-label={`Comentario sobre ${s.titulo}`} rows={2} disabled={!editable} value={valor.secciones[s.id] ?? ""}
                onChange={(e) => setSeccion(s.id, e.target.value)} placeholder="Comentario sobre este apartado"
                className="w-full border border-amber-300 bg-amber-50/40 rounded-lg px-2 py-1.5 text-xs disabled:bg-slate-50" />
            )}
          </section>
        );
      })}

      {observaciones.length > 0 && (
        <section className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">Casillas de la rúbrica</h3>
          <p className="text-[11px] text-slate-500">Marque lo que no cumple: el egresado ve la indicación y cuenta para la rúbrica del informe.</p>
          {observaciones.map((o) => {
            const marcada = valor.estandar.includes(o.id);
            return (
              <label key={o.id} className={`flex items-start gap-2 text-xs rounded-lg border px-2.5 py-2 ${marcada ? "border-amber-300 bg-amber-50" : "border-slate-200"}`}>
                <input type="checkbox" disabled={!editable} checked={marcada} className="mt-0.5"
                  onChange={() => onChange({ ...valor, estandar: marcada ? valor.estandar.filter((x) => x !== o.id) : [...valor.estandar, o.id] })} />
                <span>
                  <span className="font-bold text-slate-800">{o.label}</span>
                  {marcada && <span className="block text-slate-600">{o.detalle}</span>}
                </span>
              </label>
            );
          })}
        </section>
      )}

      <section className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white">
        <label htmlFor="comentario-general" className="text-xs font-extrabold uppercase tracking-wide text-slate-800">Comentario general</label>
        <textarea id="comentario-general" rows={3} disabled={!editable} value={valor.secciones[SECCION_GENERAL] ?? ""}
          onChange={(e) => setSeccion(SECCION_GENERAL, e.target.value)}
          className="w-full border border-slate-300 rounded-lg px-2 py-1.5 text-xs disabled:bg-slate-50" />
      </section>
    </div>
  );
}
