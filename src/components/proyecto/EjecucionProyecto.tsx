"use client";

// Ejecución del proyecto en equipo (entregas P4 y P5). Mismo diseño que "Reportes de actividades" de pasantía:
// encabezado, tarjeta de avance, actividades por pestañas (Período actual / Próximas / Completadas / Equipo) con su
// estado y apartados, y tarjetas de los informes del período. Cada actividad se registra en su propia página
// (RegistroActividadProyecto). Reglas: etapa de ejecución de la ficha; el servidor valida todo otra vez.
import { fechaEntregaInforme, TEXTO_ENTREGA_INFORME } from "@/lib/entregaInforme";
import Link from "next/link";
import Aviso from "@/components/ui/Aviso";
import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enviarInformeGeneral, enviarInformeIndividual, type DatosEjecucion } from "@/app/actions/ejecucionProyecto";
import { actividadesDelPeriodo, adelantable, arrastradasAlPeriodo, avancePorNodo, ganttPlan, planIndividual, productosDe, responsables, type NodoPlan } from "@/lib/fichas/planTrabajo";
import GanttProyecto from "./GanttProyecto";
import { avanceObjetivo, ESTADO_ENTREGA, quienesEntregan } from "@/lib/fichas/entregasObjetivo";
import { entradasBitacora, etiquetaModificacion, TIPOS_MODIFICACION } from "@/lib/fichas/bitacora";
import { textosModalidad } from "@/lib/fichas/textosModalidad";
import { avancesEnviados, ESTADO_ELEMENTO, estadoElemento, procesoPorObjetivo, type EstadoElemento } from "@/lib/fichas/elementosEjecucion";
import { esCronogramaInvestigacion } from "@/lib/fichas/tipos";
import type { CambioDeBitacora } from "@/app/actions/cambiosPlan";
import { EstadoCambioBitacora } from "./ModificacionCampo";

export const ESTADO_ACTIVIDAD: Record<string, { label: string; badge: string; accion: string }> = {
  pendiente: { label: "Sin registrar", badge: "bg-slate-100 text-slate-600 border-slate-300", accion: "Registrar" },
  borrador: { label: "Borrador", badge: "bg-slate-100 text-slate-700 border-slate-300", accion: "Continuar" },
  enviado: { label: "Enviada", badge: "bg-blue-50 text-blue-800 border-blue-200", accion: "Ver" },
  observado: { label: "Con observaciones", badge: "bg-amber-50 text-amber-900 border-amber-300", accion: "Corregir" },
  aprobado: { label: "Aprobada", badge: "bg-emerald-50 text-emerald-800 border-emerald-200", accion: "Ver" },
};

const ESTADO_INFORME: Record<string, { label: string; badge: string }> = {
  pendiente: { label: "Sin entregar", badge: "bg-slate-100 text-slate-700 border-slate-300" },
  enviado: { label: "Enviado, en revisión", badge: "bg-blue-50 text-blue-800 border-blue-200" },
  observado: { label: "Con correcciones", badge: "bg-amber-50 text-amber-900 border-amber-300" },
  aprobado: { label: "Aprobado", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

const fechaCorta = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "short" }) : "");
const fechaLarga = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" }) : "—");
const palabras = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const tarjeta = "bg-white border border-slate-200 rounded-2xl shadow-sm";

/** Ruta de la actividad en el plan: objetivo específico › macroactividad › actividad. */
export function rutaEnPlan(raiz: NodoPlan, id: string): NodoPlan[] {
  const rec = (n: NodoPlan, camino: NodoPlan[]): NodoPlan[] | null => {
    if (n.id === id) return [...camino, n];
    for (const h of n.hijos) {
      const r = rec(h, [...camino, n]);
      if (r) return r;
    }
    return null;
  };
  return (rec(raiz, []) ?? []).slice(1);
}

/** Enlace a la entrega de productos de un objetivo específico, según el rol. */
export function enlaceObjetivo(datos: DatosEjecucion, nodoId: string) {
  const id = datos.plan.propuesta.id;
  return datos.plan.rol === "asesor"
    ? `/asesor/ejecucion/${id}/objetivo?nodo=${encodeURIComponent(nodoId)}`
    : `/egresado/ejecucion/objetivo?id=${id}&nodo=${encodeURIComponent(nodoId)}`;
}

/**
 * Productos por objetivo específico (notas del 13-nov-2026): una tarjeta por objetivo con su avance y el estado de la
 * entrega. Se entrega cuando todas sus actividades llegan al 100 %; el asesor revisa productos y conclusión juntos.
 */
function ProductosPorObjetivo({ datos }: { datos: DatosEjecucion }) {
  const { plan, registros, entregas } = datos;
  const esAsesor = plan.rol === "asesor";
  const nombre = (id: number) => plan.equipo.find((i) => i.id === id)?.nombre ?? "";
  const objetivos = plan.plan.arbol.hijos;
  const aprobados = entregas.filter((e) => e.estado === "aprobado").length;
  return (
    <div className={`${tarjeta} p-5 space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Productos por objetivo</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5 max-w-2xl">
            Cuando todas las actividades de un objetivo llegan al 100 %, quien lo tiene a cargo entrega los productos prometidos en el plan y la conclusión del objetivo.
            {esAsesor ? " Revise que estén los productos prometidos y que la conclusión responda al objetivo." : " No hay fecha fija: se entregan cuando el objetivo se completa."}
          </p>
        </div>
        <Pastilla clase="bg-slate-50 text-slate-700 border-slate-300">{aprobados} de {objetivos.length} objetivos aprobados</Pastilla>
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {objetivos.map((o) => {
          const entrega = entregas.find((e) => e.nodoId === o.id);
          const av = avanceObjetivo(o, registros);
          const estado = entrega?.estado ?? (av.completo ? "pendiente" : "bloqueada");
          const info = ESTADO_ENTREGA[estado];
          const productos = productosDe(o);
          const propia = quienesEntregan(plan.plan.arbol, o.id).includes(plan.miId);
          const accion = esAsesor
            ? (estado === "enviado" ? "Revisar" : "Ver")
            : propia && av.completo && ["pendiente", "borrador", "observado"].includes(estado)
              ? (estado === "observado" ? "Corregir" : estado === "borrador" ? "Continuar" : "Entregar")
              : "Ver";
          return (
            <li key={o.id} className={`rounded-xl border px-4 py-3 space-y-2 ${estado === "enviado" && esAsesor ? "border-blue-300 bg-blue-50/30" : "border-slate-200 bg-slate-50"}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-800"><span className="font-mono text-unicaes">{o.codigo}</span> {o.titulo}</p>
                <Pastilla clase={info.badge}>{info.label}</Pastilla>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden" aria-label={`Actividades al 100 % de ${o.codigo}`}>
                <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${av.actividades ? Math.round((av.alCien / av.actividades) * 100) : 0}%` }} />
              </div>
              <p className="text-[10px] text-slate-500 font-semibold">
                {av.alCien} de {av.actividades} actividades al 100 %{plan.equipo.length > 1 ? ` · ${quienesEntregan(plan.plan.arbol, o.id).map(nombre).join(", ")}` : ""}
              </p>
              {productos.length > 0 && <p className="text-[11px] text-slate-700 font-semibold">Productos: {productos.join(" · ")}</p>}
              <div className="flex justify-end">
                <Link href={enlaceObjetivo(datos, o.id)} className={`text-[11px] font-extrabold ${accion === "Ver" ? "text-slate-600" : "text-unicaes"} hover:underline`}>{accion}</Link>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Cronograma de investigación (notas del 19-nov-2026, E3): el proceso de cada objetivo por sus elementos (metodología,
 * desarrollo, resultados, conclusiones preliminares, discusión) y el bloque de preparación del informe final. Cada
 * elemento queda validado cuando su último registro llega al 100 % y el asesor lo aprueba; el objetivo se cierra cuando
 * lo están todos los que cuentan (la discusión, solo si se usó).
 */
function ProcesoPorObjetivo({ datos }: { datos: DatosEjecucion }) {
  const { plan, registros, periodoActual } = datos;
  const esAsesor = plan.rol === "asesor";
  const procesos = procesoPorObjetivo(plan.plan.arbol, registros);
  const objetivos = procesos.filter((p) => !p.nodo.cierre);
  const cerrados = objetivos.filter((p) => p.cerrado).length;
  // Período en que se abre el registro de una hoja: el de su último registro o el primero planificado. Si todavía no
  // llega (y no se puede adelantar), no hay enlace.
  const periodoDe = (n: NodoPlan): { periodo: number; abierto: boolean } => {
    const r = registros.filter((x) => x.nodoId === n.id).sort((a, b) => b.periodo - a.periodo)[0];
    if (r) return { periodo: r.periodo, abierto: true };
    const planes = plan.columnas.map((c, i) => ((n.montos[i] ?? 0) > 0 ? c.periodo : 0)).filter((x) => x > 0);
    const primero = planes.length ? Math.min(...planes) : periodoActual;
    if (primero <= periodoActual) return { periodo: primero, abierto: true };
    return { periodo: datos.adelantar ? periodoActual : primero, abierto: datos.adelantar };
  };
  const Fila = ({ n, estado, avance, cuenta, sub }: { n: NodoPlan; estado: EstadoElemento; avance: number; cuenta: boolean; sub?: boolean }) => (
    <li className={`flex flex-wrap items-center gap-2 py-1.5 ${sub ? "pl-6" : ""}`}>
      <span className="font-mono text-[11px] text-unicaes w-16 shrink-0">{n.codigo}</span>
      <span className={`flex-1 min-w-[10rem] text-xs ${sub ? "text-slate-600" : "font-bold text-slate-800"}`}>
        {n.titulo || "Sin título"}
        {!cuenta && <span className="ml-1.5 text-[10px] font-semibold text-slate-400">(opcional; no se usó, no cuenta)</span>}
      </span>
      <span className="text-[11px] font-bold text-slate-500 tabular-nums w-10 text-right">{avance}%</span>
      <Pastilla clase={ESTADO_ELEMENTO[estado].badge}>{ESTADO_ELEMENTO[estado].label}</Pastilla>
      {n.hijos.length === 0 && (periodoDe(n).abierto ? (
        <Link href={enlaceActividad(datos, n.id, periodoDe(n).periodo)} className="text-[11px] font-extrabold text-unicaes hover:underline w-16 text-right">
          {esAsesor
            ? (registros.some((r) => r.nodoId === n.id && r.estado === "enviado") ? "Revisar" : "Ver")
            : (["sin_iniciar", "en_curso", "observado"].includes(estado) ? "Registrar" : "Ver")}
        </Link>
      ) : (
        <span className="text-[11px] font-bold text-slate-400 w-16 text-right">Período {periodoDe(n).periodo}</span>
      ))}
    </li>
  );
  return (
    <div className={`${tarjeta} p-5 space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Proceso por objetivo</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5 max-w-2xl">
            Cada objetivo se cumple por los elementos de su proceso metodológico. Cada elemento pesa lo mismo en el avance del objetivo
            (con los 4 obligatorios, 25 % cada uno; la discusión solo cuenta si se usa) y queda validado cuando llega al 100 % y el asesor lo aprueba.
            {esAsesor ? " Valide la metodología aplicada y cada elemento al concluirlo." : ""}
          </p>
        </div>
        <Pastilla clase="bg-slate-50 text-slate-700 border-slate-300">{cerrados} de {objetivos.length} objetivos validados</Pastilla>
      </div>
      <ul className="space-y-3">
        {procesos.map((p) => (
          <li key={p.nodo.id} className={`rounded-xl border px-4 py-3 space-y-2 ${p.nodo.cierre ? "border-amber-200 bg-amber-50/40" : "border-slate-200 bg-slate-50"}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-800"><span className="font-mono text-unicaes">{p.nodo.codigo}</span> {p.nodo.titulo}</p>
              <Pastilla clase={p.cerrado ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-white text-slate-600 border-slate-300"}>
                {p.cerrado ? (p.nodo.cierre ? "Concluido" : "Objetivo validado") : `${p.avance}% de avance`}
              </Pastilla>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden" aria-label={`Avance de ${p.nodo.codigo}`}>
              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${p.avance}%` }} />
            </div>
            <ul className="divide-y divide-slate-200/70">
              {p.elementos.map((e) => (
                <Fragment key={e.nodo.id}>
                  <Fila n={e.nodo} estado={e.estado} avance={e.avance} cuenta={e.cuenta} />
                  {e.nodo.hijos.map((s) => (
                    <Fila key={s.id} n={s} estado={estadoElemento(s, registros)} avance={avancePorNodo(s, avancesEnviados(registros)).get(s.id) ?? 0} cuenta sub />
                  ))}
                </Fragment>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Bitácora o reporte de modificaciones (notas del 13-nov-2026): los cambios y acontecimientos que el equipo reportó en
 * sus actividades y objetivos, en orden y con su índice. Todos la ven: tiempo, recursos y alcance son lo que se gerencia.
 */
function Bitacora({ datos, cambios }: { datos: DatosEjecucion; cambios: CambioDeBitacora[] }) {
  const entradas = entradasBitacora({ arbol: datos.plan.plan.arbol, registros: datos.registros, entregas: datos.entregas });
  // Investigación (notas del 19-nov-2026): los cambios en el camino los acepta el asesor al aprobar el registro que los reporta.
  const investigacion = esCronogramaInvestigacion(datos.plan.etapa);
  const conteo = TIPOS_MODIFICACION.map((t) => ({ t, n: entradas.filter((e) => e.tipo === t.valor).length })).filter((x) => x.n > 0);
  return (
    <div className={`${tarjeta} p-5 space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Reporte de modificaciones (bitácora)</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5 max-w-2xl">
            {investigacion
              ? "En una investigación es normal encontrar un impasse o un supuesto que no se había analizado: cada cambio se documenta y justifica aquí, y lo acepta el asesor al aprobar el registro que lo reporta. "
              : "Cambios frente a lo planificado que se reportaron al enviar las actividades y los objetivos: tiempo, recursos y costos, alcance u otros acontecimientos."}
            Se anexa a los informes del período y al informe final.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {conteo.length === 0 ? <Pastilla clase="bg-slate-50 text-slate-600 border-slate-300">Sin modificaciones</Pastilla>
            : conteo.map((x) => <Pastilla key={x.t.valor} clase="bg-amber-50 text-amber-900 border-amber-200">{x.t.etiqueta}: {x.n}</Pastilla>)}
        </div>
      </div>
      {entradas.length > 0 && (
        <ol className="divide-y divide-slate-100 border border-slate-200 rounded-xl text-xs">
          {entradas.map((e, i) => (
            <li key={i} className="px-3 py-2 flex flex-col sm:flex-row gap-1 sm:gap-3">
              <span className="text-[10px] font-bold text-slate-400 w-16 shrink-0">Período {e.periodo}</span>
              <span className="font-mono text-[11px] text-unicaes w-20 shrink-0">{e.codigo}</span>
              <span className="flex-1 text-slate-700"><strong className="text-slate-800">{etiquetaModificacion(e.tipo)}.</strong> {e.texto}
                {cambios.filter((c) => (e.origen === "actividad" ? c.registroId : c.entregaId) === e.origenId).map((c) => <span key={c.id} className="block mt-1"><EstadoCambioBitacora cambio={c} /></span>)}
              </span>
              {investigacion && (
                <Pastilla clase={"self-start " + (e.estado === "aprobado" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : e.estado === "observado" ? "bg-amber-50 text-amber-900 border-amber-300" : "bg-blue-50 text-blue-800 border-blue-200")}>
                  {e.estado === "aprobado" ? "Aceptada por el asesor" : e.estado === "observado" ? "Observada" : "Por aceptar"}
                </Pastilla>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Enlace a la página de registro de una actividad, según el rol. */
export function enlaceActividad(datos: DatosEjecucion, nodoId: string, periodo: number) {
  const id = datos.plan.propuesta.id;
  // Revisión del asesor R2: lo enviado se revisa en su lote; lo demás se consulta en la vista de la actividad.
  const enviado = datos.plan.rol === "asesor" ? datos.registros.find((r) => r.nodoId === nodoId && r.periodo === periodo && r.estado === "enviado") : undefined;
  if (enviado) return `/asesor/ejecucion/${id}/revision?registro=${enviado.id}`;
  return datos.plan.rol === "asesor"
    ? `/asesor/ejecucion/${id}/actividad?nodo=${encodeURIComponent(nodoId)}&periodo=${periodo}`
    : `/egresado/ejecucion/actividad?id=${id}&nodo=${encodeURIComponent(nodoId)}&periodo=${periodo}`;
}

function Pastilla({ clase, children }: { clase: string; children: React.ReactNode }) {
  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border whitespace-nowrap ${clase}`}>{children}</span>;
}

type Pestana = "actual" | "proximas" | "completadas" | "equipo" | "revisar";

export default function EjecucionProyecto({ datos, cambiosBitacora = [] }: { datos: DatosEjecucion; /** CC5: cambios al plan propuestos desde la bitácora. */ cambiosBitacora?: CambioDeBitacora[] }) {
  const { plan, periodos, periodoActual, registros, reglas } = datos;
  const t = textosModalidad(plan.propuesta.tipo);
  const arbol = plan.plan.arbol;
  const individual = plan.equipo.length === 1;
  const esAsesor = plan.rol === "asesor";
  const [pestana, setPestana] = useState<Pestana>(esAsesor ? "revisar" : "actual");
  const [periodoEquipo, setPeriodoEquipo] = useState(periodoActual);
  const [conSub, setConSub] = useState(false);
  // Cronograma: todo el equipo (null) o la parte de un integrante (notas del 13-nov-2026: "Mi avance" y el de los demás).
  const [verDe, setVerDe] = useState<number | null>(null);

  const resp = useMemo(() => responsables(arbol), [arbol]);
  const regDe = (nodoId: string, periodo: number) => registros.find((r) => r.nodoId === nodoId && r.periodo === periodo);
  const nombre = (id: number | null | undefined) => plan.equipo.find((i) => i.id === id)?.nombre ?? "";
  // Avance acumulado: el último avance enviado de cada actividad; los niveles superiores promedian.
  const avance = useMemo(() => {
    const ultimo = new Map<string, { periodo: number; avance: number }>();
    for (const r of registros) {
      if (r.avance === null || r.estado === "borrador") continue;
      const u = ultimo.get(r.nodoId);
      if (!u || r.periodo > u.periodo) ultimo.set(r.nodoId, { periodo: r.periodo, avance: r.avance });
    }
    return avancePorNodo(arbol, new Map([...ultimo].map(([k, v]) => [k, v.avance])), { periodo: periodoActual, columnas: plan.columnas });
  }, [registros, arbol, periodoActual, plan.columnas]);

  // Actividades (actividad + período) de todo el plan, para las pestañas. En los períodos abiertos se suman las que
  // vienen incompletas de uno anterior (la ficha pide avance): el resto de la actividad sigue en el período.
  const arrastre = useMemo(
    () => new Map(periodos.map((p) => [p.numero, reglas.avance && p.numero <= periodoActual ? arrastradasAlPeriodo(arbol, p.numero, plan.columnas, registros) : new Map<string, { desde: number; avance: number }>()])),
    [periodos, periodoActual, reglas.avance, arbol, plan.columnas, registros]
  );
  const todas = useMemo(
    () =>
      periodos.flatMap((p) =>
        actividadesDelPeriodo(arbol, p.numero, plan.columnas, reglas.avance && p.numero <= periodoActual ? registros : null).map((a) => ({ a, periodo: p.numero }))
      ),
    [periodos, periodoActual, reglas.avance, arbol, plan.columnas, registros]
  );
  const mias = todas.filter((x) => resp.get(x.a.id) === plan.miId);
  const estadoDe = (x: { a: NodoPlan; periodo: number }) => regDe(x.a.id, x.periodo)?.estado ?? "pendiente";
  const actual = mias.filter((x) => x.periodo === periodoActual);
  const proximas = mias.filter((x) => x.periodo > periodoActual);
  const completadas = (esAsesor ? todas : mias).filter((x) => ["enviado", "aprobado"].includes(estadoDe(x)) && (esAsesor ? estadoDe(x) === "aprobado" : true));
  const porRevisar = todas.filter((x) => estadoDe(x) === "enviado");
  const equipo = todas.filter((x) => x.periodo === periodoEquipo);

  const enviadasProyecto = todas.filter((x) => x.periodo <= periodoActual && ["enviado", "aprobado"].includes(estadoDe(x))).length;
  const planificadasHastaHoy = todas.filter((x) => x.periodo <= periodoActual).length;
  const avanceProyecto = avance.get(arbol.id) ?? 0;
  // La parte de un integrante: sus ramas del plan, con el avance calculado solo sobre lo suyo.
  const raizGantt = useMemo(() => (verDe === null ? arbol : planIndividual(arbol, verDe)), [arbol, verDe]);
  const gantt = useMemo(
    () => (raizGantt ? ganttPlan(raizGantt, plan.columnas, reglas.avance ? registros : [], periodos.length, periodoActual) : []),
    [raizGantt, plan.columnas, reglas.avance, registros, periodos.length, periodoActual]
  );
  const avanceDe = useMemo(() => {
    const ultimo = new Map<string, { periodo: number; avance: number }>();
    for (const r of registros) {
      if (r.avance === null || r.estado === "borrador") continue;
      const u = ultimo.get(r.nodoId);
      if (!u || r.periodo > u.periodo) ultimo.set(r.nodoId, { periodo: r.periodo, avance: r.avance });
    }
    const hojas = new Map([...ultimo].map(([k, v]) => [k, v.avance]));
    return new Map(plan.equipo.map((i) => {
      const suyo = planIndividual(arbol, i.id);
      return [i.id, suyo ? (avancePorNodo(suyo, hojas).get(suyo.id) ?? 0) : 0];
    }));
  }, [registros, plan.equipo, arbol]);
  const p = periodos[periodoActual - 1];

  const pestanas: { id: Pestana; label: string; total: number }[] = esAsesor
    ? [
        { id: "revisar", label: "Por revisar", total: porRevisar.length },
        { id: "equipo", label: individual ? "Por período" : "Equipo por período", total: equipo.length },
        { id: "completadas", label: "Aprobadas", total: completadas.length },
      ]
    : [
        { id: "actual", label: "Período actual", total: actual.length },
        { id: "proximas", label: "Próximas", total: proximas.length },
        { id: "completadas", label: "Completadas", total: completadas.length },
        ...(individual ? [] : [{ id: "equipo" as const, label: "Equipo", total: equipo.length }]),
      ];

  const filaActividad = (x: { a: NodoPlan; periodo: number }) => {
    const r = regDe(x.a.id, x.periodo);
    const estado = r?.estado ?? "pendiente";
    const info = ESTADO_ACTIVIDAD[estado] ?? ESTADO_ACTIVIDAD.pendiente;
    // Mismo orden que el registro (notas del 13-nov-2026): fechas, qué se hizo, resultado, evidencias y, al final, el avance.
    const indicadores = [
      { label: r?.fechaInicio && r?.fechaFin ? `Del ${fechaCorta(r.fechaInicio)} al ${fechaCorta(r.fechaFin)}` : "Fechas", ok: !!(r?.fechaInicio && r?.fechaFin) },
      { label: `Qué se hizo (${palabras(r?.acciones ?? "")} palabras)`, ok: !!r?.acciones.trim() },
      { label: `Resultado (${palabras(r?.resultado ?? "")} palabras)`, ok: !!r?.resultado.trim() },
      ...(reglas.marcoTeorico === "obligatorio" ? [{ label: "Marco teórico", ok: !!r?.marcoTeorico.trim() }] : []),
      ...(datos.evidencias.max > 0 ? [{ label: `Evidencias (${r?.evidencias.length ?? 0})`, ok: (r?.evidencias.length ?? 0) >= Math.max(1, datos.evidencias.min) }] : []),
      ...(reglas.avance
        ? [x.a.nivel === 5
            ? { label: r?.avance === 100 ? "Terminada" : "Sin terminar", ok: r?.avance != null }
            : { label: `Avance ${r?.avance ?? 0}%`, ok: r?.avance != null }]
        : []),
    ];
    const completos = indicadores.filter((i) => i.ok).length;
    const propia = resp.get(x.a.id) === plan.miId;
    const accion = esAsesor ? (estado === "enviado" ? "Revisar" : "Ver") : propia ? info.accion : "Ver";
    const bloqueada = !esAsesor && x.periodo > periodoActual;
    // Notas del 13-nov-2026: una actividad de un período siguiente se puede adelantar al período abierto.
    const adelantada = bloqueada && registros.some((y) => y.nodoId === x.a.id && y.periodo === periodoActual);
    const terminadaAntes = bloqueada && !adelantada && registros.some((y) => y.nodoId === x.a.id && y.periodo <= periodoActual && y.estado !== "borrador" && y.avance === 100);
    const puedeAdelantar = bloqueada && propia && datos.adelantar && !adelantada && adelantable(arbol, x.a.id, periodoActual, plan.columnas, registros);
    const vieneDe = arrastre.get(x.periodo)?.get(x.a.id);
    return (
      <li key={`${x.a.id}-${x.periodo}`} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold text-slate-500">{x.a.codigo}</span>
            <Pastilla clase={adelantada || terminadaAntes ? "bg-sky-50 text-sky-800 border-sky-200" : bloqueada ? "bg-slate-50 text-slate-400 border-slate-200" : info.badge}>
              {adelantada ? "Adelantada" : terminadaAntes ? "Terminada" : puedeAdelantar ? "Período siguiente" : bloqueada ? "Bloqueada" : info.label}
            </Pastilla>
            <span className="text-[10px] font-bold text-slate-400">Período {x.periodo}</span>
            {vieneDe && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold border bg-amber-50 text-amber-900 border-amber-200" title="No se completó en su período: el resto se ejecuta en este.">
                Viene del período {vieneDe.desde} con {vieneDe.avance}%
              </span>
            )}
            {(esAsesor || !propia) && !individual && <span className="text-[10px] font-bold text-slate-500">· {nombre(resp.get(x.a.id))}</span>}
          </div>
          <p className={`text-xs font-bold ${bloqueada ? "text-slate-400" : "text-slate-800"}`}>{x.a.titulo || "Actividad sin título"}</p>
          <p className="text-[11px] text-slate-500 font-semibold">{rutaEnPlan(arbol, x.a.id).slice(0, -1).map((n) => n.titulo).join(" › ")}</p>
          {!bloqueada && (
            <div className="flex flex-wrap items-center gap-1.5">
              {indicadores.map((i) => (
                <span key={i.label} className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${i.ok ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-white text-slate-400 border-slate-200"}`}>
                  {i.label}
                </span>
              ))}
              <span className="text-[10px] text-slate-400 font-semibold">{completos} de {indicadores.length} apartados completos</span>
            </div>
          )}
          {r?.comentarioAsesor && estado === "observado" && <p className="text-[11px] text-amber-800 font-semibold">Observación del asesor: {r.comentarioAsesor}</p>}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {r?.enviadoEn && <span className="text-[10px] text-slate-400 font-semibold">Enviada: {new Date(r.enviadoEn).toLocaleDateString("es-SV", { day: "numeric", month: "short", year: "numeric" })}</span>}
          {puedeAdelantar ? (
            <span className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 font-semibold hidden sm:inline">Planificada desde el {fechaCorta(periodos[x.periodo - 1]?.desde ?? null)}</span>
              <Link href={enlaceActividad(datos, x.a.id, periodoActual)} title="Registrarla ya, en el período actual"
                className="px-4 py-2 rounded-lg text-xs font-bold border border-unicaes text-unicaes hover:bg-red-50 transition-colors">
                Adelantar
              </Link>
            </span>
          ) : adelantada ? (
            <span className="text-[11px] text-sky-800 font-semibold">Adelantada al período {periodoActual}</span>
          ) : terminadaAntes ? (
            <span className="text-[11px] text-emerald-700 font-semibold">Terminada por adelantado</span>
          ) : bloqueada ? (
            <span className="text-[11px] text-slate-400 font-semibold">Se habilita el {fechaCorta(periodos[x.periodo - 1]?.desde ?? null)}</span>
          ) : propia || ["enviado", "observado", "aprobado"].includes(estado) ? (
            <Link href={enlaceActividad(datos, x.a.id, x.periodo)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${accion === "Ver" ? "border border-slate-200 text-slate-700 hover:bg-slate-100" : "bg-unicaes hover:bg-unicaes-hover text-white"}`}>
              {accion}
            </Link>
          ) : (
            <span className="text-[11px] text-slate-400 font-semibold">Sin registro</span>
          )}
        </div>
      </li>
    );
  };

  const lista = pestana === "actual" ? actual : pestana === "proximas" ? proximas : pestana === "completadas" ? completadas : pestana === "revisar" ? porRevisar : equipo;
  const vacio: Record<Pestana, string> = {
    actual: "No tiene actividades planificadas en el período actual.",
    proximas: "No tiene actividades en períodos posteriores.",
    completadas: esAsesor ? "Todavía no hay actividades aprobadas." : "Todavía no ha enviado actividades.",
    equipo: "No hay actividades planificadas en este período.",
    revisar: "No hay registros pendientes de revisión.",
  };

  return (
    <div className="space-y-6">
      {datos.soloLectura && (
        <Aviso tono="hecho" titulo="Proceso finalizado con éxito">
          La ejecución queda para consulta: las actividades, los productos y los informes ya no se registran ni se revisan.
        </Aviso>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Ejecución {t.del}</h1>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {t.Nombre} como Trabajo de Graduación · Propuesta #{plan.propuesta.id} · {plan.propuesta.titulo}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={esAsesor ? `/asesor/propuestas/${plan.propuesta.id}?pestana=plan` : "/egresado/plan"}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-extrabold text-xs transition-colors w-fit">
            Plan de trabajo
          </Link>
          {plan.informeFinal && (
            <Link href={esAsesor ? `/asesor/informe-final/${plan.propuesta.id}` : "/egresado/informe-final"}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-brand-red text-brand-red bg-white hover:bg-red-50 font-extrabold text-xs transition-colors w-fit">
              Informe final
            </Link>
          )}
          <Link href={esAsesor ? `/asesor/propuestas/${plan.propuesta.id}` : "/egresado"}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs transition-colors shadow-2xs w-fit">
            {esAsesor ? "Volver a la propuesta" : "Volver al panel principal"}
          </Link>
        </div>
      </div>

      {/* Avance del proyecto (en proyecto no hay métrica de páginas: se mide por el avance del plan) */}
      <div className={`${tarjeta} p-5 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Avance {t.del}</h2>
            <p className="mt-1">
              <span className="text-2xl font-extrabold text-slate-900">{avanceProyecto}%</span>
              <span className="text-xs font-bold text-slate-500"> del objetivo general</span>
              <span className="text-[11px] font-semibold text-slate-400"> · período {periodoActual} de {periodos.length}{p?.desde ? ` (${fechaCorta(p.desde)} al ${fechaCorta(p.hasta)})` : ""}</span>
            </p>
          </div>
          <Pastilla clase="bg-slate-50 text-slate-700 border-slate-300">{enviadasProyecto} de {planificadasHastaHoy} {t.esInvestigacion ? "elementos o subactividades enviados" : "actividades enviadas"} a la fecha</Pastilla>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden" aria-label="Avance del objetivo general">
          <div className="h-full bg-unicaes rounded-full" style={{ width: `${avanceProyecto}%` }} />
        </div>
        {!individual && <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {plan.equipo.map((i) => {
            const suyas = todas.filter((x) => resp.get(x.a.id) === i.id && x.periodo <= periodoActual);
            const env = suyas.filter((x) => ["enviado", "aprobado"].includes(estadoDe(x))).length;
            const apr = suyas.filter((x) => estadoDe(x) === "aprobado").length;
            return (
              <div key={i.id} className={`rounded-xl border px-4 py-3 space-y-2 ${i.id === plan.miId ? "border-unicaes bg-red-50/30" : "border-slate-200 bg-slate-50"}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-800">{i.nombre}{i.lider ? " · líder" : ""}</span>
                  <span className="text-[11px] font-bold text-slate-600">{avanceDe.get(i.id) ?? 0}%</span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${avanceDe.get(i.id) ?? 0}%` }} />
                </div>
                <p className="text-[10px] text-slate-500 font-semibold">
                  {env} de {suyas.length} enviadas · {apr} aprobada{apr === 1 ? "" : "s"} · <span className="text-slate-800 font-extrabold">avance de su parte: {avanceDe.get(i.id) ?? 0}%</span>
                </p>
              </div>
            );
          })}
        </div>}
        <div className="flex flex-wrap gap-1.5">
          {arbol.hijos.map((o) => (
            <span key={o.id} title={o.titulo} className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${(avance.get(o.id) ?? 0) >= 100 ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-white text-slate-600 border-slate-200"}`}>
              {o.codigo} · {avance.get(o.id) ?? 0}%
            </span>
          ))}
        </div>
        <details className="text-[11px] text-slate-500 font-medium">
          <summary className="cursor-pointer w-fit font-bold text-slate-600 hover:text-slate-900 select-none">Más información</summary>
          <p className="mt-2 leading-relaxed">
            Cada actividad toma el último avance que registró su responsable; si tiene subactividades, avanza según cuántas están terminadas. Cada objetivo y el objetivo general muestran el promedio simple
            de lo que contienen. {reglas.avance ? "Si una actividad no llega al 100 % en su período, el resto pasa al período siguiente y vuelve a aparecer para registrarse. " : ""}{reglas.marcoTeorico === "opcional"
              ? t.esInvestigacion
                ? "El marco teórico o referencial se construye durante el desarrollo: regístrelo en las actividades que lo trabajan, con sus citas. "
                : "El marco teórico es opcional: úselo solo si hace falta contextualizar una actividad. "
              : ""}
            {t.En} no se exige un mínimo de páginas.
          </p>
        </details>
      </div>

      {datos.productos !== "no" && <ProductosPorObjetivo datos={datos} />}
      {esCronogramaInvestigacion(plan.etapa) && <ProcesoPorObjetivo datos={datos} />}
      {datos.modificaciones && <Bitacora datos={datos} cambios={cambiosBitacora} />}

      {/* Cronograma planificado y real (Gantt) */}
      <div className={`${tarjeta} p-5 space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Cronograma planificado y real</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
              Avance de cada nivel del plan al cierre de cada período, frente a lo planificado.
              {verDe !== null && ` Se muestra solo ${verDe === plan.miId ? "su parte" : `la parte de ${nombre(verDe)}`}: ${avanceDe.get(verDe) ?? 0}% de avance.`}
            </p>
          </div>
          {gantt.some((g) => g.nivel === 5) && (
            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-600 shrink-0">
              <input type="checkbox" checked={conSub} onChange={(e) => setConSub(e.target.checked)} className="accent-unicaes" /> Mostrar subactividades
            </label>
          )}
        </div>
        {!individual && (
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Avance que se muestra en el cronograma">
            {[
              { id: null, label: "Todo el equipo" },
              ...(esAsesor ? [] : [{ id: plan.miId, label: "Mi avance" }]),
              ...plan.equipo.filter((i) => esAsesor || i.id !== plan.miId).map((i) => ({ id: i.id as number | null, label: i.nombre })),
            ].map((o) => (
              <button key={o.id ?? "equipo"} type="button" role="radio" aria-checked={verDe === o.id} onClick={() => setVerDe(o.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${verDe === o.id ? "bg-unicaes text-white border-unicaes" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"}`}>
                {o.label}{o.id !== null ? ` · ${avanceDe.get(o.id) ?? 0}%` : ` · ${avanceProyecto}%`}
              </button>
            ))}
          </div>
        )}
        <GanttProyecto filas={gantt} periodos={periodos.length} periodoActual={periodoActual} hastaNivel={conSub ? 5 : 4}
          conProductos={new Set(datos.entregas.filter((e) => e.estado === "aprobado").map((e) => e.nodoId))} />
      </div>

      {/* Actividades */}
      <div className={tarjeta}>
        <div className="px-5 pt-5 flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Actividades del plan de trabajo</h2>
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 max-w-2xl">
              {esAsesor
                ? individual ? "Revise los registros de las actividades del plan." : "Revise los registros de cada integrante. Cada actividad indica quién es su responsable."
                : individual
                  ? "Registre las actividades de su plan planificadas en el período y envíelas a su asesor designado."
                  : "Registre las actividades de su plan individual planificadas en el período y envíelas a su asesor designado. Cada integrante registra solo lo que está a su cargo."}
            </p>
          </div>
          {pestana === "equipo" && (
            <label className="text-[10px] font-bold uppercase tracking-wide text-slate-400 shrink-0">
              Período{" "}
              <select value={periodoEquipo} onChange={(e) => setPeriodoEquipo(Number(e.target.value))}
                className="ml-1 h-8 border border-slate-300 rounded-lg px-2 text-xs normal-case font-semibold text-slate-700">
                {periodos.map((x) => <option key={x.numero} value={x.numero}>{x.numero}{x.desde ? ` · ${fechaCorta(x.desde)}–${fechaCorta(x.hasta)}` : ""}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="flex gap-1 px-5 mt-4 border-b border-slate-200 overflow-x-auto" role="tablist">
          {pestanas.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={pestana === t.id} onClick={() => setPestana(t.id)}
              className={`px-4 py-2.5 text-xs font-bold border-b-2 -mb-px transition-colors whitespace-nowrap ${pestana === t.id ? "border-unicaes text-unicaes" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
              {t.label}
              <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] ${pestana === t.id ? "bg-red-50 text-unicaes" : "bg-slate-100 text-slate-500"}`}>{t.total}</span>
            </button>
          ))}
        </div>

        <div className="p-5">
          {pestana === "actual" && actual.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Período {periodoActual}{p?.desde && <span className="font-semibold text-slate-500"> · {fechaLarga(p.desde)} al {fechaLarga(p.hasta)}</span>}
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">
                  {actual.filter((x) => ["enviado", "aprobado"].includes(estadoDe(x))).length} de {actual.length} actividades enviadas en este período
                </p>
              </div>
              <div className="w-full sm:w-48 h-2 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${Math.round((actual.filter((x) => ["enviado", "aprobado"].includes(estadoDe(x))).length / actual.length) * 100)}%` }} />
              </div>
            </div>
          )}
          {lista.length === 0 ? (
            <p className="text-xs text-slate-500 font-semibold">{vacio[pestana]}</p>
          ) : (
            <ul className={`divide-y divide-slate-100 border rounded-xl ${pestana === "proximas" ? "border-dashed border-slate-300" : "border-slate-200"}`}>{lista.map(filaActividad)}</ul>
          )}
        </div>
      </div>

      <InformesDelPeriodo datos={datos} />
    </div>
  );
}

/** Informes del período: una tarjeta por período, como en pasantía, y las acciones del período elegido (P5). */
export function InformesDelPeriodo({ datos }: { datos: DatosEjecucion }) {
  const router = useRouter();
  const { plan, informes, informe: modo, periodos: todos, periodoActual, periodoEnFinal } = datos;
  // F2 (FECHAS_CRITICAS_COHORTE.md, D3): con etapa «Informe final», el último período no tiene informe propio.
  const periodos = todos.filter((x) => x.numero !== periodoEnFinal);
  const solo = plan.equipo.length === 1;
  const [periodo, setPeriodo] = useState(Math.max(1, periodoEnFinal && periodoActual >= periodoEnFinal ? periodoEnFinal - 1 : periodoActual));
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const esAsesor = plan.rol === "asesor";
  const enlace = (de: string, n: number) =>
    esAsesor ? `/asesor/ejecucion/${plan.propuesta.id}/informe?periodo=${n}&de=${de}` : `/egresado/ejecucion/informe?id=${plan.propuesta.id}&periodo=${n}&de=${de}`;
  const de = (id: number | null, n: number) => informes.find((i) => i.periodo === n && i.egresadoId === id);
  const general = de(null, periodo);
  const mio = de(plan.miId, periodo);
  const ejecutar = (accion: () => Promise<{ success: boolean; error?: string }>, ok: string) =>
    iniciar(async () => {
      setMsg(null);
      const r = await accion();
      if (!r.success) return setMsg({ ok: false, texto: r.error ?? "No se pudo completar." });
      setMsg({ ok: true, texto: ok });
      router.refresh();
    });

  return (
    <div className={`${tarjeta} p-5 space-y-4`}>
      <div>
        <h2 className="text-sm font-extrabold text-slate-900">Informes del período</h2>
        <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
          Cada informe se compone automáticamente con las actividades registradas.{" "}
          {modo === "individual_y_general"
            ? "Cada integrante entrega su informe individual y, con todos, el líder envía el informe general a su asesor designado. La fecha de entrega es el último día del período."
            : solo
              ? `Envíe el informe del período a su asesor designado. ${TEXTO_ENTREGA_INFORME}`
              : `El líder envía el informe del período a su asesor designado. ${TEXTO_ENTREGA_INFORME}`}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {periodos.map((x) => {
          const g = de(null, x.numero);
          const est = ESTADO_INFORME[g?.estado ?? "pendiente"];
          const abierto = x.numero <= periodoActual;
          const individuales = plan.equipo.filter((i) => de(i.id, x.numero)).length;
          return (
            <div key={x.numero}
              className={`p-4 bg-slate-50 border rounded-xl flex flex-col gap-2 ${x.numero === periodo ? "border-unicaes ring-1 ring-unicaes/30" : "border-slate-200"} ${abierto ? "" : "opacity-60"}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-800">Informe {x.numero}</span>
                <Pastilla clase={est.badge}>{est.label}</Pastilla>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold space-y-0.5">
                <p>Entrega: {x.hasta ? fechaLarga(fechaEntregaInforme(x.hasta)) : "—"}</p>
                {/* 10-dic-2026: como en pasantía, cuándo se envió y si fue a tiempo (cierre del período más el margen). */}
                {g?.enviado && g.estado !== "pendiente" && (
                  <p>
                    Enviado: {fechaLarga(g.enviado)}
                    <span className="block">{!x.hasta || g.enviado <= fechaEntregaInforme(x.hasta) ? "Entregado a tiempo" : "Entregado fuera de tiempo"}</span>
                  </p>
                )}
                {modo === "individual_y_general" && abierto && <p>Individuales: {individuales} de {plan.equipo.length}</p>}
                {!abierto && <p>Se habilita el {fechaCorta(x.desde)}</p>}
              </div>
              <div className="mt-auto flex flex-col gap-1.5 pt-1">
                <button type="button" disabled={!abierto} onClick={() => { setPeriodo(x.numero); setMsg(null); }}
                  className="text-center px-3 py-1.5 rounded-lg bg-unicaes hover:bg-unicaes-hover text-white text-[11px] font-bold disabled:opacity-40">
                  {x.numero === periodo ? "Seleccionado" : "Gestionar"}
                </button>
                <a href={enlace("general", x.numero)} aria-disabled={!abierto}
                  className={`text-center px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-white text-[11px] font-bold ${abierto ? "" : "pointer-events-none"}`}>
                  Ver documento
                </a>
              </div>
            </div>
          );
        })}
        {periodoEnFinal && (
          <div className="p-4 bg-white border border-dashed border-slate-300 rounded-xl flex flex-col gap-2">
            <span className="text-xs font-extrabold text-slate-800">Período {periodoEnFinal}</span>
            <p className="text-[11px] text-slate-500 font-semibold">
              No tiene informe propio: lo trabajado en este período va dentro del informe final.
            </p>
          </div>
        )}
      </div>

      {periodos.length > 0 && (
      <div className="rounded-xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">Informe {periodo}</h3>
        <ul className="divide-y divide-slate-100 text-xs">
          {modo === "individual_y_general" && plan.equipo.map((i) => {
            const e = de(i.id, periodo);
            return (
              <li key={i.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">Informe individual · {i.nombre}</span>
                <span className="flex items-center gap-3">
                  <Pastilla clase={ESTADO_INFORME[e?.estado ?? "pendiente"].badge}>{ESTADO_INFORME[e?.estado ?? "pendiente"].label}</Pastilla>
                  <a href={enlace(String(i.id), periodo)} className="text-[11px] font-bold text-unicaes hover:underline">Ver documento</a>
                </span>
              </li>
            );
          })}
          <li className="py-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-slate-800">Informe del período</span>
            <span className="flex items-center gap-3">
              <Pastilla clase={ESTADO_INFORME[general?.estado ?? "pendiente"].badge}>{ESTADO_INFORME[general?.estado ?? "pendiente"].label}</Pastilla>
              <a href={enlace("general", periodo)} className="text-[11px] font-bold text-unicaes hover:underline">Ver documento</a>
            </span>
          </li>
        </ul>
        {general?.estado === "observado" && general.comentarioAsesor && (
          <div className="p-3 bg-white border-2 border-amber-300 rounded-xl">
            <p className="text-[11px] font-extrabold text-amber-900 uppercase tracking-wide">Observaciones del asesor</p>
            <p className="text-xs text-slate-700 font-medium">{general.comentarioAsesor}</p>
          </div>
        )}
        {msg && <div className={`p-3 rounded-xl border text-xs font-bold ${msg.ok ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-600 border-red-200"}`}>{msg.texto}</div>}
        {!datos.soloLectura && <div className="flex flex-wrap justify-end gap-2">
          {!esAsesor && modo === "individual_y_general" && (!mio || mio.estado === "observado") && (!general || general.estado === "observado") && (
            <button type="button" disabled={pendiente} onClick={() => ejecutar(() => enviarInformeIndividual(plan.propuesta.id, periodo), "Entregó su informe individual.")}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-extrabold text-xs disabled:opacity-50">
              Entregar mi informe individual
            </button>
          )}
          {plan.rol === "lider" && (!general || general.estado === "observado") && (
            <button type="button" disabled={pendiente}
              onClick={() => { if (window.confirm("¿Enviar al asesor el informe del período?")) ejecutar(() => enviarInformeGeneral(plan.propuesta.id, periodo), "Informe general enviado al asesor."); }}
              className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs shadow-md disabled:opacity-50">
              Enviar informe
            </button>
          )}
        </div>}
        {/* R4f: el asesor revisa el informe con la rúbrica en la pantalla del documento. */}
        {esAsesor && general?.estado === "enviado" && (
          <div className="flex justify-end border-t border-slate-100 pt-3">
            <a href={enlace("general", periodo)} className="px-5 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs shadow-md">
              Revisar el informe con la rúbrica
            </a>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
