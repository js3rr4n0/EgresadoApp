// Historial del egresado (specs/HISTORIAL_EGRESADO.md, 8-dic-2026). Antes solo mostraba los cambios de estado de la
// propuesta; ahora, todo el proceso: la propuesta, el plan de trabajo, el primer contacto, la ejecución, los informes y
// el cierre, con la misma línea de tiempo del «Ver proceso» del coordinador, sin lo que es solo del personal (comentarios
// para el decanato, notas de seguimiento, recordatorios al asesor). También lo ven los integrantes del equipo.
// Sistema de diseño (specs/SISTEMA_DISENO.md §7): neutros, estados con sus tonos, un solo botón principal y sin emojis.

import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { documentosPropuesta, integrantesProyecto, propuestas } from "@/lib/schema";
import { historicoDelProceso } from "@/lib/procesoCoordinadorServidor";
import { getRequiredDocsForTipo } from "@/lib/proposalUtils";
import { estadoFila } from "@/lib/filaPropuestaEgresado";
import { fechaCortaSV, horaSV } from "@/lib/fechasTexto";
import LineaTiempo from "@/components/historial/LineaTiempo";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import type { Tono } from "@/lib/tonos";

export const dynamic = "force-dynamic";

const MODALIDAD: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

/** Tono del estado de la propuesta en el encabezado. */
function tonoEstado(estado: string): Tono {
  if (["aprobada", "primer_contacto_completado", "en_ejecucion", "completada", "finalizada"].includes(estado)) return "hecho";
  if (["rechazada", "anulada"].includes(estado)) return "cerrado";
  if (["empresa_rechazada", "datos_rechazados"].includes(estado)) return "atencion";
  return "espera";
}

/** Las que ya se enviaron alguna vez tienen su PDF oficial. */
const ENVIADA = (p: { enviadaEn: Date | null; estado: string }) => !!p.enviadaEn || !["redactando", "borrador"].includes(p.estado);

export default async function HistorialEgresadoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") redirect("/login");
  const sp = await searchParams;
  const uno = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));

  // Sus propuestas: las que encabeza y las de los equipos en los que es integrante (aceptado o concluido).
  const comoIntegrante = await db
    .select({ id: integrantesProyecto.propuestaId })
    .from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.egresadoId, session.userId), inArray(integrantesProyecto.estado, ["aceptado", "concluido"])));
  const idsEquipo = comoIntegrante.map((x) => x.id);
  const lista = await db
    .select({ id: propuestas.id, numero: propuestas.numero, tipo: propuestas.tipo, titulo: propuestas.titulo, estado: propuestas.estado, enviadaEn: propuestas.enviadaEn, egresadoId: propuestas.egresadoId })
    .from(propuestas)
    .where(idsEquipo.length ? or(eq(propuestas.egresadoId, session.userId), inArray(propuestas.id, idsEquipo)) : eq(propuestas.egresadoId, session.userId))
    .orderBy(desc(propuestas.id));

  if (lista.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-card-dark">Historial de tu trabajo de graduación</h1>
        <div className="rounded-xl border border-border bg-white px-5 py-6 text-center shadow-sm">
          <p className="text-sm font-semibold text-gray-900">Todavía no tienes propuestas.</p>
          <p className="mt-1 text-xs text-muted">El historial empieza cuando redactas y envías tu propuesta.</p>
          <Link href="/egresado" className={`mt-4 ${clasesBoton("principal")}`}>
            Ir a Envío de Propuestas
          </Link>
        </div>
      </div>
    );
  }

  // La propuesta elegida; si no, la más reciente que no esté anulada.
  const pedida = Number(uno("propuesta"));
  const p = lista.find((x) => x.id === pedida) ?? lista.find((x) => x.estado !== "anulada") ?? lista[0];
  const [docs, entradas] = await Promise.all([
    db.select().from(documentosPropuesta).where(eq(documentosPropuesta.propuestaId, p.id)).orderBy(desc(documentosPropuesta.subidoEn)),
    historicoDelProceso(p.id, { paraEgresado: true }),
  ]);
  // 10-dic-2026: cada reenvío con ajustes guarda un «pdf_revisado_<instante>»; se nombran por su orden, no por la clave.
  const reenvios = docs.filter((d) => d.tipo.startsWith("pdf_revisado_")).map((d) => d.tipo).reverse();
  const nombreDoc = (tipo: string) =>
    tipo.startsWith("pdf_revisado_")
      ? `Propuesta reenviada con ajustes${reenvios.length > 1 ? ` (reenvío ${reenvios.indexOf(tipo) + 1})` : ""}`
      : getRequiredDocsForTipo(p.tipo).find((d) => d.tipo === tipo)?.label ?? tipo;
  // Mismo estado que la tabla «Mis propuestas» del panel (una propuesta en redacción espera si otra está en proceso).
  const enProceso = (x: (typeof lista)[number]) => !["redactando", "rechazada", "anulada"].includes(x.estado);
  const estadoDe = (x: (typeof lista)[number]) => estadoFila({ id: x.id, estado: x.estado, observaciones: null }, lista.some((o) => o.id !== x.id && enProceso(o))).texto;
  const base = `/egresado/historial`;
  const href = (f: string, pag = 1) => {
    const q = new URLSearchParams();
    if (lista.length > 1) q.set("propuesta", String(p.id));
    if (f !== "todo") q.set("ver", f);
    if (pag > 1) q.set("pagina", String(pag));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-bold text-card-dark">Historial de tu trabajo de graduación</h1>
        <p className="text-sm text-muted">
          Todo lo que ha pasado en tu proceso, desde la propuesta hasta el cierre: los cambios de estado, lo que envías y lo
          que revisa tu asesor, y los recordatorios de la coordinación.
        </p>
      </header>

      {/* Varias propuestas (por ejemplo, una anulada y la actual): se elige cuál ver */}
      {lista.length > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Propuestas">
          {lista.map((x) => {
            const activa = x.id === p.id;
            return (
              <Link
                key={x.id}
                href={`${base}?propuesta=${x.id}`}
                aria-current={activa ? "page" : undefined}
                className={`rounded-lg border px-3 py-2 text-left text-xs ${activa ? "border-identidad bg-white text-identidad ring-1 ring-identidad" : "border-border bg-white text-gray-700 hover:bg-gray-50"}`}
              >
                <span className="block font-bold">
                  N.º {x.numero} · {MODALIDAD[x.tipo] ?? x.tipo}
                </span>
                <span className="block text-[11px] text-gray-600">{estadoDe(x)}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* La propuesta y sus documentos */}
      <section aria-labelledby="propuesta-titulo" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
              Propuesta N.º {p.numero} · {MODALIDAD[p.tipo] ?? p.tipo}
              {p.egresadoId !== session.userId ? " · Eres integrante del equipo" : ""}
            </p>
            <h2 id="propuesta-titulo" className="text-base font-bold text-card-dark">
              {p.titulo || "Sin título"}
            </h2>
            <Etiqueta tono={tonoEstado(p.estado)}>{estadoDe(p)}</Etiqueta>
          </div>
          {ENVIADA(p) && (
            <a href={`/egresado/redactar/imprimir?id=${p.id}`} target="_blank" rel="noopener noreferrer" className={clasesBoton("principal")}>
              Ver la propuesta enviada (PDF)
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          )}
        </header>
        <div className="space-y-2 px-5 py-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500">Documentos oficiales</h3>
          {!ENVIADA(p) ? (
            <p className="text-xs text-gray-600">La propuesta está en borrador. Al enviarla, queda guardada la versión enviada.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">Propuesta enviada</p>
                  {p.enviadaEn && (
                    <p className="text-xs text-gray-600">
                      Enviada el {fechaCortaSV(p.enviadaEn.toISOString())}, {horaSV(p.enviadaEn.toISOString())}
                    </p>
                  )}
                </div>
              </li>
              {/* «pdf_oficial_enviado» es la misma propuesta enviada de la primera fila (y del enlace del encabezado). */}
              {docs.filter((d) => d.tipo !== "pdf_oficial_enviado").map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{nombreDoc(d.tipo)}</p>
                    <p className="text-xs text-gray-600">
                      Subido el {fechaCortaSV(d.subidoEn.toISOString())}, {horaSV(d.subidoEn.toISOString())}
                    </p>
                  </div>
                  <a href={d.archivoUrl} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
                    Abrir
                    <span className="sr-only"> {nombreDoc(d.tipo)} (se abre en otra pestaña)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {ENVIADA(p) && docs.length === 0 && (
            <p className="text-[11px] text-muted">Los documentos firmados (propuesta aceptada, plan de trabajo firmado y dictámenes) los sube tu asesor y aparecerán aquí.</p>
          )}
        </div>
      </section>

      {/* Todo el proceso */}
      <section aria-labelledby="historial-titulo" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <header className="border-b border-border px-5 py-3">
          <h2 id="historial-titulo" className="text-sm font-bold text-card-dark">Historial del proceso</h2>
          <p className="text-xs text-muted">De lo más reciente a lo más antiguo.</p>
        </header>
        <div className="px-5 py-4">
          {entradas.length === 0 ? (
            <p className="text-sm text-gray-600">Todavía no hay movimientos registrados.</p>
          ) : (
            <LineaTiempo
              entradas={entradas}
              ver={uno("ver")}
              pagina={Number(uno("pagina")) || 1}
              href={href}
              nombresFiltro={{ bitacora: "Actividad" }}
            />
          )}
        </div>
      </section>
    </div>
  );
}
