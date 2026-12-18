"use client";

// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): el Decano preaprueba, rechaza o remite al Consejo Directivo; con la
// propuesta en el Consejo, registra su resolución. Sistema de diseño §7.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolverPreaprobacion } from "@/app/actions/preaprobacion";
import { MAX_TEXTO_PREAPROBACION, MIN_JUSTIFICACION_PREAPROBACION, type DecisionPreaprobacion, type EstadoPreaprobacion } from "@/lib/preaprobacion";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import { clasesBoton } from "@/components/ui/Boton";

const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

export default function AccionesPreaprobacion({ intentoId, estado, titulo }: { intentoId: number; estado: EstadoPreaprobacion; titulo: string }) {
  const router = useRouter();
  const [decision, setDecision] = useState<DecisionPreaprobacion | null>(null);
  const [texto, setTexto] = useState("");
  const consejo = estado === "consejo";
  const cerrar = () => { setDecision(null); setTexto(""); };

  const ventana: Record<DecisionPreaprobacion, { titulo: string; confirmar: string; explica: string; campo: string; placeholder: string }> = {
    aprobada: {
      titulo: consejo ? "¿Registrar que el Consejo Directivo la aprobó?" : "¿Preaprobar la propuesta?",
      confirmar: consejo ? "Registrar la aprobación" : "Sí, preaprobar",
      explica: "La propuesta sigue a la revisión de la administración, que ya puede asignarla. Se avisa al egresado.",
      campo: consejo ? "Resolución o acuerdo del Consejo (opcional)" : "Nota (opcional)",
      placeholder: consejo ? "Por ejemplo: Acuerdo N.º 12, sesión del 15 de enero." : "",
    },
    rechazada: {
      titulo: consejo ? "¿Registrar que el Consejo Directivo la rechazó?" : "¿Rechazar la propuesta?",
      confirmar: consejo ? "Registrar el rechazo" : "Rechazar la propuesta",
      explica: "La propuesta vuelve al egresado con su justificación, para ajustarla o elegir otra empresa. Al reenviarla, pasa otra vez por la preaprobación.",
      campo: "Justificación",
      placeholder: `Al menos ${MIN_JUSTIFICACION_PREAPROBACION} caracteres.`,
    },
    consejo: {
      titulo: "¿Remitir la propuesta al Consejo Directivo?",
      confirmar: "Remitir al Consejo",
      explica: "Queda en espera hasta que usted registre la resolución del Consejo. Se avisa al egresado.",
      campo: "Qué se remite y por qué",
      placeholder: `Al menos ${MIN_JUSTIFICACION_PREAPROBACION} caracteres.`,
    },
  };

  return (
    <div className="flex flex-wrap gap-2">
      {!consejo && <button type="button" className={clasesBoton("secundario")} onClick={() => setDecision("consejo")}>Remitir al Consejo Directivo</button>}
      <button type="button" className={clasesBoton("secundario")} onClick={() => setDecision("rechazada")}>{consejo ? "El Consejo la rechazó" : "Rechazar"}</button>
      <button type="button" className={clasesBoton("principal")} onClick={() => setDecision("aprobada")}>{consejo ? "El Consejo la aprobó" : "Preaprobar"}</button>
      {decision && (
        <div className="text-left">
          <DialogoConfirmar
            titulo={ventana[decision].titulo}
            subtitulo={titulo}
            textoConfirmar={ventana[decision].confirmar}
            onCerrar={cerrar}
            onConfirmar={async () => {
              const r = await resolverPreaprobacion(intentoId, decision, texto);
              if (!r.success) return r.error;
              router.refresh();
              return null;
            }}
          >
            <div className="space-y-2">
              <p>{ventana[decision].explica}</p>
              <label className="block text-xs font-bold text-gray-700">
                {ventana[decision].campo}
                <textarea rows={3} maxLength={MAX_TEXTO_PREAPROBACION} value={texto} onChange={(e) => setTexto(e.target.value)} className={campo}
                  placeholder={ventana[decision].placeholder} />
              </label>
            </div>
          </DialogoConfirmar>
        </div>
      )}
    </div>
  );
}
