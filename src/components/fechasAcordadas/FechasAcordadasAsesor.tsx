import Link from "next/link";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import { fechasAcordadasAsesor, type FechaAcordadaProceso } from "@/lib/fechasAcordadasServidor";
import { DIAS_AVISO_FECHA_ACORDADA, estadoFechaAcordada } from "@/lib/acuerdosPrimerContacto";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { fechaCortaSV } from "@/lib/fechasTexto";
import MarcarFechaHecha from "./MarcarFechaHecha";

const MODALIDAD: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

/**
 * PC4 (specs/PRIMER_CONTACTO_AJUSTES.md): «Próximas fechas acordadas» en el panel del asesor. Las fechas de la visita y
 * de la carta que se acordaron con el supervisor en el informe de primer contacto. Sin notificación (respuesta 6): solo
 * aquí, con los tonos; desde 7 días antes, «por vencer»; pasada, en rojo hasta que la marque como hecha.
 */
export default async function FechasAcordadasAsesor({ asesorId }: { asesorId: number }) {
  let fechas: FechaAcordadaProceso[] = [];
  try {
    fechas = await fechasAcordadasAsesor(asesorId);
  } catch (e) {
    // Si la columna `acuerdos` aún no existe en esta base, el panel sigue sin la tarjeta.
    console.error("No se pudieron leer las fechas acordadas:", e);
  }
  if (!fechas.length) return null;
  const hoy = hoyISOElSalvador();

  return (
    <section aria-labelledby="fechas-acordadas" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <header className="border-b border-border px-5 py-3">
        <h2 id="fechas-acordadas" className="text-sm font-bold text-card-dark">Próximas fechas acordadas</h2>
        <p className="text-xs text-muted">
          Lo que acordaste con el supervisor en el informe de primer contacto. Desde {DIAS_AVISO_FECHA_ACORDADA} días antes se marca por vencer. Solo
          las ves tú.
        </p>
      </header>
      <ul className="divide-y divide-border">
        {fechas.map((f) => {
          const e = estadoFechaAcordada(f, hoy);
          return (
            <li key={`${f.informeId}-${f.clave}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-sm font-semibold text-gray-900">{f.nombre}</p>
                <p className="text-xs text-gray-600">
                  N.º {f.numero} · {MODALIDAD[f.tipo] ?? f.tipo} · {f.egresado}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-gray-700">
                  <span className="font-semibold">{fechaCortaSV(f.fecha)}</span>
                  <Etiqueta tono={e.tono}>{e.estado}</Etiqueta>
                </p>
                {f.decision && <p className="line-clamp-2 text-xs text-gray-500">{f.decision}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap items-start gap-2">
                <Link href={`/asesor/propuestas/${f.propuestaId}?pestana=primer_contacto`} className={clasesBoton("secundario")}>
                  Ver lo acordado
                </Link>
                <MarcarFechaHecha informeId={f.informeId} clave={f.clave} etiqueta={`${f.nombre}, N.º ${f.numero}`} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
