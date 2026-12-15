"use client";

// Cambios al cronograma (CC3, specs/CAMBIOS_CRONOGRAMA.md): debajo del plan aprobado, la lista de solicitudes y el
// formulario para pedir un cambio. Aquí se ofrece solo lo que las reglas permiten; el servidor valida otra vez.
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getDocumentoCambioPlan, revisarCambioPlan, solicitarCambioPlan, type DatosCambiosPlan, type SolicitudCambioPlan } from "@/app/actions/cambiosPlan";
import type { DatosPlan } from "@/app/actions/planTrabajo";
import { aplanar, podarQuitados, responsables, type NodoPlan } from "@/lib/fichas/planTrabajo";
import { CLAVE_JUSTIFICACION, columnasTexto, nivelNuevo, puedeAgregarBajo, puedeQuitar, puedeRenombrar, puedeReprogramar, TIPOS_CAMBIO_PLAN, type TipoCambioPlan } from "@/lib/fichas/cambiosPlan";
import { documentoSolicitado, esCronogramaInvestigacion } from "@/lib/fichas/tipos";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";

const ESTADO: Record<SolicitudCambioPlan["estado"], { texto: string; tono: Tono }> = {
  pendiente: { texto: "Por aprobar", tono: "espera" },
  aprobada: { texto: "Aprobado", tono: "hecho" },
  rechazada: { texto: "Rechazado", tono: "cerrado" },
};
const TIPOS: TipoCambioPlan[] = ["reprogramar", "agregar", "quitar", "modificar"];
const MAX_DOCUMENTO = 5 * 1024 * 1024;
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" });
const campo = "w-full border border-gray-300 rounded-lg px-2.5 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20";

/** Montos por columna: las cerradas se ven pero no se editan. */
function Montos({ columnas, abiertas, valores, onCambio }: {
  columnas: DatosPlan["columnas"]; abiertas: boolean[]; valores: number[]; onCambio: (v: number[]) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="text-xs">
        <thead>
          <tr>{columnas.map((c, i) => <th key={i} className={`px-1 pb-1 font-semibold ${abiertas[i] ? "text-gray-700" : "text-gray-400"}`}>{c.texto}</th>)}</tr>
        </thead>
        <tbody>
          <tr>
            {columnas.map((c, i) => (
              <td key={i} className="px-0.5">
                <input type="number" min={0} step="any" inputMode="decimal" aria-label={`Monto en ${c.texto}`} disabled={!abiertas[i]}
                  value={valores[i] ? String(valores[i]) : ""} placeholder="0"
                  onChange={(e) => { const v = [...valores]; v[i] = Math.max(0, Number(e.target.value) || 0); onCambio(v); }}
                  className="w-16 h-8 border border-gray-300 rounded-md px-1.5 text-right bg-white disabled:bg-gray-100 disabled:text-gray-400" />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default function CambiosPlanEquipo({ datos, cambios }: { datos: DatosPlan; cambios: DatosCambiosPlan }) {
  const router = useRouter();
  const { etapa, columnas, equipo, rol, miId } = datos;
  const investigacion = esCronogramaInvestigacion(etapa);
  const sub = etapa.granularidad === "subperiodo" ? "subperíodo" : "período";
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoCambioPlan>("reprogramar");
  const [nodoId, setNodoId] = useState("");
  const [montos, setMontos] = useState<number[]>([]);
  const [titulo, setTitulo] = useState("");
  const [tituloActividad, setTituloActividad] = useState("");
  const [responsable, setResponsable] = useState<number | null>(null);
  const [documentoNodo, setDocumentoNodo] = useState("");
  const [justificacion, setJustificacion] = useState("");
  const [archivo, setArchivo] = useState<{ nombre: string; dataUrl: string } | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  // CC5 (§4.6): la solicitud que nace de la bitácora de un registro o de una entrega por objetivo. Con «limite», la lista
  // se reduce a lo que está dentro del nodo de la bitácora (un objetivo, por ejemplo).
  const [origen, setOrigen] = useState<{ registroId: number | null; entregaId: number | null; codigo: string; conTexto: boolean } | null>(null);
  const [limite, setLimite] = useState<NodoPlan | null>(null);
  // CC4: el asesor revisa una solicitud a la vez, con su respuesta (obligatoria al rechazar).
  const [revisando, setRevisando] = useState<number | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const [errorRevision, setErrorRevision] = useState<string | null>(null);
  const revisar = (id: number, decision: "aprobar" | "rechazar") => {
    setErrorRevision(null);
    if (decision === "rechazar" && respuesta.trim().length < 10) return setErrorRevision("Explica al equipo por qué rechazas el cambio (al menos 10 caracteres).");
    iniciar(async () => {
      const r = await revisarCambioPlan(id, decision, respuesta);
      if (!r.success) return setErrorRevision(r.error);
      setRevisando(null);
      setRespuesta("");
      setMensaje({ tipo: "ok", texto: decision === "aprobar" ? "Cambio aprobado: ya está en el cronograma actual y en la ejecución." : "Cambio rechazado. El equipo recibe tu respuesta." });
      router.refresh();
    });
  };

  const vigente = useMemo(() => podarQuitados(datos.plan.completo), [datos.plan.completo]);
  const resp = useMemo(() => responsables(datos.plan.completo), [datos.plan.completo]);
  const pendientes = new Set(cambios.pendientes);
  const informados = new Set(cambios.informados);
  const conRegistro = new Set(cambios.conRegistro);
  const mio = (n: NodoPlan) => rol === "lider" || resp.get(n.id) === miId;
  const hayAbiertas = cambios.abiertas.some(Boolean);

  // Lo que se puede elegir según el tipo: cada regla de lib/fichas/cambiosPlan.ts que se sabe en el navegador.
  const opcionesPara = (t: TipoCambioPlan): NodoPlan[] => {
    const todos = aplanar(limite ?? vigente).filter((n) => n.nivel > 1 && mio(n));
    switch (t) {
      case "reprogramar":
        return todos.filter((n) => puedeReprogramar(n) && !pendientes.has(n.id));
      case "modificar":
        return todos.filter((n) => (puedeRenombrar(n, etapa) || puedeReprogramar(n)) && !pendientes.has(n.id));
      case "quitar":
        return todos.filter((n) => puedeQuitar(n, etapa) && !pendientes.has(n.id) && !aplanar(n).some((x) => informados.has(x.id)));
      case "agregar":
        return todos.filter((n) => puedeAgregarBajo(n, etapa) && !(n.hijos.length === 0 && conRegistro.has(n.id)));
    }
  };
  const opciones = opcionesPara(tipo);
  const nodo = opciones.find((n) => n.id === nodoId) ?? null;
  const macro = tipo === "agregar" && !!nodo && !investigacion && nodo.nivel === 2;
  const nuevoNivel = nodo && tipo === "agregar" ? (macro ? 4 : nodo.nivel + 1) : 0;
  const pideDocumento = !investigacion && documentoSolicitado(etapa) !== "no" && nuevoNivel === 4;

  const elegirTipo = (t: TipoCambioPlan) => { setTipo(t); setNodoId(""); setMensaje(null); };
  const elegirNodo = (id: string, t: TipoCambioPlan = tipo, lista: NodoPlan[] = opciones) => {
    const n = lista.find((x) => x.id === id);
    setNodoId(id);
    setMensaje(null);
    setMontos(t === "agregar" || !n ? Array(columnas.length).fill(0) : columnas.map((_, i) => n.montos[i] ?? 0));
    setTitulo(t === "modificar" && n ? n.titulo : "");
    setTituloActividad("");
    setDocumentoNodo("");
    setResponsable(null);
  };
  const cerrar = () => {
    setAbierto(false); setNodoId(""); setJustificacion(""); setArchivo(null); setMensaje(null); setOrigen(null); setLimite(null);
    try { localStorage.removeItem(CLAVE_JUSTIFICACION); } catch { /* sin almacenamiento */ }
  };

  // CC5: «Proponer el cambio en el plan de trabajo» desde la bitácora abre esta pestaña con ?cambio=&nodo=&registro=|entrega=.
  // Se elige el nodo de la bitácora o, si no admite ese tipo, el más cercano hacia arriba que lo admita (un hallazgo en una
  // subactividad se agrega en su elemento); si ninguno, la lista se reduce a lo que está dentro del nodo. La justificación
  // llega por el almacenamiento del navegador, no por la dirección.
  useEffect(() => {
    if (!cambios.puedeSolicitar) return;
    const q = new URLSearchParams(window.location.search);
    const t = q.get("cambio") as TipoCambioPlan | null;
    const desde = aplanar(vigente).find((n) => n.id === q.get("nodo"));
    if (!t || !TIPOS.includes(t) || !desde) return;
    // Se quita de la dirección para que recargar la página no vuelva a abrir el formulario.
    // Con el enrutador de Next (no history.replaceState: este efecto corre antes de que el enrutador lo integre).
    router.replace(`${window.location.pathname}?${["id", "tab"].filter((k) => q.has(k)).map((k) => `${k}=${encodeURIComponent(q.get(k)!)}`).join("&")}${window.location.hash}`, { scroll: false });
    const lista = opcionesPara(t);
    const camino: NodoPlan[] = [];
    const buscar = (n: NodoPlan): boolean => { camino.push(n); if (n.id === desde.id || n.hijos.some(buscar)) return true; camino.pop(); return false; };
    buscar(vigente);
    const elegido = [...camino].reverse().find((n) => lista.some((x) => x.id === n.id)) ?? null;
    let texto = "";
    try { texto = localStorage.getItem(CLAVE_JUSTIFICACION) ?? ""; } catch { /* sin almacenamiento */ }
    /* eslint-disable react-hooks/set-state-in-effect -- se lee la dirección una vez, al abrir la pestaña */
    setAbierto(true);
    setTipo(t);
    setOrigen({ registroId: Number(q.get("registro")) || null, entregaId: Number(q.get("entrega")) || null, codigo: desde.codigo, conTexto: !!texto.trim() });
    if (texto) setJustificacion(texto.slice(0, 4000));
    if (elegido) elegirNodo(elegido.id, t, lista);
    else { setNodoId(""); setLimite(desde.hijos.length ? desde : null); }
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const leerArchivo = (f: File | undefined) => {
    setMensaje(null);
    if (!f) return setArchivo(null);
    if (!["application/pdf", "image/png", "image/jpeg"].includes(f.type)) {
      setArchivo(null);
      return setMensaje({ tipo: "error", texto: "El documento de respaldo debe ser un PDF, PNG o JPG." });
    }
    if (f.size > MAX_DOCUMENTO) {
      setArchivo(null);
      return setMensaje({ tipo: "error", texto: "El documento de respaldo pasa de 5 MB." });
    }
    const lector = new FileReader();
    lector.onload = () => setArchivo({ nombre: f.name, dataUrl: String(lector.result) });
    lector.readAsDataURL(f);
  };

  const pedido = () => {
    if (!nodo) return null;
    switch (tipo) {
      case "reprogramar":
        return { tipo, nodoId: nodo.id, montos };
      case "quitar":
        return { tipo, nodoId: nodo.id };
      case "modificar": {
        const cambioTitulo = puedeRenombrar(nodo, etapa) && titulo.trim() !== nodo.titulo.trim() ? titulo : null;
        const cambioMontos = puedeReprogramar(nodo) && montos.some((m, i) => m !== (nodo.montos[i] ?? 0)) ? montos : null;
        return { tipo, nodoId: nodo.id, titulo: cambioTitulo, montos: cambioMontos };
      }
      case "agregar":
        return {
          tipo, padreId: nodo.id,
          nuevo: macro
            ? { titulo, responsable: null, montos: [], actividad: { titulo: tituloActividad, responsable, montos, documento: documentoNodo } }
            : { titulo, responsable, montos, documento: pideDocumento ? documentoNodo : undefined },
        };
    }
  };

  const enviar = () => {
    const p = pedido();
    if (!p) return setMensaje({ tipo: "error", texto: "Elige sobre qué es el cambio." });
    if (justificacion.trim().length < 15) return setMensaje({ tipo: "error", texto: "Justifica el cambio con al menos 15 caracteres." });
    if (!archivo) return setMensaje({ tipo: "error", texto: "Adjunta el documento que respalda el cambio." });
    iniciar(async () => {
      const r = await solicitarCambioPlan(datos.propuesta.id, { pedido: p, justificacion, documento: archivo, registroId: origen?.registroId, entregaId: origen?.entregaId });
      if (!r.success) return setMensaje({ tipo: "error", texto: r.error });
      cerrar();
      setMensaje({ tipo: "ok", texto: "Solicitud enviada al asesor. El cronograma cambia cuando la apruebe." });
      router.refresh();
    });
  };

  const verDocumento = async (id: number) => {
    const ventana = window.open("", "_blank");
    const r = await getDocumentoCambioPlan(id);
    if (!r.success) {
      ventana?.close();
      return setMensaje({ tipo: "error", texto: r.error });
    }
    const blob = await (await fetch(r.dataUrl)).blob();
    const url = URL.createObjectURL(blob);
    if (ventana) ventana.location.href = url;
  };

  const nombre = (id: number | null) => equipo.find((i) => i.id === id)?.nombre ?? "";
  const heredado = nodo ? resp.get(nodo.id) ?? null : null;
  const asignable = rol === "lider" ? equipo : equipo.filter((i) => i.id === miId);
  const pideResponsable = equipo.length > 1 && tipo === "agregar" && !!nodo;

  return (
    <section id="cambios-cronograma" className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold text-gray-600 uppercase tracking-wide">Cambios al cronograma</h2>
          <p className="text-[11px] text-muted mt-0.5">
            {rol === "asesor"
              ? "El equipo pide aquí los cambios que necesita en la ejecución. Al aprobarlos se aplican al cronograma actual y a la ejecución; el original no cambia."
              : "Si en la ejecución algo ya no se hará como se planificó, pide el cambio aquí. El asesor lo aprueba y el cronograma actual se actualiza; el original no cambia."}
          </p>
        </div>
        {cambios.puedeSolicitar && !abierto && (
          <button type="button" onClick={() => { setAbierto(true); setMensaje(null); }} className={clasesBoton("principal")}>
            Solicitar un cambio
          </button>
        )}
      </div>

      {cambios.motivo && <Aviso tono="cerrado" titulo={rol === "asesor" ? "No se pueden revisar cambios" : "No se pueden solicitar cambios"}>{cambios.motivo}</Aviso>}
      {cambios.puedeSolicitar && !hayAbiertas && (
        <Aviso tono="espera" titulo={`No quedan ${sub}s abiertos`}>Solo se puede pedir quitar algo: el resto del cronograma ya pasó o tiene el informe enviado.</Aviso>
      )}

      <details className="text-xs text-gray-700">
        <summary className="cursor-pointer font-bold text-gray-600">Reglas para los cambios</summary>
        <ul className="list-disc pl-5 mt-1.5 space-y-0.5">
          <li>Pide el cambio el líder, sobre cualquier parte del plan, o el responsable, sobre lo suyo. Los demás integrantes ven la solicitud.</li>
          <li>Solo se cambia el período actual y los siguientes: nada en {sub}s que ya pasaron ni en períodos con el informe enviado.</li>
          <li>Lo que ya tiene trabajo informado (registros enviados o aprobados) no se quita. Al reprogramarlo, lo ya registrado se queda donde está.</li>
          <li>{investigacion ? "Los elementos del proceso solo se reprograman; las subactividades se agregan, se quitan o se renombran." : "Los objetivos vienen de la propuesta y no cambian; se agregan, quitan o modifican macroactividades, actividades y subactividades."}</li>
          <li>Lo quitado sigue en el cronograma tachado y con su código; lo nuevo va al final de su grupo. Ningún código cambia.</li>
          <li>Una solicitud pendiente por elemento. Justificación de al menos 15 caracteres y un documento de respaldo (PDF, PNG o JPG de 5 MB como máximo).</li>
        </ul>
      </details>

      {mensaje && !(abierto && mensaje.tipo === "error") && (
        <div role="status" className={`rounded-lg px-3 py-2 text-sm border ${mensaje.tipo === "ok" ? "bg-estado-hecho-fondo border-estado-hecho-borde text-estado-hecho" : "bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente"}`}>
          {mensaje.texto}
        </div>
      )}

      {abierto && (
        <div className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50/60">
          {origen && (
            <p className="text-xs text-gray-700 border-l-4 border-l-identidad pl-2">
              Viene de la bitácora de {origen.codigo}: {[ "el tipo", nodo ? "lo que cambia" : "", origen.conTexto ? "la justificación" : ""].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " y $1")} {nodo || origen.conTexto ? "están precargados" : "está precargado"}. Revísalo, completa el cambio y adjunta el respaldo.
              {limite && <> La lista muestra solo lo que está dentro de {limite.codigo}. <button type="button" onClick={() => setLimite(null)} className="font-bold text-identidad hover:underline">Ver todo el plan</button></>}
            </p>
          )}
          <div role="radiogroup" aria-label="Tipo de cambio" className="grid sm:grid-cols-4 gap-2">
            {TIPOS.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={tipo === t} onClick={() => elegirTipo(t)}
                className={`text-left rounded-lg border px-3 py-2 bg-white ${tipo === t ? "border-identidad ring-2 ring-identidad/20" : "border-gray-200 hover:border-gray-300"}`}>
                <span className={`block text-sm font-bold ${tipo === t ? "text-identidad" : "text-gray-800"}`}>{TIPOS_CAMBIO_PLAN[t].titulo}</span>
                <span className="block text-[11px] text-gray-600">{TIPOS_CAMBIO_PLAN[t].ayuda}</span>
              </button>
            ))}
          </div>

          <label className="block text-xs font-bold text-gray-700">
            {tipo === "agregar" ? "¿Dentro de qué se agrega?" : "¿Qué cambia?"}
            <select value={nodoId} onChange={(e) => elegirNodo(e.target.value)} className={`${campo} mt-1 font-normal`}>
              <option value="">Elige…</option>
              {opciones.map((n) => <option key={n.id} value={n.id}>{n.codigo} · {n.titulo.slice(0, 90)}</option>)}
            </select>
            {opciones.length === 0 && <span className="block mt-1 font-normal text-gray-600">No hay nada {rol === "integrante" ? "a tu cargo " : ""}que admita este tipo de cambio.</span>}
          </label>

          {nodo && tipo === "reprogramar" && (
            <div className="space-y-1.5">
              <p className="text-xs text-gray-700">
                Ahora en: <strong>{columnasTexto(nodo.montos, columnas)}</strong> · quedará en: <strong>{columnasTexto(montos, columnas)}</strong>.
                Pasa el monto a los {sub}s en que se hará; los cerrados no cambian.
              </p>
              <Montos columnas={columnas} abiertas={cambios.abiertas} valores={montos} onCambio={setMontos} />
            </div>
          )}

          {nodo && tipo === "modificar" && (
            <div className="space-y-2">
              {puedeRenombrar(nodo, etapa) && (
                <label className="block text-xs font-bold text-gray-700">Nombre
                  <input value={titulo} maxLength={500} onChange={(e) => setTitulo(e.target.value)} className={`${campo} mt-1 font-normal`} />
                </label>
              )}
              {puedeReprogramar(nodo) && (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-700">Montos <span className="font-normal text-gray-600">(en los mismos {sub}s; para moverlos, elige «Reprogramar»)</span></p>
                  <Montos columnas={columnas} abiertas={cambios.abiertas} valores={montos} onCambio={setMontos} />
                </div>
              )}
            </div>
          )}

          {nodo && tipo === "quitar" && (
            <p className="text-xs text-gray-700">
              {nodo.codigo} «{nodo.titulo}» quedará tachado en el cronograma actual{nodo.hijos.length ? ", con todo lo que contiene," : ""} y ya no contará en la ejecución ni en el avance.
            </p>
          )}

          {nodo && tipo === "agregar" && (
            <div className="space-y-2">
              {nodo.hijos.length === 0 && nodo.montos.some((m) => m > 0) && (
                <p className="text-xs text-gray-700 border-l-4 border-l-gray-300 pl-2">
                  {nodo.codigo} todavía no tiene subactividades: lo planificado en él ({columnasTexto(nodo.montos, columnas)}) pasará a una primera subactividad con su mismo nombre, y la nueva irá después.
                </p>
              )}
              <label className="block text-xs font-bold text-gray-700">Nombre de la {nivelNuevo(nodo, etapa)}
                <input value={titulo} maxLength={500} onChange={(e) => setTitulo(e.target.value)} className={`${campo} mt-1 font-normal`} />
              </label>
              {macro && (
                <label className="block text-xs font-bold text-gray-700">Primera actividad de la macroactividad
                  <input value={tituloActividad} maxLength={500} onChange={(e) => setTituloActividad(e.target.value)} className={`${campo} mt-1 font-normal`} />
                </label>
              )}
              {pideResponsable && (
                <label className="block text-xs font-bold text-gray-700">Responsable
                  <select value={responsable ?? ""} onChange={(e) => setResponsable(e.target.value ? Number(e.target.value) : null)} className={`${campo} mt-1 font-normal`}>
                    <option value="">{heredado ? `El mismo de ${nodo.codigo} (${nombre(heredado)})` : "Sin responsable"}</option>
                    {asignable.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
                  </select>
                </label>
              )}
              {pideDocumento && (
                <label className="block text-xs font-bold text-gray-700">Documento que se entregará como prueba
                  <input value={documentoNodo} maxLength={300} onChange={(e) => setDocumentoNodo(e.target.value)} className={`${campo} mt-1 font-normal`} />
                </label>
              )}
              <div className="space-y-1">
                <p className="text-xs font-bold text-gray-700">{macro ? "Montos de la primera actividad" : "Montos"} <span className="font-normal text-gray-600">(en los {sub}s en que se hará)</span></p>
                <Montos columnas={columnas} abiertas={cambios.abiertas} valores={montos} onCambio={setMontos} />
              </div>
            </div>
          )}

          <label className="block text-xs font-bold text-gray-700">Justificación
            <textarea value={justificacion} rows={3} maxLength={4000} onChange={(e) => setJustificacion(e.target.value)}
              placeholder="Por qué se necesita el cambio y qué pasó en la ejecución." className={`${campo} mt-1 font-normal resize-y`} />
            <span className={`block text-right font-normal ${justificacion.trim().length < 15 ? "text-gray-500" : "text-estado-hecho"}`}>{justificacion.trim().length} caracteres (mínimo 15)</span>
          </label>

          <label className="block text-xs font-bold text-gray-700">Documento de respaldo
            <span className="block font-normal text-gray-600">Nota de solicitud o de aprobación del cambio. PDF, PNG o JPG de 5 MB como máximo.</span>
            <input type="file" accept="application/pdf,image/png,image/jpeg" onChange={(e) => leerArchivo(e.target.files?.[0])} className="mt-1 block text-xs font-normal" />
          </label>

          {mensaje?.tipo === "error" && (
            <div role="alert" className="rounded-lg px-3 py-2 text-sm border bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente">{mensaje.texto}</div>
          )}
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" onClick={cerrar} className={clasesBoton("secundario")}>Cancelar</button>
            <button type="button" onClick={enviar} disabled={enviando || !nodo} className={clasesBoton("principal")}>
              {enviando ? "Enviando…" : "Enviar la solicitud al asesor"}
            </button>
          </div>
        </div>
      )}

      {cambios.solicitudes.length === 0 ? (
        <p className="text-sm text-muted">Todavía no hay solicitudes de cambio.</p>
      ) : (
        <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
          {cambios.solicitudes.map((s) => (
            <li key={s.id} className="px-3 py-2.5 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Etiqueta tono={ESTADO[s.estado].tono}>{ESTADO[s.estado].texto}</Etiqueta>
                <span className="text-sm font-semibold text-gray-900">{s.descripcion}</span>
              </div>
              <p className="text-xs text-gray-700">{s.justificacion}</p>
              <p className="text-[11px] text-gray-500 flex flex-wrap items-center gap-x-3">
                <span>Solicitó {s.solicitante} el {fecha(s.creadaEn)}</span>
                <button type="button" onClick={() => void verDocumento(s.id)} className={clasesBoton("enlace")}>Ver documento de respaldo</button>
                {s.estado === "pendiente" && <a href={`#plan-${s.nodoId}`} className={clasesBoton("enlace")}>Ver en el cronograma</a>}
                {s.estado === "pendiente" && cambios.puedeRevisar && revisando !== s.id && (
                  <button type="button" onClick={() => { setRevisando(s.id); setRespuesta(""); setErrorRevision(null); }} className={clasesBoton("enlace")}>Revisar</button>
                )}
              </p>
              {revisando === s.id && (
                <div className="mt-1.5 space-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-3">
                  <label className="block text-xs font-bold text-gray-700">Respuesta al equipo <span className="font-normal text-gray-600">(obligatoria al rechazar)</span>
                    <textarea value={respuesta} rows={2} maxLength={4000} onChange={(e) => setRespuesta(e.target.value)} className={`${campo} mt-1 font-normal resize-y`} />
                  </label>
                  {errorRevision && <div role="alert" className="rounded-lg px-3 py-2 text-sm border bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente">{errorRevision}</div>}
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" onClick={() => setRevisando(null)} className={clasesBoton("secundario")}>Cancelar</button>
                    <button type="button" disabled={enviando} onClick={() => revisar(s.id, "rechazar")} className={clasesBoton("secundario")}>Rechazar</button>
                    <button type="button" disabled={enviando} onClick={() => revisar(s.id, "aprobar")} className={clasesBoton("principal")}>{enviando ? "Guardando…" : "Aprobar y aplicar"}</button>
                  </div>
                </div>
              )}
              {s.respuestaAsesor && (
                <p className="text-xs text-gray-700 border-l-4 border-l-gray-300 pl-2">
                  Respuesta del asesor{s.revisadoEn ? ` (${fecha(s.revisadoEn)})` : ""}: {s.respuestaAsesor}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Nodos con una solicitud pendiente (también el nodo bajo el que se pide agregar), para marcarlos en la tabla. */
export const nodosConCambioPendiente = (cambios: DatosCambiosPlan | null | undefined) =>
  new Set((cambios?.solicitudes ?? []).filter((s) => s.estado === "pendiente").map((s) => s.nodoId));
