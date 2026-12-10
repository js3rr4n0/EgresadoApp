"use client";

import { useState } from "react";
import { saveActoresIntervinientes } from "@/app/actions/proyecto";
import { useRouter } from "next/navigation";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco y pie comunes, colores del sistema de diseño.

interface ActoresIntervinientesFormProps {
  // Pasos del asistente según el orden de la ficha (P2); por defecto, el orden de la fase 1.
  pasoSiguiente?: number;
  pasoAnterior?: number;
  propuestaId: number;
  initialData?: {
    actorPatrocinador?: string | null;
    actorBeneficiario?: string | null;
    actorEjecutor?: string | null;
    actorFinancista?: string | null;
  } | null;
  isLocked: boolean;
  isReadOnly?: boolean;
  isInvestigacion?: boolean;
  /** Título y descripción del paso en la ficha (por ejemplo, "Involucrados" en investigación, notas del 20-nov-2026). */
  titulo?: string;
  descripcion?: string;
}

export default function ActoresIntervinientesForm({
  pasoSiguiente,
  pasoAnterior,
  propuestaId,
  initialData,
  isLocked,
  isReadOnly = false,
  isInvestigacion = false,
  titulo,
  descripcion,
}: ActoresIntervinientesFormProps) {
  const router = useRouter();
  const [patrocinador, setPatrocinador] = useState(initialData?.actorPatrocinador || "");
  const [beneficiario, setBeneficiario] = useState(initialData?.actorBeneficiario || "");
  const [ejecutor, setEjecutor] = useState(initialData?.actorEjecutor || "");
  const [financista, setFinancista] = useState(initialData?.actorFinancista || "");

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const disabled = isLocked || isReadOnly;

  const handleSave = async (shouldAdvance: boolean) => {
    if (disabled) return;

    if (isInvestigacion) {
      if (!patrocinador.trim() || !beneficiario.trim() || !financista.trim()) {
        setError("Debes completar la información de los 3 actores obligatorios (Patrocinador, Investigador y Financista).");
        return;
      }
    } else {
      if (!patrocinador.trim() || !beneficiario.trim() || !ejecutor.trim() || !financista.trim()) {
        setError("Debes completar la información de los 4 actores obligatorios.");
        return;
      }
    }

    setPending(true);
    setError(null);
    setSuccess(null);

    const res = await saveActoresIntervinientes(propuestaId, {
      patrocinador,
      beneficiario,
      ejecutor: isInvestigacion ? (ejecutor.trim() || "N/A") : ejecutor,
      financista,
    });

    if (!res.success) {
      setError(res.error || "Error al guardar los actores intervinientes.");
    } else {
      setSuccess("Actores intervinientes guardados correctamente.");
      if (shouldAdvance) {
        router.push(`?id=${propuestaId}&step=${pasoSiguiente ?? 3}`);
        router.refresh();
      }
    }
    setPending(false);
  };

  return (
    <TarjetaPaso
      titulo={titulo || (isInvestigacion ? "Actores intervinientes de la investigación" : "Actores intervinientes del proyecto")}
      descripcion={descripcion || (isInvestigacion
        ? "Establece y describe a los 3 actores principales de la investigación: Patrocinador, Investigador y Financista."
        : "Establece y describe a los actores principales del proyecto, así como sus aportes y rol en el mismo.")}
    >
      <div className="space-y-6">
        <div>
          <label className="block text-sm font-bold text-card-dark mb-2">
            1. {isInvestigacion ? "Quién solicita o patrocina la investigación" : "Patrocinador"} <span className="text-identidad">*</span>
          </label>
          <p className="text-xs text-muted mb-2">Entidad, empresa o persona que {isInvestigacion ? "solicita, impulsa o patrocina la investigación" : "impulsa o patrocina la propuesta"}.</p>
          <textarea
            rows={4}
            value={patrocinador}
            onChange={(e) => setPatrocinador(e.target.value)}
            disabled={disabled}
            placeholder="Describe quién es el patrocinador, sus aportes y su rol..."
            className="w-full p-3.5 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm disabled:opacity-75"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-card-dark mb-2">
            2. {isInvestigacion ? "Investigador" : "Beneficiario"} <span className="text-identidad">*</span>
          </label>
          <p className="text-xs text-muted mb-2">
            {isInvestigacion
              ? "Egresado o equipo encargado del desarrollo y ejecución de la investigación."
              : "Población, usuarios o institución beneficiada con el proyecto."}
          </p>
          <textarea
            rows={4}
            value={beneficiario}
            onChange={(e) => setBeneficiario(e.target.value)}
            disabled={disabled}
            placeholder={
              isInvestigacion
                ? "Describe al investigador principal, sus responsabilidades y alcances..."
                : "Describe a los beneficiarios directos e indirectos y el impacto esperado..."
            }
            className="w-full p-3.5 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm disabled:opacity-75"
            required
          />
        </div>

        {!isInvestigacion && (
          <div>
            <label className="block text-sm font-bold text-card-dark mb-2">
              3. Ejecutor <span className="text-identidad">*</span>
            </label>
            <p className="text-xs text-muted mb-2">Equipo de trabajo / egresados encargados del desarrollo técnico y operativo.</p>
            <textarea
              rows={4}
              value={ejecutor}
              onChange={(e) => setEjecutor(e.target.value)}
              disabled={disabled}
              placeholder="Describe al equipo ejecutor, roles internos y responsabilidades..."
              className="w-full p-3.5 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm disabled:opacity-75"
              required
            />
          </div>
        )}

        <div>
          <label className="block text-sm font-bold text-card-dark mb-2">
            {isInvestigacion ? "3. Financista" : "4. Financista"} <span className="text-identidad">*</span>
          </label>
          <p className="text-xs text-muted mb-2">Entidad o fuente que proveerá los recursos económicos o materiales.</p>
          <textarea
            rows={4}
            value={financista}
            onChange={(e) => setFinancista(e.target.value)}
            disabled={disabled}
            placeholder="Describe de dónde provienen los fondos o recursos para la ejecución..."
            className="w-full p-3.5 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm disabled:opacity-75"
            required
          />
        </div>

      </div>

      {error && <div className="mt-6"><Aviso tono="urgente" titulo={error} /></div>}
      {success && <div className="mt-6"><Aviso tono="hecho" titulo={success} /></div>}

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior ?? 1} bloqueado={disabled}>
        <button type="button" disabled={pending} onClick={() => handleSave(false)} className={BOTON_PASO.secundario}>
          Guardar borrador
        </button>
        <button type="button" disabled={pending} onClick={() => handleSave(true)} className={BOTON_PASO.principal}>
          {pending ? "Guardando..." : "Guardar y continuar"}
        </button>
      </PieRedaccion>
    </TarjetaPaso>
  );
}
