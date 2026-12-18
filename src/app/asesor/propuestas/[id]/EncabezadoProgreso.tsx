"use client";
// VP1 (specs/VER_PROGRESO_ASESOR.md): encabezado de «Ver progreso» del asesor. Una tarjeta con quién y qué, el estado en
// palabras del asesor (tonos de specs/SISTEMA_DISENO.md §7) y las acciones: ejecución del equipo, Gantt (pasantía),
// cambio de asesor y solicitud de baja. Reemplaza los cuadros sueltos que había arriba de la página.

import { useState } from "react";
import Link from "next/link";
import { solicitarBajaProyectoAsesor } from "@/app/actions/coordinador";
import PedirCambioAsesor, { type CambioResumen } from "@/components/cambioAsesor/PedirCambioAsesor";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";

const NOMBRE_TIPO: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

export default function EncabezadoProgreso({
  propuestaId,
  numero,
  tipo,
  titulo,
  egresados,
  carnet,
  carrera,
  empresa,
  cohorte,
  estado,
  ejecucionHref,
  ganttHref,
  enEjecucion,
  cambio,
}: {
  propuestaId: number;
  numero: number;
  tipo: string;
  titulo: string;
  egresados: string[];
  carnet: string | null;
  carrera: string | null;
  empresa: string | null;
  cohorte: string | null;
  estado: { texto: string; tono: Tono | null };
  /** Con el plan aprobado o en ejecución: la ejecución del equipo. */
  ejecucionHref: string | null;
  /** Solo pasantía. */
  ganttHref: string | null;
  enEjecucion: boolean;
  /** Solo si el asesor puede pedir el cambio (D8). */
  cambio: { asesorActual: string; ultimo: CambioResumen | null } | null;
}) {
  const [bajaAbierta, setBajaAbierta] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const pedirBaja = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!motivo.trim()) return;
    setEnviando(true);
    const r = await solicitarBajaProyectoAsesor(propuestaId, motivo.trim());
    setEnviando(false);
    if (r.success) {
      setBajaAbierta(false);
      setMotivo("");
      setMensaje({ ok: true, texto: r.message ?? "Solicitud de baja enviada al Decano de la facultad." });
    } else setMensaje({ ok: false, texto: r.error ?? "No se pudo enviar la solicitud de baja." });
  };

  return (
    <section aria-labelledby="titulo-proceso" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <div className="space-y-2 px-5 py-4">
        <Link href="/asesor" className="text-xs font-bold text-gray-600 hover:text-identidad hover:underline">
          Volver a mis procesos
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
              N.º {numero} · {NOMBRE_TIPO[tipo] ?? tipo}
              {cohorte ? ` · Cohorte ${cohorte}` : ""}
            </p>
            <h1 id="titulo-proceso" className="text-xl font-bold leading-snug text-card-dark">
              {titulo}
            </h1>
            <p className="text-sm text-gray-700">
              {egresados.join(", ")}
              {carnet && egresados.length === 1 ? ` · ${carnet}` : ""}
            </p>
            <p className="text-xs text-muted">{[carrera, empresa].filter(Boolean).join(" · ")}</p>
          </div>
          {estado.tono ? (
            <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>
          ) : (
            <span className="shrink-0 rounded-md border border-border bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-gray-700">{estado.texto}</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-gray-50 px-5 py-3">
        {ejecucionHref && (
          <Link href={ejecucionHref} className={clasesBoton(enEjecucion ? "principal" : "secundario")}>
            Ejecución del trabajo
          </Link>
        )}
        {ganttHref && (
          <a href={ganttHref} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
            Exportar Gantt (PDF)
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        )}
        {cambio && <PedirCambioAsesor propuestaId={propuestaId} quien="asesor" asesorActual={cambio.asesorActual} ultimo={cambio.ultimo} variante="boton" />}
        <button
          type="button"
          onClick={() => { setBajaAbierta(true); setMensaje(null); }}
          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-estado-urgente hover:bg-estado-urgente-fondo"
        >
          Solicitar baja
        </button>
      </div>
      {mensaje && (
        <p role="status" className={`border-t border-border px-5 py-2 text-xs font-semibold ${mensaje.ok ? "text-estado-hecho" : "text-estado-urgente"}`}>
          {mensaje.texto}
        </p>
      )}

      {bajaAbierta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-baja">
          <form onSubmit={pedirBaja} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div>
              <h2 id="titulo-baja" className="text-lg font-bold text-card-dark">Solicitar la baja del proceso</h2>
              <p className="mt-1 text-sm text-muted">
                La solicitud llega al Decano de la facultad, que decide si anula el proceso; la coordinación recibe un aviso. Mientras tanto, el proceso sigue igual.
              </p>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-gray-700">Motivo</span>
              <textarea
                required
                rows={4}
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Explica por qué se debe dar de baja el proceso."
                className="mt-1 w-full resize-none rounded-lg border border-border px-3 py-2 text-sm focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20"
              />
            </label>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setBajaAbierta(false)} className="rounded-lg border border-border px-4 py-2 text-sm font-bold">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={enviando || !motivo.trim()}
                className="rounded-lg bg-estado-urgente-solido px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {enviando ? "Enviando…" : "Enviar solicitud"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
