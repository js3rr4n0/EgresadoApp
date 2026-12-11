"use client";

// Requisitos para el envío y botón «Enviar» de un informe de pasantía. Lo usan el informe de período
// (EnvioInformeClient) y la pestaña «Informe final» (PS3, specs/PASANTIA_PESTANAS.md).
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { enviarInformeMensual, type RequisitoInforme } from "@/app/actions/informesMensuales";
import { nombreInforme } from "@/lib/periodosPasantia";

export default function RequisitosEnvio({
  informe,
  requisitos: requisitosIniciales,
  puedeEnviar,
  conDocumento = true,
  textoBoton = "Enviar informe",
}: {
  informe: { id: number; numero: number; estado: string; totalInformes?: number };
  requisitos: RequisitoInforme[];
  puedeEnviar: boolean;
  /** Muestra el enlace «Ver documento del informe» junto al botón. */
  conDocumento?: boolean;
  textoBoton?: string;
}) {
  const router = useRouter();
  // Los requisitos vienen del servidor (se actualizan al refrescar); tras un envío fallido se muestran los que devolvió.
  const [requisitosEnvio, setRequisitosEnvio] = useState<RequisitoInforme[] | null>(null);
  const requisitos = requisitosEnvio ?? requisitosIniciales;
  const [confirmando, setConfirmando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const estadoPermiteEnvio = informe.estado === "redactando" || informe.estado === "observado";
  const pendientes = requisitos.filter((r) => !r.cumplido).length;

  const handleEnviar = async () => {
    setError(null);
    setEnviando(true);
    const res = await enviarInformeMensual(informe.id);
    setEnviando(false);
    setConfirmando(false);
    if (res.success) {
      router.refresh();
    } else {
      setError(res.error || "No se pudo enviar el informe.");
      if ("requisitos" in res && res.requisitos) setRequisitosEnvio(res.requisitos);
    }
  };

  return (
    <div className="space-y-4">
      {error && <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-bold">{error}</div>}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">Requisitos para el envío</h2>
          <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
            {pendientes === 0
              ? "Todos los apartados obligatorios están completos."
              : `${pendientes} apartado${pendientes > 1 ? "s" : ""} pendiente${pendientes > 1 ? "s" : ""} de completar.`}
          </p>
        </div>
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {requisitos.map((r) => (
            <li key={r.id} className="p-4 space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-bold text-slate-800">{r.titulo}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shrink-0 ${
                    r.cumplido ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                  }`}
                >
                  {r.cumplido ? "Completo" : "Pendiente"}
                </span>
              </div>
              {r.detalles.length > 0 && (
                <ul className="list-disc pl-5 space-y-0.5">
                  {r.detalles.map((d, i) => (
                    <li key={i} className="text-[11px] text-slate-600 font-medium">
                      {d}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-end items-stretch sm:items-center">
        {conDocumento && <Link
          href={`/informes/${informe.id}/imprimir`}
          target="_blank"
          className="text-center px-5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 font-extrabold text-xs"
        >
          Ver documento del informe
        </Link>}
        {estadoPermiteEnvio && (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            disabled={!puedeEnviar || pendientes > 0}
            className="px-6 py-3 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs shadow-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {textoBoton}
          </button>
        )}
      </div>
      {estadoPermiteEnvio && (!puedeEnviar || pendientes > 0) && (
        <p className="text-right text-[11px] text-slate-500 font-semibold">
          Complete los apartados marcados como pendientes para habilitar el envío.
        </p>
      )}

      {confirmando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">Confirmar envío del {nombreInforme(informe.numero, informe.totalInformes).toLowerCase()}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Una vez enviado, el informe quedará en revisión por su asesor designado y no podrá modificar las actividades de este período
              salvo que el asesor solicite correcciones. La fecha y hora de envío quedarán registradas.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setConfirmando(false)}
                disabled={enviando}
                className="px-4 py-2 rounded-lg border border-border text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                onClick={handleEnviar}
                disabled={enviando}
                className="px-5 py-2 rounded-lg bg-unicaes hover:bg-unicaes-hover text-white text-xs font-extrabold disabled:opacity-50"
              >
                {enviando ? "Enviando..." : "Confirmar envío"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
