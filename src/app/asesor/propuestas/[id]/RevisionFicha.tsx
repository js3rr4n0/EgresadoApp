"use client";
// VP2 (specs/VER_PROGRESO_ASESOR.md): subpestaña «Revisión de la propuesta» de proyecto e investigación. En orden: la
// fortaleza, la revisión por paso (R7, donde se piden los ajustes), los objetivos con lo que cambió y, al final, la
// aprobación con los dictámenes. Después de aprobada se sigue viendo, solo para consultar (respuesta 2 del 6-dic-2026).

import AprobacionPropuesta from "./AprobacionPropuesta";

interface Objetivo {
  titulo?: string;
  descripcion?: string;
}

export interface ObjetivosPropuesta {
  objetivoGeneral?: string | null;
  objetivoGeneralAnterior?: string | null;
  objetivosEspecificos?: Objetivo[] | null;
  objetivosEspecificosAnteriores?: Objetivo[] | null;
}

const Anterior = ({ texto }: { texto: string }) => (
  <p className="text-[11px] text-gray-500">
    <span className="font-bold">Antes: </span>
    <span className="line-through">{texto}</span>
  </p>
);

const Cambio = () => <span className="rounded bg-estado-accion-fondo px-1.5 py-0.5 text-[10px] font-bold text-estado-accion">Cambió</span>;

export default function RevisionFicha({
  propuestaId,
  tipo,
  pendiente,
  aprobada,
  fortaleza,
  revisionPasos,
  objetivos,
}: {
  propuestaId: number;
  tipo: string;
  /** La propuesta espera la revisión del asesor. */
  pendiente: boolean;
  /** El asesor ya la aprobó (los dictámenes se habilitan). */
  aprobada: boolean;
  fortaleza: React.ReactNode;
  revisionPasos: React.ReactNode;
  objetivos: ObjetivosPropuesta | null;
}) {
  const queSigue = tipo === "investigacion" ? "el protocolo y el plan de trabajo" : "el plan de trabajo";

  const especificos = Array.isArray(objetivos?.objetivosEspecificos) ? objetivos!.objetivosEspecificos! : [];
  const anteriores = Array.isArray(objetivos?.objetivosEspecificosAnteriores) ? objetivos!.objetivosEspecificosAnteriores! : [];
  const generalCambio = !!objetivos?.objetivoGeneralAnterior && objetivos.objetivoGeneralAnterior !== objetivos.objetivoGeneral;
  const hayObjetivos = !!objetivos?.objetivoGeneral || especificos.length > 0;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        {pendiente
          ? `Lee cada paso y coméntalo si hace falta. Pide los ajustes desde la revisión por paso, o aprueba la propuesta al final de esta página. Después de aprobada, el equipo elabora ${queSigue}.`
          : "Lo que se revisó de la propuesta, solo para consultar."}
      </p>

      {fortaleza}
      {revisionPasos}

      {hayObjetivos && (
        <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
          <header className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-bold text-card-dark">Objetivos</h2>
            <p className="text-xs text-muted">Los que redactó el equipo. Si los ajustó después de tu revisión, se marca qué cambió.</p>
          </header>
          <div className="space-y-4 px-5 py-4">
            <div className="space-y-1">
              <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-gray-500">
                Objetivo general {generalCambio && <Cambio />}
              </p>
              {generalCambio && <Anterior texto={objetivos!.objetivoGeneralAnterior!} />}
              <p className="text-sm text-gray-900">{objetivos?.objetivoGeneral || <span className="italic text-gray-500">No registrado</span>}</p>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Objetivos específicos ({especificos.length})</p>
              {especificos.length ? (
                <ol className="space-y-2">
                  {especificos.map((o, i) => {
                    const ant = anteriores[i];
                    const cambioTitulo = !!ant?.titulo && ant.titulo !== o.titulo;
                    const cambioDesc = !!ant?.descripcion && ant.descripcion !== o.descripcion;
                    return (
                      <li key={i} className="rounded-lg border border-border px-3 py-2">
                        <p className="flex items-center gap-2 text-sm font-bold text-gray-900">
                          {i + 1}. {o.titulo || "Sin título"} {(cambioTitulo || cambioDesc) && <Cambio />}
                        </p>
                        {cambioTitulo && <Anterior texto={ant!.titulo!} />}
                        {o.descripcion && <p className="text-xs text-gray-700">{o.descripcion}</p>}
                        {cambioDesc && <Anterior texto={ant!.descripcion!} />}
                      </li>
                    );
                  })}
                </ol>
              ) : (
                <p className="text-xs italic text-gray-500">Sin objetivos específicos registrados.</p>
              )}
            </div>
          </div>
        </section>
      )}

      <AprobacionPropuesta
        propuestaId={propuestaId}
        pendiente={pendiente}
        aprobada={aprobada}
        confirmacion={`¿Aprobar la propuesta? Después el equipo elabora ${queSigue} en el sistema y tú lo revisas en la pestaña «Plan de trabajo».`}
        ayuda="Cuando hayas revisado los pasos. Los ajustes se piden en la revisión por paso."
      />
    </div>
  );
}
