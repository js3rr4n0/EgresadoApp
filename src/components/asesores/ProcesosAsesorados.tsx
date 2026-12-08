"use client";

// «Procesos asesorados» del detalle de un asesor (entrega V5), 10 por página (specs/SUPERADMIN_AJUSTES.md, U5).
// Estados con los tonos del sistema de diseño: en curso = acción, cerrado = hecho, dado de baja = cerrado.

import Link from "next/link";
import { useState } from "react";
import type { DetalleAsesor } from "@/lib/asesoresServidor";
import { NOMBRE_MODALIDAD } from "@/lib/estadisticasEmpresas";
import type { Tono } from "@/lib/tonos";
import Nota from "@/components/valoraciones/Nota";
import Etiqueta from "@/components/ui/Etiqueta";
import PaginadorCliente, { paginarLista } from "@/components/ui/PaginadorCliente";

const POR_PAGINA = 10;
const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" });
const ESTADO: Record<DetalleAsesor["procesos"][number]["estado"], { nombre: string; tono: Tono }> = {
  en_curso: { nombre: "En curso", tono: "accion" },
  cerrado: { nombre: "Cerrado", tono: "hecho" },
  baja: { nombre: "Dado de baja", tono: "cerrado" },
};

export default function ProcesosAsesorados({ procesos, enlazarEmpresa }: { procesos: DetalleAsesor["procesos"]; /** Solo el administrador abre la empresa. */ enlazarEmpresa: boolean }) {
  const [pagina, setPagina] = useState(1);
  if (procesos.length === 0) return <p className="text-sm text-muted">Todavía no tiene procesos asignados.</p>;
  const pag = paginarLista(procesos, pagina, POR_PAGINA);

  return (
    <div className="space-y-1">
      <div className="overflow-x-auto -mx-5">
        <table className="w-full text-sm">
          <thead className="text-[10px] uppercase tracking-wider text-muted border-b border-border">
            <tr>
              <th className="text-left px-5 py-2">Proceso</th>
              <th className="text-left px-3 py-2">Empresa</th>
              <th className="text-left px-3 py-2">Estado</th>
              <th className="text-center px-3 py-2">Nota recibida</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pag.items.map((p) => (
              <tr key={p.propuestaId} className="align-top">
                <td className="px-5 py-2.5">
                  <p className="font-semibold text-gray-800">{p.egresados.join(", ")}</p>
                  <p className="text-xs text-muted">{p.cohorte} · {NOMBRE_MODALIDAD[p.modalidad]}</p>
                  <p className="text-xs text-gray-500 line-clamp-1 max-w-[360px]" title={p.titulo}>{p.titulo}</p>
                </td>
                <td className="px-3 py-2.5 text-gray-700">
                  {p.empresa ? (
                    enlazarEmpresa ? <Link href={`/admin/empresas/${p.empresa.id}`} className="hover:text-identidad hover:underline">{p.empresa.nombre}</Link> : p.empresa.nombre
                  ) : <span className="text-muted">Sin empresa</span>}
                </td>
                <td className="px-3 py-2.5">
                  <Etiqueta tono={ESTADO[p.estado].tono}>{ESTADO[p.estado].nombre}</Etiqueta>
                  {p.cerradoEn && <p className="text-[11px] text-muted mt-1">{fecha(p.cerradoEn)}</p>}
                </td>
                <td className="px-3 py-2.5 text-center"><Nota valor={p.notaRecibida} vacio="—" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PaginadorCliente actual={pag.actual} paginas={pag.paginas} total={procesos.length} porPagina={POR_PAGINA} nombre="procesos" onCambiar={setPagina} />
    </div>
  );
}
