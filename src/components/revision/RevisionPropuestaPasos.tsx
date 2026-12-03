"use client";
// R7: revisión de la propuesta con fichas por paso. El asesor lee cada paso, lo comenta (borrador automático) y pide
// ajustes con todos los comentarios; aprobar sigue en la barra inferior de la pestaña.
import { useEffect, useRef, useState } from "react";
import ComentarioPlan from "./ComentarioPlan";
import { guardarComentarioPropuesta, solicitarAjustesPropuestaFicha, type RevisionPropuestaFicha } from "@/app/actions/revisionPropuestaFicha";

export default function RevisionPropuestaPasos({ propuestaId, revision }: { propuestaId: number; revision: RevisionPropuestaFicha }) {
  const { pasos, puedeRevisar } = revision;
  const [borrador, setBorrador] = useState<Record<string, string>>(revision.borrador);
  const [general, setGeneral] = useState(revision.borrador.general ?? "");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (reloj.current) clearTimeout(reloj.current); }, []);

  const cambiarGeneral = (t: string) => {
    setGeneral(t);
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => void guardarComentarioPropuesta(propuestaId, "general", t), 900);
  };
  const comentados = pasos.filter((p) => borrador[p.id]?.trim()).length;
  const cambiados = pasos.filter((p) => p.cambio).length;

  const solicitar = async () => {
    if (!window.confirm(`¿Solicitar ajustes al equipo? ${comentados ? `Se envían ${comentados} comentario(s) por paso` : "Se envía el comentario general"} y la propuesta vuelve a redacción.`)) return;
    setEnviando(true);
    setMsg(null);
    if (reloj.current) clearTimeout(reloj.current);
    const r = await solicitarAjustesPropuestaFicha(propuestaId, general, borrador);
    setEnviando(false);
    if (!r.success) return setMsg({ ok: false, texto: r.error });
    setMsg({ ok: true, texto: r.message });
    window.location.reload();
  };

  return (
    <section className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-4">
      <div>
        <h3 className="text-sm font-extrabold text-card-dark">Revisión por paso</h3>
        <p className="text-xs text-muted mt-0.5">
          {puedeRevisar
            ? "Lea cada paso y comente lo que el equipo debe ajustar: el comentario le aparece en ese paso. Todo se guarda solo hasta que solicite los ajustes o apruebe."
            : "Comentarios de su última revisión, por paso."}
        </p>
        {puedeRevisar && (
          <p className="text-xs font-bold text-card-dark mt-1">
            {comentados ? `${comentados} paso(s) comentado(s).` : "Todavía no hay comentarios por paso."}
            {cambiados > 0 && <span className="ml-2 font-semibold text-blue-800">{cambiados} paso(s) cambiaron desde su revisión anterior.</span>}
          </p>
        )}
      </div>

      <ol className="space-y-3">
        {pasos.map((p, i) => (
          <li key={p.id} className="border border-slate-200 rounded-xl p-3">
            <p className="text-xs font-extrabold text-slate-900">{i + 1}. {p.titulo}</p>
            {p.descripcion && <p className="text-[11px] text-muted">{p.descripcion}</p>}
            {p.texto ? (
              <div className="mt-1.5 max-h-48 overflow-y-auto rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-800 whitespace-pre-wrap">{p.texto}</div>
            ) : (
              <p className="mt-1 text-[11px] italic text-slate-500">Este paso se ve en el PDF de la propuesta.</p>
            )}
            {(puedeRevisar || p.anterior) && (
              <ComentarioPlan destino="propuesta" propuestaId={propuestaId} seccion={p.id} etiqueta={`el paso ${p.titulo}`} editable={puedeRevisar}
                inicial={borrador[p.id]} anterior={p.anterior ?? undefined} cambio={p.cambio}
                onCambio={(s, t) => setBorrador((b) => ({ ...b, [s]: t }))} />
            )}
          </li>
        ))}
      </ol>

      {puedeRevisar ? (
        <div className="space-y-2 border-t border-slate-200 pt-3">
          {revision.generalAnterior && <p className="text-[11px] text-gray-500 whitespace-pre-wrap"><strong>Su comentario general anterior:</strong> {revision.generalAnterior}</p>}
          <textarea value={general} onChange={(e) => cambiarGeneral(e.target.value)} rows={3} maxLength={4000} aria-label="Comentario general para el equipo"
            placeholder="Comentario general para el equipo (opcional si comentó los pasos)"
            className="w-full p-3 rounded-lg border border-gray-300 text-sm" />
          {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</p>}
          <div className="flex justify-end">
            <button type="button" disabled={enviando || (!comentados && general.trim().length < 10)} onClick={solicitar}
              className="px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-extrabold text-xs disabled:opacity-50">
              {enviando ? "Enviando…" : "Solicitar ajustes"}
            </button>
          </div>
        </div>
      ) : revision.generalAnterior ? (
        <p className="text-xs text-slate-600 whitespace-pre-wrap"><strong>Comentario general:</strong> {revision.generalAnterior}</p>
      ) : null}
    </section>
  );
}
