"use client";
// Informe de primer contacto del asesor con el supervisor de la empresa. VP4 (specs/VER_PROGRESO_ASESOR.md): sirve a las
// tres modalidades (respuesta 1 del 6-dic-2026: igual que en pasantía) y usa el sistema de diseño (specs/SISTEMA_DISENO.md
// §7): neutros, los estados con sus tonos, un solo botón principal y sin emojis. La lógica (borrador, evidencias, envío)
// no cambió.

import { useState } from "react";
import { guardarBorradorInforme, enviarInformePrimerContacto, uploadEvidenciaInformePrimerContacto, deleteEvidenciaInformePrimerContacto } from "@/app/actions/informes";
import { openDocument } from "@/lib/pdfViewer";
import { compressImageIfNeeded } from "@/lib/imageCompressor";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

/* eslint-disable @typescript-eslint/no-explicit-any -- los datos vienen de getOrCreateInformePrimerContacto sin tipar */
interface Props {
  informeData: any;
  propuesta: any;
  egresado: any;
  supervisor: any;
  empresa: any;
  carrera: any;
  /** Cronograma de pasantía (en proyecto e investigación está vacío: el plan va en su pestaña). */
  actividades: any[];
  evidenciasIniciales?: any[];
  /** Proyecto e investigación: nombres del equipo, el líder primero. */
  integrantes?: string[];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

interface Evidencia {
  id: number | null;
  nombreArchivo?: string | null;
  archivoUrl: string;
}

const MEDIOS = [
  { id: "llamada", label: "Llamada" },
  { id: "correo", label: "Correo" },
  { id: "videollamada", label: "Videollamada" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "visita", label: "Visita presencial" },
];

const OBJETIVOS = [
  "Visita del asesor",
  "Consenso del plan de trabajo",
  "Certificación o modificación de actividades",
  "Tiempos de ejecución",
  "Consultas y notificaciones de la empresa",
  "Firma de carta de finalización satisfactoria",
];

const RESULTADOS = [
  { id: "aprobada" as const, titulo: "Aprobado", texto: "El supervisor está de acuerdo con el plan. El trabajo avanza." },
  { id: "con_modificaciones" as const, titulo: "Con modificaciones", texto: "Parcialmente de acuerdo. Se abren correcciones para el egresado." },
  { id: "rechazada" as const, titulo: "Rechazado", texto: "El supervisor no acepta el plan. El trabajo queda en suspensión." },
];

const campo = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-gray-900 focus:border-identidad focus:outline-none focus:ring-2 focus:ring-identidad/20 disabled:bg-gray-50";

const Seccion = ({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: React.ReactNode }) => (
  <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
    <header className="border-b border-border px-5 py-3">
      <h2 className="text-sm font-bold text-card-dark">{titulo}</h2>
      {descripcion && <p className="text-xs text-muted">{descripcion}</p>}
    </header>
    <div className="space-y-4 px-5 py-4">{children}</div>
  </section>
);

const Opcion = ({ activa, disabled, onClick, children }: { activa: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-pressed={activa}
    className={`rounded-lg border px-3 py-2 text-left text-xs font-bold disabled:cursor-not-allowed ${activa ? "border-identidad bg-white text-identidad ring-1 ring-identidad" : "border-border bg-white text-gray-700 hover:bg-gray-50"}`}
  >
    {children}
  </button>
);

export default function InformePrimerContactoClient({ informeData, propuesta, egresado, supervisor, empresa, carrera, actividades, evidenciasIniciales = [], integrantes = [] }: Props) {
  const router = useRouter();
  const conFicha = propuesta.tipo !== "pasantia";
  const isEnviado = informeData.estado === "enviado";
  const isAnulado = informeData.estado === "anulado";
  const bloqueado = isEnviado || isAnulado;

  const [paso, setPaso] = useState<1 | 2>(1);
  const [contactoPrevio, setContactoPrevio] = useState<boolean | null>(informeData.contactoPrevio ?? null);
  const [medioContacto, setMedioContacto] = useState<string>(informeData.medioContacto || "llamada");
  const [fechaCita, setFechaCita] = useState<string>(informeData.fechaCita ? new Date(informeData.fechaCita).toISOString().split("T")[0] : "");
  const [modalidadCita, setModalidadCita] = useState<string>(informeData.modalidadCita || "videollamada");
  const [evidencias, setEvidencias] = useState<Evidencia[]>(() => {
    const lista: Evidencia[] = [];
    const vistas = new Set<string>();
    for (const e of Array.isArray(evidenciasIniciales) ? evidenciasIniciales : []) {
      if (e?.archivoUrl) {
        lista.push(e);
        vistas.add(e.archivoUrl);
      }
    }
    for (const url of Array.isArray(informeData.evidenciaUrls) ? (informeData.evidenciaUrls as string[]) : []) {
      if (url && !vistas.has(url)) {
        lista.push({ id: null, nombreArchivo: `Evidencia ${lista.length + 1}`, archivoUrl: url });
        vistas.add(url);
      }
    }
    return lista;
  });
  const [subiendo, setSubiendo] = useState(false);
  const [objetivosEntrevista, setObjetivosEntrevista] = useState<string[]>(informeData.objetivosEntrevista || []);
  const [mecanismosComunicacion, setMecanismosComunicacion] = useState<string[]>(informeData.mecanismosComunicacion || []);
  const [aceptaInformesMensuales, setAceptaInformesMensuales] = useState<boolean>(informeData.aceptaInformesMensuales ?? true);
  const [resultadoValidacion, setResultadoValidacion] = useState<"aprobada" | "con_modificaciones" | "rechazada">(informeData.resultadoValidacion || "aprobada");
  const [justificacionResultado, setJustificacionResultado] = useState<string>(informeData.justificacionResultado || "");
  const [guardando, setGuardando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);

  const [ahora] = useState(() => Date.now());
  const diasRestantes = Math.ceil((new Date(informeData.fechaLimite).getTime() - ahora) / (1000 * 3600 * 24));
  const fecha = (d: string | Date) => new Date(d).toLocaleDateString("es-SV", { day: "numeric", month: "short", year: "numeric" });
  const nombresEquipo = integrantes.length ? integrantes.join(", ") : egresado?.nombreCompleto || "el egresado";
  const informesDeAvance = conFicha ? "los informes de período" : "los informes mensuales";

  const datos = () => ({
    contactoPrevio,
    medioContacto,
    fechaCita,
    modalidadCita,
    evidenciaUrls: evidencias.map((e) => e.archivoUrl),
    objetivosEntrevista,
    mecanismosComunicacion,
    aceptaInformesMensuales,
    resultadoValidacion,
    justificacionResultado,
  });

  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);
    const r = await guardarBorradorInforme(informeData.id, datos());
    setGuardando(false);
    setMensaje(r.success ? { ok: true, texto: "Borrador guardado." } : { ok: false, texto: r.error || "No se pudo guardar el borrador." });
  };

  const enviar = async () => {
    setMensaje(null);
    if (contactoPrevio === null) {
      setPaso(1);
      return setMensaje({ ok: false, texto: "Responde si ya tenías comunicación con el supervisor (paso 1)." });
    }
    setEnviando(true);
    const r = await enviarInformePrimerContacto(informeData.id, { ...datos(), contactoPrevio });
    setEnviando(false);
    if (r.success) {
      setMensaje({ ok: true, texto: "Informe de primer contacto enviado." });
      router.refresh();
    } else setMensaje({ ok: false, texto: r.error || "No se pudo enviar el informe." });
  };

  const alternar = (lista: string[], valor: string) => (lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]);

  const subir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setSubiendo(true);
    setMensaje(null);
    try {
      // Compresión en el cliente para imágenes (por ejemplo, una foto de 9 MB queda en unos 400 KB)
      const comprimido = await compressImageIfNeeded(archivo, 1920, 0.82);
      if (comprimido.size > 10 * 1024 * 1024) return setMensaje({ ok: false, texto: "El archivo pasa del límite de 10 MB." });
      const fd = new FormData();
      fd.append("archivo", comprimido);
      const r = await uploadEvidenciaInformePrimerContacto(informeData.id, fd);
      if (r.success && r.evidencia) {
        const ev = r.evidencia as Evidencia;
        setEvidencias((prev) => [...prev, ev]);
        setMensaje({ ok: true, texto: "Evidencia subida." });
      } else setMensaje({ ok: false, texto: r.error || "No se pudo subir la evidencia." });
    } catch (err) {
      console.error("Error al procesar o subir la evidencia:", err);
      setMensaje({ ok: false, texto: err instanceof Error ? err.message : "No se pudo procesar el archivo. Intenta de nuevo." });
    } finally {
      setSubiendo(false);
      e.target.value = "";
    }
  };

  const quitar = async (item: Evidencia, idx: number) => {
    if (item.id) {
      const r = await deleteEvidenciaInformePrimerContacto(item.id, informeData.id);
      if (!r.success) return setMensaje({ ok: false, texto: r.error || "No se pudo eliminar la evidencia." });
      setEvidencias((prev) => prev.filter((e) => e.id !== item.id));
    } else setEvidencias((prev) => prev.filter((_, i) => i !== idx));
  };

  const listaEvidencias = (
    <ul className="space-y-2">
      {evidencias.length === 0 ? (
        <li className="text-xs italic text-gray-500">Todavía no hay evidencias.</li>
      ) : (
        evidencias.map((item, idx) => (
          <li key={item.id ?? idx} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs">
            <span className="min-w-0 truncate font-semibold text-gray-900">
              {item.nombreArchivo || `Evidencia ${idx + 1}`}
              <span className="ml-2 font-normal text-gray-500">{item.nombreArchivo?.toLowerCase().endsWith(".pdf") ? "PDF" : "Imagen"}</span>
            </span>
            <span className="flex shrink-0 gap-2">
              <button type="button" onClick={() => openDocument(item.archivoUrl, item.nombreArchivo || "Evidencia")} className={clasesBoton("secundario")}>
                Ver
              </button>
              {!bloqueado && (
                <button type="button" onClick={() => quitar(item, idx)} className="inline-flex shrink-0 items-center rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-bold text-estado-urgente hover:bg-estado-urgente-fondo">
                  Eliminar
                </button>
              )}
            </span>
          </li>
        ))
      )}
    </ul>
  );

  return (
    <div className="space-y-4">
      {/* Encabezado: estado, plazo y dictamen */}
      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-card-dark">Informe de primer contacto con el supervisor</h1>
              {isEnviado ? (
                <Etiqueta tono={informeData.cumplimiento === "a_tiempo" ? "hecho" : "atencion"}>
                  {informeData.cumplimiento === "a_tiempo" ? "Enviado a tiempo" : "Enviado fuera de plazo"}
                </Etiqueta>
              ) : isAnulado ? (
                <Etiqueta tono="cerrado">Anulado</Etiqueta>
              ) : (
                <Etiqueta tono={diasRestantes < 0 ? "urgente" : diasRestantes <= 2 ? "atencion" : "accion"}>Te toca: en borrador</Etiqueta>
              )}
            </div>
            <p className="text-xs text-muted">
              Propuesta #{propuesta.numero} · {propuesta.titulo || "Trabajo de graduación"}
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="font-bold uppercase tracking-wide text-gray-500">Fecha límite</p>
            <p className="text-sm font-bold text-gray-900">{fecha(informeData.fechaLimite)}</p>
            {isEnviado ? (
              <p className="text-gray-700">
                Enviado el {fecha(informeData.enviadoEn)}
                {informeData.desviacionDias ? ` (${informeData.desviacionDias} días de desvío)` : ""}
              </p>
            ) : !isAnulado ? (
              <p className={`font-semibold ${diasRestantes < 0 ? "text-estado-urgente" : diasRestantes <= 2 ? "text-estado-atencion" : "text-gray-700"}`}>
                {diasRestantes >= 0 ? `Quedan ${diasRestantes} días` : `Vencido hace ${Math.abs(diasRestantes)} días`}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border bg-gray-50 px-5 py-3">
          <a href={`/asesor/propuestas/${propuesta.id}/dictamen`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
            Dictamen del plan de trabajo (PDF)
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </a>
        </div>
      </section>

      {mensaje && (
        <p role="status" className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${mensaje.ok ? "border-estado-hecho-borde bg-estado-hecho-fondo text-estado-hecho" : "border-estado-urgente-borde bg-estado-urgente-fondo text-estado-urgente"}`}>
          {mensaje.texto}
        </p>
      )}

      {/* Pasos */}
      <nav className="flex gap-1 border-b border-border" aria-label="Pasos del informe">
        {[
          { n: 1 as const, texto: "1. Verificación del supervisor" },
          { n: 2 as const, texto: "2. Entrevista, acuerdos y validación" },
        ].map((p) => (
          <button
            key={p.n}
            type="button"
            onClick={() => setPaso(p.n)}
            aria-current={paso === p.n ? "step" : undefined}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm font-bold ${paso === p.n ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:text-gray-900"}`}
          >
            {p.texto}
          </button>
        ))}
      </nav>

      {paso === 1 && (
        <div className="space-y-4">
          <Seccion titulo="Supervisor de la empresa" descripcion="Datos registrados de la contraparte, para verificar con quién se hace la entrevista.">
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Supervisor</dt>
                <dd className="font-semibold text-gray-900">{[supervisor?.titulo, supervisor?.nombres, supervisor?.apellidos].filter(Boolean).join(" ") || "Sin supervisor"}</dd>
                <dd className="text-xs text-gray-600">{supervisor?.cargo || "Sin cargo registrado"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Empresa o institución</dt>
                <dd className="font-semibold text-gray-900">{empresa?.nombre || "No registrada"}</dd>
                <dd className="truncate text-xs text-gray-600">{empresa?.direccion || "Sin dirección"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Contacto</dt>
                <dd className="text-xs text-gray-900">Teléfono: {supervisor?.telefono || "sin registrar"}</dd>
                <dd className="truncate text-xs text-gray-900">Correo: {supervisor?.correo || "sin registrar"}</dd>
              </div>
            </dl>
          </Seccion>

          <Seccion titulo="¿Ya tenías comunicación con el supervisor?" descripcion="Obligatorio. Si es el primer contacto, se pide una cita y una evidencia verificable.">
            <div className="flex flex-wrap gap-2">
              <Opcion activa={contactoPrevio === true} disabled={bloqueado} onClick={() => setContactoPrevio(true)}>Sí, ya había contacto</Opcion>
              <Opcion activa={contactoPrevio === false} disabled={bloqueado} onClick={() => setContactoPrevio(false)}>No, es el primer contacto</Opcion>
            </div>

            {contactoPrevio === true && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-700">Medio del contacto previo</p>
                <div className="flex flex-wrap gap-2">
                  {MEDIOS.map((m) => (
                    <Opcion key={m.id} activa={medioContacto === m.id} disabled={bloqueado} onClick={() => setMedioContacto(m.id)}>
                      {m.label}
                    </Opcion>
                  ))}
                </div>
              </div>
            )}

            {contactoPrevio === false && (
              <div className="space-y-4">
                <Aviso tono="atencion" titulo="Primer contacto: cita y evidencia verificable">
                  Agenda la cita en un máximo de 3 días y adjunta una captura de la videollamada o una fotografía de la visita.
                </Aviso>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-bold text-gray-700">Fecha de la cita</span>
                    <input type="date" disabled={bloqueado} value={fechaCita} onChange={(e) => setFechaCita(e.target.value)} className={`mt-1 ${campo}`} />
                  </label>
                  <label className="block">
                    <span className="text-xs font-bold text-gray-700">Modalidad</span>
                    <select disabled={bloqueado} value={modalidadCita} onChange={(e) => setModalidadCita(e.target.value)} className={`mt-1 ${campo}`}>
                      <option value="visita_fisica">Visita presencial</option>
                      <option value="videollamada">Videollamada (Teams, Meet o Zoom)</option>
                    </select>
                  </label>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-700">Evidencia</p>
                  {!bloqueado && (
                    <label className={`${clasesBoton("secundario")} cursor-pointer`}>
                      {subiendo ? "Subiendo…" : "Subir archivo"}
                      <input type="file" accept="image/*,application/pdf" disabled={subiendo} onChange={subir} className="hidden" />
                    </label>
                  )}
                  <p className="text-[11px] text-gray-500">Imágenes (PNG, JPG) o PDF, hasta 10 MB.</p>
                  {listaEvidencias}
                </div>
              </div>
            )}

            {contactoPrevio !== false && evidencias.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-gray-700">Evidencias registradas ({evidencias.length})</p>
                {listaEvidencias}
              </div>
            )}
          </Seccion>

          <div className="flex justify-end">
            <button type="button" onClick={() => setPaso(2)} className={clasesBoton("secundario")}>
              Seguir con el paso 2
            </button>
          </div>
        </div>
      )}

      {paso === 2 && (
        <div className="space-y-4">
          <Seccion titulo="Guion de presentación">
            <p className="text-sm leading-relaxed text-gray-800">
              «Buenas tardes. Soy el docente asesor asignado por la Universidad para el trabajo de graduación de{" "}
              <strong>{nombresEquipo}</strong>, de la carrera de <strong>{carrera?.nombre || "la facultad"}</strong>. Me pongo a su
              disposición para coordinar el plan de trabajo y acompañar el trabajo hasta su finalización.»
            </p>
          </Seccion>

          <Seccion titulo="Objetivos de la entrevista" descripcion="Marca al menos uno.">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {OBJETIVOS.map((o) => (
                <label key={o} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-gray-800">
                  <input type="checkbox" disabled={bloqueado} checked={objetivosEntrevista.includes(o)} onChange={() => setObjetivosEntrevista((l) => alternar(l, o))} className="h-4 w-4 accent-identidad" />
                  {o}
                </label>
              ))}
            </div>
          </Seccion>

          <Seccion titulo="Medios de comunicación acordados" descripcion="Marca al menos uno.">
            <div className="flex flex-wrap gap-2">
              {["WhatsApp", "Correo electrónico", "Llamadas telefónicas"].map((m) => (
                <label key={m} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-gray-800">
                  <input type="checkbox" disabled={bloqueado} checked={mecanismosComunicacion.includes(m)} onChange={() => setMecanismosComunicacion((l) => alternar(l, m))} className="h-4 w-4 accent-identidad" />
                  {m}
                </label>
              ))}
            </div>
          </Seccion>

          <Seccion titulo={`¿El supervisor está de acuerdo con ${informesDeAvance}?`} descripcion="Si no lo está, se avisa a la coordinación.">
            <div className="flex flex-wrap gap-2">
              <Opcion activa={aceptaInformesMensuales} disabled={bloqueado} onClick={() => setAceptaInformesMensuales(true)}>Sí, está de acuerdo</Opcion>
              <Opcion activa={!aceptaInformesMensuales} disabled={bloqueado} onClick={() => setAceptaInformesMensuales(false)}>No está de acuerdo</Opcion>
            </div>
          </Seccion>

          <Seccion titulo="Validación del plan de trabajo" descripcion="Obligatorio. La postura del supervisor sobre el plan del egresado.">
            {conFicha ? (
              <p className="text-xs text-gray-700">
                El plan del equipo está en la pestaña{" "}
                <Link href={`/asesor/propuestas/${propuesta.id}?pestana=plan`} className="font-bold text-identidad hover:underline">
                  Plan de trabajo
                </Link>
                . Revísalo con el supervisor antes de registrar su postura.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-border bg-gray-50 px-3 py-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">Actividades del cronograma ({actividades.length})</p>
                <ul className="mt-1 space-y-1 text-xs text-gray-800">
                  {actividades.map((a) => (
                    <li key={a.id}>
                      <strong>Período {a.periodo}, semana {a.semana}:</strong> {a.titulo}
                      {a.descripcion ? ` (${a.descripcion})` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {RESULTADOS.map((r) => (
                <Opcion key={r.id} activa={resultadoValidacion === r.id} disabled={bloqueado} onClick={() => setResultadoValidacion(r.id)}>
                  <span className="block text-sm">{r.titulo}</span>
                  <span className="mt-0.5 block text-[11px] font-normal text-gray-600">{r.texto}</span>
                </Opcion>
              ))}
            </div>
            {resultadoValidacion !== "aprobada" && (
              <label className="block">
                <span className="text-xs font-bold text-gray-700">{resultadoValidacion === "con_modificaciones" ? "Modificaciones que pide el supervisor" : "Motivo del rechazo"} (obligatorio)</span>
                <textarea rows={4} disabled={bloqueado} value={justificacionResultado} onChange={(e) => setJustificacionResultado(e.target.value)}
                  placeholder="Escribe las observaciones o razones que dio el supervisor." className={`mt-1 ${campo}`} />
              </label>
            )}
          </Seccion>

          {!bloqueado && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <button type="button" onClick={guardar} disabled={guardando} className={`${clasesBoton("secundario")} disabled:opacity-50`}>
                {guardando ? "Guardando…" : "Guardar borrador"}
              </button>
              <button type="button" onClick={enviar} disabled={enviando} className={`${clasesBoton("principal")} disabled:opacity-50`}>
                {enviando ? "Enviando…" : "Enviar informe"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
