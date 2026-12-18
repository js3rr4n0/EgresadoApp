"use client";

// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): la presentación de revisión dentro de «Presentación de resultados», para
// el equipo, el asesor, la coordinación y la administración. Muestra la solicitud, la convocatoria vigente con las
// respuestas de cada participante y, si el usuario fue convocado, los botones para aceptarla o rechazarla.
// CR3: después, las evidencias del asesor, la resolución del Decano o la administración y los intentos anteriores.
// Sistema de diseño §7.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { responderConvocatoriaRevision } from "@/app/actions/presentacionRevision";
import { MIN_MOTIVO_RECHAZO, textoConvocatoria, textoEstado } from "@/lib/presentacionRevision";
import RespuestasConvocatoria from "./RespuestasConvocatoria";
import { EvidenciasEnviadas, HistorialIntentos, ResolucionRevision } from "./DetalleRevision";
import { FormularioEvidencias, ResolverRevision, SolicitarNuevaRevision } from "./AccionesRevision";
import type { RespuestaVista, VistaRevision } from "@/lib/presentacionRevisionServidor";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";

/** Día en El Salvador (UTC-6) de un instante ISO. */
const diaSV = (iso: string) => new Date(Date.parse(iso) - 6 * 3600 * 1000).toISOString().slice(0, 10);

const TONO_ESTADO: Partial<Record<string, Tono>> = { confirmada: "hecho", realizada: "espera", aprobada: "hecho", rechazada: "atencion" };

export default function ConvocatoriaRevision({ vista, esEquipo, propuestaId, hoy }: { vista: VistaRevision; esEquipo: boolean; propuestaId: number; hoy: string }) {
  const { intento, miRespuesta } = vista;
  if (!intento) return null;
  const vigente = intento.convocatorias.find((c) => c.vigente) ?? null;

  if (intento.estado === "solicitada") {
    return (
      <div className="space-y-1">
        <p className="text-sm text-gray-800">
          {esEquipo ? "Se está solicitando la programación de su presentación de revisión." : "Solicitada al Decano; todavía sin fecha."}
        </p>
        {vista.decano
          ? <p className="text-xs text-gray-600">La programa {vista.decano}, Decano de la facultad.{intento.intento > 1 ? ` Intento ${intento.intento}.` : ""}</p>
          : <Aviso tono="atencion" titulo="La facultad no tiene un Decano activo">El superadministrador debe crear o activar al Decano para que la programe.</Aviso>}
        <HistorialIntentos intentos={vista.historial} />
      </div>
    );
  }
  if (!vigente) return null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-gray-800">{textoConvocatoria(vigente)}.</p>
        <Etiqueta tono={TONO_ESTADO[intento.estado] ?? (vigente.resumen.rechazadas > 0 ? "atencion" : "espera")}>
          {textoEstado(intento.estado, vigente.resumen)}
        </Etiqueta>
      </div>
      {vigente.observaciones && <p className="text-xs text-gray-700">Observaciones del Decano: {vigente.observaciones}</p>}
      {intento.confirmadaManual && intento.notaConfirmacion && (
        <p className="text-xs text-gray-700">El Decano la confirmó sin todas las respuestas: {intento.notaConfirmacion}</p>
      )}
      {miRespuesta && intento.estado === "programada" && <MiRespuesta convocatoriaId={vigente.id} respuesta={miRespuesta} />}
      <details className="text-xs">
        <summary className="cursor-pointer font-bold text-gray-700">
          Participantes ({vigente.resumen.aceptadas} de {vigente.resumen.total} aceptaron)
        </summary>
        <div className="mt-2"><RespuestasConvocatoria respuestas={vigente.respuestas} /></div>
      </details>
      {intento.estado === "confirmada" && (vista.esAsesor
        ? <FormularioEvidencias propuestaId={propuestaId} sugerida={vigente.fecha} minimo={diaSV(intento.solicitadaEn)} hoy={hoy} />
        : <p className="text-xs text-gray-600">Después de la presentación, el asesor envía las evidencias para que el Decano o la administración la apruebe.</p>)}
      <EvidenciasEnviadas intento={intento} />
      {intento.estado === "realizada" && (vista.puedeResolver
        ? <ResolverRevision propuestaId={propuestaId} />
        : <p className="text-xs text-gray-600">Pendiente de que el Decano o la administración la apruebe o la rechace.</p>)}
      <ResolucionRevision intento={intento} />
      {intento.estado === "rechazada" && (vista.esAsesor
        ? <SolicitarNuevaRevision propuestaId={propuestaId} />
        : <p className="text-xs text-gray-600">El asesor solicitará una nueva fecha de revisión.</p>)}
      {(intento.convocatorias.length > 1 || vista.anteriores > 0) && (
        <p className="text-[11px] text-gray-600">
          {intento.convocatorias.length > 1 && `Convocatoria ${vigente.version}: las anteriores se reprogramaron. `}
          {vista.anteriores > 0 && `Intento ${intento.intento} de la presentación de revisión.`}
        </p>
      )}
      <HistorialIntentos intentos={vista.historial} />
    </div>
  );
}

function MiRespuesta({ convocatoriaId, respuesta }: { convocatoriaId: number; respuesta: RespuestaVista }) {
  const router = useRouter();
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  const responder = (aceptar: boolean) => {
    setError(null);
    iniciar(async () => {
      const r = await responderConvocatoriaRevision(convocatoriaId, aceptar, motivo);
      if (!r.success) setError(r.error);
      else {
        setRechazando(false);
        router.refresh();
      }
    });
  };

  const titulo =
    respuesta.respuesta === "pendiente" ? "Confirme si asistirá a la presentación de revisión"
      : respuesta.respuesta === "aceptada" ? "Usted aceptó la convocatoria"
      : "Usted rechazó la convocatoria; el Decano la reprogramará";
  const tono: Tono = respuesta.respuesta === "pendiente" ? "accion" : respuesta.respuesta === "aceptada" ? "hecho" : "espera";

  return (
    <div className="space-y-2">
      <Aviso
        tono={tono}
        titulo={titulo}
        accion={
          !rechazando && (
            <span className="flex flex-wrap gap-2">
              {respuesta.respuesta !== "aceptada" && (
                <button type="button" disabled={pendiente} onClick={() => responder(true)} className={clasesBoton("principal")}>{pendiente ? "Guardando…" : "Asistiré"}</button>
              )}
              {respuesta.respuesta !== "rechazada" && (
                <button type="button" disabled={pendiente} onClick={() => setRechazando(true)} className={clasesBoton("secundario")}>No puedo asistir</button>
              )}
            </span>
          )
        }
      >
        {respuesta.respuesta !== "pendiente" && "Puede cambiar su respuesta mientras la convocatoria no esté confirmada."}
      </Aviso>
      {rechazando && (
        <form
          className="space-y-2 rounded-lg border border-border bg-gray-50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            responder(false);
          }}
        >
          <label className="block text-xs font-bold text-gray-700">
            ¿Por qué no puede asistir? El Decano lo verá para elegir otra fecha.
            <textarea
              required
              minLength={MIN_MOTIVO_RECHAZO}
              rows={2}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900"
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={pendiente} className={clasesBoton("principal")}>{pendiente ? "Guardando…" : "Enviar"}</button>
            <button type="button" onClick={() => setRechazando(false)} className={clasesBoton("secundario")}>Cancelar</button>
          </div>
        </form>
      )}
      {error && <Aviso tono="urgente" titulo={error} />}
    </div>
  );
}
