"use client";

// RP1 (specs/REDACTAR_PASANTIA_DISENO.md): pie común de los pasos propios de la pasantía, con el mismo orden que los del
// proyecto: «Paso anterior» a la izquierda y las acciones a la derecha (un solo botón principal). Bloqueado, solo se
// puede volver.
import { useRouter } from "next/navigation";

/** Botones del pie, del mismo tamaño que los del proyecto, con los colores del sistema de diseño. */
export const BOTON_PASO = {
  principal:
    "inline-flex items-center gap-2 rounded-lg bg-identidad px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-identidad-hover disabled:cursor-not-allowed disabled:opacity-50",
  secundario:
    "inline-flex items-center gap-2 rounded-lg border border-border bg-white px-5 py-2.5 text-sm font-bold text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50",
  /** Secundario pequeño, para acciones dentro de una sección (ver o reemplazar un archivo). */
  chico:
    "inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50",
};

export default function PieRedaccion({
  propuestaId,
  pasoAnterior,
  bloqueado = false,
  hrefPaso,
  children,
}: {
  propuestaId: number;
  /** Paso al que vuelve «Paso anterior»; null en el primer paso. */
  pasoAnterior: number | null;
  bloqueado?: boolean;
  /** EL4: dirección de un paso cuando no es el asistente de la propuesta (el protocolo usa la suya). */
  hrefPaso?: (n: number) => string;
  /** Acciones de la derecha: a lo más un botón principal. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
      {pasoAnterior ? (
        <button
          type="button"
          onClick={() => router.push(hrefPaso ? hrefPaso(pasoAnterior) : `?id=${propuestaId}&step=${pasoAnterior}`)}
          className="px-4 py-2 text-sm font-bold text-muted transition-colors hover:text-card-dark"
        >
          Paso anterior
        </button>
      ) : (
        <span />
      )}
      {!bloqueado && children && <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>}
    </div>
  );
}
