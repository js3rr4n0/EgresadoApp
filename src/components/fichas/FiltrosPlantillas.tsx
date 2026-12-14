"use client";
// PP1 (specs/PLANTILLAS_PROPUESTAS_DISENO.md §4): filtros de la lista de fichas, al estilo de Gestión de Propuestas.
// Viven en la dirección: al cambiar uno se recarga la lista; al cambiar la facultad se limpia la carrera. La búsqueda se
// aplica con «Buscar» o Enter.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clasesBoton } from "@/components/ui/Boton";
import { ETIQUETA_MODALIDAD } from "./comunes";
import type { Modalidad } from "@/lib/fichas/tipos";
import { hayFiltros, hrefPlantillas, NOMBRE_TIPO, VALORES_INICIALES, type TipoFicha, type ValoresPlantillas } from "@/lib/plantillasPropuestas";

export interface OpcionesFiltro {
  facultades: { id: number; nombre: string }[];
  carreras: { id: number; nombre: string }[];
  cohortes: { id: number; nombre: string; activo: boolean }[];
}

const claseCampo =
  "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-1 focus:ring-identidad disabled:bg-gray-50 disabled:text-gray-500";
const claseEtiqueta = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-600";

export default function FiltrosPlantillas({ valores, opciones }: { valores: ValoresPlantillas; opciones: OpcionesFiltro }) {
  const router = useRouter();
  const [q, setQ] = useState(valores.q);
  const ir = (cambios: Partial<ValoresPlantillas>) => router.push(hrefPlantillas({ ...valores, q, ...cambios }));
  const activas = opciones.cohortes.filter((c) => c.activo);
  const cerradas = opciones.cohortes.filter((c) => !c.activo);
  const sinCarreras = typeof valores.facultad !== "number";

  return (
    <form
      className="space-y-3 rounded-xl border border-border bg-white p-4 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        ir({ q });
      }}
    >
      <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
        <div>
          <label htmlFor="p-modalidad" className={claseEtiqueta}>Modalidad</label>
          <select id="p-modalidad" className={claseCampo} value={valores.modalidad} onChange={(e) => ir({ modalidad: e.target.value as Modalidad | "" })}>
            <option value="">Todas las modalidades</option>
            {(Object.keys(ETIQUETA_MODALIDAD) as Modalidad[]).map((m) => <option key={m} value={m}>{ETIQUETA_MODALIDAD[m]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-facultad" className={claseEtiqueta}>Facultad</label>
          <select
            id="p-facultad"
            className={claseCampo}
            value={valores.facultad ?? ""}
            onChange={(e) => ir({ facultad: e.target.value === "general" ? "general" : Number(e.target.value) || null, carrera: null })}
          >
            <option value="">Todas las facultades</option>
            <option value="general">Generales (todas las facultades)</option>
            {opciones.facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-carrera" className={claseEtiqueta}>Carrera</label>
          <select id="p-carrera" className={claseCampo} value={valores.carrera ?? ""} disabled={sinCarreras} onChange={(e) => ir({ carrera: Number(e.target.value) || null })}>
            <option value="">{sinCarreras ? "Elige la facultad" : "Todas las carreras"}</option>
            {opciones.carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="p-cohorte" className={claseEtiqueta}>Cohorte</label>
          <select id="p-cohorte" className={claseCampo} value={valores.cohorte ?? ""} onChange={(e) => ir({ cohorte: Number(e.target.value) || null })}>
            <option value="">Cualquier cohorte</option>
            <optgroup label="Activas">
              {activas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </optgroup>
            {cerradas.length > 0 && (
              <optgroup label="Cerradas">
                {cerradas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            )}
          </select>
        </div>
        <div>
          <label htmlFor="p-tipo" className={claseEtiqueta}>Tipo</label>
          <select id="p-tipo" className={claseCampo} value={valores.tipo} onChange={(e) => ir({ tipo: e.target.value as TipoFicha })}>
            <option value="">Propias y base</option>
            {Object.entries(NOMBRE_TIPO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="p-buscar" className={claseEtiqueta}>Buscar</label>
          <input
            id="p-buscar"
            type="search"
            className={claseCampo}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Código, modalidad, carrera, facultad o notas de una versión"
          />
        </div>
        <button type="submit" className={clasesBoton("secundario")}>Buscar</button>
        {hayFiltros(valores) && (
          <Link href={hrefPlantillas({ ...VALORES_INICIALES, estado: valores.estado })} className={clasesBoton("enlace")}>
            Limpiar filtros
          </Link>
        )}
      </div>
    </form>
  );
}
