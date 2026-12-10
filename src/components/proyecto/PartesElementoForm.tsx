"use client";

// Problema, justificación o alcance en 4 partes con indicador de fortaleza (specs/REDACTAR_PROPUESTA_AJUSTES.md, R3).
// Formulario de problema, justificación y alcance en la redacción de la propuesta (reemplazó a los de un solo texto).

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { guardarPartesElemento } from "@/app/actions/partesPropuesta";
import { PARTES, UMBRAL_FORTALEZA, contarPalabras, fortalezaElemento, type ElementoConPartes, type Partes } from "@/lib/fortaleza";
import BarraFortaleza from "@/components/fortaleza/BarraFortaleza";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco y pie comunes, colores del sistema de diseño.

const INTRO: Record<ElementoConPartes, string> = {
  problema: "Justifica o agrega los datos correspondientes en cada parte. Un problema solo descriptivo es más débil que uno respaldado con datos, proyecciones y conclusiones.",
  justificacion: "Justifica la propuesta desde cuatro ópticas. Si el problema está bien definido, la justificación de atenderlo debe ser igual de clara.",
  alcance: "Delimita el trabajo: qué incluye y qué no, qué se entregará y bajo qué condiciones. Un alcance claro muestra cómo se abordará la problemática.",
};

export default function PartesElementoForm({
  propuestaId,
  elemento,
  titulo,
  descripcion,
  initialPartes,
  minPalabras,
  maxPalabras,
  pasoSiguiente,
  pasoAnterior,
  isLocked,
  isReadOnly = false,
}: {
  propuestaId: number;
  elemento: ElementoConPartes;
  titulo: string;
  descripcion?: string;
  initialPartes: Partes;
  /** «Palabras mínimas» del elemento en la ficha (se reparte entre las 4 partes). */
  minPalabras: number;
  /** «Palabras máximas» del elemento en la ficha (para las 4 partes juntas; 0 = sin máximo). */
  maxPalabras: number;
  pasoSiguiente: number;
  pasoAnterior: number | null;
  isLocked: boolean;
  isReadOnly?: boolean;
}) {
  const router = useRouter();
  const [partes, setPartes] = useState<Partes>(initialPartes);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const disabled = isLocked || isReadOnly;

  const f = useMemo(() => fortalezaElemento(elemento, partes, minPalabras), [elemento, partes, minPalabras]);
  const total = PARTES[elemento].reduce((s, p) => s + contarPalabras(partes[p.clave]), 0);
  const excede = maxPalabras > 0 && total > maxPalabras;
  const puedeAvanzar = f.porcentaje >= UMBRAL_FORTALEZA && !excede;

  const guardar = async (avanzar: boolean) => {
    if (disabled) return;
    setPending(true);
    setError(null);
    setAviso(null);
    const res = await guardarPartesElemento(propuestaId, elemento, partes);
    setPending(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    if (avanzar) {
      router.push(`?id=${propuestaId}&step=${pasoSiguiente}`);
      router.refresh();
    } else {
      setAviso("Borrador guardado.");
      router.refresh();
    }
  };

  return (
    <TarjetaPaso titulo={titulo} descripcion={`${descripcion ? `${descripcion}. ` : ""}${INTRO[elemento]}`}>

      <div className="mb-6 rounded-xl border border-border bg-gray-50 p-4 space-y-2">
        <BarraFortaleza porcentaje={f.porcentaje} titulo="Fortaleza de este apartado" />
        <p className="text-xs text-muted">
          Cada parte vale 25 % y cuenta cuando tiene al menos {f.minimoPorParte} {f.minimoPorParte === 1 ? "palabra" : "palabras"}. Para continuar necesitas
          {" "}{UMBRAL_FORTALEZA} %; con menos de 100 % puedes seguir, pero el asesor podría pedirte ajustes.
          {maxPalabras > 0 && ` Máximo ${maxPalabras} palabras en total (llevas ${total}).`}
        </p>
      </div>

      {error && <div className="mb-4"><Aviso tono="urgente" titulo={error} /></div>}

      <div className="space-y-5">
        {PARTES[elemento].map((p, i) => {
          const n = contarPalabras(partes[p.clave]);
          const ok = f.cumplidas.includes(p.clave);
          return (
            <div key={p.clave} className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3 mb-1">
                <label htmlFor={`parte-${p.clave}`} className="font-bold text-gray-800 text-sm">
                  {i + 1}. {p.titulo}
                </label>
                <Etiqueta tono={ok ? "hecho" : "espera"}>{ok ? "25 % · completa" : `${n} de ${f.minimoPorParte} palabras`}</Etiqueta>
              </div>
              <p className="text-xs text-muted mb-2">{p.ayuda}</p>
              <textarea
                id={`parte-${p.clave}`}
                rows={5}
                value={partes[p.clave] ?? ""}
                onChange={(e) => setPartes((x) => ({ ...x, [p.clave]: e.target.value }))}
                disabled={disabled}
                className="w-full p-3 rounded-lg border border-border bg-white focus:outline-none focus:ring-2 focus:ring-identidad/20 focus:border-identidad text-sm leading-relaxed disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>
          );
        })}
      </div>

      {aviso && <div className="mt-6"><Aviso tono="hecho" titulo={aviso} /></div>}
      {!disabled && !puedeAvanzar && (
        <div className="mt-6">
          <Aviso tono="atencion" titulo={excede ? `Reduce el texto a ${maxPalabras} palabras.` : `Completa al menos ${UMBRAL_FORTALEZA} % (3 de las 4 partes) para continuar.`} />
        </div>
      )}
      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior ?? null} bloqueado={disabled}>
        <button type="button" disabled={pending} onClick={() => guardar(false)} className={BOTON_PASO.secundario}>
          Guardar borrador
        </button>
        <button type="button" disabled={pending || !puedeAvanzar} onClick={() => guardar(true)} className={BOTON_PASO.principal}>
          {pending ? "Guardando..." : "Guardar y continuar"}
        </button>
      </PieRedaccion>
    </TarjetaPaso>
  );
}
