"use client";

// CF3 (specs/CIERRE_PROCESO.md): tarjeta «Presentación de resultados» de proyecto e investigación. La misma para las tres
// partes: el coordinador fija la presentación de revisión; el asesor sube el dictamen de finalización y programa la
// presentación pública; el equipo ve las dos fechas y lo que sigue. Sistema de diseño §7.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { programarPresentacionPublica, quitarDictamenFinalizacion, subirDictamenFinalizacion } from "@/app/actions/presentaciones";
import { MAX_LUGAR, MAX_PUBLICO_OBJETIVO, textoCita, type CitaPresentacion, type PasoPresentaciones, type Presentaciones } from "@/lib/presentaciones";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";
import type { VistaRevision } from "@/lib/presentacionRevisionServidor";
import ConvocatoriaRevision from "./ConvocatoriaRevision";

type Modo = "coordinador" | "asesor" | "egresado";

export interface DatosPresentaciones {
  propuestaId: number;
  paso: PasoPresentaciones;
  presentaciones: Presentaciones;
  hayTextoAprobacion: boolean;
  /** Fecha de hoy en El Salvador (YYYY-MM-DD), para el mínimo de los campos de fecha. */
  hoy: string;
  /** CF4: el equipo ya envió el registro de la presentación pública (la agenda ya no cambia). */
  registroEnviado?: boolean;
  /** CR2: la presentación de revisión con el Decano. */
  revision?: VistaRevision;
}

const ETIQUETA_PASO: Record<Exclude<PasoPresentaciones, "sin_aprobar">, Record<Modo, { texto: string; tono: Tono }>> = {
  revision: {
    coordinador: { texto: "Espera al Decano", tono: "espera" },
    asesor: { texto: "Espera al Decano", tono: "espera" },
    egresado: { texto: "Espera al Decano", tono: "espera" },
  },
  asesor: {
    coordinador: { texto: "Espera al asesor", tono: "espera" },
    asesor: { texto: "Suba el dictamen y programe la pública", tono: "accion" },
    egresado: { texto: "Espera al asesor", tono: "espera" },
  },
  publica_programada: {
    coordinador: { texto: "Presentación pública programada", tono: "hecho" },
    asesor: { texto: "Presentación pública programada", tono: "hecho" },
    egresado: { texto: "Presentación pública programada", tono: "accion" },
  },
};

export default function PresentacionesCierre({ datos, modo }: { datos: DatosPresentaciones; modo: Modo }) {
  if (datos.paso === "sin_aprobar") return null;
  const { presentaciones: p } = datos;
  const intento = datos.revision?.intento ?? null;
  // CR2: con la convocatoria enviada, a quien no ha respondido le toca confirmar su asistencia.
  const enConvocatoria = datos.paso === "revision" && intento?.estado === "programada";
  const conRechazo = !!intento?.convocatorias.find((c) => c.vigente)?.resumen.rechazadas;
  // CR3: después de la presentación, evidencias, resolución y nuevo intento.
  const enRevision = datos.paso === "revision" ? intento?.estado : null;
  const esAsesor = !!datos.revision?.esAsesor;
  const etiqueta: { texto: string; tono: Tono } =
    enRevision === "confirmada" ? (esAsesor ? { texto: "Envíe las evidencias de la revisión", tono: "accion" } : { texto: "Espera las evidencias del asesor", tono: "espera" })
      : enRevision === "realizada" ? (datos.revision?.puedeResolver ? { texto: "Apruebe o rechace la revisión", tono: "accion" } : { texto: "Espera la aprobación de la revisión", tono: "espera" })
      : enRevision === "rechazada" ? (esAsesor ? { texto: "Solicite una nueva fecha de revisión", tono: "accion" } : { texto: "Revisión rechazada", tono: "atencion" })
      : enConvocatoria && conRechazo ? { texto: "Espera una nueva fecha del Decano", tono: "espera" }
      : enConvocatoria && datos.revision?.miRespuesta?.respuesta === "pendiente" ? { texto: "Confirme su asistencia", tono: "accion" }
      : enConvocatoria ? { texto: "Esperando respuestas a la convocatoria", tono: "espera" }
      : ETIQUETA_PASO[datos.paso][modo];
  const publicaEditable = modo === "asesor" && !!p.revision && !!p.dictamen && !datos.registroEnviado;

  return (
    <section aria-labelledby="presentacion-resultados" className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="presentacion-resultados" className="text-base font-bold text-gray-900">Presentación de resultados</h2>
        <Etiqueta tono={etiqueta.tono}>{etiqueta.texto}</Etiqueta>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        El informe final está aprobado. Sigue la presentación de revisión, el dictamen de finalización y la presentación pública.
        Hasta la autorización, el documento final lleva marca de agua.
      </p>

      <ol className="mt-4 space-y-4">
        <Paso numero={1} titulo="Presentación de revisión" quien="El Decano la programa y la aprueba" hecho={!!p.revision}>
          {intento && datos.revision
            ? <ConvocatoriaRevision vista={datos.revision} esEquipo={modo === "egresado"} propuestaId={datos.propuestaId} hoy={datos.hoy} />
            : p.revision ? <p className="text-sm text-gray-800">{textoCita(p.revision)}.</p> : <p className="text-xs text-gray-600">Todavía sin fecha.</p>}
        </Paso>

        <Paso numero={2} titulo="Dictamen aprobado de finalización" quien="El asesor lo sube firmado" hecho={!!p.dictamen}>
          {p.dictamen ? (
            <p className="text-sm text-gray-800">
              <a href={`/api/informe-final/${datos.propuestaId}/dictamen`} target="_blank" rel="noreferrer" className={clasesBoton("enlace")}>{p.dictamen.nombre}</a>
            </p>
          ) : <p className="text-xs text-gray-600">{p.revision ? "Todavía no se sube." : "Se sube después de aprobar la presentación de revisión."}</p>}
          {modo === "asesor" && p.revision && (
            !datos.registroEnviado && <Dictamen propuestaId={datos.propuestaId} hay={!!p.dictamen} puedeQuitar={!p.publica} hayTextoAprobacion={datos.hayTextoAprobacion} />
          )}
        </Paso>

        <Paso numero={3} titulo="Presentación pública" quien="El asesor la programa" hecho={!!p.publica}>
          {p.publica ? <p className="text-sm text-gray-800">{textoCita(p.publica)}.</p> : <p className="text-xs text-gray-600">Todavía sin fecha.</p>}
          {p.publica?.publico && <p className="text-xs text-gray-700">Público objetivo: {p.publica.publico}</p>}
          {publicaEditable && (
            <FormularioCita
              propuestaId={datos.propuestaId}
              inicial={p.publica}
              minimo={p.revision!.fecha > datos.hoy ? p.revision!.fecha : datos.hoy}
              boton={p.publica ? "Cambiar la presentación pública" : "Programar la presentación pública"}
              principal={!p.publica}
              guardar={programarPresentacionPublica}
              aviso="Se avisa al equipo y a la coordinación."
              conPublico
            />
          )}
        </Paso>
      </ol>

    </section>
  );
}

function Paso({ numero, titulo, quien, hecho, children }: { numero: number; titulo: string; quien: string; hecho: boolean; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${hecho ? "bg-gray-800 text-white" : "border border-gray-400 text-gray-600"}`}>
        {hecho ? "✓" : numero}
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <h3 className="text-sm font-bold text-gray-900">{titulo}</h3>
          <span className="text-xs text-gray-500">{quien}</span>
        </div>
        {children}
      </div>
    </li>
  );
}

function useAccion() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  function ejecutar(accion: () => Promise<{ success: boolean; error?: string }>, alTerminar?: () => void) {
    setError(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) setError(r.error ?? "No se pudo guardar.");
      else {
        alTerminar?.();
        router.refresh();
      }
    });
  }
  return { error, pendiente, ejecutar };
}

function FormularioCita({ propuestaId, inicial, minimo, boton, principal, guardar, aviso, conPublico = false }: {
  propuestaId: number;
  inicial?: CitaPresentacion;
  minimo: string;
  boton: string;
  principal: boolean;
  guardar: (id: number, d: { fecha: string; hora: string; lugar: string; publico?: string }) => Promise<{ success: boolean; error?: string }>;
  aviso: string;
  /** CR4 (RF-06): pide el público objetivo (presentación pública). */
  conPublico?: boolean;
}) {
  const [abierto, setAbierto] = useState(!inicial);
  const [fecha, setFecha] = useState(inicial?.fecha ?? "");
  const [hora, setHora] = useState(inicial?.hora ?? "");
  const [lugar, setLugar] = useState(inicial?.lugar ?? "");
  const [publico, setPublico] = useState(inicial?.publico ?? "");
  const { error, pendiente, ejecutar } = useAccion();

  if (!abierto) {
    return <button type="button" className={clasesBoton("secundario")} onClick={() => setAbierto(true)}>{boton}</button>;
  }
  const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm text-gray-900";
  return (
    <form
      className="space-y-2 rounded-lg border border-border bg-gray-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        ejecutar(() => guardar(propuestaId, conPublico ? { fecha, hora, lugar, publico } : { fecha, hora, lugar }), () => setAbierto(false));
      }}
    >
      <div className="grid gap-2 sm:grid-cols-[10rem_8rem_1fr]">
        <label className="text-xs font-bold text-gray-700">Fecha
          <input type="date" required min={minimo} value={fecha} onChange={(e) => setFecha(e.target.value)} className={campo} />
        </label>
        <label className="text-xs font-bold text-gray-700">Hora
          <input type="time" required value={hora} onChange={(e) => setHora(e.target.value)} className={campo} />
        </label>
        <label className="text-xs font-bold text-gray-700">Lugar
          <input type="text" required maxLength={MAX_LUGAR} value={lugar} onChange={(e) => setLugar(e.target.value)} placeholder="Por ejemplo: Auditorio 2, edificio A" className={campo} />
        </label>
      </div>
      {conPublico && (
        <label className="block text-xs font-bold text-gray-700">Público objetivo
          <input type="text" required maxLength={MAX_PUBLICO_OBJETIVO} value={publico} onChange={(e) => setPublico(e.target.value)} placeholder="Por ejemplo: docentes y estudiantes de la carrera, personal de la institución beneficiada" className={campo} />
        </label>
      )}
      {error && <Aviso tono="urgente" titulo={error} />}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pendiente} className={clasesBoton(principal ? "principal" : "secundario")}>{pendiente ? "Guardando…" : boton}</button>
        {inicial && <button type="button" className={clasesBoton("secundario")} onClick={() => setAbierto(false)}>Cancelar</button>}
        <span className="text-[11px] text-gray-600">{aviso}</span>
      </div>
    </form>
  );
}

function Dictamen({ propuestaId, hay, puedeQuitar, hayTextoAprobacion }: { propuestaId: number; hay: boolean; puedeQuitar: boolean; hayTextoAprobacion: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const { error, pendiente, ejecutar } = useAccion();
  return (
    <div className="space-y-2">
      {!hay && (
        <p className="text-xs text-gray-600">
          Suba el dictamen firmado (PDF, PNG o JPG, hasta 5 MB).{hayTextoAprobacion ? " La base en Word trae el texto con que aprobó el informe final." : ""}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <a href={`/api/informe-final/${propuestaId}/dictamen-base`} className={clasesBoton("secundario")}>Descargar base en Word</a>
        <button type="button" disabled={pendiente} onClick={() => ref.current?.click()} className={clasesBoton(hay ? "secundario" : "principal")}>
          {pendiente ? "Subiendo…" : hay ? "Reemplazar dictamen" : "Subir dictamen firmado"}
        </button>
        {hay && puedeQuitar && (
          <button type="button" disabled={pendiente} onClick={() => ejecutar(() => quitarDictamenFinalizacion(propuestaId))} className={clasesBoton("secundario")}>Quitar</button>
        )}
        <input
          ref={ref}
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          className="hidden"
          onChange={(e) => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (!archivo) return;
            const fd = new FormData();
            fd.append("archivo", archivo);
            ejecutar(() => subirDictamenFinalizacion(propuestaId, fd));
          }}
        />
      </div>
      {error && <Aviso tono="urgente" titulo={error} />}
    </div>
  );
}
