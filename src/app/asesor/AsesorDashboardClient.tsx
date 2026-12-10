"use client";

import { useState, useEffect } from "react";
import { responderSolicitudAsesor, getDetallePropuestaAsesor } from "@/app/actions/asesor";
import type { EntradaBandejaAsesor } from "@/app/actions/registrosActividad";
import type { EntradaBandejaFicha } from "@/app/actions/bandejaFichas";
import type { ProcesoAsesor } from "@/lib/procesosAsesorServidor";
import Aviso from "@/components/ui/Aviso";
import Boton from "@/components/ui/Boton";
import {
  AvanceCronograma,
  BloquesModalidad,
  DetalleAntesEjecucion,
  PendientesProceso,
  PestanasAsesor,
  ResumenRevision,
  TarjetaProceso,
  TarjetaRevisionEgresado,
  tonoProcesoAntes,
  type AvancePasantia,
  type GrupoRevision,
  type PendienteRevision,
  type PestanaAsesor,
} from "./ProcesosAsesor";

interface AsesorDashboardClientProps {
  /** S1/S2 (specs/DASHBOARD_ASESOR.md): procesos con su etapa y pendientes. */
  procesos: ProcesoAsesor[];
  /** Pestaña abierta. */
  etapa: PestanaAsesor;
  /** Avisos del servidor (valoraciones pendientes, V3): debajo del encabezado y arriba de las pestañas. */
  avisos?: React.ReactNode;
  initialSolicitudes: any[];
  seguimiento?: any[];
  bandeja?: EntradaBandejaAsesor[];
  diasPlazoRevision?: number;
  /** Proyecto e investigación (H21): lo que espera revisión; null si el asesor no tiene propuestas con ficha. */
  bandejaFichas?: EntradaBandejaFicha[] | null;
}

export default function AsesorDashboardClient({
  procesos,
  etapa,
  avisos,
  initialSolicitudes,
  seguimiento = [],
  bandeja = [],
  diasPlazoRevision = 3,
  bandejaFichas = null,
}: AsesorDashboardClientProps) {
  const [solicitudes, setSolicitudes] = useState<any[]>(initialSolicitudes);

  // Solicitudes modal / view state
  const [showSolicitudesModal, setShowSolicitudesModal] = useState(false);
  const [viewingPropuesta, setViewingPropuesta] = useState<any | null>(null);
  const [propDetails, setPropDetails] = useState<any>(null);
  const [loadingPropDetails, setLoadingPropDetails] = useState(false);
  const [modalTab, setModalTab] = useState<"pdf" | "info" | "actividades">("pdf");

  useEffect(() => {
    if (viewingPropuesta) {
      const pId = viewingPropuesta.propuestaId || viewingPropuesta.id;
      setLoadingPropDetails(true);
      setPropDetails(null);
      setModalTab("pdf");
      getDetallePropuestaAsesor(pId).then((res) => {
        if (res.success && res.data) {
          setPropDetails(res.data);
        }
        setLoadingPropDetails(false);
      });
    }
  }, [viewingPropuesta]);

  // Confirmations state
  const [activeSolicitud, setActiveSolicitud] = useState<any | null>(null);
  const [confirmMode, setConfirmMode] = useState<"aceptar" | "rechazar" | null>(null);
  
  // Step 2 for rejection: mandatory justification
  const [showJustificacionStep, setShowJustificacionStep] = useState(false);
  const [justificacionText, setJustificacionText] = useState("");
  const [loadingAction, setLoadingAction] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // -------------------------------------------------------------
  // Handlers for Acceptance Flow
  // -------------------------------------------------------------
  const handleStartAceptar = (solicitud: any) => {
    setActiveSolicitud(solicitud);
    setConfirmMode("aceptar");
    setShowJustificacionStep(false);
    setErrorMessage(null);
  };

  const handleConfirmAceptar = async () => {
    if (!activeSolicitud) return;
    setLoadingAction(true);
    setErrorMessage(null);

    const res = await responderSolicitudAsesor(activeSolicitud.id, "aceptada");
    setLoadingAction(false);

    if (res.success) {
      // Remove from pending solicitudes
      setSolicitudes((prev) => prev.filter((s) => s.id !== activeSolicitud.id));
      // Reset confirm modals
      setActiveSolicitud(null);
      setConfirmMode(null);
      alert("¡Has aceptado asesorar la propuesta exitosamente!");
      window.location.reload();
    } else {
      setErrorMessage(res.error || "Error al aceptar la solicitud.");
    }
  };

  // -------------------------------------------------------------
  // Handlers for Rejection Flow
  // -------------------------------------------------------------
  const handleStartRechazar = (solicitud: any) => {
    setActiveSolicitud(solicitud);
    setConfirmMode("rechazar");
    setShowJustificacionStep(false);
    setJustificacionText("");
    setErrorMessage(null);
  };

  const handleConfirmRechazarStep1 = () => {
    // Advisor confirmed they want to reject -> Show mandatory justification box (Step 2)
    setShowJustificacionStep(true);
  };

  const handleSendRechazo = async () => {
    if (!justificacionText.trim()) {
      setErrorMessage("La justificación es obligatoria para rechazar.");
      return;
    }

    if (!activeSolicitud) return;
    setLoadingAction(true);
    setErrorMessage(null);

    const res = await responderSolicitudAsesor(
      activeSolicitud.id,
      "rechazada",
      justificacionText
    );
    setLoadingAction(false);

    if (res.success) {
      // Remove from pending solicitudes
      setSolicitudes((prev) => prev.filter((s) => s.id !== activeSolicitud.id));
      setActiveSolicitud(null);
      setConfirmMode(null);
      setShowJustificacionStep(false);
      setJustificacionText("");
      alert("Se ha registrado la respuesta y la justificación de rechazo.");
      window.location.reload();
    } else {
      setErrorMessage(res.error || "Error al rechazar la solicitud.");
    }
  };

  const getTipoLabel = (tipo: string) => {
    if (tipo === "pasantia") return "Pasantía";
    if (tipo === "proyecto") return "Proyecto Específico";
    return "Investigación";
  };

  // S2: procesos por pestaña y números de cada una (pendientes del asesor en rojo)
  const antes = procesos.filter((p) => p.pestana === "propuesta");
  const enEjecucion = procesos.filter((p) => p.pestana === "ejecucion");
  // Ajuste del 30-nov-2026: las entregas por revisar de las dos bandejas (proyecto e investigación; pasantía) se reparten
  // por egresado (proceso) y por tipo, en lugar de mostrarse en dos listas globales.
  const pendientes: PendienteRevision[] = [
    ...(bandejaFichas ?? []).map((e) => ({ clave: e.clave, propuestaId: e.propuestaId, grupo: e.tipo as GrupoRevision, titulo: e.titulo, detalle: e.detalle, diasEsperando: e.diasEsperando, href: e.href })),
    ...bandeja.map((e) => ({ clave: e.clave, propuestaId: e.propuestaId, grupo: (e.tipo === "semana" ? "semana" : "informe") as GrupoRevision, titulo: e.titulo, detalle: e.detalle, diasEsperando: e.diasEsperando, href: e.href })),
  ];
  const porRevisar = new Map<number, PendienteRevision[]>();
  for (const e of pendientes) porRevisar.set(e.propuestaId, [...(porRevisar.get(e.propuestaId) ?? []), e]);
  const masAntigua = (id: number) => Math.max(...(porRevisar.get(id) ?? []).map((x) => x.diasEsperando));
  // En ejecución: primero los que tienen entregas por revisar (el que más espera, arriba); luego los que están al día
  const ejConPendientes = procesos.filter((p) => p.pestana === "ejecucion" && porRevisar.has(p.id)).sort((a, b) => masAntigua(b.id) - masAntigua(a.id));
  const pendientesEjecucion = pendientes.filter((e) => ejConPendientes.some((p) => p.id === e.propuestaId));
  const accionesEjecucion = (p: ProcesoAsesor) =>
    p.tipo === "pasantia" ? (
      <Boton href={`/asesor/seguimiento/${p.id}`}>Seguimiento de actividades</Boton>
    ) : (
      <Boton href={`/asesor/ejecucion/${p.id}`}>Ejecución del trabajo</Boton>
    );
  const avance = new Map<number, AvancePasantia>(
    seguimiento.map((x: { propuestaId: number; estatus?: { id: string; label: string }[]; mesActual: number | null; semanaActual: number | null; porcentajeAvance: number }) => [
      x.propuestaId,
      { estatus: x.estatus ?? [], periodo: x.mesActual, subperiodo: x.semanaActual, porcentaje: x.porcentajeAvance },
    ]),
  );
  // Sistema de diseño: «te toca» en azul; «vencido» solo lo que ya pasó su plazo
  const conteo = {
    propuesta: {
      total: antes.length,
      pendientes: antes.filter((p) => p.pendientesAsesor > 0).length,
      vencidos: antes.filter((p) => p.pendientesAsesor > 0 && (p.dias?.retraso ?? 0) > 0).length,
    },
    ejecucion: {
      total: enEjecucion.length,
      pendientes: ejConPendientes.length,
      vencidos: ejConPendientes.filter((p) => (porRevisar.get(p.id) ?? []).some((e) => e.diasEsperando > diasPlazoRevision)).length,
    },
  };

  return (
    <div className="space-y-6">
      {/* Sistema de diseño (specs/SISTEMA_DISENO.md, SD2): sin el banner; el menú ya dice dónde está el asesor */}
      <h1 className="sr-only">Mis procesos de graduación</h1>

      {/* Avisos (valoraciones pendientes), entre el encabezado y las pestañas */}
      {avisos}

      {/* Solicitudes de propuesta: una tarea del asesor, tono «te toca» */}
      {solicitudes.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-estado-accion-borde bg-white shadow-sm">
          <Aviso
            tono="accion"
            titulo={`Tienes ${solicitudes.length} solicitud${solicitudes.length > 1 ? "es" : ""} de propuesta`}
            accion={<Boton variante="principal" onClick={() => setShowSolicitudesModal(true)}>Atender solicitudes</Boton>}
          >
            Revisa cada propuesta asignada y responde si estás dispuesto a asesorarla.
          </Aviso>
        </div>
      )}

      {/* S2: pestañas por etapa */}
      <PestanasAsesor activa={etapa} conteo={conteo} />

      {etapa === "propuesta" && (
        <BloquesModalidad
          procesos={antes}
          vacio="No tienes procesos antes de la ejecución. Cuando aceptes una solicitud de propuesta, aparecerá aquí."
          tarjeta={(p) => (
            <TarjetaProceso p={p} tono={tonoProcesoAntes(p, porRevisar.has(p.id))}>
              <DetalleAntesEjecucion p={p} />
              {/* Si el equipo envió el plan, aquí mismo se revisa */}
              {porRevisar.has(p.id) && <PendientesProceso pendientes={porRevisar.get(p.id)!} diasPlazo={diasPlazoRevision} />}
            </TarjetaProceso>
          )}
        />
      )}

      {/* En ejecución (ajuste del 30-nov-2026): un egresado por tarjeta con lo suyo por revisar, agrupado por tipo */}
      {etapa === "ejecucion" && (
        <>
          {enEjecucion.length > 0 && <ResumenRevision pendientes={pendientesEjecucion} egresados={ejConPendientes.length} diasPlazo={diasPlazoRevision} />}

          {ejConPendientes.length > 0 && (
            <section className="space-y-3">
              <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
                <h2 className="text-lg font-bold text-card-dark">
                  Por revisar <span className="text-sm font-semibold text-muted">· {ejConPendientes.length} {ejConPendientes.length === 1 ? "egresado o equipo" : "egresados o equipos"}</span>
                </h2>
                <span className="text-xs text-muted">Primero el que más espera</span>
              </header>
              {ejConPendientes.map((p) => (
                <TarjetaRevisionEgresado key={p.id} p={p} pendientes={porRevisar.get(p.id)!} diasPlazo={diasPlazoRevision} />
              ))}
            </section>
          )}

          {/* SD3: todos los procesos en ejecución, con su información, avance y accesos (también los de «Por revisar») */}
          <section className="space-y-3">
            {ejConPendientes.length > 0 && (
              <header className="border-b border-border pb-2">
                <h2 className="text-lg font-bold text-card-dark">
                  Mis procesos en ejecución <span className="text-sm font-semibold text-muted">· {enEjecucion.length}</span>
                </h2>
              </header>
            )}
            <BloquesModalidad
              procesos={enEjecucion}
              vacio="No tienes procesos en ejecución."
              conPendiente={(p) => porRevisar.has(p.id)}
              esVencido={(p) => (porRevisar.get(p.id) ?? []).some((e) => e.diasEsperando > diasPlazoRevision)}
              tarjeta={(p) => (
                <TarjetaProceso p={p} acciones={accionesEjecucion(p)}>
                  {avance.get(p.id) && <AvanceCronograma avance={avance.get(p.id)!} />}
                </TarjetaProceso>
              )}
            />
          </section>
        </>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: VER SOLICITUDES DE PROPUESTA */}
      {/* ------------------------------------------------------------- */}
      {showSolicitudesModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 md:p-8 space-y-6 shadow-2xl border border-border my-8">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-card-dark flex items-center gap-2">
                  <span>Solicitudes de Asesoría de Propuesta</span>
                  <span className="text-xs bg-estado-accion-fondo text-estado-accion font-bold px-2.5 py-0.5 rounded-full">
                    {solicitudes.length} pendiente{solicitudes.length !== 1 ? "s" : ""}
                  </span>
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Revisa las propuestas que te han sido asignadas y decide si deseas asesorarlas.
                </p>
              </div>
              <button
                onClick={() => setShowSolicitudesModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold p-1 rounded-lg hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            {solicitudes.length === 0 ? (
              <div className="text-center py-8 text-slate-500 space-y-2">
                <p className="font-semibold text-sm">No tienes solicitudes pendientes de respuesta.</p>
              </div>
            ) : (
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-1">
                {solicitudes.map((sol) => (
                  <div
                    key={sol.id}
                    className="border border-border rounded-xl p-5 bg-slate-50 space-y-4 shadow-sm hover:border-estado-accion-borde transition-colors"
                  >
                    {/* Mensaje obligatorio requerido por el usuario */}
                    <div className="bg-white border-l-4 border-l-estado-accion-solido p-4 shadow-xs">
                      <p className="text-sm text-card-dark font-medium leading-relaxed">
                        “Se ha asignado una propuesta de <span className="font-bold text-estado-accion">{getTipoLabel(sol.tipo)}</span> de parte del estudiante <span className="font-bold text-card-dark">{sol.estudiante.nombreCompleto}</span> con carnet <span className="font-mono font-bold text-slate-800">{sol.estudiante.carnet}</span>, ¿estaría dispuesto a asesorar?”
                      </p>
                    </div>

                    {/* PDF / Document preview action */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div>
                        <button
                          onClick={() => setViewingPropuesta(sol)}
                          className="inline-flex items-center gap-2 text-xs border border-border bg-white hover:bg-gray-50 text-gray-800 font-bold px-3.5 py-2 rounded-lg transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                          📄 Ver Documento PDF / Detalles de la Propuesta
                        </button>
                      </div>

                      {/* SI / NO Buttons */}
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => handleStartAceptar(sol)}
                          className="bg-identidad hover:bg-identidad-hover text-white font-bold text-xs px-5 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-1.5"
                        >
                          ✓ SI
                        </button>
                        <button
                          onClick={() => handleStartRechazar(sol)}
                          className="border border-estado-urgente-borde bg-white hover:bg-estado-urgente-fondo text-estado-urgente font-bold text-xs px-5 py-2.5 rounded-lg transition-colors flex items-center gap-1.5"
                        >
                          ✕ NO
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-border">
              <button
                onClick={() => setShowSolicitudesModal(false)}
                className="px-5 py-2 rounded-lg border border-border text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL DE CONFIRMACIÓN: PRESIONÓ "SI" */}
      {/* ------------------------------------------------------------- */}
      {confirmMode === "aceptar" && activeSolicitud && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-border">
            <div className="flex items-center gap-3 text-estado-hecho">
              <div className="w-10 h-10 rounded-full bg-estado-hecho-fondo flex items-center justify-center font-bold text-lg">
                ✓
              </div>
              <h3 className="text-lg font-bold text-card-dark">Confirmación de Aceptación</h3>
            </div>

            <p className="text-sm text-slate-600">
              ¿Está seguro que acepta asesorar la propuesta de <span className="font-bold text-card-dark">{activeSolicitud.estudiante.nombreCompleto}</span>?
            </p>

            {errorMessage && (
              <div className="p-3 rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo text-estado-urgente text-xs font-bold">
                {errorMessage}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-border">
              <button
                disabled={loadingAction}
                onClick={() => {
                  setConfirmMode(null);
                  setActiveSolicitud(null);
                }}
                className="px-4 py-2 rounded-lg border border-border text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                NO (Cancelar)
              </button>
              <button
                disabled={loadingAction}
                onClick={handleConfirmAceptar}
                className="px-5 py-2 rounded-lg bg-identidad hover:bg-identidad-hover text-white text-xs font-bold transition-colors disabled:opacity-50"
              >
                {loadingAction ? "Guardando..." : "SI (Aceptar Propuesta)"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL DE CONFIRMACIÓN: PRESIONÓ "NO" (PASO 1 & PASO 2) */}
      {/* ------------------------------------------------------------- */}
      {confirmMode === "rechazar" && activeSolicitud && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-border">
            {!showJustificacionStep ? (
              // PASO 1: Confirmar intención de rechazo
              <>
                <div className="flex items-center gap-3 text-estado-urgente">
                  <div className="w-10 h-10 rounded-full bg-estado-urgente-fondo flex items-center justify-center font-bold text-lg">
                    ⚠️
                  </div>
                  <h3 className="text-lg font-bold text-card-dark">Confirmación de Rechazo</h3>
                </div>

                <p className="text-sm text-slate-600">
                  ¿Está seguro que no acepta asesorar esta propuesta del estudiante <span className="font-bold text-card-dark">{activeSolicitud.estudiante.nombreCompleto}</span>?
                </p>

                <div className="flex justify-end gap-3 pt-3 border-t border-border">
                  <button
                    onClick={() => {
                      setConfirmMode(null);
                      setActiveSolicitud(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-border text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    NO (Regresar)
                  </button>
                  <button
                    onClick={handleConfirmRechazarStep1}
                    className="px-5 py-2 rounded-lg bg-estado-urgente-solido hover:bg-estado-urgente text-white text-xs font-bold transition-colors"
                  >
                    SI (Continuar)
                  </button>
                </div>
              </>
            ) : (
              // PASO 2: Justificación OBLIGATORIA + Botón Enviar
              <>
                <div className="flex items-center gap-3 text-estado-urgente">
                  <div className="w-10 h-10 rounded-full bg-estado-urgente-fondo flex items-center justify-center font-bold text-lg">
                    📝
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-card-dark">Justificación de Rechazo</h3>
                    <p className="text-xs text-muted">Escriba obligatoriamente el motivo.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase">
                    Justificación <span className="text-estado-urgente">*</span>
                  </label>
                  <textarea
                    rows={4}
                    value={justificacionText}
                    onChange={(e) => setJustificacionText(e.target.value)}
                    placeholder="Escriba detalladamente por qué no acepta asesorar esta propuesta..."
                    className="w-full p-3 rounded-lg border border-border text-sm focus:ring-2 focus:ring-identidad/20 focus:border-identidad outline-none resize-none"
                  />
                </div>

                {errorMessage && (
                  <div className="p-3 rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo text-estado-urgente text-xs font-bold">
                    {errorMessage}
                  </div>
                )}

                <div className="flex justify-end gap-3 pt-3 border-t border-border">
                  <button
                    disabled={loadingAction}
                    onClick={() => {
                      setShowJustificacionStep(false);
                    }}
                    className="px-4 py-2 rounded-lg border border-border text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    Atrás
                  </button>
                  <button
                    disabled={loadingAction || !justificacionText.trim()}
                    onClick={handleSendRechazo}
                    className="px-5 py-2 rounded-lg bg-estado-urgente-solido hover:bg-estado-urgente text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {loadingAction ? "Enviando..." : "Enviar Justificación"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ────────────────── MODAL: REVISIÓN COMPLETA Y DOCUMENTO PDF (ASESOR) ────────────────── */}
      {viewingPropuesta && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl max-w-6xl w-full h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Top Header */}
            <div className="p-4 bg-identidad text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center font-bold text-lg">
                  📄
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                      Propuesta #{viewingPropuesta.numero}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-white/20 text-white">
                      {getTipoLabel(viewingPropuesta.tipo)}
                    </span>
                  </div>
                  <p className="text-xs text-white/90 truncate max-w-lg mt-0.5">
                    Estudiante: {viewingPropuesta.estudiante?.nombreCompleto} ({viewingPropuesta.estudiante?.carnet})
                  </p>
                </div>
              </div>

              {/* Action Buttons inside Modal */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    const sol = viewingPropuesta;
                    setViewingPropuesta(null);
                    handleStartAceptar(sol);
                  }}
                  className="px-4 py-2 bg-white hover:bg-gray-100 text-identidad text-xs font-bold rounded-lg shadow-sm transition-all inline-flex items-center gap-1"
                >
                  ✓ Aceptar Asesoría (SI)
                </button>
                <button
                  onClick={() => {
                    const sol = viewingPropuesta;
                    setViewingPropuesta(null);
                    handleStartRechazar(sol);
                  }}
                  className="px-4 py-2 border border-white/60 hover:bg-white/10 text-white text-xs font-bold rounded-lg transition-all inline-flex items-center gap-1"
                >
                  ✕ Rechazar (NO)
                </button>
                <a
                  href={`/asesor/propuestas/${viewingPropuesta.propuestaId || viewingPropuesta.id}/imprimir`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 bg-white/20 hover:bg-white/30 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  Nueva Pestaña
                </a>
                <button
                  onClick={() => setViewingPropuesta(null)}
                  className="p-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-white font-bold text-sm"
                  title="Cerrar Modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Tabs Bar */}
            <div className="bg-slate-100 border-b border-slate-200 px-4 pt-3 flex gap-2 shrink-0">
              <button
                onClick={() => setModalTab("pdf")}
                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                  modalTab === "pdf"
                    ? "bg-white text-identidad border-t-2 border-identidad shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>📄 Documento PDF Oficial (Hoja de Inscripción)</span>
              </button>

              <button
                onClick={() => setModalTab("info")}
                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
                  modalTab === "info"
                    ? "bg-white text-identidad border-t-2 border-identidad shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>📋 Información Completa y Estudiante</span>
              </button>
            </div>

            {/* Modal Content Area */}
            <div className="flex-1 w-full bg-slate-50 relative overflow-y-auto">
              {modalTab === "pdf" && (
                <iframe
                  src={`/asesor/propuestas/${viewingPropuesta.propuestaId || viewingPropuesta.id}/imprimir`}
                  className="w-full h-full border-none"
                  title={`Documento Propuesta ${viewingPropuesta.propuestaId || viewingPropuesta.id}`}
                />
              )}

              {modalTab === "info" && (
                <div className="p-6 space-y-6 max-w-4xl mx-auto">
                  {loadingPropDetails ? (
                    <div className="text-center py-12 text-slate-500 font-bold text-sm">
                      Cargando información completa...
                    </div>
                  ) : propDetails ? (
                    <>
                      {/* Estudiante */}
                      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                          Estudiante Solicitante
                        </h4>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                          <p className="font-extrabold text-slate-900 text-base">{propDetails.estudiante?.nombreCompleto}</p>
                          <p className="text-xs text-slate-600 font-mono">Carnet: {propDetails.estudiante?.carnet}</p>
                          <p className="text-xs text-slate-600">Correo: {propDetails.estudiante?.correo}</p>
                          <p className="text-xs font-semibold text-gray-600 mt-1">{propDetails.estudiante?.carrera}</p>
                        </div>
                      </div>

                      {/* Carta de Aceptación / Documento subido */}
                      {propDetails.carta?.archivoUrl && (
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Carta de Aceptación / Archivo Adjunto por Estudiante
                          </h4>
                          <div className="flex items-center gap-3 bg-purple-50 border border-purple-200 p-4 rounded-xl">
                            <svg className="w-8 h-8 text-purple-700 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                Documento / Archivo Subido
                              </p>
                              <p className="text-xs text-purple-700 font-medium">Click para abrir en nueva pestaña</p>
                            </div>
                            <a
                              href={propDetails.carta.archivoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors shrink-0"
                            >
                              Abrir Archivo ↗
                            </a>
                          </div>
                        </div>
                      )}

                      {/* Empresa & Supervisor */}
                      {propDetails.empresa && (
                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Empresa y Supervisor
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-[11px] text-slate-400 font-bold uppercase block">Empresa</span>
                              <p className="font-bold text-slate-900 text-sm">{propDetails.empresa.nombre}</p>
                              <p className="text-xs text-slate-600 mt-1">{propDetails.empresa.direccion || "Sin dirección"}</p>
                            </div>
                            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                              <span className="text-[11px] text-slate-400 font-bold uppercase block">Supervisor</span>
                              <p className="font-bold text-slate-900 text-sm">
                                {propDetails.supervisor ? `${propDetails.supervisor.nombres} ${propDetails.supervisor.apellidos}` : "Sin supervisor"}
                              </p>
                              {propDetails.supervisor && (
                                <p className="text-xs text-slate-600 mt-1">
                                  {propDetails.supervisor.cargo || "Sin cargo"} | {propDetails.supervisor.correo || propDetails.supervisor.telefono}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-sm">
                      No se encontraron detalles adicionales.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
