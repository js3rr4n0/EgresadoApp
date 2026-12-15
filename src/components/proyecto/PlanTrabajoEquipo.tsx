"use client";

// Editor del plan de trabajo del equipo (entrega P3). El líder estructura y asigna responsables; cada integrante
// completa lo que está a su cargo. Las reglas salen de la etapa "Plan de trabajo" de la ficha. El servidor vuelve a
// validar todo (actions/planTrabajo.ts); aquí se replica para avisar antes.
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import ComentarioPlan from "@/components/revision/ComentarioPlan";
import MetodologiaObjetivo from "./MetodologiaObjetivo";
import { fuentesCitadasPlan } from "@/lib/fichas/metodologiaPlan";
import { useRouter } from "next/navigation";
import { ajustarObjetivoPlan, enviarPlanTrabajo, guardarComentarioPlan, guardarPlanTrabajo, revisarPlanTrabajo, type DatosPlan } from "@/app/actions/planTrabajo";
import { componentesDe, documentoSolicitado, esCronogramaInvestigacion, productosObjetivo } from "@/lib/fichas/tipos";
import {
  aplanar, cargaPorIds, esHojaPlan, normalizarArbol, numerar, planIndividual, productosDe, responsables, totalesNodo, validarPlanEquipo, type NodoPlan, type ProblemaPlan, objetivosEspecificos,
  actividadesPorPeriodo, periodosPlanificados, problemasPeriodos, cambiosFrenteAlOriginal, TEXTO_CAMBIO_NODO,
} from "@/lib/fichas/planTrabajo";
import Etiqueta from "@/components/ui/Etiqueta";
import CambiosPlanEquipo, { nodosConCambioPendiente } from "./CambiosPlanEquipo";
import type { DatosCambiosPlan } from "@/app/actions/cambiosPlan";

const NIVEL = ["", "Objetivo general", "Objetivo específico", "Macroactividad", "Actividad", "Subactividad"];
const HIJO = ["", "objetivo", "macroactividad", "actividad", "subactividad", ""];
const ESTADO: Record<string, { texto: string; clase: string }> = {
  redactando: { texto: "En elaboración", clase: "bg-estado-atencion-fondo text-estado-atencion" },
  enviado: { texto: "Enviado al asesor", clase: "bg-estado-accion-fondo text-estado-accion" },
  observado: { texto: "Con observaciones", clase: "bg-estado-atencion-fondo text-estado-atencion" },
  aprobado: { texto: "Aprobado", clase: "bg-estado-hecho-fondo text-estado-hecho" },
};

function actualizar(n: NodoPlan, id: string, f: (x: NodoPlan) => NodoPlan): NodoPlan {
  if (n.id === id) return f(n);
  return { ...n, hijos: n.hijos.map((h) => actualizar(h, id, f)) };
}
function quitar(n: NodoPlan, id: string): NodoPlan {
  return { ...n, hijos: n.hijos.filter((h) => h.id !== id).map((h) => quitar(h, id)) };
}
function buscarPadre(n: NodoPlan, id: string): NodoPlan | null {
  for (const h of n.hijos) {
    if (h.id === id) return n;
    const p = buscarPadre(h, id);
    if (p) return p;
  }
  return null;
}
const dinero = (v: number, moneda: string) => (v ? `${moneda === "USD" ? "$" : `${moneda} `}${v.toLocaleString("es-SV")}` : "");

export default function PlanTrabajoEquipo({ datos, cambiosPlan }: { datos: DatosPlan; cambiosPlan?: DatosCambiosPlan | null }) {
  const router = useRouter();
  const { etapa, columnas, equipo, rol, miId } = datos;
  const [arbol, setArbol] = useState<NodoPlan>(datos.plan.arbol);
  const [version, setVersion] = useState(datos.plan.version);
  const [sucio, setSucio] = useState(false);
  const [vista, setVista] = useState<number>(0); // 0 = general; id de integrante = su plan individual
  const [periodo, setPeriodo] = useState(1);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string; problemas?: ProblemaPlan[] } | null>(null);
  // R6: el asesor comenta cada elemento (borrador automático) y deja un comentario general, que también se guarda solo.
  const revisando = rol === "asesor" && datos.plan.estado === "enviado";
  const [borrador, setBorrador] = useState<Record<string, string>>(datos.plan.borrador ?? {});
  const [comentario, setComentario] = useState(datos.plan.borrador?.general ?? "");
  const relojGeneral = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cambiarGeneral = (t: string) => {
    setComentario(t);
    if (relojGeneral.current) clearTimeout(relojGeneral.current);
    relojGeneral.current = setTimeout(() => void guardarComentarioPlan(datos.propuesta.id, "general", t), 900);
  };
  useEffect(() => () => { if (relojGeneral.current) clearTimeout(relojGeneral.current); }, []);
  const comentados = Object.entries(borrador).filter(([k, t]) => k !== "general" && t.trim());
  const enCapitulos = comentados.filter(([k]) => k.startsWith("cap:")).length;
  const anteriores = datos.plan.revision?.secciones ?? {};
  const [pendiente, iniciar] = useTransition();

  const equipoMultiple = equipo.length > 1;
  const estado = datos.plan.estado;
  const editableEstado = (rol === "lider" || rol === "integrante") && (estado === "redactando" || estado === "observado");
  // CC2 (specs/CAMBIOS_CRONOGRAMA.md): con el plan aprobado se elige entre el cronograma actual (el original más los
  // cambios aprobados en la ejecución, con lo quitado tachado) y el original, en solo lectura.
  const original = estado === "aprobado" ? datos.plan.original : null;
  const [cronograma, setCronograma] = useState<"actual" | "original">("actual");
  const verOriginal = !!original && cronograma === "original";
  const cambios = useMemo(
    () => (original ? cambiosFrenteAlOriginal(original.arbol, datos.plan.completo, columnas.length) : new Map<string, never>()),
    [original, datos.plan.completo, columnas.length],
  );
  // Lo que se muestra en la tabla y lo que se cuenta (períodos y carga): el actual cuenta sin lo quitado.
  const base = verOriginal ? original!.arbol : original ? datos.plan.completo : arbol;
  // Con el plan aprobado se cuenta lo que llega del servidor (cambia al aprobarse un cambio, CC4); al editar, el borrador.
  const contado = verOriginal ? original!.arbol : original ? datos.plan.arbol : arbol;
  // CC3: filas con una solicitud de cambio pendiente.
  const porAprobar = useMemo(() => nodosConCambioPendiente(cambiosPlan), [cambiosPlan]);
  const resp = useMemo(() => responsables(original ? datos.plan.completo : arbol), [original, datos.plan.completo, arbol]);
  // P2: además de las reglas de la ficha, cada período con al menos una actividad (respuesta 3)
  const problemas = useMemo(
    () => [...validarPlanEquipo(arbol, etapa, equipo.map((i) => i.id), columnas.length), ...problemasPeriodos(arbol, columnas)],
    [arbol, etapa, equipo, columnas],
  );
  const conteoPeriodos = useMemo(() => actividadesPorPeriodo(contado, columnas), [contado, columnas]);
  const citadas = useMemo(() => fuentesCitadasPlan(arbol), [arbol]);
  const carga = useMemo(() => cargaPorIds(contado, equipo.map((i) => i.id), columnas.length), [contado, equipo, columnas.length]);
  // Nombre corto: primer nombre y última palabra (en equipos con nombres parecidos, la última los distingue).
  const nombre = (id: number | null | undefined) => {
    const p = equipo.find((i) => i.id === id)?.nombre.trim().split(/\s+/) ?? [];
    return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : (p[0] ?? "");
  };

  const porSub = etapa.granularidad === "subperiodo";
  const visibles = columnas.map((c, i) => ({ ...c, i })).filter((c) => !porSub || periodo === 0 || c.periodo === periodo);
  const nivelResp = etapa.equipo.responsable === "objetivo" ? 2 : 4;
  const pideDocumento = documentoSolicitado(etapa);
  const pideProductos = productosObjetivo(etapa);
  const prot = datos.protocolo;
  const queSeEnvia = prot ? "el protocolo y el plan" : "el plan";
  const maxNivel = etapa.subactividades === "no" ? 4 : 5;
  // Cronograma de investigación (notas del 19-nov-2026): los elementos del proceso y el bloque de preparación del
  // informe los pone el sistema; solo se agregan objetivos y subactividades de cada elemento.
  const investigacion = esCronogramaInvestigacion(etapa);
  const opcionales = new Set(componentesDe(etapa).filter((c) => !c.obligatorio).map((c) => c.clave));
  const fijo = (n: NodoPlan) => !!n.componente || !!n.cierre;
  // P1: el objetivo general y los específicos vienen de la propuesta; no se agregan, quitan ni editan
  const esObjetivo = (n: NodoPlan) => n.nivel === 2 && !n.cierre;
  const indiceObjetivo = useMemo(() => new Map(objetivosEspecificos(arbol).map((o, i) => [o.id, i])), [arbol]);
  const descripcionObjetivo = (n: NodoPlan) => datos.objetivosPropuesta.especificos[indiceObjetivo.get(n.id) ?? -1]?.descripcion ?? "";
  const hijoDe = (n: NodoPlan) => (investigacion ? (n.nivel === 1 ? "objetivo" : n.componente ? "subactividad" : "") : HIJO[n.nivel]);
  const nombreNivel = (n: NodoPlan) => (investigacion && n.nivel === 4 ? "Subactividad" : NIVEL[n.nivel]);

  // Correcciones al plan (notas del 3-dic-2026, punto 4): el asesor selecciona el identificador de la fila y escribe la
  // corrección debajo; el equipo ve esas filas marcadas «Requiere ajustes» con la observación.
  const [seleccion, setSeleccion] = useState<Set<string>>(
    () => new Set(Object.entries(datos.plan.borrador ?? {}).filter(([k, t]) => k !== "general" && !k.startsWith("cap:") && t.trim()).map(([k]) => k))
  );
  const nodos = useMemo(() => aplanar(arbol), [arbol]);
  const seleccionados = nodos.filter((n) => seleccion.has(n.id));
  const alternar = (n: NodoPlan) => {
    if (seleccion.has(n.id)) {
      if (borrador[n.id]?.trim() && !window.confirm(`¿Quitar la corrección de ${n.codigo}? Se borra la observación que escribiste.`)) return;
      setSeleccion((s) => { const r = new Set(s); r.delete(n.id); return r; });
      setBorrador((b) => { const r = { ...b }; delete r[n.id]; return r; });
      // Después de que la caja se cierre y guarde lo pendiente (las acciones del servidor van en orden).
      setTimeout(() => void guardarComentarioPlan(datos.propuesta.id, n.id, ""), 0);
    } else {
      setSeleccion((s) => new Set(s).add(n.id));
    }
  };
  const porAjustar = (id: string) => estado === "observado" && !!anteriores[id];
  const nodosObservados = estado === "observado" ? nodos.filter((n) => anteriores[n.id]) : [];
  const capitulosObservados = Object.keys(anteriores).filter((k) => k.startsWith("cap:")).length;
  const irAFila = (id: string) => {
    setVista(0);
    if (porSub) setPeriodo(0);
    setTimeout(() => document.getElementById(`plan-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  // Punto 3: con el plan observado, el líder ajusta el objetivo que el asesor comentó (se guarda también en la propuesta).
  const [objetivoEditado, setObjetivoEditado] = useState<{ id: string; titulo: string; descripcion: string } | null>(null);
  const puedeAjustarObjetivo = (n: NodoPlan) => rol === "lider" && porAjustar(n.id) && vista === 0 && (n.nivel === 1 || esObjetivo(n));
  const guardarObjetivo = () => {
    if (!objetivoEditado) return;
    const o = objetivoEditado;
    setMensaje(null);
    iniciar(async () => {
      const r = await ajustarObjetivoPlan(datos.propuesta.id, o.id, o.titulo, o.descripcion, version);
      if (!r.success) return setMensaje({ tipo: "error", texto: r.error });
      setVersion(r.version);
      setArbol((a) => actualizar(a, o.id, (x) => ({ ...x, titulo: o.titulo.trim() })));
      setObjetivoEditado(null);
      setMensaje({ tipo: "ok", texto: "Objetivo ajustado. También quedó así en la propuesta." });
      router.refresh();
    });
  };

  const mostrado = vista === 0 ? base : planIndividual(base, vista);
  const filas = mostrado ? aplanar(mostrado) : [];

  // Columna de agregar y quitar: solo para quien edita (el asesor y la lectura ganan ancho).
  const conAcciones = editableEstado && vista === 0;
  const puedeEditar = (n: NodoPlan) => editableEstado && vista === 0 && (rol === "lider" || resp.get(n.id) === miId);
  const puedeAgregar = (n: NodoPlan) =>
    editableEstado && vista === 0 && n.nivel !== 1 && (investigacion ? !!hijoDe(n) : n.nivel < maxNivel) && (rol === "lider" || (n.nivel >= 2 && resp.get(n.id) === miId));
  const puedeQuitar = (n: NodoPlan) => {
    if (!editableEstado || vista !== 0 || n.nivel === 1 || fijo(n) || esObjetivo(n)) return false;
    if (rol === "lider") return true;
    const padre = buscarPadre(arbol, n.id);
    return !!padre && resp.get(padre.id) === miId && resp.get(n.id) === miId;
  };

  function cambiar(nuevo: NodoPlan) {
    setArbol(numerar(normalizarArbol(nuevo, etapa)));
    setSucio(true);
    setMensaje(null);
  }
  const agregar = (padre: NodoPlan) =>
    cambiar(actualizar(arbol, padre.id, (p) => ({
      ...p,
      montos: [],
      hijos: [...p.hijos, { id: crypto.randomUUID(), codigo: "", nivel: (p.nivel + 1) as NodoPlan["nivel"], titulo: "", responsable: null, montos: [], hijos: [] }],
    })));
  const setMonto = (n: NodoPlan, col: number, valor: number) =>
    cambiar(actualizar(arbol, n.id, (x) => {
      const m = Array.from({ length: columnas.length }, (_, i) => x.montos[i] ?? 0);
      m[col] = Math.max(0, valor || 0);
      return { ...x, montos: m };
    }));

  function ejecutar(accion: () => Promise<{ success: boolean; error?: string; problemas?: ProblemaPlan[]; version?: number }>, exito: string) {
    setMensaje(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) return setMensaje({ tipo: "error", texto: r.error ?? "No se pudo completar.", problemas: r.problemas });
      if (r.version) setVersion(r.version);
      setSucio(false);
      setMensaje({ tipo: "ok", texto: exito });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-border rounded-xl p-5 shadow-xs flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-card-dark">{etapa.nombre}</h1>
            <span className={`text-xs font-bold rounded-md px-2 py-0.5 ${ESTADO[estado]?.clase}`}>{ESTADO[estado]?.texto ?? estado}</span>
            {sucio && <span className="text-xs font-bold text-estado-atencion">Cambios sin guardar</span>}
          </div>
          <p className="text-sm text-muted mt-1">
            Propuesta #{datos.propuesta.id} · {datos.propuesta.titulo} · {equipoMultiple ? `equipo de ${equipo.length}` : "individual"}
          </p>
          {prot?.fechaLimite && estado === "enviado" && (
            <p className="text-sm font-bold text-estado-accion mt-1">
              Dictamen del asesor a más tardar el {new Date(prot.fechaLimite).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" })} ({prot.diasRevision} días{prot.diasHabiles ? " hábiles" : ""}).
            </p>
          )}
          {prot && <p className="text-xs text-muted mt-1">Es el cronograma de actividades del protocolo: se envía y se dictamina junto con él.</p>}
          <p className="text-xs text-muted mt-1">
            {rol === "lider" && (equipoMultiple ? "Como líder, estructuras el plan y asignas un responsable a cada " + (nivelResp === 2 ? "objetivo específico." : "actividad.") : "Estructuras el plan: objetivos, actividades y su distribución en el tiempo.")}
            {rol === "integrante" && "Completa lo que está a tu cargo: títulos, actividades y montos. El líder asigna responsables y envía el plan."}
            {rol === "asesor" && (equipoMultiple ? "Revisa la consecuencia lógica y que la carga del equipo sea equitativa antes de aprobar." : "Revisa la consecuencia lógica del plan antes de aprobar.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {editableEstado && (
            <button type="button" disabled={!sucio || pendiente} onClick={() => ejecutar(() => guardarPlanTrabajo(datos.propuesta.id, arbol, version), "Plan guardado.")}
              className="px-4 py-2 rounded-lg text-sm font-bold border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              {pendiente ? "Guardando…" : "Guardar"}
            </button>
          )}
          {editableEstado && rol === "lider" && (
            <button type="button" disabled={pendiente || sucio || problemas.length > 0}
              title={sucio ? "Guarda los cambios antes de enviar" : problemas.length > 0 ? "Corrige los pendientes antes de enviar" : undefined}
              onClick={() => { if (window.confirm(`¿Enviar ${queSeEnvia} al asesor? Mientras lo revisa no se podrá modificar.`)) ejecutar(() => enviarPlanTrabajo(datos.propuesta.id), prot ? "Protocolo y plan enviados al asesor." : "Plan enviado al asesor."); }}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-identidad hover:bg-identidad-hover text-white disabled:opacity-50">
              {prot ? "Enviar protocolo y plan" : "Enviar al asesor"}
            </button>
          )}
        </div>
      </div>

      {(nodosObservados.length > 0 || (estado === "observado" && capitulosObservados > 0)) ? (
        <section className="p-4 bg-estado-atencion-fondo border border-estado-atencion-borde border-l-4 border-l-estado-atencion-solido rounded-xl text-sm text-gray-900 space-y-3" aria-label="Elementos que requieren ajustes">
          <div>
            <h2 className="font-bold text-base">
              {nodosObservados.length + capitulosObservados} elemento{nodosObservados.length + capitulosObservados === 1 ? "" : "s"} requiere{nodosObservados.length + capitulosObservados === 1 ? "" : "n"} ajustes
            </h2>
            <p className="text-xs">
              El asesor marcó lo que debes corregir. Cada fila marcada en la tabla tiene su observación debajo.
              {capitulosObservados > 0 && ` Además, ${capitulosObservados} capítulo${capitulosObservados === 1 ? "" : "s"} del protocolo (pestaña del protocolo, marcados «Comentado»).`}
            </p>
          </div>
          {anteriores.general && (
            <p className="whitespace-pre-wrap rounded-lg bg-white/80 border border-estado-atencion-borde px-3 py-2"><strong>Comentario general: </strong>{anteriores.general}</p>
          )}
          {nodosObservados.length > 0 && (
            <ul className="space-y-1.5">
              {nodosObservados.map((n) => (
                <li key={n.id} className="flex items-start gap-2 rounded-lg bg-white/80 border border-estado-atencion-borde px-3 py-2">
                  <button type="button" onClick={() => irAFila(n.id)} className="shrink-0 font-mono text-xs font-bold rounded-md bg-estado-atencion-solido text-white px-2 py-0.5 hover:opacity-90" title="Ir a la fila en el plan">
                    {n.codigo}
                  </button>
                  <span className="min-w-0">
                    <span className="block text-xs font-bold">{nombreNivel(n)}: {n.titulo || "sin título"}</span>
                    <span className="block text-xs whitespace-pre-wrap">{anteriores[n.id]}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (estado === "observado" || (prot && estado === "aprobado")) && datos.plan.comentarioAsesor && (
        <div className="p-4 bg-estado-atencion-fondo border border-estado-atencion-borde rounded-xl text-sm text-gray-900">
          <strong className="block text-xs uppercase tracking-wide mb-1">{prot ? "Dictamen del asesor" : "Observaciones del asesor"}</strong>
          <p className="whitespace-pre-wrap">{datos.plan.comentarioAsesor}</p>
        </div>
      )}
      {mensaje && (
        <div role="status" className={`rounded-xl px-4 py-2.5 text-sm border ${mensaje.tipo === "ok" ? "bg-estado-hecho-fondo border-estado-hecho-borde text-estado-hecho" : "bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente"}`}>
          {mensaje.texto}
          {mensaje.problemas && <ul className="list-disc pl-5 mt-1">{mensaje.problemas.map((p, i) => <li key={i}>{p.mensaje}</li>)}</ul>}
        </div>
      )}
      {editableEstado && problemas.length > 0 && (
        <details className="bg-estado-atencion-fondo border border-estado-atencion-borde rounded-lg px-3 py-2 text-sm text-estado-atencion">
          <summary className="cursor-pointer font-bold">{problemas.length} pendiente{problemas.length === 1 ? "" : "s"} antes de enviar al asesor</summary>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">{problemas.slice(0, 30).map((p, i) => <li key={i}>{p.mensaje}</li>)}</ul>
        </details>
      )}

      <section className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="text-xs text-muted max-w-xl">
            {investigacion && "Cada objetivo se organiza por los elementos de su proceso metodológico; cada elemento puede tener subactividades. Las evidencias se suben en los registros de la ejecución. "}
            Cada nivel suma los montos de sus hijos por {porSub ? "subperíodo" : "período"}, hasta el objetivo general.
            {etapa.presupuesto.activo ? ` Montos en ${etapa.presupuesto.moneda}.` : " Marca en qué columnas se ejecuta cada actividad."}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            {original && (
              <div role="tablist" aria-label="Cronograma" className="inline-flex bg-gray-100 rounded-lg p-1">
                {(["actual", "original"] as const).map((c) => (
                  <button key={c} role="tab" type="button" aria-selected={cronograma === c} onClick={() => setCronograma(c)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${cronograma === c ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                    {c === "actual" ? `Actual${cambios.size ? ` · ${cambios.size} cambio${cambios.size === 1 ? "" : "s"}` : ""}` : "Original"}
                  </button>
                ))}
              </div>
            )}
            {equipoMultiple && etapa.equipo.planIndividual && (
              <div role="tablist" aria-label="Plan" className="inline-flex bg-gray-100 rounded-lg p-1">
                {[{ id: 0, nombre: "General" }, ...equipo].map((i) => (
                  <button key={i.id} role="tab" type="button" aria-selected={vista === i.id} onClick={() => setVista(i.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold ${vista === i.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                    {i.id === 0 ? "General" : i.id === miId ? "Mi plan" : nombre(i.id)}
                  </button>
                ))}
              </div>
            )}

          </div>
        </div>

        {original && (
          <p className="text-xs text-gray-700 border-l-4 border-l-gray-300 pl-3">
            {verOriginal
              ? `Cronograma original: el plan tal como lo aprobó el asesor${original.en ? ` el ${new Date(original.en).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" })}` : ""}. Solo lectura; va en el informe final junto al cronograma ejecutado.`
              : cambios.size
                ? "Cronograma actual: el original con los cambios aprobados durante la ejecución. Cada fila que cambió lo indica; lo quitado aparece tachado y ya no cuenta en la ejecución."
                : "Cronograma actual: el original con los cambios aprobados durante la ejecución. Todavía no hay cambios aprobados, así que es igual al original."}
          </p>
        )}

        {/* P2: pestañas por período, siempre visibles, con cuántas actividades tiene cada uno */}
        <div className="space-y-2">
          <p className="text-xs text-gray-700">
            {porSub
              ? "El plan cubre toda la duración del trabajo. Marca en qué semanas de cada período se ejecuta cada actividad y revisa todos los períodos, no solo el primero."
              : "El plan cubre toda la duración del trabajo. Marca en qué períodos se ejecuta cada actividad."}
          </p>
          <div role="tablist" aria-label="Períodos del plan" className="flex flex-wrap gap-1.5">
            {conteoPeriodos.map((n, i) => {
              const p = i + 1;
              const activo = porSub && periodo === p;
              const clase = activo
                ? "border-identidad bg-identidad text-white"
                : n === 0
                  ? "border-estado-atencion-borde bg-estado-atencion-fondo text-estado-atencion hover:border-estado-atencion-borde"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-400";
              const contenido = (
                <>
                  <span className="block font-bold">Período {p}</span>
                  <span className={`block text-[10px] ${activo ? "text-white/90" : n === 0 ? "font-bold" : "text-gray-500"}`}>
                    {n === 0 ? "Sin actividades" : `${n} actividad${n === 1 ? "" : "es"}`}
                  </span>
                </>
              );
              return porSub ? (
                <button key={p} type="button" role="tab" aria-selected={activo} onClick={() => setPeriodo(p)}
                  className={`rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${clase}`}>
                  {contenido}
                </button>
              ) : (
                <span key={p} className={`rounded-lg border px-3 py-1.5 text-xs ${clase}`}>{contenido}</span>
              );
            })}
            {porSub && (
              <button type="button" role="tab" aria-selected={periodo === 0} onClick={() => setPeriodo(0)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${periodo === 0 ? "border-gray-800 bg-gray-800 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"}`}>
                Ver todos
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {revisando && (
            <p className="mb-2 text-xs font-semibold text-estado-atencion bg-estado-atencion-fondo border border-estado-atencion-borde rounded-lg px-3 py-2">
              Para pedir una corrección, haz clic en el identificador (ID) del objetivo, macroactividad o actividad: la fila queda marcada y debajo escribes la observación.
            </p>
          )}
          <table className={`w-full text-sm ${conAcciones ? "min-w-[56rem]" : "min-w-[48rem]"} border border-gray-200 border-collapse`}>
            <thead className="bg-gray-800 text-white text-xs uppercase">
              <tr>
                <th className="text-left px-3 py-2.5 w-24">ID</th>
                <th className="text-left px-3 py-2.5 min-w-[18rem]">Descripción</th>
                {equipoMultiple && <th className="text-left px-3 py-2.5 w-40">Responsable</th>}
                {visibles.map((c) => <th key={c.i} className="text-right px-2 py-2.5 w-20">{porSub ? (periodo === 0 ? `P${c.periodo}·S${c.sub}` : `S${c.sub}`) : c.texto}</th>)}
                <th className="text-right px-3 py-2.5 w-24">{etapa.presupuesto.activo ? "Total" : ""}</th>
                {conAcciones && <th className="w-28" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filas.map((n) => {
                const totales = totalesNodo(n, columnas.length);
                const hoja = esHojaPlan(n);
                const editable = puedeEditar(n);
                const asignable = equipoMultiple && rol === "lider" && editableEstado && vista === 0 && n.nivel === nivelResp && !n.cierre;
                // Metodología del objetivo (E2): debajo de su elemento, a todo el ancho de la tabla.
                const conMetodologia = !!datos.metodologia && n.componente === "metodologia";
                // Notas del 3-dic-2026: objetivos específicos en azul; filas con corrección en ámbar.
                const marcada = revisando ? seleccion.has(n.id) : porAjustar(n.id);
                const claseFila = marcada
                  ? "bg-estado-atencion-fondo text-gray-900 font-semibold"
                  : n.nivel === 1 ? "bg-slate-200 font-bold text-slate-900"
                  : n.cierre ? "bg-estado-atencion-fondo font-bold"
                  : n.nivel === 2 ? "bg-gray-100 font-bold text-gray-900 border-t-2 border-gray-300"
                  : n.nivel === 3 ? "font-semibold text-gray-800"
                  : "text-gray-700";
                const bordeId = marcada ? "border-l-4 border-l-estado-atencion-solido" : esObjetivo(n) ? "border-l-4 border-l-gray-400" : "border-l-4 border-l-transparent";
                const etiquetaId = esObjetivo(n) ? "bg-gray-700 text-white" : n.nivel === 1 ? "bg-slate-700 text-white" : "text-gray-500";
                const columnasTotales = (equipoMultiple ? 1 : 0) + visibles.length + 3 + (conAcciones ? 1 : 0);
                const cambio = verOriginal ? undefined : cambios.get(n.id);
                return (
                  <Fragment key={n.id}>
                  <tr id={`plan-${n.id}`} className={`scroll-mt-24 ${claseFila} ${cambio === "quitado" ? "line-through text-gray-400" : ""}`}>
                    <td className={`px-3 py-2.5 align-top ${bordeId}`}>
                      {revisando ? (
                        <button type="button" onClick={() => alternar(n)} aria-pressed={seleccion.has(n.id)}
                          title={seleccion.has(n.id) ? "Quitar la corrección" : "Pedir corrección a este elemento"}
                          className={`inline-flex items-center gap-1 font-mono text-xs font-bold rounded-md px-1.5 py-0.5 border ${seleccion.has(n.id) ? "bg-estado-atencion-solido border-estado-atencion-solido text-white" : "border-dashed border-gray-400 hover:border-amber-600 hover:bg-estado-atencion-fondo " + (etiquetaId.includes("text-white") ? etiquetaId.replace("text-white", "text-white hover:text-estado-atencion") : "text-gray-600")}`}>
                          <span aria-hidden="true">{seleccion.has(n.id) ? "✓" : "○"}</span>{n.codigo}
                        </button>
                      ) : (
                        <span className={`inline-block font-mono text-xs font-bold rounded-md px-1.5 py-0.5 ${marcada ? "bg-estado-atencion-solido text-white" : etiquetaId}`}>{n.codigo}</span>
                      )}
                      {marcada && !revisando && <span className="block mt-1 text-[10px] font-bold uppercase tracking-wide text-estado-atencion">Requiere ajustes</span>}
                      {revisando && datos.plan.cambiados.includes(n.id) && <span className="block mt-1 text-[10px] font-bold uppercase tracking-wide text-estado-accion">Cambió</span>}
                    </td>
                    <td className="px-3 py-2.5" style={{ paddingLeft: `${0.75 + (n.nivel - 1) * 1.1}rem` }}>
                      {objetivoEditado?.id === n.id ? (
                        <span className="block space-y-1.5">
                          <input aria-label={`Objetivo ${n.codigo}`} value={objetivoEditado.titulo} maxLength={500}
                            onChange={(e) => setObjetivoEditado({ ...objetivoEditado, titulo: e.target.value })}
                            className="w-full h-9 border border-estado-atencion-borde rounded-md px-2 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20" />
                          {n.nivel === 2 && (
                            <textarea aria-label={`Descripción del objetivo ${n.codigo}`} value={objetivoEditado.descripcion} maxLength={1500} rows={2}
                              placeholder="Descripción del objetivo (opcional)"
                              onChange={(e) => setObjetivoEditado({ ...objetivoEditado, descripcion: e.target.value })}
                              className="w-full border border-estado-atencion-borde rounded-md px-2 py-1 text-xs font-normal bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 resize-y" />
                          )}
                          <span className="flex flex-wrap gap-2 items-center">
                            <button type="button" disabled={pendiente} onClick={guardarObjetivo} className="px-3 py-1 rounded-md bg-identidad text-white text-xs font-bold disabled:opacity-50">Guardar objetivo</button>
                            <button type="button" onClick={() => setObjetivoEditado(null)} className="px-3 py-1 rounded-md border border-gray-300 text-xs font-bold text-gray-700">Cancelar</button>
                            <span className="text-[11px] font-normal text-estado-atencion">El cambio se guarda también en los objetivos de la propuesta.</span>
                          </span>
                        </span>
                      ) : esObjetivo(n) ? (
                        <span className="block">
                          {n.titulo || <em className="text-gray-400">Objetivo sin título</em>}
                          {descripcionObjetivo(n) && descripcionObjetivo(n) !== n.titulo && (
                            <span className="block text-xs font-normal text-gray-600 mt-0.5">{descripcionObjetivo(n)}</span>
                          )}
                        </span>
                      ) : editable && n.nivel > 1 && !fijo(n) ? (
                        <input aria-label={`Título de ${n.codigo}`} value={n.titulo} placeholder={nombreNivel(n)} maxLength={500}
                          onChange={(e) => cambiar(actualizar(arbol, n.id, (x) => ({ ...x, titulo: e.target.value })))}
                          className="w-full h-8 border border-gray-200 rounded-md px-2 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20" />
                      ) : (
                        <span>
                          {n.titulo || <em className="text-gray-400">{nombreNivel(n)} sin título</em>}
                          {n.componente && opcionales.has(n.componente) && <span className="ml-1.5 text-[10px] font-normal text-gray-500">(opcional)</span>}
                        </span>
                      )}
                      {cambio && <span className="block mt-1"><Etiqueta tono="cerrado">{TEXTO_CAMBIO_NODO[cambio]}</Etiqueta></span>}
                      {!verOriginal && porAprobar.has(n.id) && <span className="block mt-1"><Etiqueta tono="espera">Cambio por aprobar</Etiqueta></span>}
                      {n.nivel === 2 && pideProductos !== "no" && (
                        editable ? (
                          <textarea aria-label={`Productos esperados de ${n.codigo}`} value={(n.productos ?? []).join("\n")} rows={Math.max(2, (n.productos ?? []).length)} maxLength={1500}
                            placeholder={`Productos esperados del objetivo, uno por línea${pideProductos === "opcional" ? " (opcional)" : ""}. Ejemplo: Estudio de tiempos`}
                            onChange={(e) => cambiar(actualizar(arbol, n.id, (x) => ({ ...x, productos: e.target.value.split("\n").slice(0, 15) })))}
                            className="mt-1 w-full border border-dashed border-gray-300 rounded-md px-2 py-1 text-[11px] font-normal bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 resize-y" />
                        ) : productosDe(n).length > 0 ? (
                          <span className="block text-[11px] font-normal text-gray-700 mt-0.5">Productos esperados: {productosDe(n).join(" · ")}</span>
                        ) : null
                      )}
                      {porSub && hoja && (() => {
                        const ps = periodosPlanificados(n, columnas);
                        return (
                          <span className={`block text-[10px] font-normal mt-0.5 ${ps.length ? "text-gray-500" : "text-estado-atencion"}`}>
                            {ps.length ? `Programada en: ${ps.map((p) => `P${p}`).join(", ")}` : "Sin programar en ningún período"}
                          </span>
                        );
                      })()}
                      {n.nivel === 4 && pideDocumento !== "no" && (
                        editable ? (
                          <input aria-label={`Documento que se entregará como prueba de ${n.codigo}`} value={n.documento ?? ""} maxLength={300}
                            placeholder={`Documento que se entregará como prueba${pideDocumento === "opcional" ? " (opcional)" : ""}`}
                            onChange={(e) => cambiar(actualizar(arbol, n.id, (x) => ({ ...x, documento: e.target.value })))}
                            className="mt-1 w-full h-7 border border-dashed border-gray-300 rounded-md px-2 text-[11px] bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20" />
                        ) : n.documento?.trim() ? (
                          <span className="block text-[11px] text-gray-500 mt-0.5">Documento: {n.documento}</span>
                        ) : null
                      )}
                      {revisando && anteriores[n.id] && !seleccion.has(n.id) && (
                        <span className="block mt-1 text-xs font-normal text-gray-500 whitespace-pre-wrap"><strong>Tu corrección anterior:</strong> {anteriores[n.id]}</span>
                      )}
                      {puedeAjustarObjetivo(n) && objetivoEditado?.id !== n.id && (
                        <button type="button" onClick={() => setObjetivoEditado({ id: n.id, titulo: n.nivel === 1 ? n.titulo : datos.objetivosPropuesta.especificos[indiceObjetivo.get(n.id) ?? -1]?.titulo || n.titulo, descripcion: descripcionObjetivo(n) })}
                          className="mt-1 inline-block text-xs font-bold text-identidad hover:underline">Editar objetivo</button>
                      )}
                    </td>
                    {equipoMultiple && (
                      <td className="px-3 py-2.5">
                        {asignable ? (
                          <select aria-label={`Responsable de ${n.codigo}`} value={n.responsable ?? ""} className="h-8 w-full border border-gray-200 rounded-md px-1 text-xs bg-white"
                            onChange={(e) => cambiar(actualizar(arbol, n.id, (x) => ({ ...x, responsable: e.target.value ? Number(e.target.value) : null })))}>
                            <option value="">Sin asignar</option>
                            {equipo.map((i) => <option key={i.id} value={i.id}>{nombre(i.id)}</option>)}
                          </select>
                        ) : (
                          <span className="text-gray-500">{n.nivel >= 2 ? nombre(resp.get(n.id)) : ""}</span>
                        )}
                      </td>
                    )}
                    {visibles.map((c) => (
                      <td key={c.i} className="px-2 py-2.5 text-right tabular-nums">
                        {hoja && editable ? (
                          etapa.presupuesto.activo ? (
                            <input aria-label={`Monto de ${n.codigo} en ${c.texto}`} type="number" min={0} step="0.01" value={n.montos[c.i] || ""}
                              onChange={(e) => setMonto(n, c.i, Number(e.target.value))}
                              className="w-full h-8 border border-gray-200 rounded-md px-1 text-right text-xs bg-white" />
                          ) : (
                            <input aria-label={`${n.codigo} se ejecuta en ${c.texto}`} type="checkbox" checked={(n.montos[c.i] ?? 0) > 0} onChange={(e) => setMonto(n, c.i, e.target.checked ? 1 : 0)} />
                          )
                        ) : etapa.presupuesto.activo ? dinero(totales[c.i], etapa.presupuesto.moneda)
                          : totales[c.i] > 0 ? <span className="inline-block w-full h-2.5 bg-gray-500 rounded-sm" aria-label="Se ejecuta" /> : ""}
                      </td>
                    ))}
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold">{etapa.presupuesto.activo ? dinero(totales.reduce((a, b) => a + b, 0), etapa.presupuesto.moneda) : ""}</td>
                    {conAcciones && <td className="px-2 py-2.5 text-right whitespace-nowrap">
                      {puedeAgregar(n) && (
                        <button type="button" onClick={() => agregar(n)} className="text-[11px] font-bold text-identidad hover:underline mr-2">+ {hijoDe(n)}</button>
                      )}
                      {puedeQuitar(n) && (
                        <button type="button" aria-label={`Quitar ${n.codigo}`} onClick={() => { if (n.hijos.length === 0 || window.confirm(`¿Quitar ${n.codigo} y todo lo que contiene?`)) cambiar(quitar(arbol, n.id)); }}
                          className="text-[11px] font-bold text-gray-400 hover:text-estado-urgente">Quitar</button>
                      )}
                    </td>}
                  </tr>
                  {(revisando ? seleccion.has(n.id) : !!anteriores[n.id]) && (
                    <tr className={revisando || porAjustar(n.id) ? "bg-estado-atencion-fondo" : "bg-gray-50"}>
                      <td className="border-l-4 border-l-estado-atencion-solido" />
                      <td colSpan={columnasTotales - 1} className="px-3 pb-3 pt-1" style={{ paddingLeft: `${0.75 + (n.nivel - 1) * 1.1}rem` }}>
                        {revisando && <p className="text-xs font-bold text-estado-atencion">Corrección solicitada para {n.codigo} · {nombreNivel(n)}</p>}
                        <ComentarioPlan key={n.id} propuestaId={datos.propuesta.id} seccion={n.id} etiqueta={`${nombreNivel(n)} ${n.codigo}`} editable={revisando} abierto
                          inicial={borrador[n.id]} anterior={anteriores[n.id]} cambio={false}
                          onCambio={(s, t) => setBorrador((b) => ({ ...b, [s]: t }))} />
                      </td>
                    </tr>
                  )}
                  {conMetodologia && (
                    <tr>
                      <td />
                      <td colSpan={columnasTotales - 1} className="px-2 pb-2" style={{ paddingLeft: `${0.5 + (n.nivel - 1) * 0.9}rem` }}>
                        <MetodologiaObjetivo nodo={n} objetivo={buscarPadre(arbol, n.id)?.titulo ?? ""} editable={editable} propuestaId={datos.propuesta.id}
                          fuentes={datos.metodologia!.fuentes} citadas={citadas} registroEditable={rol === "lider" && editableEstado} protocolo={datos.metodologia!.protocolo}
                          onChange={(m) => cambiar(actualizar(arbol, n.id, (x) => ({ ...x, metodologia: m })))} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {vista !== 0 && !mostrado && <p className="text-sm text-muted">Este integrante todavía no tiene actividades a su cargo.</p>}
        {vista !== 0 && <p className="text-[11px] text-muted">Plan individual: el plan general filtrado por responsable. Para editar, vuelve a la vista General.</p>}
      </section>

      {original && cambiosPlan && <CambiosPlanEquipo datos={datos} cambios={cambiosPlan} />}

      {equipoMultiple && etapa.equipo.panelCarga && (
        <section className="bg-white border border-border rounded-xl p-5 shadow-xs">
          <h2 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">Carga por integrante</h2>
          <div className="grid sm:grid-cols-3 gap-2">
            {carga.map((c) => (
              <div key={c.integrante} className="border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-600">
                <div className="font-bold text-gray-800 text-sm">{equipo.find((i) => i.id === c.integrante)?.nombre}</div>
                {investigacion ? `${c.objetivos} objetivos · ${c.actividades} subactividades` : `${c.objetivos} objetivos · ${c.macroactividades} macro · ${c.actividades} actividades`}
                {etapa.presupuesto.activo && <div>Presupuesto: {dinero(c.monto, etapa.presupuesto.moneda) || "—"}</div>}
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted mt-2">El sistema no decide si el reparto es equitativo: lo revisa el asesor al aprobar el plan.</p>
        </section>
      )}

      {revisando && seleccion.size > 0 && (
        <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-xl border border-estado-accion-borde bg-white px-4 py-3 text-gray-900 shadow-xl print:hidden">
          <span className="text-sm font-bold">{seleccion.size} elemento{seleccion.size === 1 ? "" : "s"} con corrección</span>
          <a href="#decision-plan" className="inline-flex shrink-0 items-center rounded-lg bg-identidad px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-identidad-hover">Ir a la decisión</a>
        </div>
      )}
      {rol === "asesor" && estado === "enviado" && (
        <section id="decision-plan" className="scroll-mt-24 bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
          <h2 className="font-bold text-card-dark">{prot ? "Dictamen del protocolo y el plan de trabajo" : "Revisión del plan"}</h2>
          <p className="text-xs text-muted">
            Selecciona el ID de cada elemento que deba corregirse y escribe la observación debajo de su fila{prot ? "; los capítulos se comentan en la pestaña del protocolo" : ""}. El equipo verá esas filas marcadas «Requiere ajustes».
            Todo se guarda solo hasta que registres la decisión.{prot ? " El dictamen general es por escrito, también al aprobar." : ""}
          </p>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-card-dark">
              {seleccionados.length ? `Correcciones en el plan: ${seleccionados.length}` : "Todavía no seleccionaste elementos del plan."}
              {prot && ` · Capítulos del protocolo comentados: ${enCapitulos}`}
              {datos.plan.cambiados.length > 0 && <span className="ml-2 font-semibold text-estado-accion">{datos.plan.cambiados.length} elemento(s) cambiaron desde tu revisión anterior.</span>}
            </p>
            {seleccionados.length > 0 && (
              <ul className="space-y-1">
                {seleccionados.map((n) => (
                  <li key={n.id} className="flex items-start gap-2 text-xs rounded-lg border border-estado-atencion-borde bg-estado-atencion-fondo px-2.5 py-1.5">
                    <button type="button" onClick={() => irAFila(n.id)} className="shrink-0 font-mono font-bold rounded bg-estado-atencion-solido text-white px-1.5 hover:opacity-90" title="Ir a la fila">{n.codigo}</button>
                    <span className="min-w-0">
                      <span className="font-bold">{nombreNivel(n)}: {n.titulo || "sin título"}</span>
                      <span className={`block whitespace-pre-wrap ${borrador[n.id]?.trim() ? "text-gray-800" : "italic text-estado-atencion"}`}>
                        {borrador[n.id]?.trim() || "Sin observación: escríbela en la fila o no se enviará."}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {etapa.aprobacion.validaSupervisor && <p className="text-xs text-muted">Recuerda: el supervisor de la institución valida el plan y queda documentado en tu informe de primer contacto.</p>}
          <textarea value={comentario} onChange={(e) => cambiarGeneral(e.target.value)} rows={3} aria-label="Comentario general para el equipo"
            placeholder={prot ? "Dictamen general escrito para el equipo (obligatorio)" : "Comentario general para el equipo (opcional si comentaste los elementos)"}
            className="w-full p-3 rounded-lg border border-gray-300 text-sm" />
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" disabled={pendiente} onClick={() => ejecutar(() => revisarPlanTrabajo(datos.propuesta.id, "observar", comentario, borrador), "Observaciones enviadas al equipo.")}
              className="px-4 py-2 rounded-lg text-sm font-bold border border-border text-gray-800 bg-white hover:bg-gray-50 disabled:opacity-50">
              Pedir ajustes
            </button>
            <button type="button" disabled={pendiente} onClick={() => { if (window.confirm(`¿Aprobar ${queSeEnvia} del equipo?`)) ejecutar(() => revisarPlanTrabajo(datos.propuesta.id, "aprobar", comentario, borrador), prot ? "Protocolo y plan aprobados." : "Plan aprobado."); }}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-identidad hover:bg-identidad-hover text-white disabled:opacity-50">
              {prot ? "Aprobar protocolo y plan" : "Aprobar plan"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
