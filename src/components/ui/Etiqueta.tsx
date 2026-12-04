// Sistema de diseño (specs/SISTEMA_DISENO.md, SD1): etiqueta de estado. El color nunca va solo: siempre lleva texto.
// La de «urgente» lleva un ícono de alerta y un halo que late (latido-urgente en globals.css).
import { CLASES_TONO, type Tono } from "@/lib/tonos";

export default function Etiqueta({ tono, children, title }: { tono: Tono; children: React.ReactNode; title?: string }) {
  const c = CLASES_TONO[tono];
  return (
    <span title={title} className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${c.texto} ${c.fondo} ${c.borde} ${tono === "urgente" ? "latido-urgente" : ""}`}>
      {tono === "urgente" && (
        <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
        </svg>
      )}
      {children}
    </span>
  );
}
