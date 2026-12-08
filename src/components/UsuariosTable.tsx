"use client";

// Tabla de Usuarios (specs/SUPERADMIN_AJUSTES.md, U2): sistema de diseño (SISTEMA_DISENO.md §7), filtros de facultad y
// carrera sincronizados, 25 por página, copiar el correo, sin eliminar y con confirmación al habilitar o deshabilitar.
// Los datos vienen del servidor: después de un cambio se refresca la página.

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toggleUserStatus } from "@/app/actions/usuarios";
import { NOMBRE_ROL, ROLES } from "@/lib/rolesNombres";
import { seOfreceEn } from "@/lib/carrerasSedes";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import CopiarTexto from "@/components/ui/CopiarTexto";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import PaginadorCliente, { paginarLista } from "@/components/ui/PaginadorCliente";
import DialogoEstadoAsesor from "@/components/asesores/DialogoEstadoAsesor";

type Usuario = {
  id: number;
  nombreCompleto: string;
  correo: string;
  rol: string;
  carnet: string | null;
  cohorte: string | null;
  carrerasAsignadas?: unknown;
  carrerasAsignadasNombres?: string[];
  carrera: string | null;
  carreraId: number | null;
  facultad: string | null;
  facultadId: number | null;
  activo: boolean;
};

type CarreraOpcion = { id: number; nombre: string; facultadId?: number; sedes?: number[] };

/** Lo que muestra la ventana de un asesor antes de deshabilitarlo (V5). */
export type DatosAsesor = { nota: number | null; procesosActivos: number };

const POR_PAGINA = 25;
const claseSelect = "rounded-lg border border-border bg-white px-3 py-2 text-xs text-gray-800 outline-none focus:border-identidad focus:ring-1 focus:ring-identidad";
const claseTh = "px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-gray-500";

const idsAsignadas = (u: Usuario) => (Array.isArray(u.carrerasAsignadas) ? (u.carrerasAsignadas as number[]) : []);

export default function UsuariosTable({
  usuarios,
  facultades,
  carreras,
  superadmin = true,
  asesores = {},
  cohortesConfig = {},
  facultadPropia = null,
}: {
  usuarios: Usuario[];
  facultades: { id: number; nombre: string }[];
  carreras: CarreraOpcion[];
  /** Administrador de facultad (C3): solo edita coordinadores y asesores. */
  superadmin?: boolean;
  asesores?: Record<number, DatosAsesor>;
  /** Cohortes de «Configuración de cohortes» de cada coordinador o asesor (de la más reciente a la más antigua). */
  cohortesConfig?: Record<number, string[]>;
  /** Administrador de facultad: su facultad. */
  facultadPropia?: number | null;
}) {
  const router = useRouter();
  // Administrador de facultad: coordinadores y asesores cuya facultad principal es la suya (un asesor compartido
  // con otra facultad se ve, pero no se edita ni se deshabilita: respuesta 4 de §4)
  const editable = (u: Usuario) => superadmin || ((u.rol === "coordinador" || u.rol === "asesor") && u.facultadId === facultadPropia);
  const [buscar, setBuscar] = useState("");
  const [rol, setRol] = useState("");
  const [estado, setEstado] = useState("");
  const [facultad, setFacultad] = useState("");
  const [carrera, setCarrera] = useState("");
  const [cohorte, setCohorte] = useState("");
  const [pagina, setPagina] = useState(1);
  const [cambiar, setCambiar] = useState<Usuario | null>(null);

  // Al cambiar un filtro se vuelve a la página 1
  const filtro = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    set(e.target.value);
    setPagina(1);
  };

  // Las carreras que se ofrecen en la facultad elegida (también las de sus sedes)
  const carrerasDeFacultad = useMemo(() => carreras.filter((c) => seOfreceEn(c, facultad)), [carreras, facultad]);

  const cohortes = useMemo(() => {
    const s = new Set<string>();
    usuarios.forEach((u) => {
      if (u.cohorte) s.add(u.cohorte);
      (cohortesConfig[u.id] ?? []).forEach((c) => s.add(c));
    });
    return [...s].sort().reverse();
  }, [usuarios, cohortesConfig]);

  const filtrados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    const idFac = Number(facultad);
    const idCar = Number(carrera);
    return usuarios.filter(
      (u) =>
        (!q || u.nombreCompleto.toLowerCase().includes(q) || u.correo.toLowerCase().includes(q) || (u.carnet ?? "").toLowerCase().includes(q)) &&
        (!rol || u.rol === rol) &&
        (!estado || (estado === "activo" ? u.activo : !u.activo)) &&
        (!facultad || u.facultadId === idFac) &&
        (!carrera || u.carreraId === idCar || idsAsignadas(u).includes(idCar)) &&
        (!cohorte || u.cohorte === cohorte || (cohortesConfig[u.id] ?? []).includes(cohorte)),
    );
  }, [usuarios, buscar, rol, estado, facultad, carrera, cohorte, cohortesConfig]);

  const { items, actual, paginas } = paginarLista(filtrados, pagina, POR_PAGINA);
  const hayFiltros = !!(buscar || rol || estado || facultad || carrera || cohorte);
  const limpiar = () => {
    setBuscar("");
    setRol("");
    setEstado("");
    setFacultad("");
    setCarrera("");
    setCohorte("");
    setPagina(1);
  };

  const carrerasTexto = (u: Usuario) =>
    u.carrerasAsignadasNombres && u.carrerasAsignadasNombres.length > 0 ? u.carrerasAsignadasNombres.join(", ") : u.carrera ?? "";
  // Egresado: su cohorte. Coordinadores y asesores: las cohortes donde participan según «Configuración de cohortes» (U3).
  const cohortesTexto = (u: Usuario) => (u.cohorte ? u.cohorte : (cohortesConfig[u.id] ?? []).join(", "));

  const confirmarCambio = async (u: Usuario) => {
    const res = await toggleUserStatus(u.id, !u.activo);
    if (!res.success) return res.error ?? "No se pudo cambiar el estado.";
    router.refresh();
    return null;
  };

  return (
    <div className="w-full space-y-4">
      {/* Filtros */}
      <div className="space-y-2 rounded-xl border border-border bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-2 lg:flex-row">
          <input
            type="search"
            value={buscar}
            onChange={filtro(setBuscar)}
            aria-label="Buscar usuario"
            placeholder="Buscar por nombre, correo o carnet..."
            className={`${claseSelect} lg:w-72`}
          />
          <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-5">
            <select value={rol} onChange={filtro(setRol)} aria-label="Rol" className={claseSelect}>
              <option value="">Todos los roles</option>
              {(superadmin ? ROLES : ["coordinador", "asesor", "egresado"]).map((r) => (
                <option key={r} value={r}>{NOMBRE_ROL[r]}</option>
              ))}
            </select>
            <select value={estado} onChange={filtro(setEstado)} aria-label="Estado" className={claseSelect}>
              <option value="">Activos e inactivos</option>
              <option value="activo">Solo activos</option>
              <option value="inactivo">Solo inactivos</option>
            </select>
            <select
              value={facultad}
              onChange={(e) => {
                setFacultad(e.target.value);
                // La carrera elegida se conserva solo si se ofrece en la nueva facultad
                if (carrera && !carreras.some((c) => c.id === Number(carrera) && seOfreceEn(c, e.target.value))) setCarrera("");
                setPagina(1);
              }}
              aria-label="Facultad"
              className={claseSelect}
            >
              <option value="">Todas las facultades</option>
              {facultades.map((f) => (
                <option key={f.id} value={f.id}>{f.nombre}</option>
              ))}
            </select>
            <select value={carrera} onChange={filtro(setCarrera)} aria-label="Carrera" className={claseSelect}>
              <option value="">{facultad ? "Todas las carreras de la facultad" : "Todas las carreras"}</option>
              {carrerasDeFacultad.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
            <select value={cohorte} onChange={filtro(setCohorte)} aria-label="Cohorte" className={claseSelect}>
              <option value="">Todas las cohortes</option>
              {cohortes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-gray-600">
          {hayFiltros ? `${filtrados.length} de ${usuarios.length} usuarios con los filtros aplicados.` : `${usuarios.length} usuarios.`}
          {hayFiltros && (
            <button type="button" onClick={limpiar} className={`ml-2 ${clasesBoton("enlace")}`}>
              Quitar filtros
            </button>
          )}
        </p>
      </div>

      {/* Tabla */}
      <div className="w-full overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-gray-50">
              <tr>
                <th className={claseTh}>Usuario</th>
                <th className={claseTh}>Correo</th>
                <th className={claseTh}>Rol</th>
                <th className={claseTh}>Facultad y carrera</th>
                <th className={claseTh}>Cohorte</th>
                <th className={`${claseTh} text-center`}>Estado</th>
                <th className={`${claseTh} text-right`}><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-gray-600">Ningún usuario coincide con los filtros.</td>
                </tr>
              )}
              {items.map((u) => (
                <tr key={u.id} className={`align-top hover:bg-gray-50 ${u.activo ? "" : "bg-gray-50/60"}`}>
                  <td className="max-w-[180px] px-3 py-2.5">
                    <p className="truncate font-semibold text-gray-900" title={u.nombreCompleto}>{u.nombreCompleto}</p>
                    {u.carnet && <p className="font-mono text-[11px] text-gray-500">{u.carnet}</p>}
                  </td>
                  <td className="max-w-[210px] px-3 py-2.5">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-xs text-gray-700" title={u.correo}>{u.correo}</span>
                      <CopiarTexto texto={u.correo} etiqueta={`Copiar el correo de ${u.nombreCompleto}`} />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold text-gray-800">{NOMBRE_ROL[u.rol] ?? u.rol}</td>
                  <td className="max-w-[220px] px-3 py-2.5 text-xs">
                    <p className="truncate text-gray-800" title={u.facultad ?? ""}>{u.facultad ?? <span className="text-gray-400">—</span>}</p>
                    {carrerasTexto(u) && (
                      <p className="truncate text-gray-600" title={carrerasTexto(u)}>
                        {carrerasTexto(u)}
                      </p>
                    )}
                  </td>
                  <td className="max-w-[130px] px-3 py-2.5 text-xs text-gray-800">{cohortesTexto(u) || <span className="text-gray-400">—</span>}</td>
                  <td className="px-3 py-2.5 text-center">
                    <Etiqueta tono={u.activo ? "hecho" : "espera"}>{u.activo ? "Activo" : "Inactivo"}</Etiqueta>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    {editable(u) && (
                      <div className="flex flex-col items-end gap-1">
                        <Link href={`/admin/usuarios/${u.id}/editar`} className={clasesBoton("enlace")}>
                          Editar<span className="sr-only"> a {u.nombreCompleto}</span>
                        </Link>
                        <button type="button" onClick={() => setCambiar(u)} className="text-[11px] font-semibold text-gray-600 hover:text-gray-900 hover:underline">
                          {u.activo ? "Deshabilitar" : "Habilitar"}
                          <span className="sr-only"> a {u.nombreCompleto}</span>
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-3">
          <PaginadorCliente actual={actual} paginas={paginas} total={filtrados.length} porPagina={POR_PAGINA} nombre="usuarios" onCambiar={setPagina} />
        </div>
      </div>

      {/* Habilitar o deshabilitar: el asesor con su ventana de V5 (motivo, nota y procesos); los demás, confirmación */}
      {cambiar && cambiar.rol === "asesor" && (
        <DialogoEstadoAsesor
          asesor={{
            id: cambiar.id,
            nombre: cambiar.nombreCompleto,
            activo: cambiar.activo,
            nota: asesores[cambiar.id]?.nota ?? null,
            procesosActivos: asesores[cambiar.id]?.procesosActivos ?? 0,
          }}
          onCerrar={() => setCambiar(null)}
        />
      )}
      {cambiar && cambiar.rol !== "asesor" && (
        <DialogoConfirmar
          titulo={cambiar.activo ? "Deshabilitar usuario" : "Habilitar usuario"}
          subtitulo={`${cambiar.nombreCompleto} · ${NOMBRE_ROL[cambiar.rol] ?? cambiar.rol}`}
          textoConfirmar={cambiar.activo ? "Deshabilitar" : "Habilitar"}
          onConfirmar={() => confirmarCambio(cambiar)}
          onCerrar={() => setCambiar(null)}
        >
          {cambiar.activo ? (
            <p>
              No podrá iniciar sesión mientras esté deshabilitado. Sus datos y sus procesos se conservan, y puedes volver a habilitarlo
              cuando quieras.
            </p>
          ) : (
            <p>Podrá volver a iniciar sesión con su contraseña de siempre.</p>
          )}
        </DialogoConfirmar>
      )}
    </div>
  );
}
