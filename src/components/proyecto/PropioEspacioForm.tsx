"use client";

// Paso de un elemento propio del catálogo en la propuesta o el protocolo (catálogo editable, entrega C3). Por trabajo lo
// redacta el líder; por integrante, cada uno su parte y ve las de los demás. El asesor lo ve sin editar.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { guardarRespuestaPropia } from "@/app/actions/respuestasEspacios";
import type { Espacio } from "@/lib/fichas/tipos";
import { bloquesRespuesta, conValores, guardarRespuesta, leerRespuestaPropia, problemasValores, valoresDe, type Valores } from "@/lib/fichas/respuestasPropias";
import CamposPropios from "./CamposPropios";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import PieRedaccion, { BOTON_PASO } from "@/components/redaccion/PieRedaccion";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
// EL4 (specs/REDACTAR_FECHAS_ELEMENTOS.md): marco y pie comunes, colores del sistema de diseño (solo el paso de la
// propuesta; el capítulo del protocolo, más abajo, no cambia).

interface Props {
  propuestaId: number;
  espacio: Espacio;
  initialData?: string | null;
  /** Usuario que ve el paso y los integrantes del trabajo (líder incluido), para las respuestas por integrante. */
  miId: number;
  integrantes: { id: number; nombre: string }[];
  esLider: boolean;
  isLocked: boolean;
  pasoSiguiente: number;
  pasoAnterior: number | null;
  hrefPaso?: (n: number) => string;
}

export default function PropioEspacioForm({ propuestaId, espacio, initialData, miId, integrantes, esLider, isLocked, pasoSiguiente, pasoAnterior, hrefPaso }: Props) {
  const router = useRouter();
  const ir = hrefPaso ?? ((n: number) => `?id=${propuestaId}&step=${n}`);
  const def = espacio.propio?.definicion;
  const respuesta = useMemo(() => leerRespuestaPropia(initialData), [initialData]);
  const porIntegrante = def?.alcance === "integrante";
  const soyIntegrante = integrantes.some((i) => i.id === miId);
  const puedeEditar = !isLocked && (porIntegrante ? soyIntegrante : esLider);
  const [valores, setValores] = useState<Valores>(() => (def ? valoresDe(respuesta, def, porIntegrante ? miId : null) : {}));
  const [pending, setPending] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string; pendientes?: string[] } | null>(null);

  if (!def) return <TarjetaPaso titulo={espacio.titulo}><Aviso tono="urgente" titulo="A este paso le falta la copia del elemento en la ficha. Avisa a la coordinación." /></TarjetaPaso>;
  const pendientes = problemasValores(def, valores);
  const otros = porIntegrante ? bloquesRespuesta(def, initialData, integrantes).filter((b) => b.persona !== integrantes.find((i) => i.id === miId)?.nombre) : [];

  const guardar = async (avanzar: boolean) => {
    setPending(true);
    setMensaje(null);
    const r = await guardarRespuestaPropia(propuestaId, espacio.id, valores);
    setPending(false);
    if (!r.success) return setMensaje({ tipo: "error", texto: r.error });
    if (avanzar && pendientes.length === 0) {
      router.push(ir(pasoSiguiente));
      router.refresh();
      return;
    }
    setMensaje(avanzar && pendientes.length ? { tipo: "error", texto: "Se guardó, pero faltan datos para continuar:", pendientes } : { tipo: "ok", texto: `${espacio.titulo} guardado.` });
    router.refresh();
  };

  return (
    <TarjetaPaso
      titulo={espacio.titulo}
      descripcion={espacio.descripcion || def.descripcion}
      etiqueta={porIntegrante ? <Etiqueta tono="espera">Cada integrante responde por separado</Etiqueta> : !esLider && soyIntegrante ? <Etiqueta tono="espera">Lo redacta el líder</Etiqueta> : undefined}
    >
      {espacio.ayuda && <p className="mb-6 text-sm text-slate-700">{espacio.ayuda}</p>}
      {porIntegrante && soyIntegrante && <p className="mb-6 text-xs text-muted">Aquí llenas tu parte.</p>}

      {(soyIntegrante || !porIntegrante) && (
        <CamposPropios def={def} valores={valores} onChange={setValores} disabled={!puedeEditar} prefijo={`esp-${espacio.id}`} />
      )}

      {porIntegrante && (
        <div className="mt-6 space-y-3">
          {otros.length > 0 && <h3 className="text-xs font-bold text-muted uppercase tracking-wide">{soyIntegrante ? "Lo que respondieron los demás integrantes" : "Respuestas de los integrantes"}</h3>}
          {otros.map((b) => (
            <div key={b.persona} className="border border-border rounded-lg p-3 bg-slate-50">
              <div className="text-sm font-bold text-card-dark mb-1">{b.persona}</div>
              <dl className="space-y-1 text-sm">{b.campos.map((c) => <div key={c.etiqueta}><dt className="font-bold text-slate-600 inline">{c.etiqueta}: </dt><dd className="inline whitespace-pre-line">{c.texto}</dd></div>)}</dl>
            </div>
          ))}
          {integrantes.filter((i) => i.id !== miId && !otros.some((b) => b.persona === i.nombre)).map((i) => (
            <p key={i.id} className="text-xs text-muted">{i.nombre}: todavía no responde.</p>
          ))}
        </div>
      )}

      {puedeEditar && pendientes.length > 0 && (
        <div className="mt-6">
          <Aviso tono="atencion" titulo="Para continuar falta">
            <ul className="list-disc pl-5">{pendientes.map((p) => <li key={p}>{p}</li>)}</ul>
          </Aviso>
        </div>
      )}

      {mensaje && (
        <div role="status" className="mt-6">
          <Aviso tono={mensaje.tipo === "ok" ? "hecho" : "urgente"} titulo={mensaje.texto}>
            {mensaje.pendientes && <ul className="list-disc pl-5">{mensaje.pendientes.map((p) => <li key={p}>{p}</li>)}</ul>}
          </Aviso>
        </div>
      )}

      <PieRedaccion propuestaId={propuestaId} pasoAnterior={pasoAnterior} hrefPaso={ir}>
        {puedeEditar ? (
          <>
            <button type="button" disabled={pending} onClick={() => guardar(false)} className={BOTON_PASO.secundario}>
              Guardar borrador
            </button>
            <button type="button" disabled={pending} onClick={() => guardar(true)} className={BOTON_PASO.principal}>
              {pending ? "Guardando..." : "Guardar y continuar"}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => router.push(ir(pasoSiguiente))} className={BOTON_PASO.secundario}>Siguiente paso</button>
        )}
      </PieRedaccion>
    </TarjetaPaso>
  );
}

/**
 * Elemento propio como capítulo del informe final (C3): el capítulo se guarda entero (con versiones), así que este
 * editor devuelve el JSON completo. Por integrante, cada uno edita su parte y ve las de los demás.
 */
export function CapituloPropio({ espacio, contenido, onChange, disabled, miId, integrantes }: {
  espacio: Espacio;
  contenido: string;
  onChange: (valor: string) => void;
  disabled: boolean;
  miId: number;
  integrantes: { id: number; nombre: string }[];
}) {
  const def = espacio.propio?.definicion;
  if (!def) return <p className="text-sm text-red-700">A este capítulo le falta la copia del elemento en la ficha.</p>;
  const r = leerRespuestaPropia(contenido);
  const cambiar = (usuarioId: number | null, v: Valores) => onChange(guardarRespuesta(conValores(r, def, usuarioId, v)));
  if (def.alcance !== "integrante") {
    return <CamposPropios def={def} valores={valoresDe(r, def)} onChange={(v) => cambiar(null, v)} disabled={disabled} prefijo={`cap-${espacio.id}`} />;
  }
  const orden = [...integrantes].sort((a, b) => (a.id === miId ? -1 : b.id === miId ? 1 : 0));
  return (
    <div className="space-y-5">
      {orden.map((i) => (
        <section key={i.id} className="border border-border rounded-lg p-4">
          <h3 className="text-sm font-bold text-card-dark mb-3">{i.nombre}{i.id === miId ? " (tu parte)" : ""}</h3>
          <CamposPropios def={def} valores={valoresDe(r, def, i.id)} onChange={(v) => cambiar(i.id, v)} disabled={disabled || i.id !== miId} prefijo={`cap-${espacio.id}-${i.id}`} />
        </section>
      ))}
    </div>
  );
}
