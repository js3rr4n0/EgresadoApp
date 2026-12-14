"use client";

// PP4 (specs/PLANTILLAS_PROPUESTAS_DISENO.md): piezas compartidas del constructor con el sistema de diseño.
import { useConfirmarAccion } from "./ConfirmarAccion";
import { useState } from "react";
import { tipoApartado } from "@/lib/fichas/apartadosAcademicos";
import { CATALOGO, ELEMENTOS_SISTEMA, elementoEnEtapa, GRUPOS_CATALOGO, parametrosPorDefecto, type DefinicionParametro, type EtapaDeEspacios } from "@/lib/fichas/catalogo";
import { copiaDe, ELEMENTOS_CON_CAMPOS_EXTRA, mismaDefinicion, reglasCampo } from "@/lib/fichas/elementosPropios";
import { EditorCampos } from "./EditorElementoPropio";
import type { ElementoPropio } from "@/app/actions/elementosCatalogo";
import { useElementosPropios } from "./ContextoElementosPropios";
import { CAMPOS_ELEMENTO } from "@/lib/fichas/disenoFuturo";
import type { ProblemaFicha } from "@/lib/fichas/validar";
import { esEtapaPropuesta, esEtapaProtocolo, PRECARGA_CONCLUSIONES_OBJETIVOS, PRECARGA_MARCO_REGISTROS, PRECARGAS_EJECUCION, type ClaveElemento, type DefinicionFicha, type Espacio, type EtapaConEspacios, type ValorParametro } from "@/lib/fichas/tipos";
import { nuevoId } from "./ids";
import EditorSubapartados from "./EditorSubapartados";
import { clasesBoton } from "@/components/ui/Boton";
import { CLASES_TONO } from "@/lib/tonos";

export const campoCompacto =
  "w-full h-9 border border-gray-300 rounded-md px-2.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-identidad focus:border-identidad disabled:bg-gray-50 disabled:text-gray-500";
export const etiquetaCompacta = "block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1";

export function Tarjeta({ titulo, extra, children }: { titulo: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border border-gray-200 rounded-lg">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 bg-gray-50/70 rounded-t-lg">
        <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wide">{titulo}</h3>
        {extra}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

/**
 * Encabezado que separa, dentro de una etapa, su estructura (cómo se construye) de su comportamiento durante el proceso
 * (cómo se registra, se revisa y se entrega). Comentario del asesor, reunión de nov-2026.
 */
export function EncabezadoSeccion({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  return (
    <div className="flex items-baseline gap-2 border-b border-gray-200 pb-1">
      <h3 className="text-[11px] font-extrabold text-gray-800 uppercase tracking-wider shrink-0">{titulo}</h3>
      <p className="text-[11px] text-gray-500">{descripcion}</p>
    </div>
  );
}

export function Interruptor({ activo, onChange, deshabilitado, etiqueta }: { activo: boolean; onChange?: (v: boolean) => void; deshabilitado?: boolean; etiqueta: string }) {
  return (
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} disabled={deshabilitado} onClick={() => onChange?.(!activo)}
      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${activo ? "bg-identidad" : "bg-gray-300"}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${activo ? "left-[1.125rem]" : "left-0.5"}`} />
    </button>
  );
}

/** Edita los espacios de la propuesta o, con tipoEtapa="protocolo", los del protocolo de investigación. */
export default function EditorPropuesta({
  definicion,
  editable,
  problemas,
  onChange,
  tipoEtapa = "propuesta",
}: {
  definicion: DefinicionFicha;
  editable: boolean;
  problemas: ProblemaFicha[];
  onChange: (d: DefinicionFicha) => void;
  tipoEtapa?: EtapaDeEspacios;
}) {
  const indiceEtapa = definicion.etapas.findIndex((e) => e.tipo === tipoEtapa);
  const etapa = definicion.etapas[indiceEtapa] as EtapaConEspacios;
  const esProtocolo = tipoEtapa === "protocolo";
  const esPropuesta = tipoEtapa === "propuesta";
  const nombreEtapa = esPropuesta ? "la propuesta" : esProtocolo ? "el protocolo" : "el informe final";
  const propuesta = definicion.etapas.find(esEtapaPropuesta);
  const protocoloDef = definicion.etapas.find(esEtapaProtocolo);
  // Espacios de la propuesta desde los que un texto del protocolo puede precargarse.
  // Protocolo: desde la propuesta. Informe final: desde la propuesta y el protocolo (y el marco teórico de los registros).
  const fuentes = esPropuesta ? [] : [
    ...(propuesta?.espacios ?? []).map((e) => ({ e, de: "Propuesta" })),
    ...(tipoEtapa === "informe_final" ? (protocoloDef?.espacios ?? []).map((e) => ({ e, de: "Protocolo" })) : []),
  ];
  // Opciones de precarga: espacios completos y, de los apartados académicos, cada subapartado ("id#parte").
  const fuentesPara = (elemento: string): { valor: string; etiqueta: string }[] =>
    fuentes.flatMap(({ e, de }) => {
      const r: { valor: string; etiqueta: string }[] = [];
      const enteros = elemento === "lista" ? ["lista"] : ["texto", "objetivos", "apartado"];
      if (enteros.includes(e.elemento)) r.push({ valor: e.id, etiqueta: `${de} · ${e.titulo}` });
      const tipo = e.elemento === "apartado" && elemento !== "apartado" ? tipoApartado(e) : undefined;
      for (const p of tipo?.partes ?? []) {
        const sirve = elemento === "lista" ? p.formato === "lista" || p.formato === "referencias" : p.formato !== "tabla";
        if (sirve) r.push({ valor: `${e.id}#${p.id}`, etiqueta: `${de} · ${e.titulo} › ${p.titulo}` });
      }
      return r;
    });
  const [seleccion, setSeleccion] = useState<string | null>(etapa.espacios[0]?.id ?? null);
  const [arrastrando, setArrastrando] = useState<number | null>(null);
  const { pedir, dialogo } = useConfirmarAccion();
  const espacio = etapa.espacios.find((e) => e.id === seleccion) ?? null;

  function cambiarEspacios(espacios: Espacio[]) {
    const etapas = [...definicion.etapas];
    etapas[indiceEtapa] = { ...etapa, espacios };
    onChange({ ...definicion, etapas });
  }

  function mover(desde: number, hasta: number) {
    if (hasta < 0 || hasta >= etapa.espacios.length || desde === hasta) return;
    const lista = [...etapa.espacios];
    const [item] = lista.splice(desde, 1);
    lista.splice(hasta, 0, item);
    cambiarEspacios(lista);
  }

  function agregar(clave: ClaveElemento) {
    const el = CATALOGO[clave];
    const nuevo: Espacio = {
      id: nuevoId(clave),
      elemento: clave,
      titulo: el.nombre,
      descripcion: "",
      ayuda: "",
      obligatorio: true,
      parametros: parametrosPorDefecto(clave),
    };
    cambiarEspacios([...etapa.espacios, nuevo]);
    setSeleccion(nuevo.id);
  }

  // Catálogo editable (C2): un elemento propio publicado se agrega como copia; la ficha no cambia si después se edita.
  const propios = useElementosPropios().filter((x) => x.definicion.etapas.includes(tipoEtapa));
  const propiosPresentes = new Set(etapa.espacios.flatMap((e) => (e.propio ? [e.propio.elementoId] : [])));
  function agregarPropio(el: ElementoPropio) {
    const nuevo: Espacio = {
      id: nuevoId("propio"),
      elemento: "propio",
      titulo: el.definicion.nombre.slice(0, 80),
      descripcion: "",
      ayuda: "",
      obligatorio: true,
      parametros: {},
      propio: copiaDe(el.id, el.definicion),
    };
    cambiarEspacios([...etapa.espacios, nuevo]);
    setSeleccion(nuevo.id);
  }

  function actualizar(cambios: Partial<Espacio>) {
    if (!espacio) return;
    cambiarEspacios(etapa.espacios.map((e) => (e.id === espacio.id ? { ...e, ...cambios } : e)));
  }

  function actualizarParametro(clave: string, valor: ValorParametro) {
    if (!espacio) return;
    // Otro tipo de apartado tiene otros subapartados: la configuración anterior ya no aplica.
    const otroTipo = espacio.elemento === "apartado" && clave === "tipo" && valor !== espacio.parametros.tipo;
    actualizar({ parametros: { ...espacio.parametros, [clave]: valor }, ...(otroTipo ? { partes: undefined } : {}) });
  }

  function quitar() {
    if (!espacio) return;
    const id = espacio.id;
    pedir({
      titulo: `Quitar «${espacio.titulo}»`,
      texto: espacio.origenFase1 ? "Corresponde a un paso del asistente actual: el egresado ya no lo verá en esta ficha." : "Se quita de esta ficha con su configuración.",
      textoConfirmar: "Quitar el espacio",
      accion: () => {
        const resto = etapa.espacios.filter((e) => e.id !== id);
        cambiarEspacios(resto);
        setSeleccion(resto[0]?.id ?? null);
      },
    });
  }

  const presentes = new Set(etapa.espacios.map((e) => e.elemento));
  const problemasDe = (id: string) => problemas.filter((p) => p.ubicacion === `${etapa.id}/${id}`);
  const elemento = espacio ? CATALOGO[espacio.elemento] : null;

  return (
    <div className="space-y-4">
      {dialogo}
      {esPropuesta && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-white border border-gray-200 rounded-lg px-4 py-2.5">
        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Participantes por trabajo</span>
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <label className="sr-only" htmlFor="part-min">Mínimo</label>
          <input id="part-min" type="number" min={1} max={10} className={`${campoCompacto} w-16`} disabled={!editable}
            value={definicion.participantes.min}
            onChange={(e) => onChange({ ...definicion, participantes: { ...definicion.participantes, min: Number(e.target.value) } })} />
          <span>a</span>
          <label className="sr-only" htmlFor="part-max">Máximo</label>
          <input id="part-max" type="number" min={1} max={10} className={`${campoCompacto} w-16`} disabled={!editable}
            value={definicion.participantes.max}
            onChange={(e) => onChange({ ...definicion, participantes: { ...definicion.participantes, max: Number(e.target.value) } })} />
          <span>egresado(s)</span>
        </div>
        <span className="text-xs text-gray-500">{definicion.participantes.max > 1 ? "Trabajo en equipo: la portada permite invitar integrantes." : "Trabajo individual."}</span>
        {definicion.participantes.max > 1 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600 md:ml-auto">
            <span title="Regla institucional: no se puede desactivar">✓ Misma cohorte (siempre)</span>
            <span className="flex items-center gap-2">
              Misma carrera
              <Interruptor etiqueta="Los integrantes deben ser de la misma carrera" activo={Boolean(definicion.participantes.mismaCarrera)} deshabilitado={!editable}
                onChange={(v) => onChange({ ...definicion, participantes: { ...definicion.participantes, mismaCarrera: v } })} />
            </span>
          </div>
        )}
      </div>}

      <div className="grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-4">
        <section className="space-y-3 min-w-0">
          <h2 className="text-sm font-bold text-gray-700">{esPropuesta ? "Espacios de la propuesta" : esProtocolo ? "Espacios del protocolo" : "Capítulos del informe final"} <span className="text-gray-400 font-medium">({etapa.espacios.length})</span></h2>
          <ol className="space-y-1.5">
            {etapa.espacios.map((e, i) => {
              const malos = problemasDe(e.id).length;
              return (
                <li key={e.id}
                  draggable={editable}
                  onDragStart={() => setArrastrando(i)}
                  onDragOver={(ev) => { if (arrastrando !== null) ev.preventDefault(); }}
                  onDrop={() => { if (arrastrando !== null) mover(arrastrando, i); setArrastrando(null); }}
                  onDragEnd={() => setArrastrando(null)}
                  className={`group flex items-center gap-2.5 bg-white border rounded-lg pl-2 pr-1.5 py-2 cursor-pointer transition-colors ${seleccion === e.id ? "border-identidad ring-1 ring-identidad/30 bg-identidad-suave" : "border-gray-200 hover:border-gray-300"} ${arrastrando === i ? "opacity-50" : ""}`}
                  onClick={() => setSeleccion(e.id)}
                >
                  {editable && <span className="text-gray-300 cursor-grab select-none" aria-hidden="true">⋮⋮</span>}
                  <span className="w-6 h-6 shrink-0 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-gray-800 truncate">{e.titulo || "(sin título)"}</div>
                    <div className="text-[11px] text-gray-500 truncate">
                      {e.propio ? `Propio: ${e.propio.definicion.nombre}` : CATALOGO[e.elemento]?.nombre ?? e.elemento}
                      {CATALOGO[e.elemento] && !CATALOGO[e.elemento].formularioEn.includes(definicion.modalidad) && " · sin formulario en el asistente"}
                      {!e.obligatorio && " · opcional"}
                      {e.precargarDe && " · se precarga"}
                    </div>
                  </div>
                  {malos > 0 && <span className={`rounded border px-1.5 py-px text-[11px] font-semibold ${CLASES_TONO.accion.texto} ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}`} title="Problemas por corregir en este espacio">{malos}</span>}
                  {editable && (
                    <span className="flex flex-col">
                      <button type="button" aria-label={`Subir ${e.titulo}`} className="text-gray-400 hover:text-gray-800 text-[10px] leading-none px-1 py-0.5 disabled:opacity-30" disabled={i === 0}
                        onClick={(ev) => { ev.stopPropagation(); mover(i, i - 1); }}>▲</button>
                      <button type="button" aria-label={`Bajar ${e.titulo}`} className="text-gray-400 hover:text-gray-800 text-[10px] leading-none px-1 py-0.5 disabled:opacity-30" disabled={i === etapa.espacios.length - 1}
                        onClick={(ev) => { ev.stopPropagation(); mover(i, i + 1); }}>▼</button>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {editable && (
            <div className="bg-gray-50 border border-dashed border-gray-300 rounded-lg p-3">
              <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-2">Agregar espacio desde el catálogo</h3>
              <div className="space-y-1.5">
                {GRUPOS_CATALOGO.map(({ grupo }) => {
                  const elementos = ELEMENTOS_SISTEMA.filter((el) => el.grupo === grupo && elementoEnEtapa(el.clave, tipoEtapa));
                  if (elementos.length === 0) return null;
                  return (
                    <div key={grupo} className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-gray-500 w-24 shrink-0">{grupo}</span>
                      {elementos.map((el) => {
                        const yaEsta = !el.repetible && presentes.has(el.clave);
                        const sinFormulario = !el.formularioEn.includes(definicion.modalidad);
                        const motivo = yaEsta ? `Ya está en ${nombreEtapa}` : sinFormulario ? `${el.descripcion} (El asistente de esta modalidad todavía no tiene su formulario.)` : el.descripcion;
                        return (
                          <button key={el.clave} type="button" title={motivo} disabled={yaEsta} onClick={() => agregar(el.clave)}
                            className={`text-xs font-bold px-2 py-1 rounded-md bg-white border text-gray-700 hover:border-identidad hover:text-identidad disabled:opacity-40 disabled:hover:border-gray-200 disabled:hover:text-gray-700 disabled:cursor-not-allowed ${sinFormulario ? "border-dashed border-gray-400" : "border-gray-200"}`}>
                            + {el.nombre}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
                {propios.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-gray-500 w-24 shrink-0">Elementos propios</span>
                    {propios.map((el) => {
                      const yaEsta = !el.definicion.repetible && propiosPresentes.has(el.id);
                      return (
                        <button key={el.id} type="button" disabled={yaEsta}
                          title={yaEsta ? `Ya está en ${nombreEtapa}` : `${el.definicion.descripcion || el.definicion.nombre} (Elemento propio del catálogo.)`}
                          onClick={() => agregarPropio(el)}
                          className="text-xs font-bold px-2 py-1 rounded-md bg-white border border-dashed border-gray-400 text-gray-700 hover:border-identidad hover:text-identidad disabled:opacity-40 disabled:cursor-not-allowed">
                          + {el.definicion.nombre}
                        </button>
                      );
                    })}
                  </div>
                )}
                <p className="text-[11px] text-gray-500 pt-1">Los de borde punteado todavía no tienen formulario en el asistente de esta modalidad: quedan en la ficha y el egresado verá el paso como pendiente de formulario.</p>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white border border-gray-200 rounded-xl min-w-0 self-start">
          {!espacio || !elemento ? (
            <p className="text-sm text-gray-500 p-5">Selecciona un espacio para ver su configuración.</p>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 py-3 border-b border-gray-100">
                <div className="min-w-0">
                  <span className="inline-block text-[11px] font-bold text-gray-700 bg-gray-100 rounded px-1.5 py-0.5 uppercase tracking-wide">{espacio.propio ? `Elemento propio · ${espacio.propio.definicion.nombre}` : elemento.nombre}</span>
                  <p className="text-xs text-gray-500 mt-1">{espacio.propio ? espacio.propio.definicion.descripcion || elemento.descripcion : elemento.descripcion}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <label className="flex items-center gap-2 text-xs font-bold text-gray-600">
                    Obligatorio
                    <Interruptor etiqueta="Obligatorio" activo={espacio.obligatorio} deshabilitado={!editable} onChange={(v) => actualizar({ obligatorio: v })} />
                  </label>
                  {editable && <button type="button" onClick={quitar} className="text-xs font-bold text-gray-500 hover:text-gray-900 hover:underline">Quitar</button>}
                </div>
              </header>

              <div className="p-4 space-y-3">
                {problemasDe(espacio.id).length > 0 && (
                  <ul className={`list-disc space-y-1 rounded-lg border py-2 pl-7 pr-3 text-sm text-gray-800 ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}`}>
                    {problemasDe(espacio.id).map((p, i) => <li key={i}>{p.mensaje}</li>)}
                  </ul>
                )}

                <Tarjeta titulo="Contenido del paso">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="esp-titulo" className={etiquetaCompacta}>Título</label>
                      <input id="esp-titulo" className={campoCompacto} disabled={!editable} value={espacio.titulo} onChange={(e) => actualizar({ titulo: e.target.value })} maxLength={80} />
                    </div>
                    <div>
                      <label htmlFor="esp-desc" className={etiquetaCompacta}>Descripción corta</label>
                      <input id="esp-desc" className={campoCompacto} disabled={!editable} value={espacio.descripcion} onChange={(e) => actualizar({ descripcion: e.target.value })} maxLength={120} placeholder="Debajo del título" />
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="esp-ayuda" className={etiquetaCompacta}>Ayuda para el egresado</label>
                      <textarea id="esp-ayuda" rows={2} disabled={!editable} value={espacio.ayuda} onChange={(e) => actualizar({ ayuda: e.target.value })} maxLength={600}
                        placeholder="Instrucciones que verá al completar este paso"
                        className="w-full border border-gray-300 rounded-md px-2.5 py-1.5 text-sm resize-y focus:outline-none focus:ring-1 focus:ring-identidad focus:border-identidad disabled:bg-gray-50 disabled:text-gray-500" />
                    </div>
                  </div>
                </Tarjeta>

                {!esPropuesta && (espacio.elemento === "texto" || espacio.elemento === "lista" || espacio.elemento === "apartado") && (() => {
                  const opciones = fuentesPara(espacio.elemento);
                  const marco = tipoEtapa === "informe_final" && (espacio.elemento === "texto" || espacio.elemento === "apartado");
                  const conocida = opciones.some((o) => o.valor === espacio.precargarDe) || (marco && PRECARGAS_EJECUCION.includes(espacio.precargarDe ?? ""));
                  return (
                    <Tarjeta titulo={esProtocolo ? "Precarga desde la propuesta" : "Precarga"}>
                      <label htmlFor="esp-precarga" className="block text-xs text-gray-600 mb-1">Se precarga con</label>
                      <select id="esp-precarga" className={campoCompacto} disabled={!editable} value={espacio.precargarDe ?? ""}
                        onChange={(e) => actualizar({ precargarDe: e.target.value || undefined })}>
                        <option value="">Nada: el egresado lo escribe desde cero</option>
                        {marco && <option value={PRECARGA_MARCO_REGISTROS}>Ejecución · marco teórico registrado en las actividades</option>}
                        {marco && <option value={PRECARGA_CONCLUSIONES_OBJETIVOS}>Ejecución · conclusiones aprobadas de los objetivos</option>}
                        {opciones.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
                        {espacio.precargarDe && !conocida && <option value={espacio.precargarDe}>(espacio que ya no existe)</option>}
                      </select>
                      <p className="text-[11px] text-gray-500 mt-1">El equipo parte de lo que ya escribió y lo ajusta, sin volver a escribirlo.</p>
                    </Tarjeta>
                  );
                })()}

                {elemento.parametros.length > 0 && (
                  <Tarjeta titulo="Reglas">
                    <div className="grid sm:grid-cols-2 gap-x-4 gap-y-3">
                      {elemento.parametros.map((p) => (
                        <CampoParametro key={p.clave} parametro={p} valor={espacio.parametros[p.clave]} editable={editable}
                          equipo={definicion.participantes.max > 1} onChange={(v) => actualizarParametro(p.clave, v)} />
                      ))}
                    </div>
                  </Tarjeta>
                )}

                {espacio.elemento === "propio" ? (
                  <CopiaPropio espacio={espacio} editable={editable} onActualizar={(el) => actualizar({ propio: copiaDe(el.id, el.definicion) })} />
                ) : espacio.elemento === "apartado" ? (
                  <Tarjeta titulo="Subapartados">
                    <EditorSubapartados espacio={espacio} editable={editable} onChange={(partes) => actualizar({ partes })} />
                  </Tarjeta>
                ) : (
                <Tarjeta titulo="Campos que se piden">
                  {/* Catálogo editable (C4): los campos del elemento quedan fijos; se pueden agregar campos al final. */}
                  {CAMPOS_ELEMENTO[espacio.elemento].length > 0 && (
                    <ul className="divide-y divide-gray-100">
                      {CAMPOS_ELEMENTO[espacio.elemento].map((c) => (
                        <li key={c.nombre} className="flex items-center gap-2 py-1.5 text-sm">
                          <span className="flex-1 text-gray-700">{c.nombre}{c.obligatorio ? "" : " (opcional)"}</span>
                          <span className="text-[11px] text-gray-400 w-20">{c.tipo}</span>
                          <span className="text-[10px] font-bold text-gray-500 bg-gray-100 rounded px-1.5 py-0.5">Campo del sistema</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-gray-500 mt-1.5">Los campos del sistema no se cambian: otras partes del proceso dependen de ellos (por ejemplo, los objetivos arman el plan).</p>
                  {(ELEMENTOS_CON_CAMPOS_EXTRA as readonly string[]).includes(espacio.elemento) && tipoEtapa !== "informe_final" && definicion.modalidad !== "pasantia" ? (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <h4 className="text-xs font-bold text-gray-700 mb-1">Campos adicionales ({espacio.camposExtra?.length ?? 0})</h4>
                      <p className="text-[11px] text-gray-500 mb-2">Se piden al final de este paso, con los mismos tipos de los elementos propios. Se guardan aparte de los del sistema.</p>
                      {editable ? (
                        <EditorCampos campos={espacio.camposExtra ?? []} prefijo={`ex-${espacio.id}`}
                          onChange={(campos) => actualizar({ camposExtra: campos.length ? campos : undefined })} />
                      ) : (espacio.camposExtra ?? []).length ? (
                        <ul className="divide-y divide-gray-100">
                          {(espacio.camposExtra ?? []).map((c) => (
                            <li key={c.id} className="py-1.5 text-sm"><span className="text-gray-800">{c.etiqueta}</span><span className="block text-[11px] text-gray-500">{reglasCampo(c)}</span></li>
                          ))}
                        </ul>
                      ) : <p className="text-sm text-gray-500">Sin campos adicionales.</p>}
                    </div>
                  ) : (
                    <p className="text-[11px] text-gray-400 mt-2">
                      {definicion.modalidad === "pasantia" ? "El asistente de pasantía todavía es el de la fase 1: no muestra campos adicionales." : tipoEtapa === "informe_final" ? "Los capítulos del informe final no llevan campos adicionales: use un elemento propio." : "Este elemento no admite campos adicionales."}
                    </p>
                  )}
                </Tarjeta>
                )}

                {espacio.origenFase1 && (
                  <p className="text-[11px] text-gray-400">
                    Paso del asistente actual; sus respuestas se guardan en <code>{espacio.origenFase1}</code>.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/** Campos de la copia del elemento propio y, si cambió en el catálogo, la opción de actualizarla (C2, Q2). */
function CopiaPropio({ espacio, editable, onActualizar }: { espacio: Espacio; editable: boolean; onActualizar: (el: ElementoPropio) => void }) {
  const catalogo = useElementosPropios();
  const copia = espacio.propio;
  if (!copia) return <p className={`text-sm font-semibold ${CLASES_TONO.urgente.texto}`}>Falta la copia del elemento propio: quítalo y vuelve a agregarlo.</p>;
  const publicado = catalogo.find((x) => x.id === copia.elementoId);
  const desactualizada = publicado && !mismaDefinicion(publicado.definicion, copia.definicion);
  const fecha = new Date(copia.copiadoEn).toLocaleDateString("es-SV", { day: "numeric", month: "short", year: "numeric" });
  return (
    <Tarjeta titulo="Campos que se piden (copia del catálogo)">
      <ul className="divide-y divide-gray-100">
        {copia.definicion.campos.map((c) => (
          <li key={c.id} className="py-1.5 text-sm">
            <span className="text-gray-800">{c.etiqueta}</span>
            <span className="block text-[11px] text-gray-500">{reglasCampo(c)}</span>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-gray-500 mt-2">
        Copiado el {fecha}. {copia.definicion.alcance === "integrante" ? "Una respuesta por integrante. " : ""}Los campos se editan en el catálogo de elementos;
        esta ficha conserva su copia hasta que la actualices.
      </p>
      {desactualizada && (
        <div className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs text-gray-800 ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}`}>
          <span>El elemento cambió en el catálogo después de copiarlo.</span>
          {editable && (
            <button type="button" onClick={() => onActualizar(publicado)} className={clasesBoton("enlace")}>Actualizar la copia</button>
          )}
        </div>
      )}
      {!publicado && (
        <p className="mt-2 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-md px-2.5 py-2">
          El elemento ya no está publicado en el catálogo; la ficha conserva su copia.
        </p>
      )}
    </Tarjeta>
  );
}

function CampoParametro({
  parametro: p,
  valor,
  editable,
  equipo,
  onChange,
}: {
  parametro: DefinicionParametro;
  valor: ValorParametro | undefined;
  editable: boolean;
  equipo: boolean;
  onChange: (v: ValorParametro) => void;
}) {
  const id = `par-${p.clave}`;
  if (p.tipo === "numero") {
    return (
      <div>
        <label htmlFor={id} className="block text-xs text-gray-600 mb-1">{p.etiqueta}</label>
        <div className="flex items-center gap-2">
          <input id={id} type="number" min={p.min} max={p.max} className={`${campoCompacto} w-24`} disabled={!editable}
            value={typeof valor === "number" ? valor : p.porDefecto} onChange={(e) => onChange(Number(e.target.value))} />
          {p.sufijo && <span className="text-xs text-gray-500">{p.sufijo}</span>}
          {p.ayuda && <span className="text-[11px] text-gray-400">{p.ayuda}</span>}
        </div>
      </div>
    );
  }
  if (p.tipo === "booleano") {
    const bloqueado = Boolean(p.soloEquipo && !equipo);
    return (
      <div className={`flex items-start justify-between gap-3 sm:col-span-2 text-sm ${bloqueado ? "text-gray-400" : "text-gray-700"}`}>
        <span>
          {p.etiqueta}
          {bloqueado && <span className="block text-[11px]">Solo aplica a trabajos en equipo.</span>}
        </span>
        <Interruptor etiqueta={p.etiqueta} activo={valor === true} deshabilitado={!editable || (bloqueado && valor !== true)} onChange={onChange} />
      </div>
    );
  }
  if (p.tipo === "textos") {
    const lista = Array.isArray(valor) ? valor : p.porDefecto;
    return (
      <fieldset className="sm:col-span-2">
        <legend className="text-xs text-gray-600 mb-1">{p.etiqueta}{p.ayuda && <span className="text-[11px] text-gray-400"> · {p.ayuda}</span>}</legend>
        <ol className="space-y-1.5">
          {lista.map((t, i) => (
            <li key={i} className="flex items-center gap-1.5">
              <span className="text-[11px] text-gray-400 w-4 text-right">{i + 1}</span>
              <input aria-label={`${p.etiqueta} ${i + 1}`} className={campoCompacto} disabled={!editable} value={t} maxLength={60}
                onChange={(e) => onChange(lista.map((x, j) => (j === i ? e.target.value : x)))} />
              {editable && (
                <button type="button" aria-label={`Quitar ${t || "texto"}`} disabled={lista.length <= p.minimo}
                  onClick={() => onChange(lista.filter((_, j) => j !== i))}
                  className="text-xs font-bold text-gray-400 hover:text-gray-800 px-1 disabled:opacity-30">✕</button>
              )}
            </li>
          ))}
        </ol>
        {editable && lista.length < p.maximo && (
          <button type="button" onClick={() => onChange([...lista, ""])} className={`mt-1.5 ${clasesBoton("enlace")}`}>+ Agregar</button>
        )}
      </fieldset>
    );
  }
  if (p.tipo === "opcion") {
    return (
      <div className="sm:col-span-2">
        <label htmlFor={id} className="block text-xs text-gray-600 mb-1">{p.etiqueta}{p.ayuda && <span className="text-[11px] text-gray-400"> · {p.ayuda}</span>}</label>
        <select id={id} className={campoCompacto} disabled={!editable} value={typeof valor === "string" ? valor : p.porDefecto} onChange={(e) => onChange(e.target.value)}>
          {p.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
        </select>
      </div>
    );
  }
  const seleccion = Array.isArray(valor) ? valor : p.porDefecto;
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-xs text-gray-600 mb-1">{p.etiqueta}</legend>
      <div className="flex flex-wrap gap-1.5">
        {p.opciones.map((o) => {
          const activo = seleccion.includes(o.valor);
          return (
            <button key={o.valor} type="button" disabled={!editable} aria-pressed={activo}
              onClick={() => onChange(activo ? seleccion.filter((x) => x !== o.valor) : [...seleccion, o.valor])}
              className={`text-xs font-bold rounded-full px-2.5 py-1 border transition-colors disabled:cursor-not-allowed ${activo ? "bg-identidad-suave border-identidad text-identidad" : "bg-white border-gray-200 text-gray-500"}`}>
              {activo ? "✓ " : ""}{o.etiqueta}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
