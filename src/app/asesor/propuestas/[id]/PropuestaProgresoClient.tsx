"use client";
// «Ver progreso» del asesor (specs/VER_PROGRESO_ASESOR.md): el contenido de cada pestaña. Datos y revisión (VP2), primer
// contacto en las tres modalidades (VP4), y el plan de trabajo de pasantía y la documentación final (VP5). El plan de
// proyecto e investigación lo pinta la página (VP3).

import Link from "next/link";
import InformePrimerContactoClient from "@/app/asesor/informes/primer-contacto/[id]/InformePrimerContactoClient";
import DocumentosPropuestaSection from "@/components/coordinador/DocumentosPropuestaSection";
import type { RevisionCronograma } from "@/app/actions/revisionCronograma";
import type { SugerenciasFechas } from "@/app/asesor/informes/primer-contacto/[id]/GuionPorTemas";
import { hrefVista, type VistaProgreso } from "@/lib/progresoAsesor";
import { clasesBoton } from "@/components/ui/Boton";
import Aviso from "@/components/ui/Aviso";
import PestanaDatos from "./PestanaDatos";
import RevisionFicha from "./RevisionFicha";
import PlanPasantia from "./PlanPasantia";

/* eslint-disable @typescript-eslint/no-explicit-any -- los datos vienen de getDetallePropuestaAsesor sin tipo */
interface PropuestaProgresoClientProps {
  data: {
    propuesta: any;
    estudiante: {
      nombreCompleto: string;
      carnet: string;
      correo: string;
      carrera: string;
    };
    empresa: any;
    supervisor: any;
    carta: any;
    actividades: any[];
    detallesProyecto: any;
  };
  informeData?: any;
  /* eslint-enable @typescript-eslint/no-explicit-any */
  /** VP1: pestaña y subpestaña abiertas (?pestana=…&sub=…). */
  vista: VistaProgreso;
  /** La propuesta espera la revisión del asesor. */
  revisionPendiente: boolean;
  /** VP1: fortaleza de la propuesta (en la revisión; en pasantía, arriba del plan de trabajo). */
  fortaleza?: React.ReactNode;
  /** VP4: evidencias del informe de primer contacto y, si no hay informe, el motivo. */
  evidenciasInforme?: unknown[];
  primerContactoMotivo?: string | null;
  /** Supervisor con el que se registró el informe (puede venir de la empresa). */
  supervisorInforme?: unknown;
  /** VP2: nombres del equipo, el líder primero. */
  integrantes?: string[];
  /** VP1: constancia de trabajar sin supervisor (en «Datos», junto a la empresa). */
  constancia?: React.ReactNode;
  /** R7: revisión por paso de la propuesta con fichas (proyecto e investigación). */
  revisionFicha?: React.ReactNode;
  /** PC1: nombre del asesor, para la presentación del informe de primer contacto. */
  asesorNombre?: string | null;
  /** PC2: fechas sugeridas para la visita y la carta. */
  sugerencias?: SugerenciasFechas | null;
  /** Pasantía: correcciones por actividad del cronograma (notas del 3-dic-2026, llevadas a pasantía el 4-dic). */
  revisionCronograma?: RevisionCronograma | null;
}

const APROBADA = ["aprobada", "primer_contacto_completado", "en_ejecucion", "completada", "finalizada"];

export default function PropuestaProgresoClient({
  data,
  informeData,
  vista,
  revisionPendiente,
  fortaleza = null,
  constancia = null,
  integrantes = [],
  evidenciasInforme = [],
  primerContactoMotivo = null,
  supervisorInforme = null,
  revisionFicha = null,
  revisionCronograma = null,
  asesorNombre = null,
  sugerencias = null,
}: PropuestaProgresoClientProps) {
  const { propuesta, estudiante, empresa, supervisor, carta, actividades, detallesProyecto } = data;
  const conFicha = propuesta.tipo !== "pasantia";
  const queSigue = propuesta.tipo === "investigacion" ? "el protocolo y el plan de trabajo" : "el plan de trabajo";
  const aprobada = APROBADA.includes(propuesta.estado);

  return (
    <div className="space-y-6">
      {/* Datos de la propuesta (en proyecto e investigación, la subpestaña «Datos») */}
      {vista.pestana === "datos" && (!conFicha || vista.sub === "datos") && (
        <div className="space-y-4">
          {revisionPendiente && (
            <Aviso
              tono="accion"
              titulo="Esta propuesta espera tu revisión"
              accion={
                <Link href={hrefVista(propuesta.id, conFicha ? { pestana: "datos", sub: "revision" } : { pestana: "plan" })} scroll={false} className={clasesBoton("principal")}>
                  Ir a la revisión
                </Link>
              }
            >
              {conFicha
                ? `Revisa cada paso y apruébala o pide ajustes. Al aprobarla, el equipo elabora ${queSigue}.`
                : "Revisa el cronograma en la pestaña «Plan de trabajo» y apruébala o pide ajustes."}
            </Aviso>
          )}
          <PestanaDatos
            propuestaId={propuesta.id}
            numero={propuesta.numero}
            estudiante={estudiante}
            integrantes={integrantes.length ? integrantes : [estudiante.nombreCompleto]}
            empresa={empresa}
            supervisor={supervisor}
            cartaUrl={carta?.archivoUrl ?? null}
            constancia={constancia}
          />
        </div>
      )}

      {/* VP2: revisión de la propuesta con fichas (proyecto e investigación) */}
      {conFicha && vista.pestana === "datos" && vista.sub === "revision" && (
        <RevisionFicha
          propuestaId={propuesta.id}
          tipo={propuesta.tipo}
          pendiente={revisionPendiente}
          aprobada={aprobada}
          fortaleza={fortaleza}
          revisionPasos={revisionFicha}
          objetivos={detallesProyecto}
        />
      )}

      {/* VP5: plan de trabajo de pasantía (cronograma, Gantt y aprobación) */}
      {!conFicha && vista.pestana === "plan" && (
        <PlanPasantia
          propuestaId={propuesta.id}
          actividades={actividades ?? []}
          revision={revisionCronograma}
          fechaBase={carta?.fechaInicio || propuesta?.fechaAprobacion || propuesta?.enviadaEn || null}
          fortaleza={fortaleza}
          pendiente={revisionPendiente}
          aprobada={aprobada}
        />
      )}

      {/* VP4: informe de primer contacto, en las tres modalidades */}
      {vista.pestana === "primer_contacto" &&
        (informeData ? (
          <InformePrimerContactoClient
            informeData={informeData}
            propuesta={propuesta}
            egresado={estudiante}
            supervisor={supervisorInforme ?? supervisor}
            empresa={empresa}
            carrera={{ nombre: estudiante.carrera }}
            actividades={conFicha ? [] : actividades || []}
            evidenciasIniciales={evidenciasInforme}
            integrantes={conFicha ? integrantes : []}
            asesorNombre={asesorNombre}
            sugerencias={sugerencias}
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
            <Aviso tono="espera" titulo="Sin informe de primer contacto">
              {primerContactoMotivo ?? "No se pudo cargar el informe."}
            </Aviso>
          </div>
        ))}

      {/* VP5: documentación final, sin el banner */}
      {vista.pestana === "documentos" && (
        <div className="space-y-3">
          <p className="text-xs text-muted">
            Los cuatro documentos oficiales: la propuesta aceptada o modificada, el plan de trabajo firmado y los dictámenes del plan y de la propuesta. Lo que subas lo ve también la coordinación.
          </p>
          <DocumentosPropuestaSection propuestaId={propuesta.id} propuestaEstado={propuesta.estado} propuestaTipo={propuesta.tipo} canUpload={true} />
        </div>
      )}
    </div>
  );
}
