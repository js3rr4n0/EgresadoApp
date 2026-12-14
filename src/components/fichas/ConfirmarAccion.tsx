"use client";

// Confirmaciones del constructor de fichas (specs/PLANTILLAS_PROPUESTAS_DISENO.md §14). Sustituye los window.confirm de
// las acciones que solo cambian el borrador en pantalla (quitar una etapa, un espacio o subapartados): usa la ventana
// del sistema de diseño, DialogoConfirmar. Uso: const { pedir, dialogo } = useConfirmarAccion(); … {dialogo}.

import { useState } from "react";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";

export interface PedidoConfirmacion {
  titulo: string;
  /** Explicación de lo que pasa al confirmar. */
  texto?: string;
  textoConfirmar: string;
  accion: () => void;
}

export function useConfirmarAccion() {
  const [pedido, setPedido] = useState<PedidoConfirmacion | null>(null);

  const dialogo = pedido && (
    <DialogoConfirmar
      titulo={pedido.titulo}
      textoConfirmar={pedido.textoConfirmar}
      onCerrar={() => setPedido(null)}
      onConfirmar={async () => {
        pedido.accion();
        return null;
      }}>
      {pedido.texto && <p className="text-sm text-gray-700">{pedido.texto}</p>}
      <p className="mt-2 text-xs text-gray-500">El cambio queda en el borrador: se guarda con «Guardar borrador».</p>
    </DialogoConfirmar>
  );

  return { pedir: setPedido, dialogo };
}
