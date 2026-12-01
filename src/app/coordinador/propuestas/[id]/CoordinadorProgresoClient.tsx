"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DocumentosPropuestaSection from "@/components/coordinador/DocumentosPropuestaSection";
import HistorialProyectoAccordion from "@/components/HistorialProyectoAccordion";
import { asignarAsesorCoordinador } from "@/app/actions/coordinador";

interface CoordinadorProgresoClientProps {
  data: {
    propuesta: any;
    estudiante: {
      nombreCompleto: string;
      carnet: string;
      correo: string;
      carrera: string;
    };
    teamMembers?: any[];
    asesor?: any;
    empresa?: any;
    supervisor?: any;
    carta?: any;
    actividades?: any[];
    detallesProyecto?: any;
    documentos?: any[];
    historial?: any[];
    bloqueoRequisitos?: boolean;
    asesores?: any[];
    volver?: { href: string; texto: string } | null;
  };
}

export default function CoordinadorProgresoClient({ data }: CoordinadorProgresoClientProps) {
  const router = useRouter();
  const safeData = data || {};
  const propuesta = safeData.propuesta || {};
  const estudiante = safeData.estudiante || {
    nombreCompleto: "Estudiante",
    carnet: "N/A",
    correo: "N/A",
    carrera: "Sin Carrera",
  };
  const teamMembers = Array.isArray(safeData.teamMembers) ? safeData.teamMembers : [];
  const asesor = safeData.asesor || null;
  const empresa = safeData.empresa || null;
  const supervisor = safeData.supervisor || null;
  const carta = safeData.carta || null;
  const actividades = Array.isArray(safeData.actividades) ? safeData.actividades : [];
  const detallesProyecto = safeData.detallesProyecto || null;
  const historial = Array.isArray(safeData.historial) ? safeData.historial : [];
  const asesores = Array.isArray(safeData.asesores) ? safeData.asesores : [];
  // D1: con requisitos sin cumplir no se asigna asesor (la lista se muestra arriba de la página)
  const bloqueoRequisitos = !!safeData.bloqueoRequisitos;
  const volver = safeData.volver ?? { href: "/coordinador", texto: "Volver a las propuestas por revisar" };

  const [showAsesorModal, setShowAsesorModal] = useState(false);
  const [selectedAsesorId, setSelectedAsesorId] = useState<string>("");
  const [loadingAsignar, setLoadingAsignar] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "documentos" | "pdf" | "datos" | "detalles" | "plan" | "historial"
  >("documentos");

  const handleConfirmAsignarAsesor = async () => {
    if (!selectedAsesorId) {
      alert("Por favor seleccione un docente asesor de la lista.");
      return;
    }
    setLoadingAsignar(true);
    const res = await asignarAsesorCoordinador(propuestaId, parseInt(selectedAsesorId, 10));
    setLoadingAsignar(false);
    if (res && res.success) {
      alert(res.message);
      setShowAsesorModal(false);
      router.refresh();
      window.location.reload();
    } else {
      alert(res?.error || "Error al asignar asesor.");
    }
  };

  const getTipoLabel = (tipo?: string) => {
    if (tipo === "pasantia") return "Pasantía";
    if (tipo === "proyecto") return "Proyecto Específico";
    if (tipo === "investigacion") return "Investigación";
    return "Trabajo de Graduación";
  };

  const periodosUnicos = Array.from(
    new Set(actividades.map((a) => (a && a.periodo ? a.periodo : 1)))
  ).sort((a, b) => a - b);

  const propuestaId = propuesta.id || 0;
  const propuestaNumero = propuesta.numero || 1;
  const propuestaTipo = propuesta.tipo || "pasantia";
  const propuestaTitulo = propuesta.titulo || `Propuesta #${propuestaNumero}`;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-4">
          <Link
            href={volver.href}
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all border border-slate-200"
            title={volver.texto}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-extrabold text-slate-900">
                {asesor ? "Proceso" : "Revisión de la propuesta"} N.º {propuestaNumero}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-50 text-brand-red border border-rose-200">
                {getTipoLabel(propuestaTipo)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Estudiante: <span className="font-bold text-slate-800">{estudiante.nombreCompleto || "Estudiante"}</span> ({estudiante.carnet || "N/A"}) | Asesor: <span className="font-bold text-slate-800">{asesor?.nombreCompleto || "Sin Asesor"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {propuestaId > 0 && (
            <>
              {!bloqueoRequisitos && <button
                type="button"
                onClick={() => setShowAsesorModal(true)}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                <span>{asesor ? "Cambiar Asesor" : "Asignar Asesor"}</span>
              </button>}
              {propuestaTipo === "pasantia" && <a
                href={`/coordinador/propuestas/${propuestaId}/imprimir?ganttOnly=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl transition-colors shadow-xs"
              >
                Exportar Gantt (PDF, 1 página)
              </a>}
              <a
                href={`/coordinador/propuestas/${propuestaId}/imprimir`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-brand-red hover:bg-brand-red-dark text-white font-bold text-xs px-3.5 py-2.5 rounded-xl transition-colors shadow-xs"
              >
                Ver documento PDF
              </a>
            </>
          )}
          <Link
            href={volver.href}
            className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs px-4 py-2.5 rounded-xl transition-colors border border-slate-200"
          >
            <span>Volver</span>
          </Link>
        </div>

      {/* Modal Asignar Asesor */}
      {showAsesorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                Asignación de Docente Asesor
              </h3>
              <button
                type="button"
                onClick={() => setShowAsesorModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 font-bold text-lg"
                aria-label="Cerrar"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <p>
                Seleccione el docente asesor que guiará la propuesta <strong>#{propuestaNumero}</strong> ({getTipoLabel(propuestaTipo)}) del estudiante <strong>{estudiante.nombreCompleto}</strong>:
              </p>

              {asesor && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-medium">
                  Actualmente asignado a: <strong>{asesor.nombreCompleto}</strong>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800 text-xs block">Docente Asesor:</label>
                <select
                  value={selectedAsesorId}
                  onChange={(e) => setSelectedAsesorId(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-hidden bg-slate-50"
                >
                  <option value="">-- Seleccionar Asesor --</option>
                  {asesores.map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.nombreCompleto} ({a.correo})
                      {typeof a.carga === "number" ? ` · ${a.carga} en curso o pendientes` : ""}
                      {a.deLaCarrera ? " · de la carrera" : ""}
                    </option>
                  ))}
                </select>
                {asesores.length === 0 && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                    No hay asesores habilitados para la carrera de esta propuesta en su cohorte. Pide a la administración que los configure.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowAsesorModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 transition-all"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loadingAsignar || !selectedAsesorId}
                onClick={handleConfirmAsignarAsesor}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs transition-all shadow-xs disabled:opacity-50 flex items-center gap-2"
              >
                {loadingAsignar ? "Asignando..." : "Confirmar Asignación"}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Tabs Bar Navigation */}
      <div className="bg-slate-100 border border-slate-200 rounded-2xl p-1.5 flex gap-1.5 flex-wrap">
        <button
          onClick={() => setActiveTab("documentos")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "documentos"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Documentos obligatorios</span>
        </button>

        <button
          onClick={() => setActiveTab("pdf")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "pdf"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Documento PDF (hoja oficial)</span>
        </button>

        <button
          onClick={() => setActiveTab("datos")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "datos"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Egresado, empresa y actores</span>
        </button>

        <button
          onClick={() => setActiveTab("detalles")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "detalles"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Detalles y objetivos</span>
        </button>

        <button
          onClick={() => setActiveTab("plan")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "plan"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Plan de trabajo ({actividades.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("historial")}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center gap-2 ${
            activeTab === "historial"
              ? "bg-white text-brand-red shadow-sm"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
          }`}
        >
          <span>Histórico</span>
          {historial.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-brand-red font-extrabold">
              {historial.length}
            </span>
          )}
        </button>
      </div>

      {/* ────────────────── TAB 1: VALIDAR DOCUMENTOS ────────────────── */}
      {activeTab === "documentos" && propuestaId > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <DocumentosPropuestaSection
            propuestaId={propuestaId}
            propuestaEstado={propuesta.estado}
            propuestaTipo={propuestaTipo}
            canStartPlan={true}
          />
        </div>
      )}

      {/* ────────────────── TAB 2: DOCUMENTO PDF (VISOR OFICIAL) ────────────────── */}
      {activeTab === "pdf" && propuestaId > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col min-h-[700px]">
          <div className="bg-slate-100 p-3.5 border-b border-slate-200 flex items-center justify-between px-6 text-xs text-slate-600">
            <span className="font-bold text-slate-800">Hoja oficial de Inscripción de Trabajo de Graduación</span>
            <div className="flex items-center gap-3">
              <a
                href={`/coordinador/propuestas/${propuestaId}/imprimir?ganttOnly=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-indigo-600 hover:underline"
              >
                Gantt (1 página)
              </a>
              <a
                href={`/coordinador/propuestas/${propuestaId}/imprimir`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand-red hover:underline flex items-center gap-1"
              >
                Abrir en otra pestaña
              </a>
            </div>
          </div>
          <iframe
            src={`/coordinador/propuestas/${propuestaId}/imprimir`}
            className="w-full flex-1 border-none min-h-[700px]"
            title={`Documento Propuesta ${propuestaId}`}
          />
        </div>
      )}

      {/* ────────────────── TAB 3: ESTUDIANTE, EMPRESA Y ACTORES ────────────────── */}
      {activeTab === "datos" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-5 space-y-1">
            <span className="text-xs font-bold text-brand-red uppercase tracking-widest block">
              Título de la Propuesta / Tema
            </span>
            <h2 className="text-lg font-extrabold text-slate-900">
              {propuestaTitulo}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
              <span className="text-xs text-slate-500 font-bold block uppercase">Estudiante Principal</span>
              <p className="font-bold text-slate-900 text-base">{estudiante.nombreCompleto || "Estudiante"}</p>
              <p className="text-xs text-slate-500">Carnet: {estudiante.carnet || "N/A"}</p>
              <p className="text-xs text-slate-500">{estudiante.correo || "N/A"}</p>
              <p className="text-xs font-bold text-brand-red mt-1">{estudiante.carrera || "Sin Carrera"}</p>
            </div>

            {teamMembers.length > 0 && (
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 md:col-span-2">
                <span className="text-xs text-slate-500 font-bold block uppercase">Integrantes del Equipo</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {teamMembers.map((tm: any, idx: number) => (
                    <div key={tm?.id || idx} className="p-2 bg-white rounded border border-slate-200 text-xs">
                      <p className="font-bold text-slate-900">{tm?.nombreCompleto || "Integrante"}</p>
                      <p className="text-slate-500 font-mono">{tm?.carnet || "N/A"} - {tm?.correo || "N/A"}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1">
              <span className="text-xs text-slate-500 font-bold block uppercase">Asesor Encargado</span>
              <p className="font-bold text-brand-red text-base">{asesor?.nombreCompleto || "Sin Asesor"}</p>
              <p className="text-xs text-slate-500">{asesor?.correo || "N/A"}</p>
            </div>
          </div>

          {/* Información de Empresa y Supervisor */}
          {empresa && (
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-xs">
                Información de la Empresa y Supervisor Encargado
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500 font-bold uppercase">Empresa / Institución Receptora</p>
                  <p className="font-bold text-slate-900">{empresa.nombre || "Empresa"}</p>
                  <p className="text-xs text-slate-600 mt-1">{empresa.direccion || "Sin dirección"}</p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="text-xs text-slate-500 font-bold uppercase">Supervisor Encargado</p>
                  <p className="font-bold text-slate-900">
                    {supervisor ? `${supervisor.nombres || supervisor.nombreCompleto || ""} ${supervisor.apellidos || ""}`.trim() : "Sin supervisor asignado"}
                  </p>
                  {supervisor && (
                    <p className="text-xs text-slate-600 mt-1">{supervisor.cargo || "Supervisor"} | {supervisor.correo || supervisor.telefono || "Sin contacto"}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Actores Intervinientes del Proyecto */}
          {detallesProyecto && (
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-xs">
                Actores Intervinientes en el Proyecto
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-400 uppercase text-[10px] block">Patrocinador</span>
                  <p className="font-bold text-slate-800 mt-0.5">{detallesProyecto.actorPatrocinador || "N/A"}</p>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-400 uppercase text-[10px] block">Beneficiario</span>
                  <p className="font-bold text-slate-800 mt-0.5">{detallesProyecto.actorBeneficiario || "N/A"}</p>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-400 uppercase text-[10px] block">Ejecutor</span>
                  <p className="font-bold text-slate-800 mt-0.5">{detallesProyecto.actorEjecutor || "N/A"}</p>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="font-bold text-slate-400 uppercase text-[10px] block">Financista</span>
                  <p className="font-bold text-slate-800 mt-0.5">{detallesProyecto.actorFinancista || "N/A"}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ────────────────── TAB 4: DETALLES Y OBJETIVOS DEL PROYECTO ────────────────── */}
      {activeTab === "detalles" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Detalles Técnicos y Objetivos de la Propuesta
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Información extraída de la Hoja de Inscripción oficial ({getTipoLabel(propuestaTipo)})
              </p>
            </div>
            <span className="px-3 py-1 bg-rose-50 text-brand-red font-bold text-xs rounded-full border border-rose-200">
              Modalidad: {getTipoLabel(propuestaTipo)}
            </span>
          </div>

          <div className="space-y-6 text-sm">
            {/* Título de la propuesta */}
            <div className="bg-rose-50/60 p-5 rounded-xl border border-rose-200 space-y-1">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                Tema / Título Registrado
              </h3>
              <p className="text-slate-900 font-extrabold text-base leading-snug">
                {propuestaTitulo}
              </p>
            </div>

            {/* Justificación del Proceso (Pasantía) / Descripción del Problema */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                {propuestaTipo === "pasantia"
                  ? "Justificación y Descripción del Proceso de Pasantía"
                  : "Planteamiento / Descripción del Problema"}
              </h3>
              <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                {detallesProyecto?.descripcionProblema || propuesta.justificacionProceso || "No se ha registrado una descripción detallada aún."}
              </p>
            </div>

            {/* Justificación General */}
            {(detallesProyecto?.justificacion || (propuestaTipo !== "pasantia" && propuesta.justificacionProceso)) && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                  Justificación del Trabajo
                </h3>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {detallesProyecto?.justificacion || propuesta.justificacionProceso}
                </p>
              </div>
            )}

            {/* Alcance (Proyectos/Investigación) */}
            {detallesProyecto?.alcance && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                  Alcance y Delimitación
                </h3>
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {detallesProyecto.alcance}
                </p>
              </div>
            )}

            {/* Objetivo General */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                Objetivo General
              </h3>
              <p className="text-slate-900 font-bold leading-relaxed">
                {detallesProyecto?.objetivoGeneral || `Desarrollar y ejecutar la modalidad de ${getTipoLabel(propuestaTipo)} de acuerdo con la propuesta aprobada.`}
              </p>
            </div>

            {/* Objetivos Específicos */}
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                Objetivos Específicos y Metas
              </h3>
              {detallesProyecto?.objetivosEspecificos && Array.isArray(detallesProyecto.objetivosEspecificos) && detallesProyecto.objetivosEspecificos.length > 0 ? (
                <ul className="space-y-2">
                  {detallesProyecto.objetivosEspecificos.map((obj: any, idx: number) => (
                    <li key={idx} className="flex items-start gap-2 bg-white p-3.5 rounded-xl border border-slate-200 text-xs">
                      <span className="font-extrabold text-brand-red text-sm">{idx + 1}.</span>
                      <div className="flex-1">
                        {typeof obj === "object" && obj !== null ? (
                          <>
                            {obj.titulo && <strong className="block text-slate-900 text-sm mb-0.5">{obj.titulo}</strong>}
                            <span className="text-slate-700">{obj.descripcion || JSON.stringify(obj)}</span>
                          </>
                        ) : (
                          <span className="text-slate-700">{String(obj)}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : actividades.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-slate-600 font-medium mb-2">
                    Actividades claves a ejecutar en el plan de trabajo:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {actividades.slice(0, 6).map((act: any, idx: number) => (
                      <div key={act?.id || idx} className="p-3 bg-white rounded-xl border border-slate-200 text-xs flex items-start gap-2">
                        <span className="font-bold text-brand-red">M{act?.periodo || 1}.S{act?.semana || 1}:</span>
                        <span className="text-slate-800 font-medium">{act?.descripcion || "Actividad programada"}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-slate-500 italic text-xs">
                  Sin lista detallada de objetivos específicos adicionales.
                </p>
              )}
            </div>

            {/* Carta de Aceptación resumen */}
            {carta && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-brand-red">
                  Carta de Aceptación Registrada
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <p><strong className="text-slate-700">Emisor:</strong> {carta.emisorNombre || "N/A"} ({carta.emisorCargo || "Supervisor"})</p>
                  <p><strong className="text-slate-700">Período:</strong> {carta.fechaInicio || "N/A"} al {carta.fechaFin || "N/A"}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ────────────────── TAB 5: PLAN DE TRABAJO ────────────────── */}
      {activeTab === "plan" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center justify-between border-b border-slate-200 pb-3">
              <span>Cronograma y Plan de Trabajo por Mes (Modo Lectura)</span>
              <span className="text-xs bg-rose-50 text-brand-red font-bold px-3 py-1 rounded-full border border-rose-200">
                {actividades.length} actividades registradas
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Como coordinador puedes consultar las diferentes actividades programadas y el avance por meses.
            </p>
          </div>

          {periodosUnicos.length === 0 ? (
            <div className="text-center py-12 bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <p className="text-slate-500 font-semibold text-sm">
                Aún no hay actividades registradas en el plan de trabajo.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {periodosUnicos.map((periodoNum) => {
                const actsMonth = actividades.filter((a) => (a?.periodo || 1) === periodoNum);
                return (
                  <div
                    key={periodoNum}
                    className="border border-slate-200 rounded-xl p-5 bg-slate-50/50 space-y-4 shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-brand-red text-white flex items-center justify-center font-extrabold text-sm">
                          M{periodoNum}
                        </div>
                        <div>
                          <h3 className="font-extrabold text-slate-900 text-base">
                            Mes {periodoNum} de Desarrollo
                          </h3>
                          {(() => {
                            const startDate = carta?.fechaInicio || propuesta?.fechaAprobacion || propuesta?.enviadaEn;
                            let baseDate = new Date();
                            if (startDate) {
                              const d = new Date(startDate);
                              if (!isNaN(d.getTime())) baseDate = d;
                            }
                            const target = new Date(baseDate.getFullYear(), baseDate.getMonth() + (periodoNum - 1), 1);
                            const mName = target.toLocaleDateString("es-SV", { month: "long" });
                            const mCap = mName.charAt(0).toUpperCase() + mName.slice(1);
                            return (
                              <p className="text-xs font-extrabold text-brand-red uppercase tracking-wide">
                                ({mCap} {target.getFullYear()})
                              </p>
                            );
                          })()}
                          <p className="text-xs text-slate-500">
                            {actsMonth.length} actividades programadas
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse bg-white rounded-lg border border-slate-200 overflow-hidden">
                        <thead>
                          <tr className="bg-slate-100 text-slate-700 font-bold uppercase tracking-wider">
                            <th className="py-3 px-3 w-16 text-center">Semana</th>
                            <th className="py-3 px-3 w-12 text-center">#</th>
                            <th className="py-3 px-4">Descripción de la Actividad</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {actsMonth.map((act, idx) => (
                            <tr key={act?.id || idx} className="hover:bg-slate-50 transition-colors">
                              <td className="py-3 px-3 text-center font-bold text-brand-red bg-rose-50/50">
                                Sem {act?.semana || 1}
                              </td>
                              <td className="py-3 px-3 text-center font-mono font-bold text-slate-600">
                                {act?.numero || idx + 1}
                              </td>
                              <td className="py-3 px-4 text-slate-800 font-medium leading-relaxed">
                                {act?.descripcion || "Actividad sin descripción"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ────────────────── TAB 6: HISTÓRICO DE CAMBIOS ────────────────── */}
      {activeTab === "historial" && (
        <div className="space-y-4">
          <HistorialProyectoAccordion historial={historial} />
        </div>
      )}
    </div>
  );
}
