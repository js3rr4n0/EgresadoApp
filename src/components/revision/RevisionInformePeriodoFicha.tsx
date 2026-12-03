"use client";
// Revisión del informe de período con fichas (R4f): rúbrica, casillas del informe, preguntas para el decanato y la
// decisión del asesor (aprobar o devolver al equipo).
import { useState } from "react";
import { useRouter } from "next/navigation";
import RubricaInforme, { textoCasillas } from "./RubricaInforme";
import ComentariosAsesorForm from "@/app/asesor/seguimiento/[propuestaId]/informe/[informeId]/ComentariosAsesorForm";
import { revisarInformeGeneral } from "@/app/actions/ejecucionProyecto";
import type { RevisionInformePeriodo } from "@/app/actions/revisionInformeFicha";
import { validarComentariosCompletos } from "@/lib/comentariosAsesor";

export default function RevisionInformePeriodoFicha({ propuestaId, revision }: { propuestaId: number; revision: RevisionInformePeriodo }) {
  const router = useRouter();
  const { periodo, casillas, decanato, puedeRevisar } = revision;
  const [marcadas, setMarcadas] = useState(casillas.marcadas);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const decanatoIncompleto = !!decanato && validarComentariosCompletos(decanato.inicial, revision.modalidad).length > 0;
  const bloqueos = [
    ...(marcadas.length ? ["Hay casillas del informe marcadas: devuélvalo o desmárquelas si ya se corrigió."] : []),
    ...(decanatoIncompleto ? ["Complete y guarde los comentarios para el decanato."] : []),
  ];

  const decidir = async (decision: "aprobar" | "observar") => {
    const texto = decision === "observar" ? [textoCasillas(casillas.opciones, marcadas), comentario.trim()].filter(Boolean).join("\n") : comentario.trim();
    if (decision === "aprobar" && !window.confirm(`¿Aprobar el informe del período ${periodo}?`)) return;
    setEnviando(true);
    setMsg(null);
    const res = await revisarInformeGeneral(propuestaId, periodo, decision, texto);
    setEnviando(false);
    if (!res.success) return setMsg({ ok: false, texto: res.error });
    setMsg({ ok: true, texto: decision === "aprobar" ? "Informe aprobado." : "Observaciones enviadas al equipo." });
    router.refresh();
  };

  return (
    <div className="space-y-3 print:hidden">
      <RubricaInforme titulo={`Rúbrica del informe del período ${periodo}`} rubrica={revision.rubrica} opciones={casillas.opciones}
        marcadasIniciales={casillas.marcadas} editable={puedeRevisar} destino={{ tipo: "periodo", propuestaId, periodo }} onMarcadas={setMarcadas} />

      {decanato && (
        <ComentariosAsesorForm informeId={0} periodoFicha={{ propuestaId, periodo, modalidad: revision.modalidad }} inicial={decanato.inicial} editable={puedeRevisar} notasSemanales={[]} />
      )}

      {puedeRevisar ? (
        <div className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-extrabold text-card-dark">Decisión del asesor</h2>
          <textarea rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} aria-label="Observaciones para el equipo"
            placeholder="Observaciones para el equipo (las casillas marcadas se envían con su indicación)"
            className="w-full bg-white border border-border rounded-lg px-3 py-2 text-xs font-medium focus:ring-1 focus:ring-unicaes outline-none resize-none" />
          {bloqueos.length > 0 && <ul className="text-[11px] text-amber-900 font-semibold list-disc pl-4">{bloqueos.map((b) => <li key={b}>{b}</li>)}</ul>}
          {msg && <p className={`text-xs font-bold ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>{msg.texto}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={enviando || (!comentario.trim() && marcadas.length === 0)} onClick={() => decidir("observar")}
              className="px-5 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 font-extrabold text-xs disabled:opacity-50">
              Solicitar correcciones
            </button>
            <button type="button" disabled={enviando || bloqueos.length > 0} onClick={() => decidir("aprobar")}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs disabled:opacity-50">
              Aprobar informe
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted font-semibold">
          {revision.estado === "aprobado" ? "Informe aprobado." : revision.estado === "observado" ? "Devuelto al equipo con observaciones." : "El equipo todavía no ha enviado el informe."}
          {revision.comentarioAsesor ? ` Observaciones: ${revision.comentarioAsesor}` : ""}
        </p>
      )}
    </div>
  );
}
