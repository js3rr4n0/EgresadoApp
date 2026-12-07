"use client";
// AU2 (specs/ROL_AUDITOR.md): filtros en cascada Cohorte → Facultad → Carrera y búsqueda por nombre o carnet. Viven en la
// URL: al cambiar uno se recarga la lista; al cambiar la cohorte o la facultad se limpian los que dependen de ella.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { hrefAuditor, type ValoresFiltro } from "@/lib/auditor";

interface Opcion {
  id: number;
  nombre: string;
}

const claseCampo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-1 focus:ring-identidad disabled:bg-gray-50 disabled:text-gray-400";
const claseEtiqueta = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-600";

export default function FiltrosAuditor({
  valores,
  cohortes,
  facultades,
  carreras,
}: {
  valores: ValoresFiltro;
  cohortes: Opcion[];
  facultades: Opcion[];
  carreras: Opcion[];
}) {
  const router = useRouter();
  const [buscar, setBuscar] = useState(valores.buscar);
  const ir = (v: ValoresFiltro) => router.push(hrefAuditor(v));

  return (
    <form
      className="grid gap-3 rounded-xl border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={(e) => {
        e.preventDefault();
        ir({ ...valores, buscar });
      }}
    >
      <div>
        <label htmlFor="f-cohorte" className={claseEtiqueta}>Cohorte</label>
        <select id="f-cohorte" className={claseCampo} value={valores.cohorte ?? ""} onChange={(e) => ir({ cohorte: Number(e.target.value) || null, facultad: null, carrera: null, buscar })}>
          {cohortes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="f-facultad" className={claseEtiqueta}>Facultad</label>
        <select id="f-facultad" className={claseCampo} value={valores.facultad ?? ""} onChange={(e) => ir({ ...valores, facultad: Number(e.target.value) || null, carrera: null, buscar })}>
          <option value="">Todas las facultades</option>
          {facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="f-carrera" className={claseEtiqueta}>Carrera</label>
        <select id="f-carrera" className={claseCampo} value={valores.carrera ?? ""} disabled={!valores.facultad} onChange={(e) => ir({ ...valores, carrera: Number(e.target.value) || null, buscar })}>
          <option value="">{valores.facultad ? "Todas las carreras" : "Elige primero la facultad"}</option>
          {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="f-buscar" className={claseEtiqueta}>Nombre o carnet</label>
        <div className="flex gap-2">
          <input id="f-buscar" type="search" className={claseCampo} value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar" />
          <button type="submit" className="inline-flex shrink-0 items-center rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-50">Buscar</button>
        </div>
      </div>
    </form>
  );
}
