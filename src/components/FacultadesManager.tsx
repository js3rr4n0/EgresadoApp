"use client";

// Facultad y Carreras (specs/SUPERADMIN_AJUSTES.md, U1): sistema de diseño (§7 de SISTEMA_DISENO.md), formularios que se
// abren con «Agregar», confirmación en ventana y la tabla de carreras con buscador, filtro por facultad y páginas.

import { useMemo, useState } from "react";
import { createFacultad, deleteFacultad, updateFacultad, createCarrera, deleteCarrera, updateCarrera } from "@/app/actions/facultades";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import DialogoConfirmar from "@/components/ui/DialogoConfirmar";
import PaginadorCliente, { paginarLista } from "@/components/ui/PaginadorCliente";

type Facultad = {
  id: number;
  nombre: string;
  codigo: string | null;
  activo: boolean;
};

type Carrera = {
  id: number;
  nombre: string;
  codigo: string | null;
  activo: boolean;
  facultadId: number;
  facultadNombre: string;
  /** Título que otorga (portadas). */
  titulo: string | null;
  /** Otras sedes donde también se ofrece (Ilobasco), sin duplicar la carrera. */
  sedes: number[];
};

const POR_PAGINA = 20;
const claseCampo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none focus:border-identidad focus:ring-1 focus:ring-identidad";
const claseEtiqueta = "mb-1 block text-xs font-semibold text-gray-700";
const claseTh = "px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-gray-500";

type Borrar = { tipo: "facultad" | "carrera"; id: number; nombre: string };

export default function FacultadesManager({
  initialFacultades,
  initialCarreras,
}: {
  initialFacultades: Facultad[];
  initialCarreras: Carrera[];
}) {
  const [facultades, setFacultades] = useState(initialFacultades);
  const [carreras, setCarreras] = useState(initialCarreras);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ donde: "facultad" | "carrera"; texto: string } | null>(null);
  const [nuevaFacultad, setNuevaFacultad] = useState(false);
  const [nuevaCarrera, setNuevaCarrera] = useState(false);
  const [editingFacultadId, setEditingFacultadId] = useState<number | null>(null);
  const [editingCarreraId, setEditingCarreraId] = useState<number | null>(null);
  const [borrar, setBorrar] = useState<Borrar | null>(null);
  const [buscar, setBuscar] = useState("");
  const [filtroFacultad, setFiltroFacultad] = useState("");
  const [pagina, setPagina] = useState(1);

  const nombreFacultad = (id: number) => facultades.find((f) => f.id === id)?.nombre ?? "";

  // Casillas de las otras sedes donde se ofrece la carrera (su propia facultad no se marca).
  const casillasSedes = (marcadas: number[]) => (
    <fieldset>
      <legend className={claseEtiqueta}>También se ofrece en</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-700">
        {facultades
          .filter((f) => f.activo)
          .map((f) => (
            <label key={f.id} className="flex items-center gap-1.5">
              <input type="checkbox" name="sedes" value={f.id} defaultChecked={marcadas.includes(f.id)} className="rounded border-gray-300 accent-identidad" /> {f.nombre}
            </label>
          ))}
      </div>
    </fieldset>
  );

  /** Guarda y recarga la página (las listas vienen del servidor); si falla, muestra el error en su tarjeta. */
  const guardar = async (donde: "facultad" | "carrera", accion: () => Promise<{ success: boolean; error?: string }>) => {
    setPending(true);
    setError(null);
    const res = await accion();
    if (res.success) {
      window.location.reload();
      return;
    }
    setError({ donde, texto: res.error ?? "No se pudo guardar." });
    setPending(false);
  };

  const confirmarBorrado = async (b: Borrar) => {
    const res = b.tipo === "facultad" ? await deleteFacultad(b.id) : await deleteCarrera(b.id);
    if (!res.success) return res.error ?? "No se pudo eliminar.";
    if (b.tipo === "facultad") setFacultades((prev) => prev.filter((f) => f.id !== b.id));
    else setCarreras((prev) => prev.filter((c) => c.id !== b.id));
    return null;
  };

  const filtradas = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return carreras.filter(
      (c) =>
        (!q || c.nombre.toLowerCase().includes(q) || (c.codigo ?? "").toLowerCase().includes(q) || (c.titulo ?? "").toLowerCase().includes(q)) &&
        (!filtroFacultad || c.facultadId === Number(filtroFacultad) || c.sedes.includes(Number(filtroFacultad))),
    );
  }, [carreras, buscar, filtroFacultad]);
  const { items: pagCarreras, actual, paginas } = paginarLista(filtradas, pagina, POR_PAGINA);

  const avisoError = (donde: "facultad" | "carrera") =>
    error?.donde === donde && (
      <p role="alert" className="rounded-lg border border-estado-urgente-borde bg-estado-urgente-fondo px-3 py-2 text-xs text-estado-urgente">
        {error.texto}
      </p>
    );

  const estado = (activo: boolean, femenino: boolean) => (
    <Etiqueta tono={activo ? "hecho" : "espera"}>{activo ? (femenino ? "Activa" : "Activo") : femenino ? "Inactiva" : "Inactivo"}</Etiqueta>
  );

  return (
    <div className="space-y-6">
      {/* Facultades */}
      <section aria-labelledby="titulo-facultades" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div>
            <h2 id="titulo-facultades" className="text-sm font-bold text-gray-900">Facultades</h2>
            <p className="text-xs text-gray-600">{facultades.length} registradas, incluida la sede de Ilobasco.</p>
          </div>
          {!nuevaFacultad && (
            <button type="button" onClick={() => setNuevaFacultad(true)} className={clasesBoton("principal")}>
              Agregar facultad
            </button>
          )}
        </header>
        <div className="space-y-3 px-5 py-4">
          {nuevaFacultad && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                guardar("facultad", () => createFacultad(fd));
              }}
              className="space-y-3 rounded-lg border border-border bg-gray-50 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="nueva-facultad-nombre" className={claseEtiqueta}>Nombre de la facultad</label>
                  <input id="nueva-facultad-nombre" name="nombre" type="text" required autoFocus placeholder="Ej.: Facultad de Ingeniería" className={claseCampo} />
                </div>
                <div className="sm:w-28">
                  <label htmlFor="nueva-facultad-codigo" className={claseEtiqueta}>Código</label>
                  <input id="nueva-facultad-codigo" name="codigo" type="text" placeholder="ING" className={`${claseCampo} uppercase`} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNuevaFacultad(false)} className={clasesBoton("secundario")}>Cancelar</button>
                <button type="submit" disabled={pending} className={`${clasesBoton("principal")} disabled:opacity-50`}>
                  {pending ? "Guardando..." : "Guardar facultad"}
                </button>
              </div>
            </form>
          )}
          {avisoError("facultad")}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-gray-50">
                <tr>
                  <th className={claseTh}>Código</th>
                  <th className={claseTh}>Nombre</th>
                  <th className={`${claseTh} text-center`}>Estado</th>
                  <th className={`${claseTh} text-right`}><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {facultades.map((f) =>
                  editingFacultadId === f.id ? (
                    <tr key={f.id}>
                      <td colSpan={4} className="px-3 py-3">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const fd = new FormData(e.currentTarget);
                            guardar("facultad", () => updateFacultad(f.id, fd));
                          }}
                          className="space-y-3 rounded-lg border border-border bg-gray-50 p-3"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input name="codigo" aria-label="Código" defaultValue={f.codigo || ""} className={`${claseCampo} uppercase sm:w-24`} />
                            <input name="nombre" aria-label="Nombre" required defaultValue={f.nombre} className={`${claseCampo} flex-1`} />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 text-xs text-gray-700">
                              <input type="checkbox" name="activo" defaultChecked={f.activo} className="rounded border-gray-300 accent-identidad" /> Activa
                            </label>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => setEditingFacultadId(null)} className={clasesBoton("secundario")}>Cancelar</button>
                              <button type="submit" disabled={pending} className={`${clasesBoton("principal")} disabled:opacity-50`}>Guardar</button>
                            </div>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={f.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-gray-900">{f.codigo || "—"}</td>
                      <td className="px-3 py-2.5 text-gray-800">{f.nombre}</td>
                      <td className="px-3 py-2.5 text-center">{estado(f.activo, true)}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-3">
                          <button type="button" onClick={() => setEditingFacultadId(f.id)} className={clasesBoton("enlace")}>
                            Editar<span className="sr-only"> {f.nombre}</span>
                          </button>
                          <button type="button" onClick={() => setBorrar({ tipo: "facultad", id: f.id, nombre: f.nombre })} className="text-xs font-semibold text-gray-500 hover:text-gray-900 hover:underline">
                            Eliminar<span className="sr-only"> {f.nombre}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Carreras */}
      <section aria-labelledby="titulo-carreras" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <div>
            <h2 id="titulo-carreras" className="text-sm font-bold text-gray-900">Carreras</h2>
            <p className="text-xs text-gray-600">Cada carrera es de una facultad y puede ofrecerse también en otra sede.</p>
          </div>
          {!nuevaCarrera && (
            <button type="button" onClick={() => setNuevaCarrera(true)} className={clasesBoton("principal")}>
              Agregar carrera
            </button>
          )}
        </header>
        <div className="space-y-3 px-5 py-4">
          {nuevaCarrera && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                guardar("carrera", () => createCarrera(fd));
              }}
              className="space-y-3 rounded-lg border border-border bg-gray-50 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="nueva-carrera-nombre" className={claseEtiqueta}>Nombre de la carrera</label>
                  <input id="nueva-carrera-nombre" name="nombre" type="text" required autoFocus placeholder="Ej.: Ingeniería en Sistemas Informáticos" className={claseCampo} />
                </div>
                <div className="sm:w-28">
                  <label htmlFor="nueva-carrera-codigo" className={claseEtiqueta}>Código</label>
                  <input id="nueva-carrera-codigo" name="codigo" type="text" placeholder="IINF" className={`${claseCampo} uppercase`} />
                </div>
              </div>
              <div>
                <label htmlFor="nueva-carrera-titulo" className={claseEtiqueta}>Título que otorga</label>
                <input id="nueva-carrera-titulo" name="titulo" type="text" placeholder="Ej.: Ingeniero o Ingeniera en Sistemas Informáticos" className={claseCampo} />
              </div>
              <div>
                <label htmlFor="nueva-carrera-facultad" className={claseEtiqueta}>Facultad a la que pertenece</label>
                <select id="nueva-carrera-facultad" name="facultadId" required className={claseCampo}>
                  <option value="">Seleccione...</option>
                  {facultades.map((f) => (
                    <option key={f.id} value={f.id}>{f.nombre}</option>
                  ))}
                </select>
              </div>
              {casillasSedes([])}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setNuevaCarrera(false)} className={clasesBoton("secundario")}>Cancelar</button>
                <button type="submit" disabled={pending} className={`${clasesBoton("principal")} disabled:opacity-50`}>
                  {pending ? "Guardando..." : "Guardar carrera"}
                </button>
              </div>
            </form>
          )}
          {avisoError("carrera")}

          {/* Buscador y filtro */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="search"
              value={buscar}
              onChange={(e) => {
                setBuscar(e.target.value);
                setPagina(1);
              }}
              aria-label="Buscar carrera"
              placeholder="Buscar por nombre, código o título..."
              className={`${claseCampo} sm:flex-1`}
            />
            <select
              value={filtroFacultad}
              onChange={(e) => {
                setFiltroFacultad(e.target.value);
                setPagina(1);
              }}
              aria-label="Filtrar por facultad"
              className={`${claseCampo} sm:w-64`}
            >
              <option value="">Todas las facultades</option>
              {facultades.map((f) => (
                <option key={f.id} value={f.id}>{f.nombre}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-gray-50">
                <tr>
                  <th className={claseTh}>Código</th>
                  <th className={claseTh}>Carrera y facultad</th>
                  <th className={`${claseTh} text-center`}>Estado</th>
                  <th className={`${claseTh} text-right`}><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pagCarreras.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-3 py-8 text-center text-sm text-gray-600">Ninguna carrera coincide con la búsqueda.</td>
                  </tr>
                )}
                {pagCarreras.map((c) =>
                  editingCarreraId === c.id ? (
                    <tr key={c.id}>
                      <td colSpan={4} className="px-3 py-3">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const fd = new FormData(e.currentTarget);
                            guardar("carrera", () => updateCarrera(c.id, fd));
                          }}
                          className="space-y-3 rounded-lg border border-border bg-gray-50 p-3"
                        >
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input name="codigo" aria-label="Código" defaultValue={c.codigo || ""} className={`${claseCampo} uppercase sm:w-24`} />
                            <input name="nombre" aria-label="Nombre" required defaultValue={c.nombre} className={`${claseCampo} flex-1`} />
                          </div>
                          <input name="titulo" aria-label="Título que otorga" defaultValue={c.titulo || ""} placeholder="Título que otorga" className={claseCampo} />
                          <select name="facultadId" aria-label="Facultad" defaultValue={c.facultadId} required className={claseCampo}>
                            {facultades.map((f) => (
                              <option key={f.id} value={f.id}>{f.nombre}</option>
                            ))}
                          </select>
                          {casillasSedes(c.sedes)}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 text-xs text-gray-700">
                              <input type="checkbox" name="activo" defaultChecked={c.activo} className="rounded border-gray-300 accent-identidad" /> Activa
                            </label>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => setEditingCarreraId(null)} className={clasesBoton("secundario")}>Cancelar</button>
                              <button type="submit" disabled={pending} className={`${clasesBoton("principal")} disabled:opacity-50`}>Guardar</button>
                            </div>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : (
                    <tr key={c.id} className="align-top hover:bg-gray-50">
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-gray-900">{c.codigo || "—"}</td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-gray-900">{c.nombre}</p>
                        {c.titulo && <p className="text-xs text-gray-600">Título: {c.titulo}</p>}
                        <p className="text-xs text-gray-600">
                          {c.facultadNombre}
                          {c.sedes.length > 0 && ` · También en: ${c.sedes.map(nombreFacultad).join(", ")}`}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-center">{estado(c.activo, true)}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex justify-end gap-3">
                          <button type="button" onClick={() => setEditingCarreraId(c.id)} className={clasesBoton("enlace")}>
                            Editar<span className="sr-only"> {c.nombre}</span>
                          </button>
                          <button type="button" onClick={() => setBorrar({ tipo: "carrera", id: c.id, nombre: c.nombre })} className="text-xs font-semibold text-gray-500 hover:text-gray-900 hover:underline">
                            Eliminar<span className="sr-only"> {c.nombre}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <PaginadorCliente actual={actual} paginas={paginas} total={filtradas.length} porPagina={POR_PAGINA} nombre="carreras" onCambiar={setPagina} />
        </div>
      </section>

      {borrar && (
        <DialogoConfirmar
          titulo={borrar.tipo === "facultad" ? "Eliminar facultad" : "Eliminar carrera"}
          subtitulo={borrar.nombre}
          textoConfirmar={borrar.tipo === "facultad" ? "Eliminar facultad" : "Eliminar carrera"}
          onConfirmar={() => confirmarBorrado(borrar)}
          onCerrar={() => setBorrar(null)}
        >
          <p>
            {borrar.tipo === "facultad"
              ? "Solo se puede eliminar una facultad sin carreras. Si ya no se usa pero tiene historia, mejor márcala como inactiva."
              : "Solo se puede eliminar una carrera que nadie usa. Si tiene egresados o propuestas, mejor márcala como inactiva."}
          </p>
        </DialogoConfirmar>
      )}
    </div>
  );
}
