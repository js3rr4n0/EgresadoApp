"use client";
// Revisión del asesor R3 (specs/fichas/REVISION_ASESOR.md): los productos de un objetivo específico y su conclusión en
// vista de lectura, con el panel común (R1): comentario por producto y sobre frases de la conclusión, casillas propias
// de los productos (de la ficha) y borrador automático. Se aprueba o se devuelve la entrega completa.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DatosEjecucion } from "@/app/actions/ejecucionProyecto";
import { revisarEntregaObjetivo, type ArchivoProductoCompleto } from "@/app/actions/entregasObjetivo";
import { guardarBorradorRevisionFicha, type BorradorRevision } from "@/app/actions/revisionFicha";
import { aplanar, esHojaPlan, productosDe, responsables } from "@/lib/fichas/planTrabajo";
import { avanceObjetivo, cambioProducto, ESTADO_ENTREGA, quienesEntregan, revisarConclusionObjetivo, TIPO_CONCLUSION_OBJETIVO } from "@/lib/fichas/entregasObjetivo";
import { comentariosVacios, contarComentariosRevision, leerComentariosRevision, problemasComentarios, type ComentariosRevision } from "@/lib/revision/comentarios";
import PanelRevision, { type SeccionRevisable } from "./PanelRevision";
import { enlaceActividad } from "@/components/proyecto/EjecucionProyecto";

const CLAVE = "entrega";
const palabras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

function ListaArchivos({ archivos }: { archivos: ArchivoProductoCompleto[] }) {
  if (archivos.length === 0) return <p className="text-xs text-red-700 font-semibold">No adjuntó ningún archivo ni enlace para este producto.</p>;
  return (
    <ul className="grid sm:grid-cols-2 gap-3">
      {archivos.map((a, i) => (
        <li key={a.id} className="border border-slate-200 rounded-lg p-2 text-xs space-y-1">
          <span className="block text-[10px] font-bold text-slate-400 uppercase">Adjunto {i + 1} · {a.tipo}</span>
          {a.tipo === "imagen" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={a.url} alt={a.leyenda} className="w-full max-h-56 object-contain bg-slate-50 rounded" />
          ) : (
            <a href={a.url} target="_blank" rel="noreferrer" className="font-bold text-unicaes hover:underline break-all">
              {a.tipo === "enlace" ? a.url : `Abrir ${a.nombre ?? "documento"}`}
            </a>
          )}
          <p className="text-slate-700">{a.leyenda}</p>
        </li>
      ))}
    </ul>
  );
}

export default function RevisionEntregaObjetivo({ datos, objetivoId, archivos, borrador }: {
  datos: DatosEjecucion;
  objetivoId: string;
  archivos: ArchivoProductoCompleto[];
  borrador: BorradorRevision | null;
}) {
  const router = useRouter();
  const { plan, registros } = datos;
  const propuestaId = plan.propuesta.id;
  const arbol = plan.plan.arbol;
  const objetivo = aplanar(arbol).find((n) => n.id === objetivoId)!;
  const productos = productosDe(objetivo);
  const entrega = datos.entregas.find((e) => e.nodoId === objetivoId)!;
  const avance = avanceObjetivo(objetivo, registros);
  const nombre = (id: number | null | undefined) => plan.equipo.find((i) => i.id === id)?.nombre ?? "";
  const editable = entrega.estado === "enviado";
  const observaciones = datos.revision.observacionesProductos;
  const version = entrega.versionRevisada;
  const ambito = `objetivo:${objetivoId.replace(/[^A-Za-z0-9_-]/g, "")}`;

  // Comentarios: el borrador mientras revisa; si ya revisó, los de la última revisión (solo lectura).
  const [comentarios, setComentarios] = useState<ComentariosRevision>(() =>
    editable
      ? borrador?.comentarios[CLAVE] ?? comentariosVacios()
      : entrega.comentariosRevision ? leerComentariosRevision(entrega.comentariosRevision, { observaciones: observaciones.map((o) => o.id) }) : comentariosVacios()
  );
  const [decision, setDecision] = useState<"aprobar" | "observar" | null>(null);
  const [estadoBorrador, setEstadoBorrador] = useState<"guardado" | "guardando" | "error" | null>(borrador?.actualizadoEn ? "guardado" : null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (!editable) return;
    if (primera.current) { primera.current = false; return; }
    setEstadoBorrador("guardando");
    const t = setTimeout(async () => {
      const r = await guardarBorradorRevisionFicha(propuestaId, ambito, { comentarios: { [CLAVE]: comentarios }, vistas: [] });
      setEstadoBorrador(r.success ? "guardado" : "error");
    }, 1200);
    return () => clearTimeout(t);
  }, [comentarios, editable, propuestaId, ambito]);

  const secciones = useMemo<SeccionRevisable[]>(() => {
    const resp = responsables(arbol);
    const actividades = aplanar(objetivo).filter(esHojaPlan).map((a) => ({
      a, r: registros.filter((x) => x.nodoId === a.id && x.estado !== "borrador").sort((x, y) => y.periodo - x.periodo)[0],
    }));
    const s: SeccionRevisable[] = [
      {
        id: "actividades", titulo: "Actividades del objetivo",
        avisos: [{ texto: `${avance.alCien} de ${avance.actividades} actividades al 100 %.`, nivel: avance.completo ? "ok" : "aviso" }],
        contenido: (
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
            {actividades.map(({ a, r }) => (
              <li key={a.id} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <span className="font-mono text-[11px] text-slate-500 w-20 shrink-0">{a.codigo}</span>
                <span className="flex-1 font-semibold text-slate-800">{a.titulo}{plan.equipo.length > 1 ? <span className="text-slate-400 font-medium"> · {nombre(resp.get(a.id))}</span> : null}</span>
                <span className="text-[11px] text-slate-500 font-semibold">{r ? `${r.avance ?? 0}% · ${r.evidencias.length} evidencia(s)` : "Sin registro"}</span>
                {r && <Link href={enlaceActividad(datos, a.id, r.periodo)} className="text-[11px] font-bold text-unicaes hover:underline">Ver</Link>}
              </li>
            ))}
          </ul>
        ),
      },
    ];
    productos.forEach((p, i) => {
      const suyos = archivos.filter((a) => a.producto === i);
      const cambio = cambioProducto(version, i, entrega.archivos);
      s.push({
        id: `producto_${i}`, titulo: `Producto ${i + 1}: ${p}`,
        avisos: [
          { texto: suyos.length ? `${suyos.length} adjunto(s).` : "Sin adjuntos.", nivel: suyos.length ? "ok" : "aviso" },
          ...(version ? [{ texto: cambio ? "Cambió desde la revisión anterior." : "Sin cambios desde la revisión anterior.", nivel: cambio ? ("aviso" as const) : ("ok" as const) }] : []),
        ],
        contenido: <ListaArchivos archivos={suyos} />,
      });
    });
    const parte = TIPO_CONCLUSION_OBJETIVO.partes[0];
    const min = parte.min ?? 0;
    const max = parte.max ?? 0;
    const n = palabras(entrega.conclusion);
    s.push({
      id: "conclusion", titulo: "Conclusión del objetivo", texto: entrega.conclusion, anterior: version?.conclusion,
      avisos: [
        { texto: `${n} palabras (entre ${min} y ${max}).`, nivel: n < min || (max > 0 && n > max) ? "aviso" : "ok" },
        ...(entrega.conclusion.trim() ? revisarConclusionObjetivo(entrega.conclusion) : []).map((c) => ({ texto: c.mensaje, nivel: c.nivel === "ok" ? ("ok" as const) : ("aviso" as const) })),
      ],
    });
    if (entrega.modificacion?.trim()) {
      s.push({ id: "modificacion", titulo: `Bitácora: ${entrega.modificacionTipo ?? "cambio reportado"}`, texto: entrega.modificacion, anterior: version?.modificacion });
    }
    return s;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, objetivoId, archivos]);

  const decisionFinal = decision ?? (contarComentariosRevision(comentarios) > 0 ? "observar" : "aprobar");
  const info = ESTADO_ENTREGA[entrega.estado] ?? ESTADO_ENTREGA.bloqueada;
  const volver = `/asesor/ejecucion/${propuestaId}`;

  const registrar = async () => {
    setError(null);
    const problemas = problemasComentarios(comentarios);
    if (problemas.length) return setError(problemas[0]);
    if (decisionFinal === "observar" && contarComentariosRevision(comentarios) === 0) return setError("Para devolver la entrega escriba al menos un comentario o marque una casilla.");
    if (!window.confirm(decisionFinal === "aprobar" ? "¿Aprobar los productos y la conclusión del objetivo?" : "¿Devolver la entrega con sus comentarios?")) return;
    setEnviando(true);
    const res = await revisarEntregaObjetivo(propuestaId, objetivoId, decisionFinal, "", {
      comentarios, etiquetas: Object.fromEntries(secciones.map((x) => [x.id, x.titulo])),
    });
    setEnviando(false);
    if (!res.success) return setError(res.error);
    router.push(volver);
  };

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-32">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-unicaes">Revisión de productos del objetivo</p>
          <h1 className="text-xl font-extrabold text-slate-900"><span className="font-mono text-unicaes">{objetivo.codigo}</span> {objetivo.titulo || "Sin título"}</h1>
          <p className="text-xs text-slate-500 font-semibold">
            Entregado por {nombre(entrega.egresadoId) || quienesEntregan(arbol, objetivoId).map(nombre).join(", ") || "el equipo"}
            {entrega.enviadoEn ? ` el ${new Date(entrega.enviadoEn).toLocaleDateString("es-SV")}` : ""}
            {" · "}<span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${info.badge}`}>{info.label}</span>
          </p>
        </div>
        <Link href={volver} className="text-xs font-bold px-3 py-2 rounded-lg bg-unicaes text-white w-fit">Volver a la ejecución</Link>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 text-[11px] font-semibold">
        {editable
          ? version
            ? <p className="text-amber-800">El integrante reenvió la entrega después de su revisión: los cambios se resaltan en la conclusión y se indican en cada producto.</p>
            : <p className="text-slate-500">Revise que cada producto prometido en el plan esté completo y que la conclusión responda al objetivo. Seleccione una frase para comentarla o use «Agregar comentario».</p>
          : <p className="text-slate-500">{entrega.estado === "aprobado" ? "Usted aprobó esta entrega." : "Usted devolvió esta entrega; podrá revisarla de nuevo cuando el integrante la reenvíe."} Se muestran los comentarios de su última revisión.</p>}
      </div>

      <PanelRevision secciones={secciones} observaciones={observaciones} valor={comentarios} onChange={setComentarios} editable={editable} />

      {editable && (
        <div className="fixed bottom-0 inset-x-0 lg:left-[280px] bg-white/95 border-t border-slate-200 px-4 py-3 z-20">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-2" role="radiogroup" aria-label="Decisión sobre la entrega">
                {(["aprobar", "observar"] as const).map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={decisionFinal === d} onClick={() => setDecision(d)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold border ${decisionFinal === d ? (d === "aprobar" ? "bg-emerald-600 text-white border-emerald-600" : "bg-amber-500 text-white border-amber-500") : "bg-white text-slate-700 border-slate-300"}`}>
                    {d === "aprobar" ? "Aprobar productos" : "Devolver con correcciones"}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-400 font-semibold">
                {estadoBorrador === "guardando" ? "Guardando borrador…" : estadoBorrador === "error" ? "No se pudo guardar el borrador." : estadoBorrador === "guardado" ? "Borrador guardado. El integrante no lo ve hasta que registre la revisión." : "Los comentarios se guardan como borrador mientras revisa."}
              </span>
            </div>
            {error && <p className="text-xs font-bold text-red-700">{error}</p>}
            <button type="button" onClick={registrar} disabled={enviando} className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white text-xs font-extrabold disabled:opacity-50">
              {enviando ? "Registrando…" : "Registrar la revisión"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
