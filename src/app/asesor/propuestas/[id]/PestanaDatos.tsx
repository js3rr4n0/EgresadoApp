// VP2 (specs/VER_PROGRESO_ASESOR.md): subpestaña «Datos» de «Ver progreso» del asesor, en las tres modalidades.
// Egresados, hoja oficial de la propuesta (embebida, sin el encabezado del panel), empresa y supervisor, y la constancia
// de trabajar sin supervisor. Sistema de diseño (specs/SISTEMA_DISENO.md §7): neutros, sin emojis.

import { clasesBoton } from "@/components/ui/Boton";

interface Persona {
  nombreCompleto: string;
  carnet: string;
  correo?: string;
  carrera: string;
}

const Tarjeta = ({ titulo, acciones, children }: { titulo: string; acciones?: React.ReactNode; children: React.ReactNode }) => (
  <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
      <h2 className="text-sm font-bold text-card-dark">{titulo}</h2>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </header>
    <div className="px-5 py-4">{children}</div>
  </section>
);

const Dato = ({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{etiqueta}</dt>
    <dd className="text-sm font-semibold text-gray-900 break-words">{children}</dd>
  </div>
);

const EnOtraPestana = () => <span className="sr-only"> (se abre en otra pestaña)</span>;

export default function PestanaDatos({
  propuestaId,
  numero,
  estudiante,
  integrantes,
  empresa,
  supervisor,
  cartaUrl,
  constancia,
}: {
  propuestaId: number;
  numero: number;
  estudiante: Persona;
  /** Nombres del equipo (el líder primero); si hay uno solo, se muestran los datos del egresado. */
  integrantes: string[];
  empresa: { nombre: string; direccion?: string | null } | null;
  supervisor: { nombres: string; apellidos: string; cargo?: string | null; correo?: string | null; telefono?: string | null } | null;
  cartaUrl: string | null;
  constancia?: React.ReactNode;
}) {
  const hoja = `/asesor/propuestas/${propuestaId}/imprimir`;
  return (
    <div className="space-y-4">
      <Tarjeta titulo={integrantes.length > 1 ? "Equipo" : "Egresado"}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Dato etiqueta={integrantes.length > 1 ? "Líder" : "Nombre"}>{estudiante.nombreCompleto}</Dato>
          <Dato etiqueta="Carnet">{estudiante.carnet || "Sin carnet"}</Dato>
          <Dato etiqueta="Carrera">{estudiante.carrera || "Sin carrera"}</Dato>
          {integrantes.length > 1 && (
            <div className="sm:col-span-3">
              <Dato etiqueta="Integrantes">{integrantes.slice(1).join(", ")}</Dato>
            </div>
          )}
        </dl>
      </Tarjeta>

      <Tarjeta
        titulo={`Hoja oficial de la propuesta #${numero}`}
        acciones={
          <>
            {cartaUrl && (
              <a href={cartaUrl} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
                Ver carta de aceptación
                <EnOtraPestana />
              </a>
            )}
            <a href={hoja} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
              Abrir en otra pestaña
            </a>
          </>
        }
      >
        <p className="mb-3 text-xs text-muted">El documento completo: datos, objetivos, empresa y cronograma, tal como lo envió el egresado.</p>
        <iframe src={`${hoja}?embebido=1`} title={`Hoja oficial de la propuesta #${numero}`} className="h-[75vh] w-full rounded-lg border border-border bg-white" />
      </Tarjeta>

      {(empresa || supervisor) && (
        <Tarjeta titulo="Empresa y supervisor">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-0.5">
              <Dato etiqueta="Empresa">{empresa?.nombre ?? "Sin empresa"}</Dato>
              {empresa && <p className="text-xs text-gray-600">{empresa.direccion || "Sin dirección registrada"}</p>}
            </div>
            <div className="space-y-0.5">
              <Dato etiqueta="Supervisor">{supervisor ? `${supervisor.nombres} ${supervisor.apellidos}` : "Sin supervisor asignado"}</Dato>
              {supervisor && <p className="text-xs text-gray-600">{[supervisor.cargo, supervisor.correo || supervisor.telefono].filter(Boolean).join(" · ")}</p>}
            </div>
          </dl>
        </Tarjeta>
      )}
      {constancia}
    </div>
  );
}
