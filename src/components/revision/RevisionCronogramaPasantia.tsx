"use client";
// Revisión del cronograma de pasantía (notas del 3-dic-2026, llevadas a pasantía el 4-dic): tabla por mes con más
// espacio, los meses en otro color y la corrección por actividad: el asesor hace clic en el código, la fila queda marcada
// y debajo escribe la corrección (se guarda sola). Al final, la decisión lista lo que se enviará al egresado.
import { useEffect, useRef, useState } from "react";
import ComentarioPlan from "./ComentarioPlan";
import { guardarComentarioCronograma, solicitarAjustesCronograma, type RevisionCronograma } from "@/app/actions/revisionCronograma";
import { codigoActividad, seccionActividad } from "@/lib/revision/revisionCronograma";

interface Actividad {
  id: number;
  periodo: number;
  semana: number;
  numero: number;
  titulo?: string | null;
  descripcion?: string | null;
  tituloAnterior?: string | null;
  descripcionAnterior?: string | null;
  esNueva?: boolean | null;
  esModificada?: boolean | null;
}

const nombreMes = (base: string | null, periodo: number) => {
  const d = base ? new Date(base) : new Date();
  const ok = !isNaN(d.getTime()) ? d : new Date();
  const t = new Date(ok.getFullYear(), ok.getMonth() + (periodo - 1), 1);
  const m = t.toLocaleDateString("es-SV", { month: "long" });
  return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${t.getFullYear()}`;
};

export default function RevisionCronogramaPasantia({ propuestaId, actividades, revision, fechaBase }: {
  propuestaId: number;
  actividades: Actividad[];
  revision: RevisionCronograma | null;
  fechaBase: string | null;
}) {
  const puedeRevisar = !!revision?.puedeRevisar;
  const anteriores = revision?.anteriores ?? {};
  const cambiadas = new Set(revision?.cambiadas ?? []);
  const [comentarios, setComentarios] = useState<Record<string, string>>(revision?.borrador ?? {});
  const [seleccion, setSeleccion] = useState<string[]>(Object.keys(revision?.borrador ?? {}));
  const [general, setGeneral] = useState(revision?.general ?? "");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); }, []);

  const ordenadas = [...actividades].sort((a, b) => a.periodo - b.periodo || a.semana - b.semana || a.numero - b.numero);
  const periodos = [...new Set(ordenadas.map((a) => a.periodo))];
  const porCodigo = new Map(ordenadas.map((a) => [codigoActividad(a), a]));
  const seleccionadas = ordenadas.map(codigoActividad).filter((c) => seleccion.includes(c));
  const sinTexto = seleccionadas.filter((c) => !comentarios[c]?.trim());
  const conTexto = seleccionadas.length - sinTexto.length;

  const alternar = (codigo: string) => {
    if (!seleccion.includes(codigo)) return setSeleccion((s) => [...s, codigo]);
    if (comentarios[codigo]?.trim() && !window.confirm(`¿Quitar la corrección de la actividad ${codigo}? Se borra lo que escribió.`)) return;
    setSeleccion((s) => s.filter((x) => x !== codigo));
    setComentarios((c) => { const n = { ...c }; delete n[codigo]; return n; });
    // Después de que la caja guarde lo pendiente al desmontarse.
    setTimeout(() => void guardarComentarioCronograma(propuestaId, seccionActividad(codigo), ""), 0);
  };

  const cambiarGeneral = (t: string) => {
    setGeneral(t);
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => void guardarComentarioCronograma(propuestaId, "general", t), 900);
  };

  const solicitar = async () => {
    const que = conTexto ? `${conTexto} corrección(es) por actividad` : "el comentario general";
    if (!window.confirm(`¿Solicitar ajustes al egresado? Se envía ${que} y la propuesta vuelve a redacción.`)) return;
    setEnviando(true);
    setMsg(null);
    if (reloj.current) clearTimeout(reloj.current);
    const porActividad = Object.fromEntries(seleccionadas.map((c) => [c, comentarios[c] ?? ""]));
    const r = await solicitarAjustesCronograma(propuestaId, general, porActividad);
    setEnviando(false);
    if (!r.success) return setMsg({ ok: false, texto: r.error });
    setMsg({ ok: true, texto: r.message });
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      {puedeRevisar && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
          Para pedir una corrección, haz clic en el <strong>código</strong> de la actividad: la fila queda marcada y debajo escribes la observación.
          Todo se guarda solo hasta que solicites los ajustes o apruebes.
          {cambiadas.size > 0 && <span className="block mt-1 text-blue-800">{cambiadas.size} actividad(es) cambiaron desde tu revisión anterior (marcadas en azul).</span>}
        </p>
      )}

      {periodos.map((periodo) => {
        const delMes = ordenadas.filter((a) => a.periodo === periodo);
        const marcadas = delMes.filter((a) => seleccion.includes(codigoActividad(a))).length;
        return (
          <section key={periodo} className="rounded-2xl border border-sky-200 overflow-hidden shadow-sm">
            <header className="flex flex-wrap items-center justify-between gap-2 bg-sky-100 border-l-4 border-l-sky-600 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-sky-700 px-2.5 py-1 text-sm font-extrabold text-white">Mes {periodo}</span>
                <div>
                  <p className="text-base font-extrabold text-sky-950">{nombreMes(fechaBase, periodo)}</p>
                  <p className="text-xs font-semibold text-sky-800">{delMes.length} actividades programadas</p>
                </div>
              </div>
              {marcadas > 0 && <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-extrabold text-white">{marcadas} con corrección</span>}
            </header>
            <div className="overflow-x-auto bg-white">
              <table className="w-full min-w-[40rem] text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 w-28">Código</th>
                    <th className="px-4 py-2.5 w-24">Semana</th>
                    <th className="px-4 py-2.5">Actividad</th>
                  </tr>
                </thead>
                <tbody>
                  {delMes.map((a) => {
                    const codigo = codigoActividad(a);
                    const marcada = seleccion.includes(codigo);
                    const anterior = anteriores[codigo];
                    const cambio = cambiadas.has(codigo);
                    const modificada = !a.esNueva && ((a.descripcionAnterior && a.descripcionAnterior !== a.descripcion) || a.esModificada);
                    return [
                      <tr key={codigo} id={`cronograma-${codigo}`}
                        className={`border-t border-slate-200 align-top ${marcada ? "bg-amber-100 border-l-4 border-l-amber-500" : cambio ? "bg-blue-50/70" : ""}`}>
                        <td className="px-4 py-3">
                          {puedeRevisar ? (
                            <button type="button" onClick={() => alternar(codigo)} aria-pressed={marcada}
                              title={marcada ? "Quitar la corrección de esta actividad" : "Pedir corrección a esta actividad"}
                              className={`rounded-md px-2.5 py-1 font-mono text-sm font-extrabold border transition-colors ${marcada ? "bg-amber-500 text-white border-amber-600" : "bg-white text-slate-800 border-slate-300 hover:border-amber-500 hover:bg-amber-50"}`}>
                              {codigo}
                            </button>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-sm font-extrabold text-slate-700">{codigo}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-sky-900 whitespace-nowrap">Semana {a.semana}</td>
                        <td className="px-4 py-3 space-y-1">
                          {a.tituloAnterior && a.tituloAnterior !== a.titulo && <p className="text-xs text-rose-700 line-through">{a.tituloAnterior}</p>}
                          {a.titulo && <p className="font-extrabold text-slate-900">{a.titulo}</p>}
                          {a.descripcionAnterior && a.descripcionAnterior !== a.descripcion && <p className="text-xs text-rose-700 line-through">{a.descripcionAnterior}</p>}
                          <p className="text-slate-700 leading-relaxed">{a.descripcion}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {a.esNueva && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">Nueva</span>}
                            {modificada && <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-900">Corregida</span>}
                            {cambio && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-extrabold uppercase text-blue-800">Cambió desde tu revisión</span>}
                          </div>
                          {!marcada && anterior && (
                            <p className="text-xs text-gray-500 whitespace-pre-wrap"><strong>{puedeRevisar ? "Tu corrección anterior" : "Corrección solicitada"}:</strong> {anterior}</p>
                          )}
                        </td>
                      </tr>,
                      marcada ? (
                        <tr key={`${codigo}-c`} className="bg-amber-50 border-l-4 border-l-amber-500">
                          <td colSpan={3} className="px-4 pb-3 pt-1">
                            <p className="text-xs font-extrabold text-amber-900">Corrección solicitada para la actividad {codigo}</p>
                            <ComentarioPlan destino="cronograma" para="el egresado" propuestaId={propuestaId} seccion={seccionActividad(codigo)} etiqueta={`la actividad ${codigo}`}
                              editable abierto inicial={comentarios[codigo]} anterior={anterior} cambio={false}
                              onCambio={(_, t) => setComentarios((c) => ({ ...c, [codigo]: t }))} />
                          </td>
                        </tr>
                      ) : null,
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {puedeRevisar && (
        <section id="decision-cronograma" className="scroll-mt-24 rounded-2xl border border-amber-300 bg-white p-5 shadow-sm space-y-3">
          <h3 className="text-base font-extrabold text-slate-900">Solicitar ajustes al egresado</h3>
          {seleccionadas.length > 0 ? (
            <ul className="space-y-1.5">
              {seleccionadas.map((c) => {
                const a = porCodigo.get(c);
                return (
                  <li key={c} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm">
                    <a href={`#cronograma-${c}`} className="font-mono font-extrabold text-amber-900 hover:underline">{c}</a>
                    <span className="font-semibold text-slate-800"> {a?.titulo || a?.descripcion}</span>
                    {comentarios[c]?.trim()
                      ? <p className="text-xs text-slate-700 whitespace-pre-wrap mt-0.5">{comentarios[c]}</p>
                      : <p className="text-xs font-bold text-red-700 mt-0.5">Sin corrección escrita: no se enviará.</p>}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No has marcado actividades. Puedes enviar solo un comentario general.</p>
          )}
          {revision?.generalAnterior && <p className="text-xs text-gray-500 whitespace-pre-wrap"><strong>Tu comentario general anterior:</strong> {revision.generalAnterior}</p>}
          <textarea value={general} onChange={(e) => cambiarGeneral(e.target.value)} rows={3} maxLength={4000} aria-label="Comentario general para el egresado"
            placeholder="Comentario general para el egresado (opcional si corregiste actividades)"
            className="w-full rounded-lg border border-gray-300 p-3 text-sm" />
          {msg && <p className={`text-sm font-bold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</p>}
          <div className="flex justify-end">
            <button type="button" onClick={solicitar} disabled={enviando || (!conTexto && general.trim().length < 10)}
              className="rounded-xl border border-amber-400 bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-amber-600 disabled:opacity-50">
              {enviando ? "Enviando…" : "Solicitar ajustes"}
            </button>
          </div>
        </section>
      )}

      {puedeRevisar && seleccionadas.length > 0 && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-4 rounded-2xl border-2 border-amber-500 bg-amber-950 px-5 py-3 text-white shadow-2xl">
          <span className="text-sm font-extrabold">{seleccionadas.length} actividad(es) con corrección</span>
          <a href="#decision-cronograma" className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-amber-950 hover:bg-amber-400">Ir a la decisión ↓</a>
        </div>
      )}
    </div>
  );
}
