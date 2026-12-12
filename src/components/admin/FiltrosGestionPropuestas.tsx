"use client";
// GP1 (specs/GESTION_PROPUESTAS_ADMIN.md): filtros de Gestión de Propuestas. Viven en la dirección, como los del
// Auditor: al cambiar uno se recarga la lista desde la primera página; al cambiar la facultad se limpia la carrera.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { hrefGestion, hayFiltros, NOMBRE_ASIGNACION, VALORES_INICIALES, type Asignacion, type ValoresGestion } from "@/lib/gestionPropuestas";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { clasesBoton } from "@/components/ui/Boton";
import type { OpcionCohorte } from "@/lib/gestionPropuestasServidor";

interface Opcion {
  id: number;
  nombre: string;
}

const claseCampo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-1 focus:ring-identidad disabled:bg-gray-50 disabled:text-gray-400";
const claseEtiqueta = "mb-1 block text-[11px] font-bold uppercase tracking-wide text-gray-600";

export default function FiltrosGestionPropuestas({
  valores,
  cohortes,
  facultades,
  carreras,
}: {
  valores: ValoresGestion;
  cohortes: OpcionCohorte[];
  /** null: administrador de facultad, que no elige facultad. */
  facultades: Opcion[] | null;
  carreras: Opcion[];
}) {
  const router = useRouter();
  const [q, setQ] = useState(valores.q);
  const ir = (cambios: Partial<ValoresGestion>) => router.push(hrefGestion({ ...valores, q, ...cambios }));
  const activas = cohortes.filter((c) => c.activa);
  const cerradas = cohortes.filter((c) => !c.activa);
  const carreraDeshabilitada = facultades !== null && !valores.facultad;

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
          <label htmlFor="g-cohorte" className={claseEtiqueta}>Cohorte</label>
          <select
            id="g-cohorte"
            className={claseCampo}
            value={String(valores.cohorte)}
            onChange={(e) => ir({ cohorte: e.target.value === "activas" || e.target.value === "todas" ? e.target.value : Number(e.target.value) })}
          >
            <option value="activas">Cohortes activas ({activas.length})</option>
            <optgroup label="Activas">
              {activas.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.fase}</option>)}
            </optgroup>
            {cerradas.length > 0 && (
              <optgroup label="Cerradas">
                {cerradas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </optgroup>
            )}
            <option value="todas">Todas, incluidas las cerradas</option>
          </select>
        </div>
        <div>
          <label htmlFor="g-modalidad" className={claseEtiqueta}>Modalidad</label>
          <select id="g-modalidad" className={claseCampo} value={valores.modalidad} onChange={(e) => ir({ modalidad: e.target.value })}>
            <option value="">Todas las modalidades</option>
            {Object.entries(NOMBRE_MODALIDAD).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </div>
        {facultades && (
          <div>
            <label htmlFor="g-facultad" className={claseEtiqueta}>Facultad</label>
            <select id="g-facultad" className={claseCampo} value={valores.facultad ?? ""} onChange={(e) => ir({ facultad: Number(e.target.value) || null, carrera: null })}>
              <option value="">Todas las facultades</option>
              {facultades.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="g-carrera" className={claseEtiqueta}>Carrera</label>
          <select id="g-carrera" className={claseCampo} value={valores.carrera ?? ""} disabled={carreraDeshabilitada} onChange={(e) => ir({ carrera: Number(e.target.value) || null })}>
            <option value="">{carreraDeshabilitada ? "Elige primero la facultad" : "Todas las carreras"}</option>
            {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="g-asignacion" className={claseEtiqueta}>Asignación</label>
          <select id="g-asignacion" className={claseCampo} value={valores.asignacion} onChange={(e) => ir({ asignacion: e.target.value as Asignacion })}>
            <option value="">Cualquiera</option>
            {Object.entries(NOMBRE_ASIGNACION).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="g-buscar" className={claseEtiqueta}>Buscar</label>
          <input
            id="g-buscar"
            type="search"
            className={claseCampo}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nombre, carnet o correo de cualquier integrante, título, coordinador, asesor o #número"
          />
        </div>
        <button type="submit" className={clasesBoton("secundario")}>Buscar</button>
        {hayFiltros(valores) && (
          <Link href={hrefGestion({ ...VALORES_INICIALES, etapa: valores.etapa })} className={clasesBoton("enlace")}>
            Limpiar filtros
          </Link>
        )}
      </div>
    </form>
  );
}
