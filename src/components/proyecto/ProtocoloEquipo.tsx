"use client";

// Protocolo de investigación (entrega I3): sus partes salen de la etapa "Protocolo" de la ficha. Redacta el líder;
// en equipo, todos ratifican la versión final (protocolo + plan) y el líder lo envía con el plan de trabajo.
// El asesor lo ve en lectura, comenta cada capítulo (R6) y emite su dictamen en la pestaña del plan.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ratificarProtocolo, type DatosProtocolo } from "@/app/actions/protocolo";
import type { DatosPlan } from "@/app/actions/planTrabajo";
import { esRecurso } from "@/lib/fichas/elementosRecurso";
import TextoEspacioForm from "./TextoEspacioForm";
import RecursoEspacioForm from "./RecursoEspacioForm";
import PropioEspacioForm from "./PropioEspacioForm";
import CamposExtraForm from "./CamposExtraForm";
import { claveCamposExtra } from "@/lib/fichas/elementosPropios";
import ApartadoAcademicoForm from "./ApartadoAcademicoForm";
import { contextoDeRevision } from "@/lib/fichas/apartadosAcademicos";
import { fuentesCitadas, referenciasOrdenadas } from "@/lib/fichas/fuentes";
import { fuentesCitadasPlan } from "@/lib/fichas/metodologiaPlan";
import { ProveedorFuentes } from "./FuentesCitas";
import RecursosPresupuestoForm from "./RecursosPresupuestoForm";
import ComentarioPlan from "@/components/revision/ComentarioPlan";
import { capitulosCambiados, seccionCapitulo, textosCapitulos } from "@/lib/revision/revisionPlan";

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" });

/** base: consulta de la pestaña (por ejemplo "?id=71&tab=protocolo"); cada parte agrega "&paso=n". */
export default function ProtocoloEquipo({ datos, plan, paso, base }: { datos: DatosProtocolo; plan: DatosPlan; paso: number; base: string }) {
  const hrefPaso = (n: number) => `${base}&paso=${n}`;
  const router = useRouter();
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [pendiente, iniciar] = useTransition();
  const { etapa, respuestas, precargas, problemas, ratificacion } = datos;
  const estado = plan.plan.estado;
  const editable = estado === "redactando" || estado === "observado";
  const esLider = plan.rol === "lider";
  const enEquipo = plan.rol === "lider" || plan.rol === "integrante";
  const total = etapa.espacios.length;
  const actual = Math.min(Math.max(paso, 1), total);
  const e = etapa.espacios[actual - 1];
  // 10-dic-2026: con el protocolo enviado o aprobado ya no se marcan pendientes (las reglas pudieron cambiar después).
  const pendientesDe = (id: string) => (editable ? problemas.filter((p) => p.espacioId === id).length + (precargas[id] ? 1 : 0) : 0);
  const miFirma = ratificacion.firmas.find((f) => f.usuarioId === plan.miId);
  // R6: comentarios del asesor por capítulo y capítulos que cambiaron desde su revisión.
  const revisando = plan.rol === "asesor" && estado === "enviado";
  const anteriores = plan.plan.revision?.secciones ?? {};
  const borrador = plan.plan.borrador ?? {};
  const cambiados = estado === "enviado" ? capitulosCambiados(plan.plan.versionRevisada, textosCapitulos(etapa.espacios.map((x) => x.id), respuestas)) : new Set<string>();
  const comentado = (id: string) => !!(borrador[seccionCapitulo(id)] || anteriores[seccionCapitulo(id)]);
  const nav = { pasoSiguiente: Math.min(actual + 1, total), pasoAnterior: actual > 1 ? actual - 1 : null, hrefPaso };
  // Referencias y objetivos del mismo protocolo, para cruzar las citas y revisar las conclusiones.
  // Con el registro de fuentes (ajustes al protocolo, 19-nov-2026): sus referencias cuentan y se cruzan con las citas.
  const contexto = { ...contextoDeRevision(etapa.espacios, { ...precargas, ...respuestas }, referenciasOrdenadas(datos.fuentes).map((x) => x.referencia)), rangoObjetivos: plan.rangoObjetivos };
  const registroFuentes = {
    propuestaId: plan.propuesta.id,
    fuentes: datos.fuentes,
    // También cuentan las citas de la metodología de cada objetivo en el plan (cronograma de investigación, E2).
    citadas: [...new Set([...fuentesCitadas(etapa.espacios, { ...precargas, ...respuestas }), ...fuentesCitadasPlan(plan.plan.arbol)])],
    editable: editable && esLider,
  };

  function ratificar() {
    setMensaje(null);
    iniciar(async () => {
      const r = await ratificarProtocolo(plan.propuesta.id);
      if (!r.success) return setMensaje({ tipo: "error", texto: r.error });
      setMensaje({ tipo: "ok", texto: "Ratificaste la versión actual del protocolo y el plan." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-xl font-bold text-card-dark">{etapa.nombre}</h1>
          {/* Documento del protocolo con portada, índice, cronograma, recursos y referencias (ajustes al protocolo, 19-nov-2026). */}
          <div className="flex flex-wrap gap-2">
            <a href={plan.rol === "asesor" ? `/asesor/plan/${plan.propuesta.id}/imprimir` : `/egresado/plan/imprimir?id=${plan.propuesta.id}`} target="_blank" rel="noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50">Vista para imprimir (PDF)</a>
            <a href={`/api/protocolo/${plan.propuesta.id}/word`} className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 text-gray-700 hover:bg-gray-50">Descargar Word</a>
          </div>
        </div>
        <p className="text-sm text-muted">Propuesta #{plan.propuesta.numero} · {plan.propuesta.titulo}</p>
        <p className="text-xs text-muted">
          La portada, el índice y el cronograma (que sale del plan de trabajo) se generan solos en el documento del protocolo.
          {esLider && editable && " Como líder, redactas el protocolo; el equipo lo ratifica y lo envías junto con el plan."}
          {plan.rol === "integrante" && " Lo redacta el líder; revísalo y ratifícalo cuando esté listo."}
          {plan.rol === "asesor" && ` Tu dictamen escrito vence ${etapa.revision.diasRevision} días ${etapa.revision.diasHabiles ? "hábiles" : ""} después del envío.`}
        </p>
        {datos.fechaLimite && estado === "enviado" && (
          <p className="text-sm font-bold text-estado-accion">Dictamen del asesor a más tardar el {fecha(datos.fechaLimite)}.</p>
        )}
      </div>

      {mensaje && (
        <div role="status" className={`rounded-xl px-4 py-2.5 text-sm border ${mensaje.tipo === "ok" ? "bg-estado-hecho-fondo border-estado-hecho-borde text-estado-hecho" : "bg-estado-urgente-fondo border-estado-urgente-borde text-estado-urgente"}`}>{mensaje.texto}</div>
      )}

      <div className="grid lg:grid-cols-[16rem_minmax(0,1fr)] gap-4 items-start">
        <nav aria-label="Partes del protocolo" className="bg-white border border-border rounded-xl p-2 shadow-xs">
          <ol className="space-y-0.5">
            {etapa.espacios.map((x, i) => {
              const pend = pendientesDe(x.id);
              const vacio = !respuestas[x.id]?.trim();
              return (
                <li key={x.id}>
                  <Link href={hrefPaso(i + 1)} aria-current={i + 1 === actual ? "step" : undefined}
                    className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${i + 1 === actual ? "bg-gray-100 text-identidad font-bold" : "text-gray-700 hover:bg-gray-50"}`}>
                    <span className={`w-5 h-5 shrink-0 rounded-full text-[10px] font-bold flex items-center justify-center mt-0.5 ${pend ? "bg-estado-atencion-fondo text-estado-atencion" : vacio ? "bg-gray-100 text-gray-500" : "bg-estado-hecho-solido text-white"}`}>
                      {pend ? "!" : vacio ? i + 1 : "✓"}
                    </span>
                    <span className="min-w-0">
                      {x.titulo}
                      {comentado(x.id) && <span className="ml-1 rounded bg-estado-atencion-fondo px-1 text-[10px] font-bold text-estado-atencion" title="Tiene comentario del asesor">Comentado</span>}
                      {cambiados.has(x.id) && <span className="block text-[10px] font-bold text-estado-accion">Cambió desde la revisión</span>}
                      {!x.obligatorio && <span className="block text-[10px] font-normal text-muted">opcional</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 space-y-3">
          {(revisando || anteriores[seccionCapitulo(e.id)]) && (
            <div className={revisando ? "bg-white border border-border rounded-xl px-4 py-3 shadow-xs" : ""}>
              {revisando && <p className="text-xs font-bold text-card-dark">Tu comentario sobre «{e.titulo}»</p>}
              <ComentarioPlan key={e.id} propuestaId={plan.propuesta.id} seccion={seccionCapitulo(e.id)} etiqueta={`el capítulo ${e.titulo}`} editable={revisando}
                inicial={borrador[seccionCapitulo(e.id)]} anterior={anteriores[seccionCapitulo(e.id)]} cambio={cambiados.has(e.id)} abierto />
            </div>
          )}
          {e.ayuda?.trim() && <div className="p-4 bg-gray-50 border border-border text-gray-800 rounded-xl text-sm whitespace-pre-wrap">{e.ayuda}</div>}
          {e.elemento === "texto" && (
            <TextoEspacioForm key={e.id} {...nav} propuestaId={plan.propuesta.id} espacioId={e.id} titulo={e.titulo} descripcion={e.descripcion}
              obligatorio={e.obligatorio} minPalabras={Number(e.parametros.minPalabras) || 0} maxPalabras={Number(e.parametros.maxPalabras) || 0}
              initialData={respuestas[e.id] ?? precargas[e.id] ?? ""} isLocked={!editable} isReadOnly={!esLider}
              aviso={precargas[e.id] ? "Este texto se precargó con lo que escribieron en la propuesta aprobada. Ajústalo si hace falta y guárdalo." : undefined} />
          )}
          {e.elemento === "apartado" && (
            <ProveedorFuentes value={registroFuentes}>
              <ApartadoAcademicoForm key={e.id} {...nav} propuestaId={plan.propuesta.id} espacio={e} etapa="protocolo" contexto={contexto}
                initialData={respuestas[e.id] ?? precargas[e.id] ?? ""} isLocked={!editable} isReadOnly={!esLider}
                aviso={precargas[e.id] ? "Este apartado se precargó con lo que escribieron en la propuesta aprobada. Distribúyelo en sus subapartados, complétalo y guárdalo." : undefined} />
            </ProveedorFuentes>
          )}
          {(e.camposExtra?.length ?? 0) > 0 && (
            <CamposExtraForm key={`${e.id}-extra`} propuestaId={plan.propuesta.id} espacio={e} initialData={respuestas[claveCamposExtra(e.id)]} puedeEditar={esLider && editable} />
          )}
          {e.elemento === "propio" && (
            <PropioEspacioForm key={e.id} {...nav} propuestaId={plan.propuesta.id} espacio={e} initialData={respuestas[e.id]} miId={plan.miId}
              integrantes={plan.equipo.map((i) => ({ id: i.id, nombre: i.nombre }))} esLider={esLider} isLocked={!editable || !enEquipo} />
          )}
          {e.elemento === "recursos_presupuesto" && (
            <RecursosPresupuestoForm key={e.id} {...nav} propuestaId={plan.propuesta.id} espacio={e} initialData={respuestas[e.id]} isLocked={!editable} isReadOnly={!esLider} />
          )}
          {esRecurso(e.elemento) && (
            <RecursoEspacioForm key={e.id} {...nav} propuestaId={plan.propuesta.id} espacio={{ ...e, elemento: e.elemento }} initialData={respuestas[e.id]}
              isLocked={!editable} isReadOnly={!esLider} />
          )}
        </div>
      </div>

      {!editable && plan.rol !== "asesor" ? (
        <section className="bg-white border border-border rounded-xl p-5 shadow-xs">
          <p className={`text-sm font-semibold ${estado === "aprobado" ? "text-estado-hecho" : "text-estado-espera"}`}>
            {estado === "aprobado" ? "El protocolo y el plan de trabajo están aprobados por el asesor." : "El protocolo y el plan de trabajo están en revisión del asesor."}
          </p>
        </section>
      ) : (
      <section className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-card-dark">Envío al asesor</h2>
            <p className="text-xs text-muted">
              El protocolo se envía junto con el plan de trabajo, desde la pestaña Plan de trabajo.
              {ratificacion.requerida && " Antes, cada integrante ratifica la versión final: si alguien cambia el protocolo o el plan, hay que volver a ratificar."}
            </p>
          </div>
          {enEquipo && editable && ratificacion.requerida && (
            <button type="button" disabled={pendiente || miFirma?.vigente} onClick={ratificar}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-identidad hover:bg-identidad-hover text-white disabled:opacity-50">
              {miFirma?.vigente ? "Ya ratificaste esta versión" : pendiente ? "Ratificando…" : "Ratificar protocolo y plan"}
            </button>
          )}
        </div>
        {problemas.length + Object.keys(precargas).length > 0 ? (
          <p className="text-sm text-estado-atencion">
            Pendientes del protocolo: {[...Object.keys(precargas).map((id) => `revisar y guardar "${etapa.espacios.find((x) => x.id === id)?.titulo}"`), ...problemas.map((p) => p.mensaje)].join(" · ")}
          </p>
        ) : (
          <p className="text-sm text-estado-hecho font-semibold">El protocolo está completo.</p>
        )}
        {ratificacion.requerida && (
          <ul className="grid sm:grid-cols-3 gap-2">
            {ratificacion.firmas.map((f) => (
              <li key={f.usuarioId} className={`border rounded-lg px-3 py-2 text-xs ${f.vigente ? "border-estado-hecho-borde bg-estado-hecho-fondo text-estado-hecho" : "border-gray-200 text-gray-600"}`}>
                <div className="font-bold text-sm">{f.nombre}</div>
                {f.vigente ? "Ratificó la versión actual" : f.momento ? "Ratificó una versión anterior" : "Sin ratificar"}
              </li>
            ))}
          </ul>
        )}
      </section>
      )}
    </div>
  );
}
