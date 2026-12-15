// SC4 (specs/SEGUIMIENTO_COORDINADOR_AJUSTES.md): «Ver proceso» del coordinador. Debajo de la tarjeta del proceso, siete
// pestañas enlazables (?pestana=…) en el orden de las notas del 4-dic-2026. SC4: Documentos, Detalles y objetivos,
// Actores e Histórico. SC5: Comentarios del asesor, Cronograma y plan, y Avance (PestanasEjecucion.tsx). VA1 y VA2
// (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): «Expediente» y «Detalles», que ahora incluye lo de «Actores». Sistema de diseño
// (specs/SISTEMA_DISENO.md §7): granate solo en la identidad y en la pestaña activa; los estados con sus tonos.

import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { detallesProyecto, propuestas, usuarios } from "@/lib/schema";
import { documentosDelProceso, historicoDelProceso, primerContactoDelProceso, type DocumentoProceso } from "@/lib/procesoCoordinadorServidor";
import InformePrimerContactoClient from "@/app/asesor/informes/primer-contacto/[id]/InformePrimerContactoClient";
import { PESTANAS_PROCESO, type PestanaProceso } from "@/lib/procesoCoordinador";
import { expedientePropuesta } from "@/lib/expedientePropuesta";
import { getAsesoresFacultad } from "@/app/actions/coordinador";
import { fechaCortaSV, fechaLargaSV } from "@/lib/fechasTexto";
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
import LineaTiempo from "@/components/historial/LineaTiempo";
import PestanaVisita from "./PestanaVisita";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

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
        {pestana === "expediente" && <Expediente proceso={proceso} />}
        {pestana === "detalles" && <Detalles proceso={proceso} conFortaleza={conFortaleza} />}
        {pestana === "primer_contacto" && <PrimerContacto proceso={proceso} base={base} />}
        {pestana === "visita" && <PestanaVisita propuestaId={proceso.id} />}
        {pestana === "historico" && <Historico propuestaId={proceso.id} base={base} ver={ver} pagina={pagina ?? 1} />}
        {pestana === "comentarios" && <Comentarios propuestaId={proceso.id} base={base} ver={ver} />}
        {pestana === "cronograma" && <Cronograma propuestaId={proceso.id} base={base} ver={ver} />}
        {pestana === "avance" && <Avance proceso={proceso} />}
      </div>
    </section>
  );
}

// ───────────── Expediente (antes «Documentos») ─────────────

async function Expediente({ proceso }: { proceso: ProcesoSeguimiento }) {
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

// ───────────── Detalles ─────────────

const MODALIDAD: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

/**
 * VA2: «Detalles» reúne lo que antes estaba en «Actores» (personas, universidad y empresa) y lo de la propuesta. Los
 * objetivos solo salen en proyecto e investigación, o en una pasantía que sí los registró.
 */
async function Detalles({ proceso, conFortaleza }: { proceso: ProcesoSeguimiento; conFortaleza: boolean }) {
  const propuestaId = proceso.id;
  const [[prop], [det]] = await Promise.all([
    db.select({ titulo: propuestas.titulo, tipo: propuestas.tipo, justificacionProceso: propuestas.justificacionProceso }).from(propuestas).where(eq(propuestas.id, propuestaId)),
    db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId)),
  ]);
  if (!prop) return null;
  const pasantia = prop.tipo === "pasantia";
  const especificos = Array.isArray(det?.objetivosEspecificos) ? (det.objetivosEspecificos as unknown[]) : [];
  const conObjetivos = !pasantia || !!det?.objetivoGeneral?.trim() || especificos.length > 0;
  const bloques: { titulo: string; texto: string | null | undefined }[] = [
    { titulo: pasantia ? "Justificación y descripción de la pasantía" : "Planteamiento del problema", texto: det?.descripcionProblema || prop.justificacionProceso },
    { titulo: "Justificación", texto: det?.justificacion || (!pasantia ? prop.justificacionProceso : null) },
    { titulo: "Alcance y delimitación", texto: det?.alcance },
  ];
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Título · {MODALIDAD[prop.tipo] ?? prop.tipo}</p>
        <p className="mt-0.5 text-base font-bold leading-snug text-gray-900">{prop.titulo || "Sin título"}</p>
      </div>
      <Personas proceso={proceso} />
      <Bloque titulo="La propuesta">
        <dl className="space-y-4">
          {bloques
            .filter((b, i) => i === 0 || (b.texto && b.texto !== bloques[0].texto))
            .map((b) => (
              <div key={b.titulo}>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">{b.titulo}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm leading-relaxed text-gray-800">{b.texto || <span className="text-gray-500">Sin registrar.</span>}</dd>
              </div>
            ))}
          {conObjetivos && (
            <>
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
            </>
          )}
        </dl>
      </Bloque>
      {conFortaleza && <FortalezaResumen propuestaId={propuestaId} paraAsesor />}
      <ValoracionesDelProceso propuestaId={propuestaId} />
    </div>
  );
}

// ───────────── Primer contacto (VA3) ─────────────

/**
 * VA3: el informe de primer contacto en solo lectura, con el mismo componente del asesor. Respuesta 2 del 13-dic-2026:
 * solo cuando el asesor ya lo envió; antes, un mensaje. Arriba, las fechas que acordó con el supervisor y si ya se hicieron.
 */
async function PrimerContacto({ proceso, base }: { proceso: ProcesoSeguimiento; base: string }) {
  const pc = await primerContactoDelProceso(proceso.id);
  if (pc.tipo === "no_aplica") return <Aviso tono="espera" titulo="No aplica">{pc.motivo}</Aviso>;
  if (pc.tipo === "sin_enviar") {
    return (
      <Aviso tono="espera" titulo="El asesor todavía no ha enviado el informe de primer contacto">
        {pc.borrador ? "Lo está redactando. " : "Lo redacta después de aprobar la propuesta, con el supervisor de la empresa. "}
        {pc.fechaLimite ? `Su fecha límite ${pc.fechaLimite < hoyISOElSalvador() ? "venció" : "es"} el ${fechaLargaSV(pc.fechaLimite)}. ` : ""}
        Aquí se verá el guion y lo que se acordó en cuanto lo envíe.
      </Aviso>
    );
  }
  return (
    <div className="space-y-5">
      {pc.fechas.length > 0 && (
        <Bloque titulo="Fechas acordadas con el supervisor">
          <ul className="divide-y divide-border rounded-lg border border-border">
            {pc.fechas.map((f) => (
              <li key={f.clave} className="space-y-0.5 px-4 py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-gray-900">{f.nombre}</span>
                  <Etiqueta tono={f.tono}>{f.estado}</Etiqueta>
                  <span className="text-xs text-gray-600">Acordada para el {fechaLargaSV(f.fecha)}</span>
                </p>
                {f.decision && <p className="text-xs text-gray-600">{f.decision}</p>}
              </li>
            ))}
          </ul>
        </Bloque>
      )}
      <InformePrimerContactoClient
        informeData={pc.informe}
        propuesta={pc.propuesta}
        egresado={pc.egresado}
        supervisor={pc.supervisor}
        empresa={pc.empresa}
        carrera={pc.carrera}
        actividades={pc.actividades}
        evidenciasIniciales={pc.evidencias}
        integrantes={pc.propuesta.tipo === "pasantia" ? [] : proceso.egresados}
        asesorNombre={proceso.asesor}
        paraCoordinacion={{ rutaPlan: `${base}?pestana=cronograma` }}
      />
    </div>
  );
}

// ───────────── Personas y empresa (antes la pestaña «Actores») ─────────────

async function Personas({ proceso }: { proceso: ProcesoSeguimiento }) {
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

async function Historico({ propuestaId, base, ver, pagina }: { propuestaId: number; base: string; ver?: string; pagina: number }) {
  const href = (f: string, p = 1) => `${base}?pestana=historico${f !== "todo" ? `&ver=${f}` : ""}${p > 1 ? `&pagina=${p}` : ""}`;
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">
        Todo lo que pasó en el proceso, de lo más reciente a lo más antiguo: los cambios de estado, la bitácora de lo que hacen
        el egresado, el asesor y el sistema, y los recordatorios enviados.
      </p>
      <LineaTiempo entradas={await historicoDelProceso(propuestaId)} ver={ver} pagina={pagina} href={href} />
    </div>
  );
}
