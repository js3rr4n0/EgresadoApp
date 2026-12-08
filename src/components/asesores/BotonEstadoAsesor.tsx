"use client";

import { useState } from "react";
import { clasesBoton } from "@/components/ui/Boton";
import DialogoEstadoAsesor from "./DialogoEstadoAsesor";

export default function BotonEstadoAsesor({ asesor }: { asesor: { id: number; nombre: string; activo: boolean; nota: number | null; procesosActivos: number } }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={clasesBoton("secundario")}
      >
        {asesor.activo ? "Deshabilitar" : "Habilitar"}
      </button>
      {abierto && <DialogoEstadoAsesor asesor={asesor} onCerrar={() => setAbierto(false)} />}
    </>
  );
}
