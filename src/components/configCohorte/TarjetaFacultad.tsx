"use client";

// Configuración de una facultad en una cohorte (entrega C1): administración, modo de coordinación, coordinadores con
// sus carreras y asesores que participan.
// CH3 (specs/COHORTES_AJUSTES.md): solo se eligen personas de la facultad (asesores con sus facultades de U4), con
// buscador al escribir; los asesores atienden todas las carreras; un solo cupo por asesor en la cohorte; franja de
// identidad y sistema de diseño (specs/SISTEMA_DISENO.md §7).

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { guardarConfiguracionFacultad } from "@/app/actions/configCohorte";
import type { FacultadConfig, UsuarioConfig } from "@/lib/configCohorteServidor";
import {
  AYUDA_COORDINACION,
  NOMBRE_ADMINISTRACION,
  NOMBRE_COORDINACION,
  CUPO_MAXIMO,
  CUPO_MINIMO,
  CUPO_POR_DEFECTO,
  configVacia,
  cupoDe,
  describirCambios,
  validarConfig,
  type ConfigFacultad,
  type Coordinacion,
  type Nombres,
  type Participante,
} from "@/lib/configCohorte";
import { CLASES_TONO } from "@/lib/tonos";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import Boton from "@/components/ui/Boton";
import SelectorBuscable from "@/components/ui/SelectorBuscable";
import DialogoJustificacion from "./DialogoJustificacion";

/** Puede participar en esta facultad: su facultad (coordinador, administrador) o una de sus facultades (asesor, U4). */
const deLaFacultad = (u: UsuarioConfig, facultadId: number) => u.facultadIds.includes(facultadId);

function Opcion({ activo, titulo, ayuda, onClick, deshabilitado }: { activo: boolean; titulo: string; ayuda: string; onClick: () => void; deshabilitado?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      aria-pressed={activo}
      className={`text-left rounded-xl border p-3 transition-colors disabled:opacity-50 ${activo ? "border-identidad bg-identidad-suave ring-1 ring-identidad" : "border-border bg-white hover:border-gray-400"}`}
    >
      <span className="flex items-center gap-2">
        <span className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${activo ? "border-identidad bg-identidad shadow-[inset_0_0_0_2px_white]" : "border-gray-300"}`} />
        <span className="text-sm font-bold text-gray-800">{titulo}</span>
      </span>
      <span className="block text-xs text-muted mt-1 pl-[22px]">{ayuda}</span>
    </button>
  );
}

function Interruptor({ activo, onChange, etiqueta }: { activo: boolean; onChange: () => void; etiqueta: string }) {
  return (
    <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} onClick={onChange} className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${activo ? CLASES_TONO.hecho.solido : "bg-gray-300"}`}>
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${activo ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

const Titulo = ({ children }: { children: React.ReactNode }) => <p className="text-[11px] font-bold uppercase tracking-wider text-gray-700">{children}</p>;

/** Lista editable de coordinadores o asesores de la facultad. */
function ListaParticipantes({
  titulo,
  ayuda,
  nombreRol,
  lista,
  disponibles,
  facultadId,
  carreras,
  conCarreras,
  conCupo = false,
  cuposDistintos = [],
  onChange,
}: {
  titulo: string;
  ayuda: string;
  /** «coordinador» o «asesor», para los textos. */
  nombreRol: string;
  lista: Participante[];
  disponibles: UsuarioConfig[];
  facultadId: number;
  carreras: { id: number; nombre: string }[];
  /** Solo coordinadores por carrera: marcar las carreras que atiende cada uno. */
  conCarreras: boolean;
  /** D5: cupo máximo de procesos por asesor. */
  conCupo?: boolean;
  cuposDistintos?: number[];
  onChange: (l: Participante[]) => void;
}) {
  const usuario = (id: number) => disponibles.find((u) => u.id === id);
  // Respuesta 3A: solo los de esta facultad
  const elegibles = disponibles.filter((u) => deLaFacultad(u, facultadId) && !lista.some((p) => p.usuarioId === u.id));
  const actualizar = (i: number, cambio: Partial<Participante>) => onChange(lista.map((p, j) => (j === i ? { ...p, ...cambio } : p)));
  const agregar = (id: number) => {
    const u = usuario(id);
    // Coordinador por carrera: se sugieren sus carreras que se ofrecen en esta facultad
    const sugeridas = conCarreras && u ? u.carreraIds.filter((c) => carreras.some((x) => x.id === c)) : [];
    onChange([...lista, { usuarioId: id, carreras: sugeridas, activo: true }]);
  };
  const activosLibres = elegibles.filter((u) => u.activo);

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-800">{titulo}</p>
          <p className="text-xs text-muted">{ayuda}</p>
        </div>
        <span className="text-xs text-muted shrink-0">{lista.filter((p) => p.activo).length} habilitados</span>
      </div>

      {lista.length > 0 && (
        <ul className="divide-y divide-border border border-border rounded-xl">
          {lista.map((p, i) => {
            const u = usuario(p.usuarioId);
            return (
              <li key={p.usuarioId} className={`px-3 py-2.5 ${p.activo ? "bg-white" : "bg-gray-50"}`}>
                <div className="flex items-center gap-3">
                  <Interruptor activo={p.activo} etiqueta={`Habilitar a ${u?.nombre ?? ""}`} onChange={() => actualizar(i, { activo: !p.activo })} />
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${p.activo ? "text-gray-800" : "text-gray-400 line-through"}`}>{u?.nombre ?? `Usuario ${p.usuarioId}`}</p>
                    <p className="text-[11px] text-muted truncate">
                      {u?.correo}
                      {u && !deLaFacultad(u, facultadId) && " · de otra facultad (se conserva; si lo quitas no se puede volver a agregar)"}
                      {u && !u.activo && " · cuenta inactiva"}
                    </p>
                  </div>
                  {conCupo && (
                    <label className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-gray-600" title={`Máximo de procesos en curso más solicitudes pendientes, en toda la cohorte. Por defecto, ${CUPO_POR_DEFECTO}.`}>
                      Cupo
                      <input
                        type="number"
                        min={CUPO_MINIMO}
                        max={CUPO_MAXIMO}
                        value={cupoDe(p)}
                        onChange={(e) => {
                          const n = Math.round(Number(e.target.value));
                          if (Number.isFinite(n)) actualizar(i, { cupo: Math.min(CUPO_MAXIMO, Math.max(CUPO_MINIMO, n)) });
                        }}
                        aria-label={`Cupo de ${u?.nombre ?? "el asesor"}`}
                        className="h-8 w-16 rounded-lg border border-border px-2 text-sm text-gray-800 focus:border-identidad focus:outline-none"
                      />
                    </label>
                  )}
                  <Boton variante="enlace" onClick={() => onChange(lista.filter((_, j) => j !== i))} aria-label={`Quitar a ${u?.nombre ?? "este usuario"}`}>Quitar</Boton>
                </div>
                {conCupo && cuposDistintos.includes(p.usuarioId) && (
                  <p className={`mt-1 ml-12 text-[11px] font-semibold ${CLASES_TONO.atencion.texto}`}>
                    Tenía cupos distintos en sus facultades; se muestra el mayor. Al guardar queda uno solo para toda la cohorte.
                  </p>
                )}
                {conCarreras && (
                  <div className="flex flex-wrap gap-1.5 mt-2 ml-12">
                    {carreras.map((c) => {
                      const sel = p.carreras.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={sel}
                          onClick={() => actualizar(i, { carreras: sel ? p.carreras.filter((x) => x !== c.id) : [...p.carreras, c.id] })}
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors ${sel ? "bg-identidad text-white border-identidad" : "border-border text-gray-600 hover:border-identidad"}`}
                        >
                          {c.nombre}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex gap-2">
        <SelectorBuscable
          etiqueta={`Agregar ${nombreRol}`}
          placeholder={`Agregar ${nombreRol}: escribe un nombre o correo...`}
          opciones={elegibles.map((u) => ({ id: u.id, nombre: u.nombre + (u.activo ? "" : " (inactivo)"), detalle: u.correo }))}
          vacio={`Ningún ${nombreRol} de esta facultad coincide.`}
          onElegir={agregar}
        />
        {activosLibres.length > 1 && (
          <Boton onClick={() => onChange([...lista, ...activosLibres.map((u) => ({ usuarioId: u.id, carreras: [], activo: true }))])} title={`Agrega los ${activosLibres.length} usuarios activos de esta facultad`}>
            Agregar todos ({activosLibres.length})
          </Boton>
        )}
      </div>
    </div>
  );
}

export default function TarjetaFacultad({
  periodoId,
  facultad,
  admins,
  coordinadores,
  asesores,
  nombres,
  iniciada,
  cuposDistintos,
}: {
  periodoId: number;
  facultad: FacultadConfig;
  admins: UsuarioConfig[];
  coordinadores: UsuarioConfig[];
  asesores: UsuarioConfig[];
  nombres: Record<"usuarios" | "carreras", Record<number, string>>;
  iniciada: boolean;
  /** Respuesta 4A: asesores con cupos distintos en la cohorte. */
  cuposDistintos: number[];
}) {
  const inicial = facultad.config ?? configVacia();
  const [c, setC] = useState<ConfigFacultad>(inicial);
  const [abierta, setAbierta] = useState(!facultad.config);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const router = useRouter();

  const n: Nombres = useMemo(
    () => ({ usuario: (id) => nombres.usuarios[id] ?? `Usuario ${id}`, carrera: (id) => nombres.carreras[id] ?? `Carrera ${id}` }),
    [nombres],
  );
  const carrerasIds = facultad.carreras.map((x) => x.id);
  const { errores, avisos } = validarConfig(c, carrerasIds, n);
  const cambios = describirCambios(facultad.config, c, n);
  const distintosAqui = c.asesores.filter((p) => cuposDistintos.includes(p.usuarioId));
  const sucio = !facultad.config || cambios.length > 0 || distintosAqui.length > 0;
  const set = (cambio: Partial<ConfigFacultad>) => { setC((x) => ({ ...x, ...cambio })); setAviso(null); };

  const guardar = async (justificacion: string | null) => {
    setGuardando(true);
    setError(null);
    const res = await guardarConfiguracionFacultad(periodoId, facultad.id, c, justificacion);
    setGuardando(false);
    if (!res.success) {
      if (res.pideJustificacion) setPidiendo(true);
      setError(res.error);
      return;
    }
    setPidiendo(false);
    setAviso(res.sinCambios ? "No había cambios que guardar." : "Configuración guardada.");
    router.refresh();
  };

  const resumen = facultad.config
    ? [
        NOMBRE_ADMINISTRACION[facultad.config.administracion] + (facultad.config.adminFacultadId ? `: ${n.usuario(facultad.config.adminFacultadId)}` : ""),
        NOMBRE_COORDINACION[facultad.config.coordinacion],
        `${facultad.config.coordinadores.filter((p) => p.activo).length} coordinadores`,
        `${facultad.config.asesores.filter((p) => p.activo).length} asesores`,
      ].join(" · ")
    : "Todavía no se ha configurado en esta cohorte";

  // Respuesta 3A: el administrador de facultad, de esta facultad
  const adminsEsta = admins.filter((u) => deLaFacultad(u, facultad.id));

  return (
    <section className="bg-white rounded-xl border border-border border-t-[3px] border-t-identidad shadow-sm">
      <button type="button" onClick={() => setAbierta(!abierta)} aria-expanded={abierta} className="w-full rounded-t-xl px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-gray-50">
        <div className="min-w-0">
          <h2 className="font-bold text-card-dark">{facultad.nombre}</h2>
          <p className="text-xs mt-0.5 text-muted">{resumen}</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {!facultad.config && <Etiqueta tono="atencion">Sin configurar</Etiqueta>}
          {facultad.config && sucio && <Etiqueta tono="atencion">Cambios sin guardar</Etiqueta>}
          <span className="text-xs text-muted">{facultad.carreras.length} carreras</span>
          <svg className={`w-4 h-4 text-gray-400 transition-transform ${abierta ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
        </div>
      </button>

      {abierta && (
        <div className="border-t border-border p-5 space-y-6">
          {/* 1. Administración */}
          <div className="space-y-3">
            <Titulo>1. Administración de la facultad</Titulo>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Opcion activo={c.administracion === "central"} titulo="Administración central" ayuda="El superadministrador administra la facultad en esta cohorte." onClick={() => set({ administracion: "central", adminFacultadId: null, adminCoordina: false })} />
              <Opcion activo={c.administracion === "facultad"} titulo="Administrador de facultad" ayuda="Un usuario de la facultad administra sus propuestas y asignaciones." onClick={() => set({ administracion: "facultad" })} />
            </div>
            {c.administracion === "facultad" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                <SelectorBuscable
                  etiqueta="Administrador de facultad"
                  placeholder="Elige el administrador: escribe un nombre o correo..."
                  seleccionado={c.adminFacultadId ? n.usuario(c.adminFacultadId) : null}
                  opciones={adminsEsta.filter((u) => u.id !== c.adminFacultadId).map((u) => ({ id: u.id, nombre: u.nombre, detalle: u.correo }))}
                  vacio="Ningún administrador de esta facultad coincide."
                  onElegir={(id) => set({ adminFacultadId: id })}
                />
                {adminsEsta.length === 0 && <p className={`text-xs ${CLASES_TONO.atencion.texto}`}>Esta facultad no tiene usuarios con rol de administrador de facultad. Créalos en Usuarios.</p>}
              </div>
            )}
          </div>

          {/* 2. Coordinación */}
          <div className="space-y-3">
            <Titulo>2. Coordinación</Titulo>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(["sin_coordinador", "general", "por_carrera"] as Coordinacion[]).map((m) => (
                <Opcion key={m} activo={c.coordinacion === m} titulo={NOMBRE_COORDINACION[m]} ayuda={AYUDA_COORDINACION[m]} onClick={() => set({ coordinacion: m, adminCoordina: m === "sin_coordinador" ? false : c.adminCoordina })} />
              ))}
            </div>
            {c.administracion === "facultad" && c.coordinacion !== "sin_coordinador" && (
              <label className="flex items-start gap-3 rounded-xl border border-border p-3 cursor-pointer hover:border-gray-400">
                <input type="checkbox" checked={c.adminCoordina} onChange={(e) => set({ adminCoordina: e.target.checked })} className="mt-0.5 accent-identidad" />
                <span>
                  <span className="block text-sm font-bold text-gray-800">El administrador de facultad también es coordinador</span>
                  <span className="block text-xs text-muted">
                    {c.coordinacion === "general" ? "Puede ser el único coordinador de la facultad." : "Coordina las carreras que no tengan otro coordinador."}
                  </span>
                </span>
              </label>
            )}
            {c.coordinacion !== "sin_coordinador" && (
              <ListaParticipantes
                titulo="Coordinadores"
                nombreRol="coordinador"
                ayuda={c.coordinacion === "por_carrera" ? "Marca las carreras que atiende cada uno. Una carrera puede tener un solo coordinador." : "Atienden todas las carreras de la facultad."}
                lista={c.coordinadores}
                disponibles={coordinadores}
                facultadId={facultad.id}
                carreras={facultad.carreras}
                conCarreras={c.coordinacion === "por_carrera"}
                onChange={(l) => set({ coordinadores: l })}
              />
            )}
          </div>

          {/* 3. Asesores */}
          <div className="space-y-3">
            <Titulo>3. Asesores que participan</Titulo>
            <ListaParticipantes
              titulo="Asesores"
              nombreRol="asesor"
              ayuda={`Solo estos asesores podrán recibir propuestas de esta facultad en la cohorte; atienden todas sus carreras. El cupo es el máximo de procesos en curso más solicitudes pendientes, uno solo en toda la cohorte: al guardarlo se copia a sus otras facultades (por defecto, ${CUPO_POR_DEFECTO}).`}
              lista={c.asesores}
              disponibles={asesores}
              facultadId={facultad.id}
              carreras={facultad.carreras}
              conCarreras={false}
              conCupo
              cuposDistintos={cuposDistintos}
              onChange={(l) => set({ asesores: l.map((p) => ({ ...p, carreras: [] })) })}
            />
          </div>

          {(errores.length > 0 || avisos.length > 0 || (error && !pidiendo)) && (
            <div className="space-y-2">
              {error && !pidiendo && <Aviso tono="urgente" titulo="No se guardó">{error}</Aviso>}
              {errores.map((e, i) => <Aviso key={`e${i}`} tono="urgente" titulo={e} />)}
              {avisos.map((a, i) => <Aviso key={`a${i}`} tono="atencion" titulo={a} />)}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-border">
            <p className="text-xs text-muted">
              {aviso ?? (iniciada ? "La cohorte ya inició: al guardar se pedirá una justificación." : "La cohorte aún no inicia: los cambios se guardan sin justificación.")}
            </p>
            <div className="flex gap-2">
              {facultad.config && sucio && (
                <Boton onClick={() => { setC(inicial); setError(null); }} disabled={guardando}>Descartar</Boton>
              )}
              <Boton variante="principal" disabled={guardando || errores.length > 0 || !sucio} onClick={() => (iniciada ? setPidiendo(true) : guardar(null))}>
                {guardando ? "Guardando..." : "Guardar facultad"}
              </Boton>
            </div>
          </div>
        </div>
      )}

      {pidiendo && (
        <DialogoJustificacion
          titulo={facultad.nombre}
          cambios={cambios.length ? cambios : distintosAqui.map((p) => `Cupo de ${n.usuario(p.usuarioId)}: ${cupoDe(p)} procesos en todas sus facultades.`)}
          guardando={guardando}
          error={error}
          onConfirmar={(j) => guardar(j)}
          onCancelar={() => { setPidiendo(false); setError(null); }}
        />
      )}
    </section>
  );
}
