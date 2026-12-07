"use client";
// F3: formularios del superadministrador para autorizar y revocar casos especiales (FECHAS_CRITICAS_COHORTE.md, D6).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { otorgarAutorizacion, revocarAutorizacion } from "@/app/actions/autorizacionesCohorte";
import { NOMBRE_AUTORIZACION, PIDE_AVAL, TIPOS_AUTORIZACION, type TipoAutorizacion } from "@/lib/fechasCohorte";
import Boton from "@/components/ui/Boton";
import Aviso from "@/components/ui/Aviso";

const campo = "w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-identidad/30";

export function AutorizarCaso({ propuestaId, vigentes }: { propuestaId: number; vigentes: TipoAutorizacion[] }) {
  const router = useRouter();
  const libres = TIPOS_AUTORIZACION.filter((t) => !vigentes.includes(t));
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<TipoAutorizacion>(libres[0] ?? "aprobacion_tardia");
  const [motivo, setMotivo] = useState("");
  const [aval, setAval] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  if (libres.length === 0) return null;
  if (!abierto) return <Boton variante="secundario" onClick={() => { setTipo(libres[0]); setAbierto(true); }}>Autorizar caso especial</Boton>;

  const guardar = () =>
    empezar(async () => {
      setError(null);
      const r = await otorgarAutorizacion(propuestaId, tipo, motivo, aval);
      if (!r.success) return setError(r.error);
      setAbierto(false);
      setMotivo("");
      setAval("");
      router.refresh();
    });

  return (
    <div className="rounded-lg border border-border bg-gray-50 p-3 space-y-3">
      <label className="block text-xs font-bold text-gray-700">
        Caso especial
        <select className={`${campo} mt-1 bg-white`} value={tipo} onChange={(e) => setTipo(e.target.value as TipoAutorizacion)}>
          {libres.map((t) => <option key={t} value={t}>{NOMBRE_AUTORIZACION[t]}</option>)}
        </select>
      </label>
      <label className="block text-xs font-bold text-gray-700">
        Motivo
        <textarea className={`${campo} mt-1 bg-white`} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por qué se autoriza este caso." />
      </label>
      {PIDE_AVAL[tipo] && (
        <label className="block text-xs font-bold text-gray-700">
          Referencia del aval de la universidad
          <input className={`${campo} mt-1 bg-white`} value={aval} onChange={(e) => setAval(e.target.value)} placeholder="Ej. Acuerdo de decanato n.º 45/2027" />
        </label>
      )}
      {error && <Aviso tono="urgente" titulo="No se guardó">{error}</Aviso>}
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={() => setAbierto(false)} disabled={pendiente}>Cancelar</Boton>
        <Boton variante="principal" onClick={guardar} disabled={pendiente}>{pendiente ? "Guardando…" : "Autorizar"}</Boton>
      </div>
    </div>
  );
}

export function RevocarCaso({ autorizacionId }: { autorizacionId: number }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, empezar] = useTransition();
  if (!abierto) return <Boton variante="enlace" onClick={() => setAbierto(true)}>Revocar</Boton>;
  const revocar = () =>
    empezar(async () => {
      setError(null);
      const r = await revocarAutorizacion(autorizacionId, motivo);
      if (!r.success) return setError(r.error);
      setAbierto(false);
      router.refresh();
    });
  return (
    <div className="space-y-2 pt-1">
      <textarea className={`${campo} bg-white`} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo de la revocación." />
      {error && <Aviso tono="urgente" titulo="No se revocó">{error}</Aviso>}
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={() => setAbierto(false)} disabled={pendiente}>Cancelar</Boton>
        <Boton variante="secundario" onClick={revocar} disabled={pendiente}>{pendiente ? "Revocando…" : "Revocar"}</Boton>
      </div>
    </div>
  );
}
