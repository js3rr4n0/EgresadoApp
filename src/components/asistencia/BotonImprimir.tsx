"use client";

import { clasesBoton } from "@/components/ui/Boton";

/** Imprime la página o la guarda en PDF desde el diálogo del navegador. */
export default function BotonImprimir({ texto = "Imprimir o guardar en PDF" }: { texto?: string }) {
  return <button type="button" onClick={() => window.print()} className={clasesBoton("principal")}>{texto}</button>;
}
