// Piezas compartidas del constructor de fichas. Sin estado: se usan desde componentes de servidor y de cliente.
// PP2 (specs/PLANTILLAS_PROPUESTAS_DISENO.md): estados con los tonos del sistema de diseño.
import type { EstadoVersion, Modalidad } from "@/lib/fichas/tipos";
import Etiqueta from "@/components/ui/Etiqueta";
import { CLASES_TONO, type Tono } from "@/lib/tonos";

export const ETIQUETA_MODALIDAD: Record<Modalidad, string> = {
  pasantia: "Pasantía",
  proyecto: "Proyecto",
  investigacion: "Investigación",
};

/** Habilitada = hecho; borrador = te toca (falta terminarla y habilitarla); deshabilitada = gris, sin tono (respuesta 1). */
const TONO_ESTADO: Record<EstadoVersion, Tono | null> = {
  habilitada: "hecho",
  borrador: "accion",
  retirada: null,
};

const TEXTO_ESTADO: Record<EstadoVersion, string> = {
  habilitada: "Habilitada",
  borrador: "Borrador",
  retirada: "Deshabilitada",
};

export function EstadoVersionBadge({ estado, texto }: { estado: EstadoVersion; texto?: string }) {
  const tono = TONO_ESTADO[estado];
  const contenido = texto ?? TEXTO_ESTADO[estado];
  if (tono) return <Etiqueta tono={tono}>{contenido}</Etiqueta>;
  return (
    <span className="inline-flex shrink-0 items-center rounded-md border border-border bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
      {contenido}
    </span>
  );
}

const espera = CLASES_TONO.espera;

/** Etiqueta para controles que se ven pero cuya función llega en una entrega posterior (tono «en espera»). */
export function Proximamente({ texto = "Próximamente" }: { texto?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold ${espera.texto} ${espera.fondo} ${espera.borde}`}>
      <span aria-hidden="true">◷</span>
      {texto}
    </span>
  );
}

/** Aviso al inicio de las pestañas que todavía son solo de diseño. */
export function AvisoDiseno({ entrega, children }: { entrega: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-gray-700">
      <Proximamente texto={entrega} />
      <span>{children ?? "Diseño de referencia: puedes explorarlo, pero los cambios todavía no se guardan."}</span>
    </div>
  );
}
