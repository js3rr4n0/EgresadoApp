// VP1 (specs/VER_PROGRESO_ASESOR.md): pestañas enlazables de «Ver progreso» del asesor (?pestana=…&sub=…), como las de
// «Ver proceso» del coordinador (SC4). La activa en granate de identidad; «Te toca» en azul donde algo espera al asesor.

import Link from "next/link";
import { SUBPESTANAS_DATOS, conFichaDe, hrefVista, pestanasProgreso, type PendientesProgreso, type VistaProgreso } from "@/lib/progresoAsesor";

const TeToca = () => <span className="rounded bg-estado-accion-fondo px-1.5 py-0.5 text-[10px] font-bold text-estado-accion">Te toca</span>;

export function PestanasProgreso({ propuestaId, tipo, vista, pendientes }: { propuestaId: number; tipo: string; vista: VistaProgreso; pendientes: PendientesProgreso }) {
  const marca: Record<string, boolean> = {
    datos: tipo !== "pasantia" && pendientes.revision,
    plan: pendientes.plan || (tipo === "pasantia" && pendientes.revision),
    primer_contacto: pendientes.primerContacto,
    documentos: false,
  };
  return (
    <nav className="flex overflow-x-auto border-b border-border" aria-label="Pestañas del proceso">
      {pestanasProgreso(tipo).map((p) => {
        const activa = p.id === vista.pestana;
        return (
          <Link
            key={p.id}
            href={hrefVista(propuestaId, { pestana: p.id, sub: p.id === "datos" && conFichaDe(tipo) && pendientes.revision ? "revision" : "datos" })}
            scroll={false}
            aria-current={activa ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
          >
            {p.nombre}
            {marca[p.id] && <TeToca />}
          </Link>
        );
      })}
    </nav>
  );
}

/** Subpestañas de «Datos de la propuesta» en proyecto e investigación: «Datos» y «Revisión de la propuesta». */
export function SubpestanasDatos({ propuestaId, vista, revisionPendiente }: { propuestaId: number; vista: VistaProgreso; revisionPendiente: boolean }) {
  return (
    <nav className="flex gap-1 border-b border-border bg-gray-50 px-3 pt-2" aria-label="Datos de la propuesta">
      {SUBPESTANAS_DATOS.map((s) => {
        const activa = s.id === vista.sub;
        return (
          <Link
            key={s.id}
            href={hrefVista(propuestaId, { pestana: "datos", sub: s.id })}
            scroll={false}
            aria-current={activa ? "page" : undefined}
            className={`-mb-px flex items-center gap-2 rounded-t-lg border px-3 py-2 text-xs font-bold ${activa ? "border-border border-b-white bg-white text-gray-900" : "border-transparent text-gray-600 hover:text-gray-900"}`}
          >
            {s.nombre}
            {s.id === "revision" && revisionPendiente && <TeToca />}
          </Link>
        );
      })}
    </nav>
  );
}
