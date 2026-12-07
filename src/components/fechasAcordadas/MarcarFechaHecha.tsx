"use client";
// PC4: botón para marcar una fecha acordada como hecha (sale de «Próximas fechas acordadas»).

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { marcarFechaAcordada } from "@/app/actions/informes";
import { clasesBoton } from "@/components/ui/Boton";
import type { ClaveFechaAcordada } from "@/lib/acuerdosPrimerContacto";

export default function MarcarFechaHecha({ informeId, clave, etiqueta }: { informeId: number; clave: ClaveFechaAcordada; etiqueta: string }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pendiente}
        aria-label={`Marcar como hecha: ${etiqueta}`}
        onClick={() =>
          iniciar(async () => {
            setError(null);
            const r = await marcarFechaAcordada(informeId, clave, true);
            if (r.success) router.refresh();
            else setError(r.error);
          })
        }
        className={`${clasesBoton("secundario")} disabled:opacity-50`}
      >
        {pendiente ? "Guardando…" : "Ya está hecha"}
      </button>
      {error && <span role="alert" className="text-[11px] text-estado-urgente">{error}</span>}
    </span>
  );
}
