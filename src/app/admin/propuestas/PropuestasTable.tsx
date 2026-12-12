// GP2 (specs/GESTION_PROPUESTAS_ADMIN.md): tabla de Gestión de Propuestas con el sistema de diseño. Recibe las filas ya
// filtradas y paginadas (GP1, page.tsx). Cinco columnas para que quepa con el menú abierto.
import Link from "next/link";
import CopiarTexto from "@/components/ui/CopiarTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import { atraso, datosEtapa, etapaDe, type FilaGestion } from "@/lib/gestionPropuestas";
import { nombreEstado } from "@/lib/historialEstados";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCortaSV } from "@/lib/fechasTexto";

/** «11 dic» si es de este año; «11 dic 2025» si no. */
function fechaSinAnioActual(d: Date): string {
  const texto = fechaCortaSV(d.toISOString());
  const anio = String(new Date().getFullYear());
  return texto.endsWith(` ${anio}`) ? texto.slice(0, -anio.length - 1) : texto;
}

function Responsable({ funcion, nombre }: { funcion: string; nombre: string | null }) {
  return (
    <div className="break-words">
      <span className="text-gray-500">{funcion}: </span>
      {nombre ? <span className="text-gray-900">{nombre}</span> : <span className="italic text-gray-400">sin asignar</span>}
    </div>
  );
}

export default function PropuestasTable({ filas, hoy }: { filas: FilaGestion[]; hoy: string }) {
  if (!filas.length) {
    return (
      <p className="border-t border-border px-6 py-12 text-center text-sm text-gray-600">
        No hay propuestas con estos filtros.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto border-t border-border">
      <table className="w-full table-fixed text-left text-sm">
        <colgroup>
          <col className="w-[26%]" />
          <col className="w-[33%]" />
          <col className="w-[22%]" />
          <col className="w-[19%]" />
          <col className="w-24" />
        </colgroup>
        <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-600">
          <tr>
            <th className="px-4 py-3 font-bold">Estudiantes</th>
            <th className="px-4 py-3 font-bold">Propuesta</th>
            <th className="px-4 py-3 font-bold">Responsables</th>
            <th className="px-4 py-3 font-bold">Estado</th>
            <th className="px-4 py-3 text-right font-bold">
              <span className="sr-only">Acción</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filas.map((p) => {
            const [lider, ...otros] = p.integrantes;
            const etapa = datosEtapa(etapaDe(p.estado));
            const titulo = p.titulo || "Sin título todavía";
            return (
              <tr key={p.id} className="align-top hover:bg-gray-50/70">
                <td className="px-4 py-3">
                  <div className="flex min-w-0 items-start gap-0.5">
                    <span className="min-w-0 font-semibold text-gray-900">{lider.nombre}</span>
                    <CopiarTexto texto={lider.correo} etiqueta={`Copiar el correo de ${lider.nombre}`} />
                  </div>
                  <div className="text-xs text-gray-600">
                    {lider.carnet ?? "Sin carnet"}
                    {otros.length > 0 && (
                      <span title={otros.map((i) => i.nombre).join(", ")} className="ml-1.5 cursor-help font-semibold text-gray-700">
                        · +{otros.length} {otros.length === 1 ? "integrante" : "integrantes"}
                      </span>
                    )}
                  </div>
                  {p.carrera && <div className="mt-0.5 line-clamp-2 text-xs text-gray-500" title={p.carrera}>{p.carrera}</div>}
                </td>
                <td className="px-4 py-3">
                  <div className={`line-clamp-2 font-semibold ${p.titulo ? "text-gray-900" : "italic text-gray-500"}`} title={titulo}>
                    {titulo}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-600">
                    #{p.id} · {NOMBRE_MODALIDAD[p.tipo] ?? p.tipo} · {p.cohorte}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">
                  {p.sinCoordinacion && !p.coordinador ? (
                    <div className="text-gray-500">Sin coordinación en esta cohorte</div>
                  ) : (
                    <Responsable funcion="Coordinador" nombre={p.coordinador} />
                  )}
                  <Responsable funcion="Asesor" nombre={p.asesor} />
                </td>
                <td className="px-4 py-3">
                  <Etiqueta tono={etapa.tono} title={etapa.nombre}>{nombreEstado(p.estado)}</Etiqueta>
                  {p.desde && <div className="mt-1 text-xs text-gray-500">desde el {fechaSinAnioActual(p.desde)}</div>}
                  {/* GP4: enviada y sin aprobar después de la fecha 3 de su cohorte */}
                  {atraso(p, hoy) === "atrasada" && (
                    <div className="mt-1.5 space-y-0.5">
                      <Etiqueta tono="urgente">Atrasada</Etiqueta>
                      <div className="text-xs text-gray-600">límite {fechaSinAnioActual(new Date(`${p.limiteAprobacion}T12:00:00Z`))}</div>
                    </div>
                  )}
                  {atraso(p, hoy) === "autorizada" && <div className="mt-1 text-xs text-gray-600">Aprobación fuera de fecha autorizada</div>}
                </td>
                <td className="py-3 pl-2 pr-4 text-right">
                  {/* La asignación se hace en la página de la propuesta, que aplica la configuración de la cohorte (C2) */}
                  {etapaDe(p.estado) === "por_asignar" ? (
                    <Link href={`/admin/propuestas/${p.id}`} className={clasesBoton("principal")}>Asignar</Link>
                  ) : (
                    <Link href={`/admin/propuestas/${p.id}`} className={clasesBoton("enlace")}>Ver</Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
