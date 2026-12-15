"use client";

// Registro de una actividad del plan en la ejecución del proyecto (entrega P4), con el mismo diseño que el registro
// de actividad de pasantía: tarjetas por apartado, cuadro de redacción con conteo de palabras y acciones al final.
// El responsable de la actividad la redacta y la envía; el asesor la revisa (aprueba o solicita correcciones).
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { guardarRegistroPlan, type DatosEjecucion } from "@/app/actions/ejecucionProyecto";
import { actividadesDelPeriodo, aplanar, arrastradasAlPeriodo, faltaParaAvance, periodosPlanificados, responsables, validarRegistroProyecto } from "@/lib/fichas/planTrabajo";
import TextoRedaccion from "@/app/egresado/reportes/actividad/[actividadId]/TextoRedaccion";
import { rutaEnPlan, enlaceActividad, ESTADO_ACTIVIDAD } from "./EjecucionProyecto";
import EvidenciasActividad from "./EvidenciasActividad";
import ModificacionCampo from "./ModificacionCampo";
import type { CambioDeBitacora } from "@/app/actions/cambiosPlan";
import { enlaceProponerCambio } from "@/lib/fichas/cambiosPlan";
import { esCronogramaInvestigacion } from "@/lib/fichas/tipos";
import DeclaracionAutoria from "@/app/egresado/reportes/DeclaracionAutoria";
import type { EvidenciaCompleta } from "@/app/actions/evidenciasPlan";
import { textosModalidad } from "@/lib/fichas/textosModalidad";
import { elementoDe, TEXTOS_ELEMENTO } from "@/lib/fichas/elementosEjecucion";
import { leerMetodologia, textoMetodologia } from "@/lib/fichas/metodologiaPlan";
import { revisarConclusionObjetivo } from "@/lib/fichas/entregasObjetivo";
import { problemaTopeAvance, referenciaRegistro, usaReferenciaAvance, type ReferenciaAvance } from "@/lib/fichas/avanceReferencia";

const ESTADO_BANNER: Record<string, { className: string; title: string }> = {
  enviado: { className: "bg-blue-50 border-blue-200 text-blue-900", title: "Esta actividad fue enviada y está en revisión por su asesor designado." },
  aprobado: { className: "bg-emerald-50 border-emerald-200 text-emerald-900", title: "Esta actividad fue revisada y aprobada por su asesor designado." },
};

const tarjeta = "bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3";
const tituloTarjeta = "text-sm font-extrabold text-slate-900 uppercase tracking-wide";
const fechaLarga = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" }) : "—");

/** Rango de palabras para TextoRedaccion: solo si la ficha fija mínimo y máximo (0 = sin métrica). */
const rango = (r: { min: number; max: number }) => (r.min > 0 && r.max > 0 ? { minimo: r.min, maximo: r.max } : {});
const textoRango = (r: { min: number; max: number }) =>
  r.min > 0 && r.max > 0 ? `entre ${r.min} y ${r.max} palabras` : r.min > 0 ? `al menos ${r.min} palabras` : r.max > 0 ? `hasta ${r.max} palabras` : "sin límite de palabras";

export default function RegistroActividadProyecto({
  datos,
  nodoId,
  periodo,
  evidencias,
  cambiosBitacora = [],
}: {
  datos: DatosEjecucion;
  nodoId: string;
  periodo: number;
  evidencias: EvidenciaCompleta[];
  /** CC5: cambios al plan propuestos desde la bitácora de este registro. */
  cambiosBitacora?: CambioDeBitacora[];
}) {
  const router = useRouter();
  const { plan, reglas, periodos, registros, periodoActual } = datos;
  const arbol = plan.plan.arbol;
  const esAsesor = plan.rol === "asesor";
  const nodo = aplanar(arbol).find((n) => n.id === nodoId)!;
  const resp = responsables(arbol);
  const responsable = plan.equipo.find((i) => i.id === resp.get(nodoId));
  const registro = registros.find((r) => r.nodoId === nodoId && r.periodo === periodo);
  const estado = registro?.estado ?? "pendiente";
  const propia = resp.get(nodoId) === plan.miId;
  const editable = !datos.soloLectura && !esAsesor && propia && (estado === "pendiente" || estado === "borrador" || estado === "observado");
  const p = periodos[periodo - 1];
  // CC5: el responsable del nodo (o el líder) puede proponer desde aquí el cambio al plan que reporta la bitácora.
  const puedeProponer = !datos.soloLectura && !esAsesor && (propia || plan.rol === "lider");

  // Posición dentro de las actividades del período a cargo del mismo responsable (como "Actividad n de m").
  const conArrastre = reglas.avance && periodo <= periodoActual ? registros : null;
  const vieneDe = conArrastre ? arrastradasAlPeriodo(arbol, periodo, plan.columnas, conArrastre).get(nodoId) : undefined;
  const delPeriodo = actividadesDelPeriodo(arbol, periodo, plan.columnas, conArrastre).filter((a) => resp.get(a.id) === resp.get(nodoId));
  const posicion = delPeriodo.findIndex((a) => a.id === nodoId);
  // Adelantada (notas del 13-nov-2026): planificada solo en períodos posteriores y registrada en este.
  const planes = periodosPlanificados(nodo, plan.columnas);
  const esAdelantada = planes.length > 0 && planes[0] > periodo;
  const siguiente = delPeriodo[posicion + 1] ?? null;
  const cols = plan.columnas.map((c, i) => (c.periodo === periodo ? i : -1)).filter((i) => i >= 0);
  const montoPeriodo = cols.reduce((s, i) => s + (nodo.montos[i] ?? 0), 0);

  const [avance, setAvance] = useState<string>(registro?.avance != null ? String(registro.avance) : "");
  const [acciones, setAcciones] = useState(registro?.acciones ?? "");
  const [resultado, setResultado] = useState(registro?.resultado ?? "");
  const [marco, setMarco] = useState(registro?.marcoTeorico ?? "");
  const [fechaInicio, setFechaInicio] = useState(registro?.fechaInicio ?? "");
  const [fechaFin, setFechaFin] = useState(registro?.fechaFin ?? "");
  const [modTipo, setModTipo] = useState<string | null>(registro?.modificacionTipo ?? null);
  const [modTexto, setModTexto] = useState(registro?.modificacion ?? "");
  const [saving, setSaving] = useState<"borrador" | "siguiente" | "enviar" | "revisar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problemas, setProblemas] = useState<string[]>([]);
  const [okMsg, setOkMsg] = useState<string | null>(null);
  const [declaracion, setDeclaracion] = useState<"si" | "no" | null>(null);

  const limiteEvidencias = datos.evidencias;
  // El avance se indica al final (notas del 13-nov-2026): primero las fechas, lo que se hizo, el resultado y las evidencias.
  const faltaAvance = faltaParaAvance({ acciones, resultado, fechaInicio, fechaFin }, { adjuntas: evidencias.length, ...limiteEvidencias });
  const valores = { avance: avance === "" || faltaAvance.length > 0 ? null : Number(avance), acciones, resultado, marcoTeorico: marco, fechaInicio: fechaInicio || null, fechaFin: fechaFin || null, modificacionTipo: modTipo, modificacion: modTexto };
  const hoy = new Date().toLocaleDateString("en-CA");
  const t = textosModalidad(plan.propuesta.tipo);
  // Documento que el egresado comprometió en el plan como prueba de la actividad (investigación, I3). Una
  // subactividad usa el de su actividad.
  const actividadDelNodo = nodo.nivel === 5 ? aplanar(plan.plan.arbol).find((x) => x.hijos.some((h) => h.id === nodo.id)) : nodo;
  const documentoEsperado = actividadDelNodo?.documento?.trim() || null;
  // Cronograma de investigación (E3): el registro se adapta al elemento del proceso (metodología, desarrollo…).
  const elemento = elementoDe(arbol, nodoId);
  const textos = elemento?.componente ? TEXTOS_ELEMENTO[elemento.componente] : null;
  const metodologiaPlan = elemento?.componente === "metodologia" ? leerMetodologia(elemento) : null;
  const revisionConclusion = textos?.conclusion && resultado.trim() ? revisarConclusionObjetivo(resultado) : [];
  // Porcentaje de referencia (notas del 3-dic-2026): según los subperíodos planificados y las fechas del registro.
  // Solo en proyecto (14-dic-2026).
  const referencia = reglas.avance && usaReferenciaAvance(plan.propuesta.tipo)
    ? referenciaRegistro({ nodo, periodo, registros, diasColumna: datos.diasColumna, granularidad: plan.etapa.granularidad, fechaInicio, fechaFin })
    : null;
  const tope = problemaTopeAvance(valores.avance, referencia);
  const pendientes = [
    ...validarRegistroProyecto(valores, reglas, nodo.nivel === 5),
    ...(tope ? [tope] : []),
    ...revisionConclusion.filter((r) => r.nivel === "falta").map((r) => r.mensaje),
    ...(limiteEvidencias.max > 0 && evidencias.length < limiteEvidencias.min ? [`Adjunte al menos ${limiteEvidencias.min} evidencia(s).`] : []),
  ];
  const volver = esAsesor ? `/asesor/ejecucion/${plan.propuesta.id}` : "/egresado/ejecucion";

  async function guardar(modo: "borrador" | "siguiente" | "enviar") {
    setError(null);
    setOkMsg(null);
    setProblemas([]);
    setSaving(modo);
    const res = await guardarRegistroPlan(plan.propuesta.id, nodoId, periodo, valores, modo === "enviar", declaracion === "si");
    setSaving(null);
    if (!res.success) {
      setError(res.error);
      setProblemas(res.problemas ?? []);
      return;
    }
    if (modo === "borrador") {
      setOkMsg("Borrador guardado correctamente.");
      router.refresh();
    } else if (modo === "siguiente" && siguiente) {
      router.push(enlaceActividad(datos, siguiente.id, periodo));
    } else {
      router.push(volver);
    }
  }

  // Revisión del asesor R2: el asesor no ve los avisos del integrante.
  const banner = esAsesor
    ? estado === "enviado" ? { className: "bg-blue-50 border-blue-200 text-blue-900", title: "El integrante envió esta actividad: revísela en su lote, con comentarios por apartado y las casillas de la rúbrica." } : ESTADO_BANNER[estado]?.className && estado === "aprobado" ? { className: ESTADO_BANNER.aprobado.className, title: "Usted ya aprobó esta actividad." } : null
    : ESTADO_BANNER[estado];
  const info = ESTADO_ACTIVIDAD[estado] ?? ESTADO_ACTIVIDAD.pendiente;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{esAsesor ? "Revisión de actividad" : "Registro de actividad"}</h1>
          <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
            {posicion >= 0 ? `Actividad ${posicion + 1} de ${delPeriodo.length} del Período ${periodo}` : `Actividad adelantada al Período ${periodo}`}{responsable ? ` a cargo de ${responsable.nombre}` : ""}
          </p>
        </div>
        <Link href={volver} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs transition-colors shadow-2xs w-fit">
          Volver a la ejecución
        </Link>
      </div>

      {!esAsesor && !propia && (
        <div className="p-4 rounded-xl border bg-slate-100 border-slate-300 text-slate-600 text-xs font-bold">
          Esta actividad está a cargo de {responsable?.nombre ?? "otro integrante"}. Puede consultarla, pero solo su responsable la registra.
        </div>
      )}
      {esAdelantada && (
        <div className="p-4 rounded-xl border bg-sky-50 border-sky-200 text-sky-900 text-xs font-bold">
          Esta actividad estaba planificada para el período {planes.join(", ")} y se está adelantando: se registra en el período {periodo}.
          Si llega al 100 %, ya no aparecerá en el período planificado.
        </div>
      )}
      {vieneDe && (
        <div className="p-4 rounded-xl border bg-amber-50 border-amber-200 text-amber-900 text-xs font-bold">
          Esta actividad estaba planificada hasta el período {vieneDe.desde} y llegó al {vieneDe.avance}% de avance. Registre en este período lo que se ejecutó del resto.
        </div>
      )}
      {banner && <div className={`p-4 rounded-xl border text-xs font-bold ${banner.className}`}>{banner.title}</div>}
      {registro?.comentarioAsesor && (
        <div className={`p-4 bg-white border-2 rounded-xl space-y-1.5 ${estado === "observado" ? "border-amber-300" : "border-slate-200"}`}>
          <h3 className={`text-xs font-extrabold uppercase tracking-wide ${estado === "observado" ? "text-amber-900" : "text-slate-700"}`}>
            {estado === "observado" ? "Correcciones solicitadas por su asesor designado" : "Comentarios de su asesor designado"}
          </h3>
          <p className="text-xs text-slate-700 font-medium whitespace-pre-wrap">{registro.comentarioAsesor}</p>
        </div>
      )}
      {error && (
        <div className="p-4 bg-red-50 text-red-600 border border-red-200 rounded-xl text-xs font-bold">
          {error}
          {problemas.length > 0 && <ul className="list-disc pl-5 mt-1 font-semibold">{problemas.map((x) => <li key={x}>{x}</li>)}</ul>}
        </div>
      )}
      {okMsg && <div className="p-4 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold">{okMsg}</div>}

      <div className={tarjeta}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <h2 className={tituloTarjeta}>Datos de la actividad (plan de trabajo)</h2>
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${info.badge}`}>{info.label}</span>
        </div>
        <p className="text-2xl font-extrabold text-slate-900 leading-tight">
          <span className="font-mono text-unicaes">{nodo.codigo}</span> {nodo.titulo || "Sin título"}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <span className="block text-slate-400 font-bold uppercase text-[10px]">Ubicación en el plan</span>
            <span className="font-medium text-slate-700">{rutaEnPlan(arbol, nodoId).slice(0, -1).map((n) => `${n.codigo} ${n.titulo}`).join(" › ")}</span>
          </div>
          <div>
            <span className="block text-slate-400 font-bold uppercase text-[10px]">Período</span>
            <span className="font-bold text-slate-800">Período {periodo} · {fechaLarga(p?.desde ?? null)} al {fechaLarga(p?.hasta ?? null)}</span>
          </div>
          <div>
            <span className="block text-slate-400 font-bold uppercase text-[10px]">Responsable</span>
            <span className="font-bold text-slate-800">{responsable?.nombre ?? "—"}</span>
          </div>
          {montoPeriodo > 0 && plan.etapa.presupuesto.activo && (
            <div>
              <span className="block text-slate-400 font-bold uppercase text-[10px]">Presupuesto planificado en el período</span>
              <span className="font-bold text-slate-800">${montoPeriodo.toLocaleString("es-SV")} {plan.etapa.presupuesto.moneda}</span>
            </div>
          )}
        </div>
      </div>

      <div className={tarjeta}>
        <div className="border-b border-slate-100 pb-2">
          <h2 className={tituloTarjeta}>¿Cuándo se realizó?</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
            Fechas en que realmente se trabajó la actividad. Pueden salirse del período planificado ({fechaLarga(p?.desde ?? null)} al {fechaLarga(p?.hasta ?? null)}).
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <label className="text-xs font-bold text-slate-700 space-y-1">
            <span className="block text-[10px] uppercase text-slate-400">Del</span>
            <input type="date" value={fechaInicio} max={fechaFin || hoy} disabled={!editable} onChange={(e) => setFechaInicio(e.target.value)} aria-label={`Fecha inicial de ${nodo.codigo}`}
              className="bg-white border border-border rounded-lg px-3 py-2 text-xs font-bold focus:ring-1 focus:ring-unicaes outline-none disabled:bg-slate-100 disabled:text-slate-500" />
          </label>
          <label className="text-xs font-bold text-slate-700 space-y-1">
            <span className="block text-[10px] uppercase text-slate-400">Al</span>
            <input type="date" value={fechaFin} min={fechaInicio || undefined} max={hoy} disabled={!editable} onChange={(e) => setFechaFin(e.target.value)} aria-label={`Fecha final de ${nodo.codigo}`}
              className="bg-white border border-border rounded-lg px-3 py-2 text-xs font-bold focus:ring-1 focus:ring-unicaes outline-none disabled:bg-slate-100 disabled:text-slate-500" />
          </label>
        </div>
      </div>

      {metodologiaPlan && metodologiaPlan.parrafos.some((x) => x.texto.trim()) && (
        <div className={tarjeta}>
          <div className="border-b border-slate-100 pb-2">
            <h2 className={tituloTarjeta}>Metodología planificada</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
              La que el asesor aprobó en el plan de trabajo. Si se aplicó con cambios, repórtelo abajo como «Ajuste a la metodología», con su justificación.
            </p>
          </div>
          <div className="text-xs text-slate-700 space-y-2 leading-relaxed whitespace-pre-wrap">{textoMetodologia(metodologiaPlan.parrafos)}</div>
          {metodologiaPlan.propia && (
            <div className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-2">
              <span className="block text-[10px] font-extrabold uppercase text-slate-400">Fundamentación de la metodología propia</span>
              <p className="whitespace-pre-wrap">{textoMetodologia(metodologiaPlan.fundamentacion)}</p>
            </div>
          )}
        </div>
      )}

      <div className={tarjeta}>
        <div className="border-b border-slate-100 pb-2">
          <h2 className={tituloTarjeta}>{textos?.acciones.titulo ?? "¿Qué se hizo?"}</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
            {textos ? textos.acciones.ayuda : "Describa las acciones realizadas en la actividad, en tiempo pasado."} ({textoRango(reglas.acciones)})
          </p>
        </div>
        <TextoRedaccion id="acciones" valor={acciones} onChange={setAcciones} deshabilitado={!editable} filas={8}
          placeholder={textos?.acciones.placeholder ?? "Se realizaron las siguientes acciones..."} {...rango(reglas.acciones)} />
      </div>

      <div className={tarjeta}>
        <div className="border-b border-slate-100 pb-2">
          <h2 className={tituloTarjeta}>{textos?.resultado.titulo ?? "Resultado obtenido"}</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
            {textos ? textos.resultado.ayuda : "Describa qué se obtuvo y cómo contribuye a la macroactividad y al objetivo."} ({textoRango(reglas.resultado)})
          </p>
        </div>
        <TextoRedaccion id="resultado" valor={resultado} onChange={setResultado} deshabilitado={!editable} filas={textos?.conclusion ? 6 : 4}
          placeholder={textos?.resultado.placeholder ?? "El resultado obtenido fue..., que contribuye directamente a..."} {...rango(reglas.resultado)} />
        {revisionConclusion.length > 0 && (
          <ul className="space-y-1 text-[11px] font-semibold">
            {revisionConclusion.map((r) => (
              <li key={r.id} className={r.nivel === "falta" ? "text-red-700" : r.nivel === "aviso" ? "text-amber-800" : "text-emerald-700"}>{r.mensaje}</li>
            ))}
          </ul>
        )}
      </div>

      {reglas.marcoTeorico !== "no" && (
        <div className={tarjeta}>
          <div className="border-b border-slate-100 pb-2">
            <h2 className={tituloTarjeta}>Marco teórico {reglas.marcoTeorico === "opcional" && <span className="normal-case font-semibold text-slate-400">(opcional)</span>}</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
              {t.esInvestigacion
                ? "Parte del marco teórico o referencial de la investigación que se elaboró en esta actividad. Cite las fuentes en formato APA."
                : reglas.marcoTeorico === "opcional" ? "Úselo solo si hace falta contextualizar técnicamente la actividad." : "Fundamente teóricamente la actividad realizada."}
            </p>
          </div>
          <TextoRedaccion id="marco" valor={marco} onChange={setMarco} deshabilitado={!editable} filas={4} placeholder="Fundamento teórico que contextualiza la actividad." />
        </div>
      )}

      {limiteEvidencias.max > 0 && (
        <div className={tarjeta}>
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h2 className={tituloTarjeta}>Evidencias de la actividad</h2>
              <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                Imágenes, documentos o enlaces que demuestran el resultado. Aparecen numeradas en el informe del período.
              </p>
            </div>
            <span className="text-[11px] font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-full px-2 py-0.5 whitespace-nowrap">
              {evidencias.length} de {limiteEvidencias.max}{limiteEvidencias.min > 0 ? ` · mínimo ${limiteEvidencias.min}` : ""}
            </span>
          </div>
          {documentoEsperado && (
            <p className="text-sm text-blue-900 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
              <strong>Esto es lo que se espera:</strong> {documentoEsperado}. Es el producto que se prometió en el plan de trabajo; envíelo aquí como evidencia. Es lo que el asesor revisa primero.
            </p>
          )}
          <EvidenciasActividad propuestaId={plan.propuesta.id} nodoId={nodoId} periodo={periodo} evidencias={evidencias} limite={limiteEvidencias} editable={editable} />
        </div>
      )}

      {datos.modificaciones && (
        <ModificacionCampo idBase="actividad" tipo={modTipo} texto={modTexto} onTipo={setModTipo} onTexto={setModTexto} editable={editable} de="la actividad"
          sinGuardar={!registro}
          cambios={cambiosBitacora}
          proponer={puedeProponer ? (t) => enlaceProponerCambio({ propuestaId: plan.propuesta.id, investigacion: esCronogramaInvestigacion(plan.etapa), tipo: t, nodoId, registroId: registro?.id }) : null} />
      )}

      {reglas.avance && nodo.nivel === 5 && (
        <div className={tarjeta}>
          <div className="border-b border-slate-100 pb-2">
            <h2 className={tituloTarjeta}>¿Se terminó la subactividad?</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
              El avance de la actividad lo calcula el sistema: es el porcentaje de sus subactividades terminadas. Si no se termina en el período, pasa al siguiente.
            </p>
          </div>
          {editable && faltaAvance.length > 0 && (
            <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Antes de indicar el avance, registre {faltaAvance.length > 1 ? `${faltaAvance.slice(0, -1).join(", ")} y ${faltaAvance.at(-1)}` : faltaAvance[0]}.
            </p>
          )}
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Estado de ${nodo.codigo}`}>
            {[{ v: "100", label: "Terminada" }, { v: "0", label: "Sin terminar" }].map((o) => (
              <button key={o.v} type="button" role="radio" aria-checked={avance === o.v} disabled={!editable || faltaAvance.length > 0} onClick={() => setAvance(o.v)}
                className={`px-4 py-2 rounded-lg text-xs font-bold border transition-colors disabled:opacity-60 ${avance === o.v ? "bg-unicaes text-white border-unicaes" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"}`}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {reglas.avance && nodo.nivel !== 5 && (
        <div className={tarjeta}>
          <div className="border-b border-slate-100 pb-2">
            <h2 className={tituloTarjeta}>Avance de la actividad</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">Porcentaje ejecutado al cierre del período; se indica después de registrar lo que se hizo y sus evidencias. Se acumula en el objetivo y en {t.el}.</p>
          </div>
          {editable && faltaAvance.length > 0 && (
            <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Antes de indicar el avance, registre {faltaAvance.length > 1 ? `${faltaAvance.slice(0, -1).join(", ")} y ${faltaAvance.at(-1)}` : faltaAvance[0]}.
            </p>
          )}
          {referencia && <ReferenciaAvanceCaja referencia={referencia} fechas={!!fechaInicio && !!fechaFin} editable={editable && faltaAvance.length === 0}
            usar={() => setAvance(String(referencia.sugerida))} />}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="number" min={0} max={referencia?.maximo ?? 100} value={avance} disabled={!editable || faltaAvance.length > 0} onChange={(e) => setAvance(e.target.value)} aria-label={`Avance de ${nodo.codigo}`}
                className="w-24 bg-white border border-border rounded-lg px-3 py-2 text-xs font-bold text-right focus:ring-1 focus:ring-unicaes outline-none disabled:bg-slate-100 disabled:text-slate-500" />
              %
            </label>
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.min(100, Math.max(0, Number(avance) || 0))}%` }} />
            </div>
          </div>
          {editable && tope && <p className="text-[11px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{tope}</p>}
        </div>
      )}

      {editable && (
        <>
          {pendientes.length === 0 && <DeclaracionAutoria valor={declaracion} onChange={setDeclaracion} que="la actividad" />}
          <div className="flex flex-col sm:flex-row gap-3 justify-end">
            <button type="button" onClick={() => guardar("borrador")} disabled={saving !== null}
              className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-extrabold text-xs transition-colors disabled:opacity-50">
              {saving === "borrador" ? "Guardando..." : "Guardar borrador"}
            </button>
            {siguiente && (
              <button type="button" onClick={() => guardar("siguiente")} disabled={saving !== null}
                className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-extrabold text-xs transition-colors disabled:opacity-50">
                {saving === "siguiente" ? "Guardando..." : `Guardar y siguiente actividad (${siguiente.codigo})`}
              </button>
            )}
            <button type="button" disabled={saving !== null || pendientes.length > 0 || declaracion !== "si"}
              onClick={() => { if (window.confirm("¿Enviar esta actividad a su asesor designado? Mientras la revisa no podrá modificarla.")) guardar("enviar"); }}
              className="px-6 py-3 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs shadow-md transition-all active:scale-95 disabled:opacity-50">
              {saving === "enviar" ? "Enviando..." : "Enviar actividad al asesor"}
            </button>
          </div>
          {pendientes.length > 0 && <p className="text-right text-[11px] text-slate-500 font-semibold">Para enviar: {pendientes.join(" ")}</p>}
        </>
      )}

      {esAsesor && estado === "enviado" && registro && (
        <div className={tarjeta}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 font-semibold">La revisión se hace en el lote del integrante, en vista de lectura.</p>
            <Link href={`/asesor/ejecucion/${plan.propuesta.id}/revision?registro=${registro.id}`} className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs">
              Revisar en el lote
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2)} %`;
const dias = (n: number) => `${n} día${n === 1 ? "" : "s"}`;

/**
 * Porcentaje de referencia (notas del 3-dic-2026): cuánto del tiempo planificado cubren las fechas del registro. Solo
 * guía al egresado; el tope evita sumar más que 2 subperíodos de la actividad en un registro.
 */
function ReferenciaAvanceCaja({ referencia: r, fechas, editable, usar }: { referencia: ReferenciaAvance; fechas: boolean; editable: boolean; usar: () => void }) {
  const unidad = r.unidades === 1 ? r.nombreUnidad : `${r.nombreUnidad}s`;
  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-extrabold uppercase tracking-wide text-[10px] text-sky-800">Porcentaje de referencia</p>
        {fechas && <span className="text-lg font-extrabold text-sky-900">{r.sugerida} %</span>}
      </div>
      <p>
        En el plan de trabajo esta actividad se ejecuta en <strong>{r.unidades} {unidad}</strong> ({dias(r.diasPlan)}){r.unidades > 1 ? <>: cada {r.nombreUnidad} equivale a unos <strong>{pct(r.porUnidad)}</strong></> : ""}.
      </p>
      {fechas ? (
        <p>
          Las fechas que indicó suman <strong>{dias(r.diasRegistro)}</strong>
          {r.diasRegistro > 0 ? <> (<strong>+{pct(r.incremento)}</strong>)</> : " nuevos (ya estaban en registros anteriores)"}
          {r.avanceAnterior > 0 ? <>; con el avance anterior ({r.avanceAnterior} %) la referencia es <strong>{r.sugerida} %</strong>.</> : <>; la referencia es <strong>{r.sugerida} %</strong>.</>}
          {r.sugerida === 100 && r.acumulada >= 100 && " Con estas fechas se completa el tiempo planificado."}
        </p>
      ) : (
        <p>Indique las fechas en que se realizó para calcular la referencia.</p>
      )}
      <p className="text-[11px] text-sky-800">
        Es solo un estimado: indique el avance real. En este registro puede indicar hasta <strong>{r.maximo} %</strong>.
      </p>
      {editable && fechas && (
        <button type="button" onClick={usar} className="mt-1 px-3 py-1.5 rounded-lg border border-sky-300 bg-white hover:bg-sky-100 text-sky-900 font-bold text-[11px]">
          Usar {r.sugerida} %
        </button>
      )}
    </div>
  );
}
