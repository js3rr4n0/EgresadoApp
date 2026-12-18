"use client";

// Agregar y Editar usuario (specs/SUPERADMIN_AJUSTES.md, U3 y U4): primero los datos personales, luego el rol y, según
// el rol, sus campos (usuariosRol.ts). Reemplaza a UserForm y EditUserForm. Sistema de diseño (SISTEMA_DISENO.md §7).
//   - Asesor: una o varias facultades; al marcar una, todas sus carreras quedan marcadas y se pueden desmarcar.
//   - Sin «Historial de cohortes» ni «Carrera principal» del asesor (respuestas 2 y 3 de §4).

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { crearUsuario, updateUsuario } from "@/app/actions/usuarios";
import { NOMBRE_ROL, ROLES } from "@/lib/rolesNombres";
import { seOfreceEn } from "@/lib/carrerasSedes";
import { AYUDA_ROL, CAMPOS_ROL, facultadesDelAsesor } from "@/lib/usuariosRol";
import { clasesBoton } from "@/components/ui/Boton";

interface Carrera {
  id: number;
  nombre: string;
  facultadId?: number;
  sedes?: number[];
}
interface Facultad {
  id: number;
  nombre: string;
}
interface Periodo {
  id: number;
  nombre: string;
  activo: boolean;
}
export interface UsuarioEditable {
  id: number;
  nombreCompleto: string;
  correo: string;
  rol: string;
  carnet: string | null;
  cohorte: string | null;
  carrerasAsignadas?: unknown;
  carreraId: number | null;
  facultadId?: number | null;
  activo: boolean;
}

const claseCampo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-identidad focus:ring-1 focus:ring-identidad";
const claseEtiqueta = "mb-1 block text-xs font-semibold text-gray-700";
const claseTarjeta = "overflow-hidden rounded-xl border border-border bg-white shadow-sm";

export default function FormularioUsuario({
  usuario,
  carreras,
  periodos,
  facultades,
  rolesPermitidos,
}: {
  /** Sin usuario: crear. */
  usuario?: UsuarioEditable;
  carreras: Carrera[];
  periodos: Periodo[];
  facultades: Facultad[];
  /** Administrador de facultad: solo coordinador y asesor (C3). */
  rolesPermitidos?: string[];
}) {
  const router = useRouter();
  const editar = !!usuario;
  const roles = rolesPermitidos ?? [...ROLES];
  const [rol, setRol] = useState(usuario?.rol ?? (roles.includes("egresado") ? "egresado" : roles[0]));
  const campos = CAMPOS_ROL[rol] ?? "ninguno";
  const unaFacultad = facultades.length === 1 ? String(facultades[0].id) : "";
  const [facultadId, setFacultadId] = useState<string>(usuario?.facultadId ? String(usuario.facultadId) : unaFacultad);
  const [carreraId, setCarreraId] = useState<string>(usuario?.carreraId ? String(usuario.carreraId) : "");

  // Asesor: carreras marcadas y facultades marcadas (la primera es la principal)
  const asignadasIniciales = useMemo(() => {
    if (!usuario || usuario.rol !== "asesor") return [];
    const lista = Array.isArray(usuario.carrerasAsignadas) ? (usuario.carrerasAsignadas as number[]) : [];
    // La antigua «carrera principal» se suma a sus carreras para no perderla
    return [...new Set([...lista, ...(usuario.carreraId ? [usuario.carreraId] : [])])];
  }, [usuario]);
  const [carrerasAsesor, setCarrerasAsesor] = useState<number[]>(asignadasIniciales);
  const [facultadesAsesor, setFacultadesAsesor] = useState<number[]>(() => {
    if (usuario?.rol === "asesor") return facultadesDelAsesor(usuario.facultadId ?? null, asignadasIniciales, carreras).filter((f) => facultades.some((x) => x.id === f));
    return facultades.length === 1 ? [facultades[0].id] : [];
  });
  const carrerasDe = (f: number) => carreras.filter((c) => seOfreceEn(c, f));

  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const marcarFacultad = (f: number, marcada: boolean) => {
    if (marcada) {
      setFacultadesAsesor((prev) => [...prev, f]);
      setCarrerasAsesor((prev) => [...new Set([...prev, ...carrerasDe(f).map((c) => c.id)])]);
    } else {
      const quedan = facultadesAsesor.filter((x) => x !== f);
      setFacultadesAsesor(quedan);
      // Se quitan las carreras de esa facultad que no se ofrecen en otra de las que quedan
      setCarrerasAsesor((prev) => prev.filter((id) => {
        const c = carreras.find((x) => x.id === id);
        return !c || !seOfreceEn(c, f) || quedan.some((q) => seOfreceEn(c, q));
      }));
    }
  };
  const marcarCarrera = (id: number, marcada: boolean) =>
    setCarrerasAsesor((prev) => (marcada ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
  const todasDe = (f: number, marcar: boolean) => {
    const ids = carrerasDe(f).map((c) => c.id);
    setCarrerasAsesor((prev) => (marcar ? [...new Set([...prev, ...ids])] : prev.filter((x) => !ids.includes(x))));
  };

  // Egresado: la carrera se filtra por la facultad o sede
  const carrerasEgresado = carreras.filter((c) => seOfreceEn(c, facultadId));

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    if (campos === "asesor") {
      // Principal: la que ya tenía si sigue marcada; si no, la primera marcada
      const principal = usuario?.facultadId && facultadesAsesor.includes(usuario.facultadId) ? usuario.facultadId : facultades.find((f) => facultadesAsesor.includes(f.id))?.id;
      fd.set("facultadId", principal ? String(principal) : "");
      fd.set("carrerasAsignadas", JSON.stringify(carrerasAsesor));
    }
    setPendiente(true);
    const res = editar ? await updateUsuario(usuario.id, fd) : await crearUsuario(fd);
    if (res.success) {
      router.push("/admin/usuarios");
      router.refresh();
      return;
    }
    setError(res.error ?? "No se pudo guardar.");
    setPendiente(false);
  };

  return (
    <form onSubmit={enviar} className="space-y-5">
      {error && (
        <p role="alert" className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo px-4 py-2.5 text-sm text-estado-urgente">
          {error}
        </p>
      )}

      {/* 1. Datos personales */}
      <section aria-labelledby="datos-personales" className={claseTarjeta}>
        <header className="border-b border-border px-5 py-3">
          <h2 id="datos-personales" className="text-sm font-bold text-gray-900">1. Datos personales</h2>
        </header>
        <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-2">
          <div>
            <label htmlFor="u-nombre" className={claseEtiqueta}>Nombre completo</label>
            <input id="u-nombre" name="nombreCompleto" type="text" required defaultValue={usuario?.nombreCompleto} placeholder="Ej.: Juan Pérez" className={claseCampo} />
          </div>
          <div>
            <label htmlFor="u-correo" className={claseEtiqueta}>Correo institucional</label>
            <input id="u-correo" name="correo" type="email" required defaultValue={usuario?.correo} placeholder="usuario@catolica.edu.sv" className={claseCampo} />
          </div>
          <div>
            <label htmlFor="u-password" className={claseEtiqueta}>{editar ? "Nueva contraseña temporal (opcional)" : "Contraseña temporal"}</label>
            <input id="u-password" name="password" type="password" required={!editar} minLength={8} autoComplete="new-password" className={claseCampo} />
            <p className="mt-1 text-xs text-gray-600">
              {editar ? "Déjala vacía para no cambiarla. " : ""}Al menos 8 caracteres. Compártela con el usuario por un medio seguro.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Rol */}
      <section aria-labelledby="rol-titulo" className={claseTarjeta}>
        <header className="border-b border-border px-5 py-3">
          <h2 id="rol-titulo" className="text-sm font-bold text-gray-900">2. Rol</h2>
        </header>
        <fieldset className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
          <legend className="sr-only">Rol del usuario</legend>
          {roles.map((r) => {
            const activo = rol === r;
            return (
              <label key={r} className={`flex cursor-pointer gap-2.5 rounded-lg border px-3 py-2.5 ${activo ? "border-identidad ring-1 ring-identidad" : "border-border hover:bg-gray-50"}`}>
                <input type="radio" name="rol" value={r} checked={activo} onChange={() => setRol(r)} className="mt-0.5 accent-identidad" />
                <span>
                  <span className={`block text-sm font-bold ${activo ? "text-identidad" : "text-gray-900"}`}>{NOMBRE_ROL[r]}</span>
                  <span className="block text-xs text-gray-600">{AYUDA_ROL[r]}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      </section>

      {/* 3. Según el rol */}
      <section aria-labelledby="segun-rol" className={claseTarjeta}>
        <header className="border-b border-border px-5 py-3">
          <h2 id="segun-rol" className="text-sm font-bold text-gray-900">3. Datos de {NOMBRE_ROL[rol] ?? "su rol"}</h2>
        </header>
        <div className="space-y-4 px-5 py-4">
          {campos === "ninguno" && <p className="text-sm text-gray-600">Este rol no necesita más datos.</p>}

          {campos === "facultad" && (
            <div className="max-w-md">
              <label htmlFor="u-facultad" className={claseEtiqueta}>Facultad</label>
              <select id="u-facultad" name="facultadId" required value={facultadId} onChange={(e) => setFacultadId(e.target.value)} className={claseCampo}>
                <option value="">Seleccione...</option>
                {facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </select>
              <p className="mt-1 text-xs text-gray-600">
                {rol === "coordinador"
                  ? "Coordina todas las carreras de su facultad. Si en una cohorte solo coordina algunas, se define en «Configuración de cohortes»."
                  : rol === "decano"
                    ? "Cada facultad tiene un solo Decano activo. Recibe las solicitudes de autorización de esa facultad."
                    : "Su cohorte y cómo se organiza la facultad se definen en «Configuración de cohortes»."}
              </p>
            </div>
          )}

          {campos === "egresado" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="u-facultad-eg" className={claseEtiqueta}>Facultad o sede donde estudia</label>
                <select
                  id="u-facultad-eg"
                  name="facultadId"
                  required
                  value={facultadId}
                  onChange={(e) => {
                    setFacultadId(e.target.value);
                    const c = carreras.find((x) => x.id === Number(carreraId));
                    if (c && !seOfreceEn(c, e.target.value)) setCarreraId("");
                  }}
                  className={claseCampo}
                >
                  <option value="">Seleccione...</option>
                  {facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="u-carrera" className={claseEtiqueta}>Carrera</label>
                <select id="u-carrera" name="carreraId" required disabled={!facultadId} value={carreraId} onChange={(e) => setCarreraId(e.target.value)} className={`${claseCampo} disabled:bg-gray-50 disabled:text-gray-400`}>
                  <option value="">{facultadId ? "Seleccione..." : "Primero elige la facultad"}</option>
                  {carrerasEgresado.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="u-carnet" className={claseEtiqueta}>Carnet</label>
                <input id="u-carnet" name="carnet" type="text" required defaultValue={usuario?.carnet ?? ""} placeholder="Ej.: 2021AB101" className={claseCampo} />
              </div>
              <div>
                <label htmlFor="u-cohorte" className={claseEtiqueta}>Cohorte</label>
                <select id="u-cohorte" name="cohorte" required defaultValue={usuario?.cohorte ?? ""} className={claseCampo}>
                  <option value="">Seleccione...</option>
                  {periodos.map((p) => <option key={p.id} value={p.nombre}>{p.nombre}{p.activo ? " (activa)" : ""}</option>)}
                </select>
              </div>
            </div>
          )}

          {campos === "asesor" && (
            <div className="space-y-4">
              <fieldset>
                <legend className={claseEtiqueta}>Facultades donde asesora</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                  {facultades.map((f) => (
                    <label key={f.id} className="flex items-center gap-1.5 text-sm text-gray-800">
                      <input type="checkbox" checked={facultadesAsesor.includes(f.id)} onChange={(e) => marcarFacultad(f.id, e.target.checked)} className="rounded border-gray-300 accent-identidad" />
                      {f.nombre}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-600">Al marcar una facultad, todas sus carreras quedan marcadas. Desmarca las que no atiende.</p>
              </fieldset>

              {facultades
                .filter((f) => facultadesAsesor.includes(f.id))
                .map((f) => {
                  const lista = carrerasDe(f.id);
                  const marcadas = lista.filter((c) => carrerasAsesor.includes(c.id)).length;
                  return (
                    <fieldset key={f.id} className="rounded-lg border border-border">
                      <legend className="sr-only">Carreras de {f.nombre}</legend>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-gray-50 px-3 py-2">
                        <p className="text-xs font-bold text-gray-900">
                          {f.nombre} <span className="font-normal text-gray-600">· {marcadas} de {lista.length} carreras</span>
                        </p>
                        <span className="flex gap-3">
                          <button type="button" onClick={() => todasDe(f.id, true)} className={clasesBoton("enlace")}>Marcar todas</button>
                          <button type="button" onClick={() => todasDe(f.id, false)} className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:underline">Quitar todas</button>
                        </span>
                      </div>
                      <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-3 py-2.5 sm:grid-cols-2">
                        {lista.length === 0 && <p className="text-xs text-gray-600">Esta facultad no tiene carreras activas.</p>}
                        {lista.map((c) => (
                          <label key={c.id} className="flex items-center gap-1.5 text-xs text-gray-800">
                            <input type="checkbox" checked={carrerasAsesor.includes(c.id)} onChange={(e) => marcarCarrera(c.id, e.target.checked)} className="rounded border-gray-300 accent-identidad" />
                            <span className="truncate">{c.nombre}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}
              {facultadesAsesor.length === 0 && <p className="text-sm text-gray-600">Marca al menos una facultad.</p>}
            </div>
          )}
        </div>
      </section>

      {/* Guardar */}
      <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-white px-5 py-3 shadow-sm sm:flex-row sm:items-center">
        <label className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          <input type="checkbox" name="activo" defaultChecked={usuario?.activo ?? true} className="h-4 w-4 rounded border-gray-300 accent-identidad" />
          Usuario activo (puede iniciar sesión)
        </label>
        <div className="flex gap-2">
          <Link href="/admin/usuarios" className={clasesBoton("secundario")}>Cancelar</Link>
          <button type="submit" disabled={pendiente} className={`${clasesBoton("principal")} disabled:opacity-50`}>
            {pendiente ? "Guardando..." : editar ? "Guardar cambios" : "Guardar usuario"}
          </button>
        </div>
      </div>
    </form>
  );
}
