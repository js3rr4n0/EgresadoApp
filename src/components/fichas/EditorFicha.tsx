"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { asignarCohortesVersion, crearFicha, descartarBorrador, guardarBorrador, habilitarVersion, nuevaVersion, retirarVersion } from "@/app/actions/fichas";
import { compararDefiniciones } from "@/lib/fichas/diferencias";
import { avisosFichaEnCohorte } from "@/lib/fechasCohorte";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";
import { CLASES_TONO } from "@/lib/tonos";
import { validarDefinicion, type ProblemaFicha } from "@/lib/fichas/validar";
import { esEtapaEjecucion, esEtapaPlan, esEtapaInformeFinal, esEtapaPropuesta, esEtapaProtocolo, type DefinicionFicha, type EstadoVersion, type Modalidad } from "@/lib/fichas/tipos";
import { ETIQUETA_MODALIDAD, EstadoVersionBadge } from "./comunes";
import { BASE_PLANTILLAS, CLAVE_LISTA_FICHAS } from "@/lib/plantillasPropuestas";
import EditorPropuesta from "./EditorPropuesta";
import { ProveedorElementosPropios } from "./ContextoElementosPropios";
import type { ElementoPropio } from "@/app/actions/elementosCatalogo";
import EditorProtocolo from "./EditorProtocolo";
import EditorInformeFinal from "./EditorInformeFinal";
import EditorEjecucion from "./EditorEjecucion";
import EditorPlan from "./EditorPlan";
import { CalendarioEjecucion, PasosEgresado, PlanEgresado } from "./VistaPrevia";
import { EjemploPlan } from "./EditorPlan";
import { EditorPresentacion, EditorRoles } from "./PestanasDiseno";

type Pestana = "propuesta" | "protocolo" | "plan" | "ejecucion" | "informe_final" | "revision" | "publica" | "roles" | "cambios" | "versiones";

interface Props {
  ficha: { id: number; codigo: string | null; nombre: string; modalidad: Modalidad; esBase: boolean; alcance: string };
  versiones: { id: number; numero: number; estado: EstadoVersion; habilitadaEn: string | null; notas: string | null; cohortes: number[]; procesos: number; ejecucion?: { etapas: unknown[] } }[];
  /** Ciclos (cohortes) para ligar a las versiones (H1). */
  ciclos?: Ciclo[];
  version: { id: number; numero: number; estado: EstadoVersion; definicion: DefinicionFicha };
  referencia: { etiqueta: string; definicion: DefinicionFicha } | null;
  /** Elementos propios publicados en el catálogo (catálogo editable, C2). */
  propios?: ElementoPropio[];
}

// PP3 (specs/PLANTILLAS_PROPUESTAS_DISENO.md): botones del sistema de diseño, un solo principal a la vista.
const principal = `${clasesBoton("principal")} px-3.5 py-2 text-sm`;
const secundario = `${clasesBoton("secundario")} px-3.5 py-2 text-sm`;

type Ciclo = { id: number; nombre: string; activo: boolean; maxInicioProceso?: string; maxAprobacionFinal?: string };

export default function EditorFicha({ ficha, versiones, version, referencia, propios = [], ciclos = [] }: Props) {
  const [cohortesElegidas, setCohortesElegidas] = useState<number[]>([]);
  const router = useRouter();
  const editable = version.estado === "borrador" && !ficha.esBase;
  const [definicion, setDefinicion] = useState<DefinicionFicha>(version.definicion);
  const [sucio, setSucio] = useState(false);
  const [modo, setModo] = useState<"constructor" | "egresado">("constructor");
  const [pestana, setPestana] = useState<Pestana>("propuesta");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string; problemas?: ProblemaFicha[] } | null>(null);
  const [habilitando, setHabilitando] = useState(false);
  const [notas, setNotas] = useState("");
  const [pendiente, iniciar] = useTransition();
  // PP3 (respuesta 7): descartar el borrador y deshabilitar una versión se confirman con DialogoConfirmar.
  const [confirmar, setConfirmar] = useState<{ tipo: "descartar" } | { tipo: "deshabilitar"; id: number; numero: number } | null>(null);

  const problemas = useMemo(() => validarDefinicion(definicion), [definicion]);
  const cambios = useMemo(() => (referencia ? compararDefiniciones(referencia.definicion, definicion) : []), [referencia, definicion]);
  const hayBorrador = versiones.some((v) => v.estado === "borrador");

  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  function cambiar(d: DefinicionFicha) {
    setDefinicion(d);
    setSucio(true);
    setMensaje(null);
  }

  function ejecutar(accion: () => Promise<{ success: boolean; error?: string; problemas?: ProblemaFicha[] }>, exito: string, despues?: () => void) {
    setMensaje(null);
    iniciar(async () => {
      const res = await accion();
      if (!res.success) {
        setMensaje({ tipo: "error", texto: res.error ?? "No se pudo completar la acción.", problemas: res.problemas });
        return;
      }
      setMensaje({ tipo: "ok", texto: exito });
      despues?.();
      router.refresh();
    });
  }

  const guardar = () =>
    ejecutar(async () => {
      const res = await guardarBorrador(version.id, definicion);
      if (res.success) setSucio(false);
      return res;
    }, "Borrador guardado.");

  const confirmarHabilitar = () =>
    ejecutar(async () => {
      if (sucio) {
        const g = await guardarBorrador(version.id, definicion);
        if (!g.success) return g;
        setSucio(false);
      }
      return habilitarVersion(version.id, notas, cohortesElegidas);
    }, `Versión ${version.numero} habilitada.`, () => setHabilitando(false));

  const idPropuesta = definicion.etapas.find(esEtapaPropuesta)?.id;
  const protocoloActual = definicion.etapas.find(esEtapaProtocolo);
  const idProtocolo = protocoloActual?.id;
  const enPropuesta = problemas.filter((p) => p.ubicacion.startsWith(`${idPropuesta}/`)).length;
  const enProtocolo = idProtocolo ? problemas.filter((p) => p.ubicacion === idProtocolo || p.ubicacion.startsWith(`${idProtocolo}/`)).length : 0;
  const planActual = definicion.etapas.find(esEtapaPlan);
  const idPlan = planActual?.id;
  const enPlan = problemas.filter((p) => p.ubicacion === idPlan).length;
  const informeFinalActual = definicion.etapas.find(esEtapaInformeFinal);
  const idInforme = informeFinalActual?.id;
  const enInforme = idInforme ? problemas.filter((p) => p.ubicacion === idInforme || p.ubicacion.startsWith(`${idInforme}/`)).length : 0;
  const enEjecucion = problemas.filter((p) => p.ubicacion !== "ficha" && p.ubicacion !== idPlan && p.ubicacion !== idProtocolo && p.ubicacion !== idInforme && !p.ubicacion.includes("/")).length;
  // El protocolo es, por ahora, de investigación; si otra ficha lo tuviera (no debería), la pestaña también se muestra.
  const conProtocolo = ficha.modalidad === "investigacion" || Boolean(protocoloActual);
  const pestanas: { id: Pestana; texto: string; marca?: number; diseno?: boolean }[] = [
    { id: "propuesta", texto: "Propuesta", marca: enPropuesta },
    ...(conProtocolo ? [{ id: "protocolo" as const, texto: "Protocolo", marca: enProtocolo }] : []),
    ...(ficha.modalidad === "pasantia" ? [] : [{ id: "plan" as const, texto: "Plan de trabajo", marca: enPlan }]),
    { id: "ejecucion", texto: "Ejecución", marca: enEjecucion },
    ...(ficha.modalidad !== "pasantia" || informeFinalActual ? [{ id: "informe_final" as const, texto: "Informe final", marca: enInforme }] : []),
    { id: "revision", texto: "Presentación de revisión", diseno: true },
    { id: "publica", texto: "Presentación pública", diseno: true },
    { id: "roles", texto: "Roles", diseno: true },
    { id: "cambios", texto: "Cambios", marca: cambios.length || undefined },
    { id: "versiones", texto: "Versiones" },
  ];

  return (
    <ProveedorElementosPropios propios={propios}>
    <div className="w-full space-y-4">
      <div className="space-y-3">
        {/* PP1: «← Fichas» vuelve a la lista con los filtros que tenía (los guarda PanelFichas). */}
        <Link href={BASE_PLANTILLAS} className="text-sm text-gray-500 hover:text-identidad"
          onClick={(e) => {
            const guardada = sessionStorage.getItem(CLAVE_LISTA_FICHAS);
            if (!guardada?.startsWith(BASE_PLANTILLAS) || e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            router.push(guardada);
          }}>← Fichas</Link>
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-gray-900 bg-gray-100 border border-gray-200 rounded px-2 py-0.5">{ficha.codigo ?? "—"}</span>
              <h1 className="text-2xl font-bold text-gray-800">{ETIQUETA_MODALIDAD[ficha.modalidad]}</h1>
              <EstadoVersionBadge estado={version.estado} texto={`Versión ${version.numero} · ${version.estado === "retirada" ? "deshabilitada" : version.estado}`} />
              {sucio && <Etiqueta tono="accion">Cambios sin guardar</Etiqueta>}
            </div>
            <p className="text-sm text-gray-500 mt-1">
              {ficha.alcance} · {definicion.participantes.max > 1 ? `de ${definicion.participantes.min} a ${definicion.participantes.max} participantes` : "individual"}
              {ficha.esBase && " · Ficha base: describe el funcionamiento actual y es solo de lectura"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {editable && (
              <>
                <button type="button" className={secundario} disabled={pendiente} onClick={() => setConfirmar({ tipo: "descartar" })}>
                  Descartar borrador
                </button>
                <button type="button" className={secundario} disabled={pendiente || !sucio} onClick={guardar}>
                  {pendiente && sucio ? "Guardando…" : "Guardar borrador"}
                </button>
                <button type="button" className={principal} disabled={pendiente} onClick={() => { setNotas(""); setHabilitando(true); }}>
                  Habilitar…
                </button>
              </>
            )}
            {!editable && !ficha.esBase && !hayBorrador && (
              <button type="button" className={principal} disabled={pendiente}
                onClick={() => ejecutar(async () => {
                  const res = await nuevaVersion(ficha.id);
                  if (res.success) router.push(`/admin/bloques-propuestas/${ficha.id}?v=${res.versionId}`);
                  return res;
                }, "Se creó un borrador nuevo.")}>
                Crear versión nueva
              </button>
            )}
            {!editable && !ficha.esBase && hayBorrador && version.estado !== "borrador" && (
              <Link href={`/admin/bloques-propuestas/${ficha.id}`} className={secundario}>Ir al borrador</Link>
            )}
            {ficha.esBase && (
              <button type="button" className={principal} disabled={pendiente}
                onClick={() => ejecutar(async () => {
                  const res = await crearFicha({ modalidad: ficha.modalidad, facultadId: null, carreraId: null, partirDeVersionId: version.id });
                  if (res.success) router.push(`/admin/bloques-propuestas/${res.fichaId}`);
                  return res;
                }, "Ficha creada a partir de la base.")}>
                Crear ficha a partir de esta
              </button>
            )}
          </div>
        </div>
      </div>

      {/* PP3: lo que salió bien en tono «hecho»; los errores, en «urgente». */}
      {mensaje && (
        <div role={mensaje.tipo === "ok" ? "status" : "alert"}>
          <Aviso tono={mensaje.tipo === "ok" ? "hecho" : "urgente"} titulo={mensaje.texto}>
            {mensaje.problemas && mensaje.problemas.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-4">{mensaje.problemas.map((p, i) => <li key={i}>{p.mensaje}</li>)}</ul>
            )}
          </Aviso>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex bg-gray-100 rounded-lg p-1 self-start" role="group" aria-label="Modo de vista">
          {(["constructor", "egresado"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)}
              className={`px-3.5 py-1.5 rounded-md text-sm font-bold transition-colors ${modo === m ? "bg-white text-identidad shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
              {m === "constructor" ? "Constructor" : "Vista del egresado"}
            </button>
          ))}
        </div>
        {/* PP3: los problemas son trabajo del administrador (te toca), no algo vencido. */}
        {editable && modo === "constructor" && (
          problemas.length > 0 ? (
            <details className={`rounded-lg border px-3 py-1.5 text-sm text-gray-800 md:max-w-xl ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}`}>
              <summary className={`cursor-pointer font-bold ${CLASES_TONO.accion.texto}`}>{problemas.length} problema{problemas.length === 1 ? "" : "s"} por corregir antes de habilitar</summary>
              <ul className="list-disc pl-5 mt-1 space-y-0.5">{problemas.map((p, i) => <li key={i}>{p.mensaje}</li>)}</ul>
            </details>
          ) : (
            <Etiqueta tono="hecho">✓ Sin problemas: se puede habilitar</Etiqueta>
          )
        )}
      </div>

      {modo === "egresado" ? (
        <div className="space-y-4">
          <p className="text-sm text-gray-500">Así verá el egresado esta ficha: los pasos de su propuesta y las fechas de su ejecución.</p>
          <PasosEgresado definicion={definicion} />
          {protocoloActual && <PasosEgresado definicion={definicion} etapa={protocoloActual} />}
          {informeFinalActual && <PasosEgresado definicion={definicion} etapa={informeFinalActual} />}
          <PlanEgresado definicion={definicion} />
          {planActual && <EjemploPlan definicion={definicion} plan={planActual} />}
          <CalendarioEjecucion ejecuciones={definicion.etapas.filter(esEtapaEjecucion)} />
        </div>
      ) : (
        <>
          <div role="tablist" className="flex gap-1 border-b border-border overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
            {pestanas.map((p) => (
              <button key={p.id} role="tab" type="button" aria-selected={pestana === p.id} onClick={() => setPestana(p.id)}
                className={`px-3.5 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 -mb-px flex items-center gap-1.5 ${pestana === p.id ? "border-identidad text-identidad" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
                {p.texto}
                {p.diseno && <span className={`w-1.5 h-1.5 rounded-full ${CLASES_TONO.espera.solido}`} title="Diseño de referencia: todavía no se guarda" />}
                {p.marca ? (
                  <span
                    title={p.id === "cambios" ? "Cambios respecto a la versión de origen" : "Problemas por corregir"}
                    className={`rounded-full border px-1.5 py-px text-[11px] font-semibold ${p.id === "cambios" ? "border-border bg-gray-50 text-gray-600" : `${CLASES_TONO.accion.texto} ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}`}`}>
                    {p.marca}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {pestana === "propuesta" && <EditorPropuesta key="propuesta" definicion={definicion} editable={editable} problemas={problemas} onChange={cambiar} />}
          {pestana === "protocolo" && <EditorProtocolo definicion={definicion} editable={editable} problemas={problemas} onChange={cambiar} />}
          {pestana === "plan" && <EditorPlan definicion={definicion} editable={editable} problemas={problemas} onChange={cambiar} />}
          {pestana === "informe_final" && <EditorInformeFinal definicion={definicion} editable={editable} problemas={problemas} onChange={cambiar} />}
          {pestana === "ejecucion" && <EditorEjecucion definicion={definicion} editable={editable} problemas={problemas} onChange={cambiar} />}
          {pestana === "revision" && <EditorPresentacion key="revision" tipo="revision" modalidad={ficha.modalidad} />}
          {pestana === "publica" && <EditorPresentacion key="publica" tipo="publica" modalidad={ficha.modalidad} />}
          {pestana === "roles" && <EditorRoles />}
          {pestana === "cambios" && <ListaCambios referencia={referencia?.etiqueta ?? null} cambios={cambios} />}
          {pestana === "versiones" && (
            <Versiones ficha={ficha} versiones={versiones} versionActual={version.id} pendiente={pendiente} ciclos={ciclos}
              onCohortes={(id, numero, cohortes) => ejecutar(() => asignarCohortesVersion(id, cohortes), `Cohortes de la versión ${numero} guardadas.`)}
              onDeshabilitar={(id, numero) => setConfirmar({ tipo: "deshabilitar", id, numero })} />
          )}
        </>
      )}

      {habilitando && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="titulo-habilitar">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl my-8">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 id="titulo-habilitar" className="text-lg font-bold text-gray-800">Habilitar la versión {version.numero} de {ficha.codigo}</h2>
              <p className="text-sm text-gray-500">Una versión habilitada ya no se edita: los cambios posteriores van en una versión nueva.</p>
            </div>
            <div className="px-6 py-5 space-y-4 max-h-[60vh] overflow-y-auto">
              {problemas.length > 0 ? (
                <Aviso tono="accion" titulo="No se puede habilitar todavía" etiqueta={`${problemas.length} problema${problemas.length === 1 ? "" : "s"}`}>
                  <ul className="list-disc space-y-0.5 pl-4">{problemas.map((p, i) => <li key={i}>{p.mensaje}</li>)}</ul>
                </Aviso>
              ) : (
                <div>
                  <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">
                    {referencia ? `Cambios respecto a ${referencia.etiqueta}` : "Versión inicial"}
                  </h3>
                  {referencia && cambios.length === 0 && <p className="text-sm text-gray-500">Sin cambios: es igual al origen.</p>}
                  {!referencia && <p className="text-sm text-gray-500">Es la primera versión de esta ficha.</p>}
                  <ul className="text-sm text-gray-700 list-disc pl-5 space-y-0.5">{cambios.map((c, i) => <li key={i}>{c}</li>)}</ul>
                </div>
              )}
              <div>
                <h3 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-1.5">Cohortes que usarán esta versión</h3>
                <SelectorCohortes ciclos={ciclos} elegidas={cohortesElegidas} onChange={setCohortesElegidas} definicion={definicion}
                  usoActual={(id) => versiones.find((v) => v.id !== version.id && v.estado === "habilitada" && v.cohortes.includes(id))?.numero ?? null} />
              </div>
              <div>
                <label htmlFor="hab-notas" className="block text-xs font-bold text-gray-600 uppercase tracking-wide mb-1.5">Notas de la versión (opcional)</label>
                <textarea id="hab-notas" rows={2} maxLength={1000} value={notas} onChange={(e) => setNotas(e.target.value)}
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-identidad focus:outline-none focus:ring-1 focus:ring-identidad" placeholder="Ej. Se reduce a 4 períodos por acuerdo del decanato." />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-2">
              <button type="button" className={secundario} onClick={() => setHabilitando(false)}>Cancelar</button>
              <button type="button" className={principal} disabled={pendiente || problemas.length > 0} onClick={confirmarHabilitar}>
                {pendiente ? "Habilitando…" : "Habilitar versión"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmar?.tipo === "descartar" && (
        <DialogoConfirmar
          titulo={versiones.length === 1 ? `Descartar ${ficha.codigo ?? "la ficha"}` : `Descartar el borrador de la versión ${version.numero}`}
          subtitulo={versiones.length === 1 ? undefined : ficha.codigo ?? undefined}
          textoConfirmar={versiones.length === 1 ? "Eliminar la ficha" : "Descartar borrador"}
          onCerrar={() => setConfirmar(null)}
          onConfirmar={async () => {
            const res = await descartarBorrador(version.id);
            if (!res.success) return res.error ?? "No se pudo descartar el borrador.";
            setSucio(false);
            router.push(versiones.length === 1 ? BASE_PLANTILLAS : `${BASE_PLANTILLAS}/${ficha.id}`);
            router.refresh();
            return null;
          }}
        >
          <p>
            {versiones.length === 1
              ? "La ficha solo tiene este borrador: se eliminará la ficha completa."
              : "Se pierden los cambios de este borrador. Las versiones habilitadas no cambian."}
          </p>
          <p className={`font-semibold ${CLASES_TONO.urgente.texto}`}>No se puede deshacer.</p>
        </DialogoConfirmar>
      )}

      {confirmar?.tipo === "deshabilitar" && (
        <DialogoConfirmar
          titulo={`Deshabilitar la versión ${confirmar.numero}`}
          subtitulo={ficha.codigo ?? undefined}
          textoConfirmar="Deshabilitar versión"
          onCerrar={() => setConfirmar(null)}
          onConfirmar={async () => {
            const res = await retirarVersion(confirmar.id);
            if (!res.success) return res.error ?? "No se pudo deshabilitar la versión.";
            setMensaje({ tipo: "ok", texto: `Versión ${confirmar.numero} deshabilitada.` });
            router.refresh();
            return null;
          }}
        >
          <p>No se borra nada: los procesos que la usaron conservan su historial, pero ya no se asignará a propuestas nuevas.</p>
        </DialogoConfirmar>
      )}
    </div>
    </ProveedorElementosPropios>
  );
}

function ListaCambios({ referencia, cambios }: { referencia: string | null; cambios: string[] }) {
  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5">
      {!referencia ? (
        <p className="text-sm text-gray-500">Esta versión no se copió de otra, así que no hay con qué compararla.</p>
      ) : (
        <>
          <h2 className="font-bold text-gray-800 mb-1">Cambios respecto a {referencia}</h2>
          {cambios.length === 0 ? (
            <p className="text-sm text-gray-500">Todavía no hay cambios.</p>
          ) : (
            <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1 mt-2">{cambios.map((c, i) => <li key={i}>{c}</li>)}</ul>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Cohortes (ciclos) para una versión (H1). Sin ninguna marcada, la versión sirve para las cohortes que no tienen otra
 * versión de esta ficha. Una cohorte marcada que hoy usa otra versión pasa a esta; sus propuestas ya creadas no cambian.
 */
function SelectorCohortes({ ciclos, elegidas, onChange, usoActual, definicion }: {
  ciclos: Ciclo[];
  elegidas: number[];
  onChange: (ids: number[]) => void;
  usoActual: (id: number) => number | null;
  /** Para avisar si la ficha no cabe en las fechas de las cohortes elegidas (FECHAS_CRITICAS_COHORTE.md, D4). */
  definicion?: { etapas?: unknown[] };
}) {
  if (ciclos.length === 0) return <p className="text-sm text-gray-500">No hay ciclos registrados en Configuración de Cohortes.</p>;
  const mueve = elegidas.filter((id) => usoActual(id) !== null);
  const avisosFechas = definicion
    ? [...new Set(elegidas.flatMap((id) => {
        const c = ciclos.find((x) => x.id === id);
        return c?.maxInicioProceso && c.maxAprobacionFinal ? avisosFichaEnCohorte(definicion, { nombre: c.nombre, maxInicioProceso: c.maxInicioProceso, maxAprobacionFinal: c.maxAprobacionFinal }) : [];
      }))]
    : [];
  return (
    <div className="space-y-2">
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5">
        {ciclos.map((c) => {
          const uso = usoActual(c.id);
          return (
            <label key={c.id} className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" className="accent-identidad" checked={elegidas.includes(c.id)} onChange={(e) => onChange(e.target.checked ? [...elegidas, c.id] : elegidas.filter((x) => x !== c.id))} />
              <span className="font-mono">{c.nombre}</span>
              {!c.activo && <span className="text-[10px] text-gray-400">(inactivo)</span>}
              {uso !== null && <span className="text-[10px] text-gray-500">hoy usa v{uso}</span>}
            </label>
          );
        })}
      </div>
      <p className="text-[11px] text-gray-500">
        {elegidas.length === 0
          ? "Sin cohortes marcadas, la versión sirve para las cohortes que no tienen otra versión de esta ficha."
          : "Las propuestas nuevas de estas cohortes usarán esta versión. Las que ya existen conservan la suya."}
      </p>
      {mueve.length > 0 && (
        <p className="rounded-md border border-border bg-gray-50 px-2 py-1.5 text-[11px] text-gray-700">
          {mueve.map((id) => `${ciclos.find((c) => c.id === id)?.nombre} deja la versión ${usoActual(id)}`).join("; ")}.
        </p>
      )}
      {avisosFechas.length > 0 && (
        <Aviso tono="atencion" titulo="Revisa las fechas de la cohorte" etiqueta="Se puede habilitar">
          <ul className="list-disc space-y-0.5 pl-4">{avisosFechas.map((a) => <li key={a}>{a}</li>)}</ul>
        </Aviso>
      )}
    </div>
  );
}

function Versiones({
  ficha, versiones, versionActual, pendiente, onDeshabilitar, ciclos, onCohortes,
}: {
  ficha: Props["ficha"];
  versiones: Props["versiones"];
  versionActual: number;
  ciclos: Ciclo[];
  onCohortes: (id: number, numero: number, cohortes: number[]) => void;
  pendiente: boolean;
  onDeshabilitar: (id: number, numero: number) => void;
}) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-4">
      <section className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 self-start">
        <h2 className="font-bold text-gray-800">Generalidades</h2>
        <dl className="text-sm grid grid-cols-[7rem_minmax(0,1fr)] gap-y-2">
          <dt className="text-gray-500">Código</dt><dd className="font-mono font-bold text-gray-800">{ficha.codigo ?? "—"}</dd>
          <dt className="text-gray-500">Nombre</dt><dd className="text-gray-800">{ficha.nombre}</dd>
          <dt className="text-gray-500">Modalidad</dt><dd className="text-gray-800">{ETIQUETA_MODALIDAD[ficha.modalidad]}</dd>
          <dt className="text-gray-500">Alcance</dt><dd className="text-gray-800">{ficha.alcance}</dd>
        </dl>
        <p className="text-xs text-gray-500">El código y el nombre se generan con las generalidades y no cambian: para otro alcance o modalidad se crea otra ficha.</p>
      </section>

      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <h2 className="font-bold text-gray-800 mb-3">Versiones</h2>
        <ol className="space-y-2">
          {[...versiones].reverse().map((v) => (
            <li key={v.id} className={`border rounded-lg px-3 py-2.5 ${v.id === versionActual ? "border-identidad bg-identidad-suave" : "border-border"}`}>
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <div className="flex items-center gap-2">
                  <Link href={`/admin/bloques-propuestas/${ficha.id}?v=${v.id}`} className="font-bold text-sm text-gray-800 hover:text-identidad">Versión {v.numero}</Link>
                  <EstadoVersionBadge estado={v.estado} />
                  {v.id === versionActual && <span className="text-xs font-semibold text-identidad">(viendo)</span>}
                </div>
                {v.estado === "habilitada" && !ficha.esBase && (
                  <button type="button" disabled={pendiente} onClick={() => onDeshabilitar(v.id, v.numero)} className={clasesBoton("secundario")}>Deshabilitar</button>
                )}
              </div>
              {v.habilitadaEn && <p className="text-xs text-gray-500 mt-1">Habilitada el {new Date(v.habilitadaEn).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" })}</p>}
              {v.notas && <p className="text-xs text-gray-600 mt-1">{v.notas}</p>}
              {v.estado !== "borrador" && !ficha.esBase && (
                <CohortesVersion version={v} versiones={versiones} ciclos={ciclos} pendiente={pendiente} onGuardar={(c) => onCohortes(v.id, v.numero, c)} />
              )}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] text-gray-500">
          Una propuesta nueva usa la versión de la cohorte del egresado; si su cohorte no tiene, la habilitada sin cohortes; a igual
          alcance, la habilitada más recientemente. Una propuesta ya creada conserva su versión.
        </p>
      </section>
    </div>
  );
}

/** Cohortes y procesos de una versión, con la opción de cambiar las cohortes si está habilitada (H1). */
function CohortesVersion({ version: v, versiones, ciclos, pendiente, onGuardar }: {
  version: Props["versiones"][number];
  versiones: Props["versiones"];
  ciclos: Ciclo[];
  pendiente: boolean;
  onGuardar: (cohortes: number[]) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [elegidas, setElegidas] = useState<number[]>(v.cohortes);
  const nombres = v.cohortes.map((id) => ciclos.find((c) => c.id === id)?.nombre ?? `#${id}`);
  return (
    <div className="mt-1.5 text-xs text-gray-600 space-y-1.5">
      <p>
        <span className="font-bold">Cohortes:</span>{" "}
        {nombres.length ? nombres.join(", ") : v.estado === "habilitada" ? "ninguna marcada (sirve para las cohortes sin otra versión)" : "ninguna"}
        {" · "}
        <span className="font-bold">Procesos:</span> {v.procesos}
        {v.estado === "habilitada" && !editando && (
          <button type="button" onClick={() => { setElegidas(v.cohortes); setEditando(true); }} className={`ml-2 ${clasesBoton("enlace")}`}>Cambiar cohortes</button>
        )}
      </p>
      {editando && (
        <div className="border border-gray-200 rounded-lg p-2.5 bg-white space-y-2">
          <SelectorCohortes ciclos={ciclos} elegidas={elegidas} onChange={setElegidas} definicion={v.ejecucion}
            usoActual={(id) => versiones.find((x) => x.id !== v.id && x.estado === "habilitada" && x.cohortes.includes(id))?.numero ?? null} />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setEditando(false)} className={clasesBoton("secundario")}>Cancelar</button>
            <button type="button" disabled={pendiente} onClick={() => { onGuardar(elegidas); setEditando(false); }} className={clasesBoton("principal")}>Guardar cohortes</button>
          </div>
        </div>
      )}
    </div>
  );
}
