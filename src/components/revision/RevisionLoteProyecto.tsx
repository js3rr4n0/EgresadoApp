"use client";
// Revisión del asesor R2 (specs/fichas/REVISION_ASESOR.md): los registros de un lote (lo que un integrante envió en un
// período, según el límite de revisión de la ficha) en vista de lectura, con el panel de revisión común (R1). Cada
// actividad lleva su decisión; la revisión se registra de una vez y mientras tanto se guarda como borrador.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { revisarLoteRegistros, type DatosEjecucion, type RegistroPlan } from "@/app/actions/ejecucionProyecto";
import type { EvidenciaCompleta } from "@/app/actions/evidenciasPlan";
import { guardarBorradorRevisionFicha, type BorradorRevision } from "@/app/actions/revisionFicha";
import { aplanar, type NodoPlan } from "@/lib/fichas/planTrabajo";
import { elementoDe, TEXTOS_ELEMENTO } from "@/lib/fichas/elementosEjecucion";
import { revisarConclusionObjetivo } from "@/lib/fichas/entregasObjetivo";
import { leerMetodologia, textoMetodologia } from "@/lib/fichas/metodologiaPlan";
import { comentariosVacios, contarComentariosRevision, problemasComentarios, type ComentariosRevision } from "@/lib/revision/comentarios";
import { nombreLote, type LoteRevision } from "@/lib/revision/lotesRegistros";
import { NOMBRE_LIMITE } from "@/lib/revision/configRevision";
import PanelRevision, { type SeccionRevisable } from "./PanelRevision";

const fecha = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" }) : "—");
const palabras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

function avisoPalabras(t: string, r: { min: number; max: number }): { texto: string; nivel: "ok" | "aviso" } {
  const n = palabras(t);
  const fuera = (r.min > 0 && n < r.min) || (r.max > 0 && n > r.max);
  const rango = r.min > 0 && r.max > 0 ? `entre ${r.min} y ${r.max}` : r.min > 0 ? `mínimo ${r.min}` : r.max > 0 ? `máximo ${r.max}` : "sin límite";
  return { texto: `${n} palabras (${rango}).`, nivel: fuera ? "aviso" : "ok" };
}

/** Apartados de un registro para revisar, según la ficha (modo actividad o elemento de investigación). */
function seccionesDe(datos: DatosEjecucion, r: RegistroPlan, nodo: NodoPlan, evidencias: EvidenciaCompleta[]): SeccionRevisable[] {
  const { reglas } = datos;
  const elemento = elementoDe(datos.plan.plan.arbol, nodo.id);
  const textos = elemento?.componente ? TEXTOS_ELEMENTO[elemento.componente] : null;
  const metodologia = elemento?.componente === "metodologia" ? leerMetodologia(elemento) : null;
  const ant = r.versionRevisada;
  const p = datos.periodos[r.periodo - 1];
  const s: SeccionRevisable[] = [
    {
      id: "fechas", titulo: "Cuándo se realizó",
      contenido: (
        <p className="text-xs text-slate-700">
          Del <strong>{fecha(r.fechaInicio)}</strong> al <strong>{fecha(r.fechaFin)}</strong>
          <span className="text-slate-400"> · período {r.periodo} planificado del {fecha(p?.desde ?? null)} al {fecha(p?.hasta ?? null)}</span>
        </p>
      ),
    },
  ];
  if (metodologia && metodologia.parrafos.some((x) => x.texto.trim())) {
    s.push({ id: "metodologia_plan", titulo: "Metodología planificada (aprobada en el plan)", contenido: <p className="text-xs text-slate-600 whitespace-pre-wrap">{textoMetodologia(metodologia.parrafos)}</p> });
  }
  s.push({ id: "acciones", titulo: textos?.acciones.titulo ?? "¿Qué se hizo?", texto: r.acciones, anterior: ant?.acciones, avisos: [avisoPalabras(r.acciones, reglas.acciones)] });
  const conclusion = textos?.conclusion && r.resultado.trim() ? revisarConclusionObjetivo(r.resultado) : [];
  s.push({
    id: "resultado", titulo: textos?.resultado.titulo ?? "Resultado obtenido", texto: r.resultado, anterior: ant?.resultado,
    avisos: [avisoPalabras(r.resultado, reglas.resultado), ...conclusion.map((c) => ({ texto: c.mensaje, nivel: c.nivel === "ok" ? ("ok" as const) : ("aviso" as const) }))],
  });
  if (reglas.marcoTeorico !== "no" && (r.marcoTeorico.trim() || reglas.marcoTeorico === "obligatorio")) {
    s.push({ id: "marco", titulo: "Marco teórico", texto: r.marcoTeorico, anterior: ant?.marcoTeorico });
  }
  if (datos.evidencias.max > 0) {
    const n = evidencias.length;
    s.push({
      id: "evidencias", titulo: "Evidencias",
      avisos: [{ texto: `${n} evidencia(s)${datos.evidencias.min > 0 ? `, mínimo ${datos.evidencias.min}` : ""}.`, nivel: n < datos.evidencias.min ? "aviso" : "ok" }],
      contenido: n === 0 ? <p className="text-xs text-slate-400">Sin evidencias.</p> : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {evidencias.map((e, i) => (
            <li key={e.id} className="border border-slate-200 rounded-lg p-2 text-xs space-y-1">
              <span className="block text-[10px] font-bold text-slate-400 uppercase">Evidencia {i + 1} · {e.tipo}</span>
              {e.tipo === "imagen" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.url} alt={e.leyenda} className="w-full max-h-48 object-contain bg-slate-50 rounded" />
              ) : (
                <a href={e.url} target="_blank" rel="noreferrer" className="font-bold text-unicaes hover:underline break-all">{e.tipo === "enlace" ? e.url : `Abrir ${e.nombre ?? "documento"}`}</a>
              )}
              <p className="text-slate-700">{e.leyenda}</p>
            </li>
          ))}
        </ul>
      ),
    });
  }
  if (r.modificacion?.trim()) {
    s.push({ id: "modificacion", titulo: `Bitácora: ${r.modificacionTipo ?? "cambio reportado"}`, texto: r.modificacion, anterior: ant?.modificacion });
  }
  if (reglas.avance) {
    s.push({
      id: "avance", titulo: nodo.nivel === 5 ? "¿Se terminó la subactividad?" : "Avance de la actividad",
      contenido: <p className="text-xs font-bold text-slate-800">{r.avance === null ? "Sin indicar" : nodo.nivel === 5 ? (r.avance === 100 ? "Terminada" : "Sin terminar") : `${r.avance} %`}</p>,
    });
  }
  return s;
}

export default function RevisionLoteProyecto({ datos, lote, lotes, evidencias, borrador, registroInicial }: {
  datos: DatosEjecucion;
  lote: LoteRevision;
  lotes: LoteRevision[];
  evidencias: EvidenciaCompleta[];
  borrador: BorradorRevision | null;
  registroInicial?: number;
}) {
  const router = useRouter();
  const propuestaId = datos.plan.propuesta.id;
  const nodos = useMemo(() => new Map(aplanar(datos.plan.plan.arbol).map((n) => [n.id, n])), [datos]);
  const registros = lote.registros.map((id) => datos.registros.find((r) => r.id === id)!).filter(Boolean);
  const integrante = datos.plan.equipo.find((i) => i.id === lote.egresadoId);
  const [actual, setActual] = useState<number>(registros.some((r) => r.id === registroInicial) ? registroInicial! : registros[0]?.id);
  const [comentarios, setComentarios] = useState<Record<string, ComentariosRevision>>(() => borrador?.comentarios ?? {});
  const [decisiones, setDecisiones] = useState<Record<string, "aprobar" | "observar">>({});
  const [vistas, setVistas] = useState<Set<string>>(() => new Set([...(borrador?.vistas ?? []), String(actual)]));
  const [estadoBorrador, setEstadoBorrador] = useState<"guardado" | "guardando" | "error" | null>(borrador?.actualizadoEn ? "guardado" : null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primera = useRef(true);

  // Borrador: se guarda solo, un momento después de cada cambio.
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    setEstadoBorrador("guardando");
    const t = setTimeout(async () => {
      const r = await guardarBorradorRevisionFicha(propuestaId, lote.clave, { comentarios, vistas: [...vistas] });
      setEstadoBorrador(r.success ? "guardado" : "error");
    }, 1200);
    return () => clearTimeout(t);
  }, [comentarios, vistas, propuestaId, lote.clave]);

  const de = (id: number) => comentarios[String(id)] ?? comentariosVacios();
  const decisionDe = (id: number) => decisiones[String(id)] ?? (contarComentariosRevision(de(id)) > 0 ? "observar" : "aprobar");
  const reg = registros.find((r) => r.id === actual) ?? registros[0];
  const nodo = reg ? nodos.get(reg.nodoId)! : null;
  const secciones = reg && nodo ? seccionesDe(datos, reg, nodo, evidencias.filter((e) => e.registroId === reg.id)) : [];
  const sinVer = registros.filter((r) => !vistas.has(String(r.id)));
  const iActual = registros.findIndex((r) => r.id === reg?.id);
  const abrir = (id: number) => { setActual(id); setVistas((v) => new Set([...v, String(id)])); window.scrollTo({ top: 0 }); };

  const registrar = async () => {
    setError(null);
    if (sinVer.length) return setError(`Abra todas las actividades antes de registrar la revisión (faltan ${sinVer.map((r) => nodos.get(r.nodoId)?.codigo).join(", ")}).`);
    const problemas = registros.flatMap((r) => problemasComentarios(de(r.id)).map((p) => `${nodos.get(r.nodoId)?.codigo}: ${p}`));
    if (problemas.length) return setError(problemas[0]);
    const devueltos = registros.filter((r) => decisionDe(r.id) === "observar");
    const sinComentario = devueltos.filter((r) => contarComentariosRevision(de(r.id)) === 0);
    if (sinComentario.length) return setError(`Para devolver ${sinComentario.map((r) => nodos.get(r.nodoId)?.codigo).join(", ")} escriba al menos un comentario.`);
    if (!window.confirm(`Se aprobarán ${registros.length - devueltos.length} y se devolverán ${devueltos.length} actividad(es). ¿Registrar la revisión?`)) return;
    setEnviando(true);
    const res = await revisarLoteRegistros(propuestaId, lote.clave, registros.map((r) => ({
      registroId: r.id, decision: decisionDe(r.id), comentarios: de(r.id),
      etiquetas: Object.fromEntries(seccionesDe(datos, r, nodos.get(r.nodoId)!, []).map((s) => [s.id, s.titulo])),
    })));
    setEnviando(false);
    if (!res.success) return setError(res.error);
    router.push(`/asesor/ejecucion/${propuestaId}`);
  };

  const iLote = lotes.findIndex((l) => l.clave === lote.clave);
  const nombreDe = (l: LoteRevision) => `${datos.plan.equipo.find((i) => i.id === l.egresadoId)?.nombre ?? "Integrante"} · ${nombreLote(l)}`;

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-32">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-unicaes">Revisión de actividades · {NOMBRE_LIMITE[datos.revision.limite]}</p>
          <h1 className="text-xl font-extrabold text-slate-900">{nombreLote(lote)}</h1>
          <p className="text-xs text-slate-500 font-semibold">{integrante?.nombre ?? "Integrante"} — {registros.length} actividad(es) por revisar</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {iLote > 0 && <Link href={`?lote=${lotes[iLote - 1].clave}`} className="text-xs font-bold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50" title={nombreDe(lotes[iLote - 1])}>Lote anterior</Link>}
          {iLote < lotes.length - 1 && <Link href={`?lote=${lotes[iLote + 1].clave}`} className="text-xs font-bold px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50" title={nombreDe(lotes[iLote + 1])}>Lote siguiente</Link>}
          <Link href={`/asesor/ejecucion/${propuestaId}`} className="text-xs font-bold px-3 py-2 rounded-lg bg-unicaes text-white">Volver a la ejecución</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        <aside className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2 lg:sticky lg:top-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wide text-slate-800">Actividades del lote</h2>
            <span className="text-[10px] font-bold text-slate-500">Vistas {registros.length - sinVer.length} de {registros.length}</span>
          </div>
          <ul className="space-y-1">
            {registros.map((r) => {
              const n = nodos.get(r.nodoId);
              const c = contarComentariosRevision(de(r.id));
              const d = decisionDe(r.id);
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => abrir(r.id)}
                    className={`w-full text-left rounded-lg border px-2.5 py-2 text-xs ${r.id === reg?.id ? "border-unicaes bg-red-50/40" : "border-slate-200 hover:bg-slate-50"}`}>
                    <span className="font-mono font-bold text-unicaes">{n?.codigo}</span>{" "}
                    {r.versionRevisada && <span className="text-[9px] font-bold uppercase text-amber-700">Reenviada</span>}
                    <span className="block text-slate-800 font-semibold truncate">{n?.titulo}</span>
                    <span className="block text-[10px] font-bold mt-0.5">
                      <span className={d === "aprobar" ? "text-emerald-700" : "text-amber-700"}>{d === "aprobar" ? "Aprobar" : "Devolver"}</span>
                      {c > 0 && <span className="text-slate-500"> · {c} coment.</span>}
                      {!vistas.has(String(r.id)) && <span className="text-slate-400"> · sin abrir</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {reg && nodo && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <p className="text-[11px] text-slate-400 font-semibold">Actividad {iActual + 1} de {registros.length} · enviada {reg.enviadoEn ? new Date(reg.enviadoEn).toLocaleDateString("es-SV") : ""}</p>
              <h2 className="text-lg font-extrabold text-slate-900"><span className="font-mono text-unicaes">{nodo.codigo}</span> {nodo.titulo}</h2>
              {reg.versionRevisada
                ? <p className="text-[11px] text-amber-800 font-semibold">El integrante la reenvió después de su revisión: los cambios se resaltan en cada apartado.</p>
                : <p className="text-[11px] text-slate-500 font-semibold">Seleccione una frase para comentarla o use «Agregar comentario» en un apartado.</p>}
            </div>
            <PanelRevision secciones={secciones} observaciones={datos.revision.observaciones} valor={de(reg.id)} editable
              onChange={(c) => setComentarios((x) => ({ ...x, [String(reg.id)]: c }))} />
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2" role="radiogroup" aria-label={`Decisión sobre ${nodo.codigo}`}>
                {(["aprobar", "observar"] as const).map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={decisionDe(reg.id) === d} onClick={() => setDecisiones((x) => ({ ...x, [String(reg.id)]: d }))}
                    className={`px-4 py-2 rounded-lg text-xs font-bold border ${decisionDe(reg.id) === d ? (d === "aprobar" ? "bg-emerald-600 text-white border-emerald-600" : "bg-amber-500 text-white border-amber-500") : "bg-white text-slate-700 border-slate-300"}`}>
                    {d === "aprobar" ? "Aprobar" : "Devolver con correcciones"}
                  </button>
                ))}
              </div>
              {iActual < registros.length - 1 && (
                <button type="button" onClick={() => abrir(registros[iActual + 1].id)} className="text-xs font-bold text-unicaes hover:underline">
                  Siguiente actividad ({nodos.get(registros[iActual + 1].nodoId)?.codigo}) →
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="fixed bottom-0 inset-x-0 lg:left-[280px] bg-white/95 border-t border-slate-200 px-4 py-3 z-20">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 font-semibold">
            {registros.filter((r) => decisionDe(r.id) === "aprobar").length} por aprobar · {registros.filter((r) => decisionDe(r.id) === "observar").length} por devolver
            {sinVer.length > 0 && ` · sin abrir: ${sinVer.map((r) => nodos.get(r.nodoId)?.codigo).join(", ")}`}
            <span className="block text-slate-400">
              {estadoBorrador === "guardando" ? "Guardando borrador…" : estadoBorrador === "error" ? "No se pudo guardar el borrador." : estadoBorrador === "guardado" ? "Borrador guardado. El integrante no lo ve hasta que registre la revisión." : "Los comentarios se guardan como borrador mientras revisa."}
            </span>
          </p>
          {error && <p className="text-xs font-bold text-red-700">{error}</p>}
          <button type="button" onClick={registrar} disabled={enviando} className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white text-xs font-extrabold disabled:opacity-50">
            {enviando ? "Registrando…" : "Registrar la revisión del lote"}
          </button>
        </div>
      </div>
    </div>
  );
}
