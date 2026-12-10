"use client";

import { useState } from "react";
import { saveObjetivosProyecto } from "@/app/actions/proyecto";
import { useRouter } from "next/navigation";
import BarraFortaleza from "@/components/fortaleza/BarraFortaleza";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { CLASES_TONO } from "@/lib/tonos";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco y pie comunes, colores del sistema de diseño.
import { UMBRAL_FORTALEZA } from "@/lib/fortaleza";
import { MINIMO_OBJETIVO, fortalezaObjetivos, revisarSmart, type RevisionSmart } from "@/lib/smart";

/** Revisión SMART de un objetivo (R4): las cinco letras y lo que falta. */
function RevisionObjetivo({ revision }: { revision: RevisionSmart }) {
  if (revision.vacio) return <p className="text-xs text-muted">Escribe el objetivo para revisarlo con los criterios SMART.</p>;
  const faltan = revision.criterios.filter((c) => !c.cumple);
  const solido = revision.porcentaje >= MINIMO_OBJETIVO;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {revision.criterios.map((c) => (
          <span
            key={c.criterio}
            title={`${c.nombre}: ${c.cumple ? "cumple" : "falta"}`}
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${
              c.cumple ? `${CLASES_TONO.hecho.borde} ${CLASES_TONO.hecho.fondo} ${CLASES_TONO.hecho.texto}` : "border-gray-200 bg-gray-50 text-gray-400"
            }`}
          >
            {c.criterio}
            <span className="font-semibold">{c.nombre}</span>
          </span>
        ))}
        <span className="ml-1"><Etiqueta tono={solido ? "hecho" : "atencion"}>{revision.porcentaje} % · {solido ? "Sólido" : "Débil"}</Etiqueta></span>
      </div>
      {faltan.length > 0 && (
        <ul className="text-xs text-gray-600 space-y-0.5 list-disc pl-4">
          {faltan.map((c) => (
            <li key={c.criterio}>
              <span className="font-semibold">{c.nombre}:</span> {c.motivo}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ObjectiveItem {
  titulo: string;
  descripcion: string;
}

interface ObjetivosProyectoFormProps {
  // Pasos del asistente según el orden de la ficha (P2); por defecto, el orden de la fase 1.
  pasoSiguiente?: number;
  pasoAnterior?: number;
  // Límites de objetivos específicos de la ficha (P2); por defecto, los de la fase 1.
  minEspecificos?: number;
  maxEspecificos?: number;
  /** Cómo se calcula el rango (H19/H27): "de 6 a 8 (de 3 a 4 por integrante, 2 integrantes)". */
  textoRango?: string;
  /** EL4: título y descripción del paso, de la ficha. */
  titulo?: string;
  descripcion?: string | null;
  propuestaId: number;
  initialObjetivoGeneral?: string | null;
  initialObjetivosEspecificos?: ObjectiveItem[] | null;
  isLocked: boolean;
  isReadOnly?: boolean;
  isInvestigacion?: boolean;
  observaciones?: string | null;
}

export default function ObjetivosProyectoForm({
  pasoSiguiente,
  pasoAnterior,
  minEspecificos = 3,
  maxEspecificos = 4,
  textoRango,
  titulo,
  descripcion,
  propuestaId,
  initialObjetivoGeneral,
  initialObjetivosEspecificos,
  isLocked,
  isReadOnly = false,
  isInvestigacion = false,
  observaciones,
}: ObjetivosProyectoFormProps) {
  const router = useRouter();
  const [objetivoGeneral, setObjetivoGeneral] = useState(initialObjetivoGeneral || "");

  // Inicia con el mínimo de filas que pide la ficha
  const [objetivosEspecificos, setObjetivosEspecificos] = useState<ObjectiveItem[]>(() => {
    if (initialObjetivosEspecificos && initialObjetivosEspecificos.length >= minEspecificos) {
      return initialObjetivosEspecificos;
    }
    const base = initialObjetivosEspecificos ? [...initialObjetivosEspecificos] : [];
    while (base.length < minEspecificos) {
      base.push({ titulo: "", descripcion: "" });
    }
    return base.slice(0, Math.max(maxEspecificos, base.length));
  });

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const disabled = isLocked || isReadOnly;
  // R4: fortaleza del elemento (promedio SMART; los objetivos que faltan para el mínimo cuentan 0 %)
  const fortaleza = fortalezaObjetivos(objetivosEspecificos, minEspecificos);
  const bajoUmbral = fortaleza < UMBRAL_FORTALEZA;
  const rangoTexto = minEspecificos === maxEspecificos ? `${minEspecificos}` : `Mínimo ${minEspecificos} - Máximo ${maxEspecificos}`;

  const handleRowChange = (index: number, field: "titulo" | "descripcion", value: string) => {
    const next = [...objetivosEspecificos];
    next[index] = { ...next[index], [field]: value };
    setObjetivosEspecificos(next);
  };

  const handleAddRow = () => {
    if (objetivosEspecificos.length >= maxEspecificos) return;
    setObjetivosEspecificos([...objetivosEspecificos, { titulo: "", descripcion: "" }]);
  };

  const handleRemoveRow = (index: number) => {
    if (objetivosEspecificos.length <= minEspecificos) {
      setError(`Debes mantener como mínimo ${minEspecificos} objetivos específicos.`);
      return;
    }
    setError(null);
    setObjetivosEspecificos(objetivosEspecificos.filter((_, i) => i !== index));
  };

  const handleSave = async (shouldAdvance: boolean) => {
    if (disabled) return;

    if (!objetivoGeneral.trim()) {
      setError("Debes ingresar el objetivo general del proyecto.");
      return;
    }

    const invalid = objetivosEspecificos.some(
      (item) => !item.titulo.trim() || !item.descripcion.trim()
    );

    if (invalid) {
      setError("Todos los objetivos específicos deben tener un título y una descripción.");
      return;
    }

    if (shouldAdvance && bajoUmbral) {
      setError(`La fortaleza de los objetivos es ${fortaleza} %; necesita al menos ${UMBRAL_FORTALEZA} % para continuar. Revisa lo que falta en cada objetivo.`);
      return;
    }

    setPending(true);
    setError(null);
    setSuccess(null);

    const res = await saveObjetivosProyecto(propuestaId, {
      objetivoGeneral,
      objetivosEspecificos,
    });

    if (!res.success) {
      setError(res.error || "Error al guardar los objetivos.");
    } else {
      setSuccess("Objetivos guardados correctamente.");
      if (shouldAdvance) {
        router.push(`?id=${propuestaId}&step=${pasoSiguiente ?? (isInvestigacion ? 7 : 8)}`);
        router.refresh();
      }
    }
    setPending(false);
  };

  const handleReenviarAjustada = async () => {
    if (disabled) return;

    if (!objetivoGeneral.trim()) {
      setError("Debes ingresar el objetivo general del proyecto.");
      return;
    }

    const invalid = objetivosEspecificos.some(
      (item) => !item.titulo.trim() || !item.descripcion.trim()
    );

    if (invalid) {
      setError("Todos los objetivos específicos deben tener un título y una descripción.");
      return;
    }

    if (!confirm("¿Confirma que ha realizado todas las correcciones solicitadas y desea reenviar su propuesta ajustada?")) {
      return;
    }

    setPending(true);
    setError(null);
    setSuccess(null);

    const saveRes = await saveObjetivosProyecto(propuestaId, {
      objetivoGeneral,
      objetivosEspecificos,
    });

    if (!saveRes.success) {
      setError(saveRes.error || "Error al guardar los objetivos.");
      setPending(false);
      return;
    }

    const { reenviarPropuestaAjustada } = await import("@/app/actions/propuestas");
    const res = await reenviarPropuestaAjustada(propuestaId);
    setPending(false);

    if (res.success) {
      setSuccess(res.message ?? "Propuesta reenviada.");
      router.push("/egresado");
      router.refresh();
    } else {
      setError(res.error || "Error al reenviar la propuesta.");
    }
  };

  return (
    <TarjetaPaso
      titulo={titulo || (isInvestigacion ? "Objetivos de la investigación" : "Objetivos del proyecto")}
      descripcion={`${descripcion ? `${descripcion}. ` : ""}Establece 1 objetivo general y ${textoRango ?? `de ${minEspecificos} a ${maxEspecificos}`} objetivos específicos.`}
    >
      {observaciones && (
        <div className="mb-6">
          <Aviso tono="atencion" titulo="Indicaciones de corrección del docente asesor sobre los objetivos">
            <span className="whitespace-pre-wrap">{observaciones}</span>
          </Aviso>
        </div>
      )}

      <div className="space-y-8">
        {/* R4: fortaleza de los objetivos */}
        <div className="rounded-xl border border-border bg-gray-50 p-4 space-y-2">
          <BarraFortaleza porcentaje={fortaleza} titulo="Fortaleza de los objetivos" />
          <p className="text-xs text-muted">
            Cada objetivo específico se revisa con los criterios SMART (específico, medible, alcanzable, relevante y temporal) y vale lo que
            cumple de ellos. Necesitas al menos {UMBRAL_FORTALEZA} % para continuar. La revisión mira la forma del texto; el asesor valida el fondo.
          </p>
        </div>

        {/* Objetivo General */}
        <div>
          <label className="block text-sm font-bold text-card-dark mb-2">
            Objetivo General <span className="text-identidad">*</span>
          </label>
          <textarea
            rows={3}
            value={objetivoGeneral}
            onChange={(e) => setObjetivoGeneral(e.target.value)}
            disabled={disabled}
            placeholder={`Formula la meta principal que pretende alcanzar la propuesta de ${isInvestigacion ? "investigación" : "proyecto"}...`}
            className="w-full p-3.5 rounded-lg border border-border bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm leading-relaxed disabled:opacity-75"
            required
          />
        </div>

        {/* Objetivos Específicos */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="font-bold text-card-dark text-base">
                Objetivos Específicos ({rangoTexto})
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Ingresa el título corto y la descripción de cada objetivo: empieza con un verbo en infinitivo e indica qué se entregará, con qué medios, para qué y en qué plazo.
              </p>
            </div>
            {!disabled && (
              <button
                type="button"
                onClick={handleAddRow}
                disabled={objetivosEspecificos.length >= maxEspecificos}
                className={`shrink-0 ${BOTON_PASO.chico}`}
              >
                + Añadir Fila ({objetivosEspecificos.length}/{maxEspecificos})
              </button>
            )}
          </div>

          <div className="border border-border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted bg-slate-50 uppercase font-bold border-b border-border">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">#</th>
                  <th className="px-4 py-3 w-1/3">Título del Objetivo</th>
                  <th className="px-4 py-3">Descripción</th>
                  {!disabled && <th className="px-4 py-3 w-16 text-center">Acción</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {objetivosEspecificos.map((item, index) => (
                  <tr key={index} className="hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-center font-bold text-muted">{index + 1}</td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={item.titulo}
                        onChange={(e) => handleRowChange(index, "titulo", e.target.value)}
                        disabled={disabled}
                        placeholder={`Ej: Objetivo Específico ${index + 1}`}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-1 focus:ring-identidad disabled:opacity-75"
                        required
                      />
                    </td>
                    <td className="px-4 py-3">
                      <textarea
                        rows={2}
                        value={item.descripcion}
                        onChange={(e) => handleRowChange(index, "descripcion", e.target.value)}
                        disabled={disabled}
                        placeholder="Ej: Desarrollar un módulo de inventario mediante una aplicación web para reducir en 30 % el tiempo de registro, en los primeros 3 meses."
                        className="w-full px-3 py-2 rounded-lg border border-border bg-slate-50 focus:bg-white text-sm focus:outline-none focus:ring-1 focus:ring-identidad disabled:opacity-75"
                        required
                      />
                      <div className="mt-2">
                        <RevisionObjetivo revision={revisarSmart(item.titulo, item.descripcion)} />
                      </div>
                    </td>
                    {!disabled && (
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(index)}
                          disabled={objetivosEspecificos.length <= minEspecificos}
                          className="text-gray-500 hover:text-gray-800 p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Eliminar fila"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {error && <div className="mt-6"><Aviso tono="urgente" titulo={error} /></div>}
      {success && <div className="mt-6"><Aviso tono="hecho" titulo={success} /></div>}

      {/* Con correcciones del asesor, el único paso abierto es este: no hay «Paso anterior» y la acción es reenviar */}
      <PieRedaccion propuestaId={propuestaId} pasoAnterior={observaciones ? null : pasoAnterior ?? (isInvestigacion ? 5 : 6)} bloqueado={disabled}>
        {observaciones ? (
          <button type="button" disabled={pending} onClick={handleReenviarAjustada} className={BOTON_PASO.principal}>
            {pending ? "Guardando y reenviando..." : "Reenviar propuesta ajustada"}
          </button>
        ) : (
          <>
            <button type="button" disabled={pending} onClick={() => handleSave(false)} className={BOTON_PASO.secundario}>
              Guardar borrador
            </button>
            <button type="button" disabled={pending || bajoUmbral} title={bajoUmbral ? `Necesitas al menos ${UMBRAL_FORTALEZA} % de fortaleza` : undefined}
              onClick={() => handleSave(true)} className={BOTON_PASO.principal}>
              {pending ? "Guardando..." : "Guardar y continuar"}
            </button>
          </>
        )}
      </PieRedaccion>
    </TarjetaPaso>
  );
}
