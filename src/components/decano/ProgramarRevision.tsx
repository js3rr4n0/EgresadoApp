"use client";

// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): formulario del Decano para programar o reprogramar la presentación de
// revisión (RF-02: fecha, hora de inicio, lugar o modalidad, participantes y observaciones) y para confirmarla sin
// todas las respuestas. Sistema de diseño §7.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmarRevisionSinTodas, programarPresentacionRevision } from "@/app/actions/presentacionRevision";
import { MAX_OBSERVACIONES, MIN_NOTA_CONFIRMACION, NOMBRE_PAPEL, type Modalidad } from "@/lib/presentacionRevision";
import { MAX_LUGAR } from "@/lib/presentaciones";
import type { Participante } from "@/lib/presentacionRevisionServidor";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

interface Vigente {
  fecha: string;
  hora: string;
  modalidad: Modalidad;
  lugar: string;
  observaciones: string;
  convocados: number[];
}

export default function ProgramarRevision({ propuestaId, hoy, participantes, vigente, puedeConfirmar, hayRechazos }: {
  propuestaId: number;
  hoy: string;
  participantes: Participante[];
  vigente: Vigente | null;
  puedeConfirmar: boolean;
  hayRechazos: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(!vigente || hayRechazos);
  const [fecha, setFecha] = useState(vigente?.fecha ?? "");
  const [hora, setHora] = useState(vigente?.hora ?? "");
  const [modalidad, setModalidad] = useState<Modalidad>(vigente?.modalidad ?? "presencial");
  const [lugar, setLugar] = useState(vigente?.lugar ?? "");
  const [observaciones, setObservaciones] = useState(vigente?.observaciones ?? "");
  const [marcados, setMarcados] = useState<number[]>(
    participantes.filter((p) => p.obligatorio || (vigente ? vigente.convocados.includes(p.usuarioId) : p.sugerido)).map((p) => p.usuarioId),
  );
  const [confirmando, setConfirmando] = useState(false);
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const ejecutar = (accion: () => Promise<{ success: boolean; error?: string }>) => {
    setError(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) setError(r.error ?? "No se pudo guardar.");
      else {
        setAbierto(false);
        setConfirmando(false);
        router.refresh();
      }
    });
  };
  const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

  return (
    <div className="space-y-3">
      {!abierto && !confirmando && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={clasesBoton(vigente ? "secundario" : "principal")} onClick={() => setAbierto(true)}>
            {vigente ? "Reprogramar" : "Programar la presentación"}
          </button>
          {puedeConfirmar && (
            <button type="button" className={clasesBoton("secundario")} onClick={() => setConfirmando(true)}>Confirmar sin todas las respuestas</button>
          )}
        </div>
      )}

      {abierto && (
        <form
          className="space-y-3 rounded-lg border border-border bg-gray-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => programarPresentacionRevision(propuestaId, { fecha, hora, modalidad, lugar, observaciones }, marcados));
          }}
        >
          <h3 className="text-sm font-bold text-gray-900">{vigente ? "Nueva convocatoria" : "Programar la presentación de revisión"}</h3>
          {vigente && <p className="text-xs text-gray-600">La convocatoria actual queda en el historial y todos vuelven a responder.</p>}
          <div className="grid gap-3 sm:grid-cols-[10rem_8rem_10rem_1fr]">
            <label className="text-xs font-bold text-gray-700">Fecha
              <input type="date" required min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={campo} />
            </label>
            <label className="text-xs font-bold text-gray-700">Hora de inicio
              <input type="time" required value={hora} onChange={(e) => setHora(e.target.value)} className={campo} />
            </label>
            <label className="text-xs font-bold text-gray-700">Modalidad
              <select value={modalidad} onChange={(e) => setModalidad(e.target.value as Modalidad)} className={campo}>
                <option value="presencial">Presencial</option>
                <option value="virtual">Virtual</option>
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">{modalidad === "virtual" ? "Enlace o plataforma" : "Lugar"}
              <input type="text" required maxLength={MAX_LUGAR} value={lugar} onChange={(e) => setLugar(e.target.value)}
                placeholder={modalidad === "virtual" ? "Por ejemplo: enlace de Teams" : "Por ejemplo: Sala de reuniones del decanato"} className={campo} />
            </label>
          </div>

          <fieldset>
            <legend className="text-xs font-bold text-gray-700">Participantes convocados</legend>
            <ul className="mt-1 grid gap-1 sm:grid-cols-2">
              {participantes.map((p) => (
                <li key={p.usuarioId}>
                  <label className="flex items-start gap-2 text-sm text-gray-800">
                    <input
                      type="checkbox"
                      className="mt-1"
                      disabled={p.obligatorio}
                      checked={marcados.includes(p.usuarioId)}
                      onChange={(e) => setMarcados((m) => (e.target.checked ? [...m, p.usuarioId] : m.filter((x) => x !== p.usuarioId)))}
                    />
                    {/* Nombre y papel juntos: con nombres largos, el papel ya no queda flotando a la derecha */}
                    <span>{p.nombre} <span className="text-xs text-gray-500">· {NOMBRE_PAPEL[p.papel]}{p.obligatorio ? "" : " (opcional)"}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <label className="block text-xs font-bold text-gray-700">Observaciones (opcional)
            <textarea rows={2} maxLength={MAX_OBSERVACIONES} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={campo} />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={pendiente} className={clasesBoton("principal")}>{pendiente ? "Enviando…" : "Enviar convocatoria"}</button>
            {vigente && <button type="button" className={clasesBoton("secundario")} onClick={() => setAbierto(false)}>Cancelar</button>}
            <span className="text-[11px] text-gray-600">Cada participante recibe un aviso y confirma si asistirá. Usted queda aceptado.</span>
          </div>
        </form>
      )}

      {confirmando && (
        <form
          className="space-y-2 rounded-lg border border-border bg-gray-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => confirmarRevisionSinTodas(propuestaId, nota));
          }}
        >
          <label className="block text-xs font-bold text-gray-700">
            ¿Por qué confirma sin todas las respuestas? Queda anotado en el proceso.
            <textarea required minLength={MIN_NOTA_CONFIRMACION} rows={2} value={nota} onChange={(e) => setNota(e.target.value)} className={campo} />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={pendiente} className={clasesBoton("principal")}>{pendiente ? "Confirmando…" : "Confirmar la presentación"}</button>
            <button type="button" className={clasesBoton("secundario")} onClick={() => setConfirmando(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {error && <Aviso tono="urgente" titulo={error} />}
    </div>
  );
}
