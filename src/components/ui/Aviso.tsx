// Sistema de diseño (specs/SISTEMA_DISENO.md, SD1): franja que avisa algo, con el tono de su estado, un título, un
// texto opcional y una acción. Sin animaciones: lo urgente resalta por ser lo único rojo.
import { CLASES_TONO, type Tono } from "@/lib/tonos";

export default function Aviso({
  tono,
  titulo,
  etiqueta,
  accion,
  children,
}: {
  tono: Tono;
  titulo: React.ReactNode;
  /** Texto corto junto al título (por ejemplo, «Lista para revisar»). */
  etiqueta?: React.ReactNode;
  /** Botón o enlace a la derecha. */
  accion?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const c = CLASES_TONO[tono];
  return (
    <div className={`border-l-4 ${c.franja} ${c.fondo} px-3 py-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={`text-xs font-bold ${c.texto}`}>{titulo}</span>
          {etiqueta && <span className={`text-[11px] font-semibold ${c.texto}`}>· {etiqueta}</span>}
        </span>
        {accion}
      </div>
      {children && <div className="mt-1 text-[11px] text-gray-700">{children}</div>}
    </div>
  );
}
