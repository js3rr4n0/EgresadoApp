// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): «Ver proceso» del coordinador. Debajo de la tarjeta del proceso, siete
// pestañas enlazables (?pestana=…) en el orden de las notas del 4-dic-2026. SC4: Documentos, Detalles y objetivos,
// Actores e Histórico. SC5: Comentarios del asesor, Cronograma y plan, y Avance (PestanasEjecucion.tsx). Sistema de diseño
// (specs/SISTEMA_DISENO.md §7): granate solo en la identidad y en la pestaña activa; los estados con sus tonos.

import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { detallesProyecto, propuestas, usuarios } from "@/lib/schema";
import { documentosDelProceso, historicoDelProceso, type DocumentoProceso } from "@/lib/procesoCoordinadorServidor";
import { FILTROS_HISTORICO, PESTANAS_PROCESO, leerFiltroHistorico, type PestanaProceso, type TipoHistorico } from "@/lib/procesoCoordinador";
import { expedientePropuesta } from "@/lib/expedientePropuesta";
import { getAsesoresFacultad } from "@/app/actions/coordinador";
import { fechaCortaSV, fechaLargaSV, horaSV } from "@/lib/fechasTexto";
import type { ProcesoSeguimiento } from "@/lib/seguimientoCoordinacionServidor";
import { Persona } from "@/components/revisarPropuesta/PiezasExpediente";
import ConstanciaSinSupervisor from "@/components/revisarPropuesta/ConstanciaSinSupervisor";
import FortalezaResumen from "@/components/fortaleza/FortalezaResumen";
import ValoracionesDelProceso from "@/components/valoraciones/ValoracionesDelProceso";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import CambiarAsesor, { type OpcionAsesor } from "./CambiarAsesor";
import { Avance, Comentarios, Cronograma } from "./PestanasEjecucion";

const POR_PAGINA = 30;

export default async function PestanasProceso({
  proceso,
  base,
  pestana,
  ver,
  pagina,
  conFortaleza,
}: {
  proceso: ProcesoSeguimiento;
  /** Ruta del proceso (`/coordinador/seguimiento/73`), para los enlaces de las pestañas. */
  base: string;
  pestana: PestanaProceso;
  /** Histórico: tipo de evento; Comentarios: etapa. */
  ver?: string;
  pagina?: number;
  conFortaleza: boolean;
}) {
  return (
    <section aria-label="Detalle del proceso" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <nav className="flex overflow-x-auto border-b border-border" aria-label="Pestañas del proceso">
        {PESTANAS_PROCESO.map((p) => {
          const activa = p.id === pestana;
          return (
            <Link
              key={p.id}
              href={`${base}?pestana=${p.id}`}
              scroll={false}
              aria-current={activa ? "page" : undefined}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
            >
              {p.nombre}
            </Link>
          );
        })}
      </nav>
      <div className="p-5">
        {pestana === "documentos" && <Documentos proceso={proceso} />}
        {pestana === "detalles" && <Detalles propuestaId={proceso.id} conFortaleza={conFortaleza} />}
        {pestana === "actores" && <Actores proceso={proceso} />}
        {pestana === "historico" && <Historico propuestaId={proceso.id} base={base} ver={ver} pagina={pagina ?? 1} />}
        {pestana === "comentarios" && <Comentarios propuestaId={proceso.id} base={base} ver={ver} />}
        {pestana === "cronograma" && <Cronograma propuestaId={proceso.id} />}
        {pestana === "avance" && <Avance proceso={proceso} />}
      </div>
    </section>
  );
}

// ───────────── Documentos ─────────────

async function Documentos({ proceso }: { proceso: ProcesoSeguimiento }) {
  const grupos = await documentosDelProceso(proceso.id, proceso.etapas);
  const todos = grupos.flatMap((g) => g.documentos).filter((d) => d.estado !== "No aplica");
  const listos = todos.filter((d) => d.tono === "hecho").length;
  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-700">
        Todos los documentos del proceso, por etapa. <span className="font-semibold">{listos} de {todos.length}</span> listos. Lo que aún no existe sale como «Pendiente».
      </p>
      {grupos.map((g) => (
        <section key={g.clave} aria-labelledby={`docs-${g.clave}`} className="space-y-2">
          <h3 id={`docs-${g.clave}`} className="text-sm font-bold uppercase tracking-wide text-gray-600">{g.nombre}</h3>
          {g.documentos.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">Todavía no hay documentos en esta etapa.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border">
              {g.documentos.map((d) => <FilaDocumento key={d.clave} d={d} />)}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

function FilaDocumento({ d }: { d: DocumentoProceso }) {
  const existe = !!d.abrir || !!d.texto || d.tono === "hecho";
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className={`text-sm font-semibold ${existe ? "text-gray-900" : "text-gray-500"}`}>{d.nombre}</p>
          <p className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
            <Etiqueta tono={d.tono}>{d.estado}</Etiqueta>
            {d.fecha && <span>{d.queFecha ? `${d.queFecha}: ` : ""}{fechaCortaSV(d.fecha)}</span>}
          </p>
          {d.nota && <p className="text-xs text-gray-500">{d.nota}</p>}
        </div>
        {(d.abrir || d.descargar) && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {d.abrir && (
              <a href={d.abrir} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
                Abrir
              </a>
            )}
            {d.descargar && (
              <a href={d.descargar} className={clasesBoton("secundario")}>
                Descargar Word
              </a>
            )}
          </div>
        )}
      </div>
      {d.texto && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-bold text-gray-700 underline">Leer el dictamen</summary>
          <p className="mt-1 whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-800">{d.texto}</p>
        </details>
      )}
    </li>
  );
}

// ───────────── Detalles y objetivos ─────────────

const MODALIDAD: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

async function Detalles({ propuestaId, conFortaleza }: { propuestaId: number; conFortaleza: boolean }) {
  const [[prop], [det]] = await Promise.all([
    db.select({ titulo: propuestas.titulo, tipo: propuestas.tipo, justificacionProceso: propuestas.justificacionProceso }).from(propuestas).where(eq(propuestas.id, propuestaId)),
    db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId)),
  ]);
  if (!prop) return null;
  const pasantia = prop.tipo === "pasantia";
  const especificos = Array.isArray(det?.objetivosEspecificos) ? (det.objetivosEspecificos as unknown[]) : [];
  const bloques: { titulo: string; texto: string | null | undefined }[] = [
    { titulo: pasantia ? "Justificación y descripción de la pasantía" : "Planteamiento del problema", texto: det?.descripcionProblema || prop.justificacionProceso },
    { titulo: "Justificación", texto: det?.justificacion || (!pasantia ? prop.justificacionProceso : null) },
    { titulo: "Alcance y delimitación", texto: det?.alcance },
  ];
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Título · {MODALIDAD[prop.tipo] ?? prop.tipo}</p>
        <p className="mt-0.5 text-base font-bold leading-snug text-gray-900">{prop.titulo || "Sin título"}</p>
      </div>
      <dl className="space-y-4">
        {bloques
          .filter((b, i) => i === 0 || (b.texto && b.texto !== bloques[0].texto))
          .map((b) => (
            <div key={b.titulo}>
              <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">{b.titulo}</dt>
              <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed text-gray-800">{b.texto || <span className="text-gray-500">Sin registrar.</span>}</dd>
            </div>
          ))}
        <div>
          <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Objetivo general</dt>
          <dd className="mt-1 text-sm font-semibold leading-relaxed text-gray-900">{det?.objetivoGeneral || <span className="font-normal text-gray-500">Sin registrar.</span>}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Objetivos específicos</dt>
          <dd className="mt-1">
            {especificos.length === 0 ? (
              <span className="text-sm text-gray-500">Sin registrar.</span>
            ) : (
              <ol className="space-y-2">
                {especificos.map((o, i) => {
                  const obj = typeof o === "object" && o !== null ? (o as { titulo?: string; descripcion?: string }) : { descripcion: String(o) };
                  return (
                    <li key={i} className="flex gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                      <span className="font-bold text-gray-600">{i + 1}.</span>
                      <span className="min-w-0">
                        {obj.titulo && <span className="block font-semibold text-gray-900">{obj.titulo}</span>}
                        {obj.descripcion && <span className="text-gray-800">{obj.descripcion}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </dd>
        </div>
      </dl>
      {conFortaleza && <FortalezaResumen propuestaId={propuestaId} paraAsesor />}
    </div>
  );
}

// ───────────── Actores ─────────────

async function Actores({ proceso }: { proceso: ProcesoSeguimiento }) {
  const [exp, [prop], [det], asesoresRes] = await Promise.all([
    expedientePropuesta(proceso.id),
    db.select({ asesorId: propuestas.asesorId, coordinadorId: propuestas.coordinadorId }).from(propuestas).where(eq(propuestas.id, proceso.id)),
    db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, proceso.id)),
    getAsesoresFacultad(proceso.id),
  ]);
  if (!exp) return null;
  const [asesor] = prop?.asesorId ? await db.select({ nombre: usuarios.nombreCompleto, correo: usuarios.correo }).from(usuarios).where(eq(usuarios.id, prop.asesorId)) : [];
  const [coordinador] = prop?.coordinadorId ? await db.select({ nombre: usuarios.nombreCompleto, correo: usuarios.correo }).from(usuarios).where(eq(usuarios.id, prop.coordinadorId)) : [];
  const asesores = ((asesoresRes.success && Array.isArray(asesoresRes.data) ? asesoresRes.data : []) as OpcionAsesor[]).filter((a) => a.id !== prop?.asesorId);
  const { integrantes, empresa, carta } = exp;
  const equipo = integrantes.length > 1;
  const involucrados = [
    ["Patrocinador", det?.actorPatrocinador],
    ["Beneficiario", det?.actorBeneficiario],
    ["Ejecutor", det?.actorEjecutor],
    ["Financista", det?.actorFinancista],
  ].filter(([, v]) => v && String(v).trim()) as [string, string][];

  return (
    <div className="space-y-6">
      <Bloque titulo={equipo ? `Equipo (${integrantes.length} integrantes)` : "Egresado"}>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {integrantes.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">
                  {i.nombre}
                  {i.esLider && equipo && <span className="ml-2 text-[11px] font-bold text-gray-600">· Líder</span>}
                </p>
                <p className="text-xs text-gray-600">{[i.carrera, i.correo].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="font-mono text-xs text-gray-700">{i.carnet ?? "Sin carné"}</span>
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque titulo="Universidad">
        <ul className="divide-y divide-border rounded-lg border border-border">
          <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Asesor</p>
              <p className="text-sm font-semibold text-gray-900">{asesor?.nombre ?? proceso.asesor}</p>
              {asesor?.correo && <p className="text-xs text-gray-600">{asesor.correo}</p>}
            </div>
            <CambiarAsesor propuestaId={proceso.id} actual={asesor?.nombre ?? proceso.asesor} asesores={asesores} />
          </li>
          <li className="px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Coordinador</p>
            <p className="text-sm font-semibold text-gray-900">{coordinador?.nombre ?? "Sin coordinador asignado"}</p>
            {coordinador?.correo && <p className="text-xs text-gray-600">{coordinador.correo}</p>}
          </li>
        </ul>
      </Bloque>

      <Bloque titulo="Empresa">
        {empresa ? (
          <div className="space-y-3">
            <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border px-4 py-3 sm:grid-cols-2">
              <Dato etiqueta="Empresa" valor={empresa.nombre} />
              <Dato etiqueta="Sucursal" valor={empresa.sucursal ?? "Casa matriz"} />
              <Dato etiqueta="Dirección" valor={empresa.direccion} />
              {carta && <Dato etiqueta="Período en la carta" valor={carta.fechaInicio && carta.fechaFin ? `${fechaLargaSV(carta.fechaInicio)} al ${fechaLargaSV(carta.fechaFin)}` : null} />}
            </dl>
            {carta?.sinSupervisor ? (
              <Aviso tono="atencion" titulo="Sin supervisor empresarial">
                {carta.motivoSinSupervisor ?? "La administración validó que trabaja sin supervisor empresarial."}
              </Aviso>
            ) : carta?.supervisor ? (
              <Persona p={carta.supervisor} rol="Supervisor empresarial" />
            ) : carta?.supervisorEscrito ? (
              <p className="text-sm text-gray-800"><span className="font-semibold">Supervisor escrito en la carta:</span> {carta.supervisorEscrito}</p>
            ) : (
              <p className="text-sm text-gray-600">Sin supervisor registrado.</p>
            )}
            <ConstanciaSinSupervisor propuestaId={proceso.id} />
            {carta && carta.firmantes.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Firman la carta</p>
                {carta.firmantes.map((f) => <Persona key={f.id} p={f} rol="Firmante" />)}
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-600">Este trabajo no tiene empresa.</p>
        )}
      </Bloque>

      {involucrados.length > 0 && (
        <Bloque titulo="Actores e involucrados de la propuesta">
          <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border px-4 py-3 sm:grid-cols-2">
            {involucrados.map(([k, v]) => <Dato key={k} etiqueta={k} valor={v} />)}
          </dl>
        </Bloque>
      )}

      <ValoracionesDelProceso propuestaId={proceso.id} />
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-bold uppercase tracking-wide text-gray-600">{titulo}</h3>
      {children}
    </section>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm text-gray-800">{valor || <span className="text-gray-500">Sin dato</span>}</dd>
    </div>
  );
}

// ───────────── Histórico ─────────────

const NOMBRE_TIPO: Record<TipoHistorico, string> = { estado: "Estado", bitacora: "Bitácora", recordatorio: "Recordatorio" };

async function Historico({ propuestaId, base, ver, pagina }: { propuestaId: number; base: string; ver?: string; pagina: number }) {
  const filtro = leerFiltroHistorico(ver);
  const todas = await historicoDelProceso(propuestaId);
  const lista = filtro === "todo" ? todas : todas.filter((e) => e.tipo === filtro);
  const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const actual = Math.min(Math.max(1, pagina), totalPaginas);
  const visibles = lista.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA);
  const href = (f: string, p = 1) => `${base}?pestana=historico${f !== "todo" ? `&ver=${f}` : ""}${p > 1 ? `&pagina=${p}` : ""}`;
  const cuenta = (f: string) => (f === "todo" ? todas.length : todas.filter((e) => e.tipo === f).length);

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">
        Todo lo que pasó en el proceso, de lo más reciente a lo más antiguo: los cambios de estado, la bitácora de lo que hacen
        el egresado, el asesor y el sistema, y los recordatorios enviados.
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar el histórico">
        {FILTROS_HISTORICO.map((f) => {
          const activo = f.id === filtro;
          return (
            <Link
              key={f.id}
              href={href(f.id)}
              scroll={false}
              aria-current={activo ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-bold ${activo ? "border-identidad bg-identidad-suave text-identidad" : "border-border text-gray-700 hover:bg-gray-50"}`}
            >
              {f.label} <span className="font-semibold text-gray-500">{cuenta(f.id)}</span>
            </Link>
          );
        })}
      </div>
      {visibles.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border bg-gray-50 px-4 py-3 text-sm text-gray-600">No hay eventos de este tipo.</p>
      ) : (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {visibles.map((e) => (
            <li key={e.id} className="grid grid-cols-1 gap-1 px-4 py-3 sm:grid-cols-[8.5rem_1fr] sm:gap-4">
              <div className="text-xs text-gray-600">
                <p className="font-semibold text-gray-800">{fechaCortaSV(e.fecha)}</p>
                <p>{horaSV(e.fecha)}</p>
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-gray-600">
                  <span className="rounded border border-border bg-gray-50 px-1.5 py-px">{NOMBRE_TIPO[e.tipo]}</span>
                  <span>{e.etiqueta}</span>
                </p>
                <p className="text-sm font-semibold text-gray-900">{e.titulo}</p>
                {(e.quien || e.rol) && <p className="text-xs text-gray-600">{[e.rol, e.quien && e.quien !== e.rol ? e.quien : null].filter(Boolean).join(" · ")}</p>}
                {e.detalle && (
                  <details>
                    <summary className="cursor-pointer text-xs font-bold text-gray-700 underline">Ver el detalle</summary>
                    <p className="mt-1 whitespace-pre-line rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-800">{e.detalle}</p>
                  </details>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
      {totalPaginas > 1 && (
        <nav className="flex items-center justify-between text-xs" aria-label="Páginas del histórico">
          {actual > 1 ? <Link href={href(filtro, actual - 1)} scroll={false} className={clasesBoton("secundario")}>Más recientes</Link> : <span />}
          <span className="text-gray-600">Página {actual} de {totalPaginas}</span>
          {actual < totalPaginas ? <Link href={href(filtro, actual + 1)} scroll={false} className={clasesBoton("secundario")}>Más antiguos</Link> : <span />}
        </nav>
      )}
    </div>
  );
}
