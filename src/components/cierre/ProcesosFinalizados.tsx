// CF5 (specs/CIERRE_PROCESO.md): al final del seguimiento del coordinador, los procesos de su alcance que finalizaron con
// éxito (impresión autorizada). No entran al semáforo: ya no tienen nada pendiente.
import Link from "next/link";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { propuestas, usuarios } from "@/lib/schema";
import { idsEnSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";

export default async function ProcesosFinalizados({ usuario, cohorteId }: { usuario: { id: number; rol: string }; cohorteId: number | null }) {
  const ids = [...(await idsEnSeguimiento(usuario))];
  if (!ids.length) return null;
  const filas = await db
    .select({ id: propuestas.id, tipo: propuestas.tipo, numero: propuestas.numero, titulo: propuestas.titulo, en: propuestas.impresionAutorizadaEn, egresado: usuarios.nombreCompleto })
    .from(propuestas)
    .innerJoin(usuarios, eq(usuarios.id, propuestas.egresadoId))
    .where(and(inArray(propuestas.id, ids), eq(propuestas.estado, "finalizada"), ...(cohorteId ? [eq(propuestas.periodoId, cohorteId)] : [])))
    .orderBy(desc(propuestas.impresionAutorizadaEn));
  if (!filas.length) return null;
  return (
    <section aria-labelledby="finalizados" className="space-y-2">
      <h2 id="finalizados" className="text-sm font-bold uppercase tracking-wide text-gray-600">Procesos finalizados ({filas.length})</h2>
      <ul className="divide-y divide-border rounded-xl border border-border bg-white shadow-sm">
        {filas.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[f.tipo] ?? f.tipo} N.º {f.numero} · {f.egresado}</p>
              <p className="truncate text-sm font-bold text-gray-900">{f.titulo}</p>
            </div>
            <div className="flex items-center gap-2">
              <Etiqueta tono="hecho">Finalizado{f.en ? ` el ${fechaCortaSV(f.en.toISOString())}` : ""}</Etiqueta>
              <Link href={`/coordinador/seguimiento/${f.id}`} className={clasesBoton("secundario")}>Ver proceso</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
