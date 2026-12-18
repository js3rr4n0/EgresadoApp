"use client";

// CR3 (specs/CIERRE_DECANO_ASISTENCIA.md): lo que se hace después de la presentación de revisión. El asesor envía las
// evidencias o, si la rechazaron, solicita una nueva fecha; el Decano o la administración la aprueba o la rechaza.
// Sistema de diseño §7.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enviarEvidenciasRevision, resolverRevision, solicitarNuevaRevision } from "@/app/actions/presentacionRevision";
import { EVIDENCIAS_MAX, MAX_OBSERVACIONES, MIN_JUSTIFICACION, TAMANO_MAXIMO_EVIDENCIA, TAMANO_MAXIMO_TOTAL_EVIDENCIAS, TIPOS_EVIDENCIA } from "@/lib/presentacionRevision";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

function useAccion() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  function ejecutar(accion: () => Promise<{ success: true } | { success: false; error: string }>, alTerminar?: () => void) {
    setError(null);
    iniciar(async () => {
      const r = await accion();
      if (!r.success) setError(r.error);
      else {
        alTerminar?.();
        router.refresh();
      }
    });
  }
  return { error, setError, pendiente, ejecutar };
}

const campo = "mt-1 block w-full rounded-lg border border-border px-2 py-1.5 text-sm font-normal text-gray-900";

/** Asesor: sube las imágenes, la fecha de realización y observaciones, y las envía a autorizar. */
export function FormularioEvidencias({ propuestaId, sugerida, minimo, hoy }: { propuestaId: number; sugerida: string; minimo: string; hoy: string }) {
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(sugerida <= hoy ? sugerida : hoy);
  const [observaciones, setObservaciones] = useState("");
  const [archivos, setArchivos] = useState<File[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  const { error, setError, pendiente, ejecutar } = useAccion();

  if (!abierto) {
    return (
      <Aviso
        tono="accion"
        titulo="Envíe las evidencias de la presentación de revisión"
        accion={<button type="button" className={clasesBoton("principal")} onClick={() => setAbierto(true)}>Registrar evidencias</button>}
      >
        Después de la presentación, suba fotos o capturas, la fecha en que se realizó y sus observaciones. El Decano o la administración la aprueba o la rechaza.
      </Aviso>
    );
  }

  const agregar = (lista: File[]) => {
    setError(null);
    const malos = lista.find((a) => !TIPOS_EVIDENCIA.includes(a.type) || a.size > TAMANO_MAXIMO_EVIDENCIA);
    if (malos) return setError(`«${malos.name}» debe ser PNG o JPG de hasta 5 MB.`);
    const juntos = [...archivos, ...lista];
    if (juntos.length > EVIDENCIAS_MAX) return setError(`Se admiten hasta ${EVIDENCIAS_MAX} imágenes.`);
    if (juntos.reduce((s, a) => s + a.size, 0) > TAMANO_MAXIMO_TOTAL_EVIDENCIAS) return setError("Las imágenes juntas pasan de 14 MB: use fotos más livianas.");
    setArchivos(juntos);
  };

  return (
    <form
      className="space-y-3 rounded-lg border border-border bg-gray-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append("realizadaEl", fecha);
        fd.append("observaciones", observaciones);
        for (const a of archivos) fd.append("imagenes", a);
        ejecutar(() => enviarEvidenciasRevision(propuestaId, fd), () => setAbierto(false));
      }}
    >
      <p className="text-sm font-bold text-gray-900">Evidencias de la presentación de revisión</p>
      <label className="block w-44 text-xs font-bold text-gray-700">Fecha de realización
        <input type="date" required min={minimo} max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={campo} />
      </label>
      <div className="space-y-1.5">
        <p className="text-xs font-bold text-gray-700">Fotos o capturas <span className="font-normal text-gray-600">(de 1 a {EVIDENCIAS_MAX}, PNG o JPG, hasta 5 MB cada una)</span></p>
        {archivos.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {archivos.map((a, i) => (
              <li key={`${a.name}-${i}`} className="flex items-center gap-1 rounded border border-border bg-white px-2 py-1 text-xs text-gray-800">
                {a.name}
                <button type="button" className="text-gray-500 hover:text-gray-900" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}>×</button>
              </li>
            ))}
          </ul>
        )}
        {archivos.length < EVIDENCIAS_MAX && (
          <button type="button" className={clasesBoton("secundario")} onClick={() => ref.current?.click()}>Agregar imágenes</button>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/png,image/jpeg"
          multiple
          className="hidden"
          onChange={(e) => {
            const lista = [...(e.target.files ?? [])];
            e.target.value = "";
            agregar(lista);
          }}
        />
      </div>
      <label className="block text-xs font-bold text-gray-700">Observaciones (opcional)
        <textarea rows={3} maxLength={MAX_OBSERVACIONES} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} className={campo} />
      </label>
      {error && <Aviso tono="urgente" titulo={error} />}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pendiente || archivos.length === 0} className={clasesBoton("principal")}>{pendiente ? "Enviando…" : "Enviar para autorizar"}</button>
        <button type="button" className={clasesBoton("secundario")} onClick={() => setAbierto(false)}>Cancelar</button>
        <span className="text-[11px] text-gray-600">Se avisa al Decano y a la administración. Después no se pueden cambiar.</span>
      </div>
    </form>
  );
}

/** Decano o administración: aprueba (comentario opcional) o rechaza con justificación. */
export function ResolverRevision({ propuestaId }: { propuestaId: number }) {
  const [modo, setModo] = useState<null | "aprobar" | "rechazar">(null);
  const [texto, setTexto] = useState("");
  const { error, pendiente, ejecutar } = useAccion();

  if (!modo) {
    return (
      <Aviso
        tono="accion"
        titulo="Revise las evidencias y resuelva la presentación de revisión"
        accion={
          <span className="flex flex-wrap gap-2">
            <button type="button" className={clasesBoton("principal")} onClick={() => setModo("aprobar")}>Aprobar</button>
            <button type="button" className={clasesBoton("secundario")} onClick={() => setModo("rechazar")}>Rechazar</button>
          </span>
        }
      >
        Si la aprueba, el asesor podrá subir el dictamen de finalización. Si la rechaza, el asesor solicitará una nueva fecha.
      </Aviso>
    );
  }
  const rechazar = modo === "rechazar";
  return (
    <form
      className="space-y-2 rounded-lg border border-border bg-gray-50 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        ejecutar(() => resolverRevision(propuestaId, !rechazar, texto), () => setModo(null));
      }}
    >
      <label className="block text-xs font-bold text-gray-700">
        {rechazar ? `¿Por qué la rechaza? El asesor y el equipo lo verán (al menos ${MIN_JUSTIFICACION} caracteres).` : "Comentario (opcional)"}
        <textarea required={rechazar} minLength={rechazar ? MIN_JUSTIFICACION : undefined} maxLength={2000} rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} className={campo} />
      </label>
      {error && <Aviso tono="urgente" titulo={error} />}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendiente} className={clasesBoton("principal")}>
          {pendiente ? "Guardando…" : rechazar ? "Rechazar la revisión" : "Aprobar la revisión"}
        </button>
        <button type="button" className={clasesBoton("secundario")} onClick={() => setModo(null)}>Cancelar</button>
      </div>
    </form>
  );
}

/** Asesor: con la revisión rechazada, solicita una nueva fecha (se abre el intento siguiente). */
export function SolicitarNuevaRevision({ propuestaId }: { propuestaId: number }) {
  const { error, pendiente, ejecutar } = useAccion();
  return (
    <div className="space-y-2">
      <Aviso
        tono="accion"
        titulo="La revisión fue rechazada: solicite una nueva fecha"
        accion={
          <button type="button" disabled={pendiente} className={clasesBoton("principal")} onClick={() => ejecutar(() => solicitarNuevaRevision(propuestaId))}>
            {pendiente ? "Solicitando…" : "Solicitar nueva fecha de revisión"}
          </button>
        }
      >
        La solicitud llega al Decano, que programará una nueva convocatoria. No hay límite de intentos.
      </Aviso>
      {error && <Aviso tono="urgente" titulo={error} />}
    </div>
  );
}
