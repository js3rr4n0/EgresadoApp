"use client";

import { useEffect } from "react";
import Link from "next/link";
import { clasesBoton } from "@/components/ui/Boton";
import type { Modalidad } from "@/lib/fichas/tipos";
import { ETIQUETA_MODALIDAD, EstadoVersionBadge } from "./comunes";
import NuevaFichaModal from "./NuevaFichaModal";
import CatalogoElementos from "./CatalogoElementos";
import FiltrosPlantillas, { type OpcionesFiltro } from "./FiltrosPlantillas";
import type { ElementoPropio } from "@/app/actions/elementosCatalogo";
import { CLAVE_LISTA_FICHAS, ESTADOS, hrefPlantillas, type EstadoFiltro, type FichaFiltrable, type ValoresPlantillas } from "@/lib/plantillasPropuestas";

export interface FilaFicha extends FichaFiltrable {
  id: number;
  /** Cohortes de las versiones habilitadas (H1), por ejemplo "v2: C1-2026 · v1: sin cohortes". */
  cohortes?: string | null;
  /** Propuestas que usan alguna versión de la ficha. */
  procesos?: number;
  actualizada: string;
  /** PP1: con una cohorte elegida, la versión que recibe (null = no le llega). */
  paraCohorte?: { numero: number; ligada: boolean } | null;
}

export default function PanelFichas({
  todas,
  filas,
  cuenta,
  valores,
  opciones,
  facultades,
  carreras,
  propios = [],
}: {
  /** Todas las fichas, sin filtrar: para «Nueva ficha» y el número de la pestaña. */
  todas: FilaFicha[];
  /** Las que pasan los filtros. */
  filas: FilaFicha[];
  /** Fichas por pestaña de estado, con los demás filtros. */
  cuenta: Record<EstadoFiltro, number>;
  valores: ValoresPlantillas;
  opciones: OpcionesFiltro;
  /** Elementos propios del catálogo (catálogo editable, C1). */
  propios?: ElementoPropio[];
  facultades: { id: number; nombre: string; codigo: string | null }[];
  carreras: { id: number; nombre: string; codigo: string | null; facultadId: number }[];
}) {
  const vista = valores.vista;
  const href = hrefPlantillas(valores);
  useEffect(() => {
    if (vista === "fichas") sessionStorage.setItem(CLAVE_LISTA_FICHAS, href);
  }, [vista, href]);

  const cohorte = valores.cohorte ? opciones.cohortes.find((c) => c.id === valores.cohorte) : null;
  const n = filas.length;

  const origenes = todas.flatMap((f) =>
    f.versiones
      // Solo la versión habilitada más reciente de cada ficha: las anteriores ya no son un buen punto de partida.
      .filter((v) => v.estado === "habilitada")
      .sort((a, b) => b.numero - a.numero)
      .slice(0, 1)
      .map((v) => ({ versionId: v.id, modalidad: f.modalidad, etiqueta: `${f.codigo ?? f.nombre} — versión ${v.numero} (vigente)`, esBase: f.esBase }))
  );
  const existentes = todas.filter((f) => !f.esBase).map((f) => ({ id: f.id, codigo: f.codigo, modalidad: f.modalidad as Modalidad, facultadId: f.facultadId, carreraId: f.carreraId }));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Plantillas de Propuestas</h1>
          <p className="text-sm text-gray-500 mt-1 max-w-2xl">
            Cada ficha define cómo se realiza un tipo de trabajo: su propuesta, su ejecución, su cierre y quién participa en cada paso.
          </p>
        </div>
        {/* PP2: un solo botón principal a la vista; en el catálogo, el suyo es «Nuevo elemento». */}
        {vista === "fichas" && <NuevaFichaModal origenes={origenes} existentes={existentes} facultades={facultades} carreras={carreras} />}
      </div>

      <nav className="flex gap-1 border-b border-border overflow-x-auto overflow-y-hidden [scrollbar-width:none]" aria-label="Secciones">
        {(["fichas", "catalogo"] as const).map((v) => (
          <Link key={v} href={hrefPlantillas({ ...valores, vista: v })} aria-current={vista === v ? "page" : undefined}
            className={`px-4 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 -mb-px ${vista === v ? "border-identidad text-identidad" : "border-transparent text-gray-500 hover:text-gray-800"}`}>
            {v === "fichas" ? `Fichas (${todas.length})` : "Catálogo de elementos"}
          </Link>
        ))}
      </nav>

      {vista === "catalogo" ? (
        <CatalogoElementos propios={propios} />
      ) : (
        <>
          <FiltrosPlantillas key={href} valores={valores} opciones={opciones} />

          <div className="bg-white rounded-xl border border-border shadow-sm overflow-hidden">
            {/* PP1: pestañas de estado con su número, contado con los demás filtros. */}
            <nav className="flex overflow-x-auto border-b border-border [scrollbar-width:thin]" aria-label="Estado">
              {ESTADOS.map((e) => {
                const activa = valores.estado === e.clave;
                return (
                  <Link key={e.clave || "todas"} href={hrefPlantillas({ ...valores, estado: e.clave })} aria-current={activa ? "page" : undefined}
                    className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}>
                    {e.nombre}
                    <span className="rounded-full border border-border bg-gray-50 px-2 py-px text-[11px] font-semibold text-gray-600">{cuenta[e.clave]}</span>
                  </Link>
                );
              })}
            </nav>

            <p className="px-4 py-3 text-sm text-gray-700">
              <span className="font-semibold">{n} {n === 1 ? "ficha" : "fichas"}</span>
              {cohorte && <> que le llegan a la cohorte {cohorte.nombre}</>}
              {valores.estado === "" && (cuenta.borrador > 0 || cuenta.sin_habilitar > 0) && (
                <>
                  {cuenta.borrador > 0 && <> · {cuenta.borrador} con borrador</>}
                  {cuenta.sin_habilitar > 0 && <> · {cuenta.sin_habilitar} sin versión habilitada</>}
                </>
              )}
              .
            </p>

            {/* PP2: el código va con la ficha (5 columnas y la acción) para que la tabla quepa con el menú abierto. */}
            <div className="overflow-x-auto border-t border-border">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-[11px] uppercase tracking-wide">
                  <tr>
                    <th className="text-left font-bold px-3 py-2.5">Ficha</th>
                    <th className="text-left font-bold px-3 py-2.5">Estado</th>
                    <th className="text-left font-bold px-3 py-2.5" title="Cohortes ligadas a las versiones habilitadas">{cohorte ? `Recibe ${cohorte.nombre}` : "Cohortes"}</th>
                    <th className="text-right font-bold px-3 py-2.5" title="Propuestas que usan alguna versión de la ficha">Procesos</th>
                    <th className="text-left font-bold px-3 py-2.5">Actualizada</th>
                    <th className="w-24 px-3 py-2.5"><span className="sr-only">Acción</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filas.map((f) => (
                    <tr key={f.id} className="hover:bg-gray-50/60 align-top">
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-gray-800 bg-gray-100 rounded px-1.5 py-0.5 whitespace-nowrap">{f.codigo ?? "—"}</span>
                          <span className="font-bold text-gray-800">{ETIQUETA_MODALIDAD[f.modalidad]}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-gray-500">{f.esBase ? "Ficha base · funcionamiento actual · solo lectura" : f.alcance}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {f.vigente !== null && <EstadoVersionBadge estado="habilitada" texto={`v${f.vigente} habilitada`} />}
                          {f.borrador !== null && <EstadoVersionBadge estado="borrador" texto={`v${f.borrador} borrador`} />}
                          {f.vigente === null && f.borrador === null && <EstadoVersionBadge estado="retirada" />}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-gray-600"><div className="min-w-[7rem]">
                        {f.paraCohorte ? (
                          <>
                            <span className="block font-semibold text-gray-800">Versión {f.paraCohorte.numero}</span>
                            <span className="block text-gray-500" title={f.paraCohorte.ligada ? undefined : "La versión que reciben las cohortes sin una propia"}>
                              {f.paraCohorte.ligada ? "Marcada para esta cohorte" : "La general de la ficha"}
                            </span>
                          </>
                        ) : f.esBase ? "Propuestas sin ficha" : f.cohortes ?? <span className="text-gray-400">Sin versión habilitada</span>}
                      </div></td>
                      <td className="px-3 py-3 text-right text-xs text-gray-600 tabular-nums">{f.esBase ? "—" : f.procesos ?? 0}</td>
                      <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {new Date(f.actualizada).toLocaleDateString("es-SV", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <Link href={`/admin/bloques-propuestas/${f.id}`} className={clasesBoton("enlace")}>
                          {f.borrador !== null && !f.esBase ? "Editar" : "Abrir"} →
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {filas.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-gray-500">No hay fichas con estos filtros.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {/* PP2 (respuesta 3): la nota de «Qué usa cada modalidad» estaba desactualizada; queda corregida en gris. */}
          <div className="space-y-1 text-xs text-gray-500">
            <p>
              Cada propuesta nueva, de cualquier modalidad, toma la versión habilitada de la ficha de su carrera, de su facultad o la general. Las fichas base
              describen el funcionamiento anterior: las usan las propuestas que se crearon antes de tener ficha.
            </p>
            <p>
              Cohortes: las que se marcaron al habilitar cada versión; «todas» o «las demás cohortes» es la versión que reciben las cohortes sin una propia.
              Procesos: propuestas que usan alguna versión de la ficha.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
