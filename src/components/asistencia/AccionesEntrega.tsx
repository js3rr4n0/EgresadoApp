"use client";

// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md): Asistencia Académica marca el expediente como entregado (con la constancia)
// y envía recordatorios de entrega. Sistema de diseño §7.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { marcarEntregado, recordarEntrega } from "@/app/actions/entregaExpediente";
import { MAX_ENTREGADO_POR, MAX_OBSERVACIONES_ENTREGA } from "@/lib/entregaExpediente";
import Aviso from "@/components/ui/Aviso";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";

const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

export function MarcarEntregado({ propuestaId, titulo, egresados }: { propuestaId: number; titulo: string; egresados: string[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [entregadoPor, setEntregadoPor] = useState(egresados.length === 1 ? egresados[0] : "");
  const [observaciones, setObservaciones] = useState("");
  return (
    <>
      <button type="button" className={clasesBoton("secundario")} onClick={() => setAbierto(true)}>Marcar como entregado</button>
      {abierto && (
        <DialogoConfirmar
          titulo="¿Registrar la entrega del expediente?"
          subtitulo={titulo}
          textoConfirmar="Sí, registrar la entrega"
          onCerrar={() => setAbierto(false)}
          onConfirmar={async () => {
            const r = await marcarEntregado(propuestaId, { entregadoPor, observaciones });
            if (!r.success) return r.error;
            router.push(`/asistencia/constancia/${propuestaId}`);
            return null;
          }}
        >
          <div className="space-y-2 text-left">
            <p>Se generará la constancia de recepción y el proceso quedará <strong>finalizado exitosamente</strong>. No se puede deshacer.</p>
            <label className="block text-xs font-bold text-gray-700">
              Quién entrega el expediente
              <input value={entregadoPor} maxLength={MAX_ENTREGADO_POR} onChange={(e) => setEntregadoPor(e.target.value)} className={campo}
                list={`entregan-${propuestaId}`} placeholder="Nombre de quien lo trae" />
              <datalist id={`entregan-${propuestaId}`}>{egresados.map((n) => <option key={n} value={n} />)}</datalist>
            </label>
            <label className="block text-xs font-bold text-gray-700">
              Observaciones (opcional)
              <textarea rows={2} maxLength={MAX_OBSERVACIONES_ENTREGA} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={campo}
                placeholder="Por ejemplo: dos ejemplares empastados y un disco." />
            </label>
          </div>
        </DialogoConfirmar>
      )}
    </>
  );
}

/** Recordatorio a uno o a varios procesos pendientes. */
export function RecordarEntrega({ propuestaIds, texto, variante = "secundario" }: { propuestaIds: number[]; texto: string; variante?: "secundario" | "enlace" }) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<{ tono: "hecho" | "urgente" | "espera"; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" disabled={pendiente || propuestaIds.length === 0} className={clasesBoton(variante)}
        onClick={() => {
          setMensaje(null);
          iniciar(async () => {
            const r = await recordarEntrega(propuestaIds);
            if (!r.success) return setMensaje({ tono: "urgente", texto: r.error });
            setMensaje(r.enviados
              ? { tono: "hecho", texto: `${r.enviados} recordatorio${r.enviados === 1 ? "" : "s"} enviado${r.enviados === 1 ? "" : "s"}${r.omitidos ? `; ${r.omitidos} ya se ${r.omitidos === 1 ? "recordó" : "recordaron"} hoy` : ""}.` }
              : { tono: "espera", texto: "Ya se recordó hoy." });
            router.refresh();
          });
        }}>
        {pendiente ? "Enviando…" : texto}
      </button>
      {mensaje && (mensaje.tono === "urgente" ? <Aviso tono="urgente" titulo={mensaje.texto} /> : <span className="text-[11px] text-gray-600" role="status">{mensaje.texto}</span>)}
    </span>
  );
}
