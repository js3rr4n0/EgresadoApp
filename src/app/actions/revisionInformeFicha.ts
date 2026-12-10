"use server";
// Revisión del informe de período con fichas (R4f, specs/fichas/REVISION_ASESOR.md §6): la rúbrica de proyecto e
// investigación (14 puntos), las casillas del informe que marca el asesor y sus preguntas para el decanato.

import { fechaEntregaInforme } from "@/lib/entregaInforme";
import { trabajoHabilitado } from "@/lib/reglasCohorteServidor";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { informesPlan } from "@/lib/schema";
import { getEjecucionProyecto, type DatosEjecucion } from "./ejecucionProyecto";
import { armarInformePeriodo } from "@/lib/fichas/informePeriodo";
import { aplanar } from "@/lib/fichas/planTrabajo";
import { entradasBitacora } from "@/lib/fichas/bitacora";
import { elementoDe, TEXTOS_ELEMENTO } from "@/lib/fichas/elementosEjecucion";
import { palabrasDudosas } from "@/lib/ortografia";
import { rubricaPeriodoFicha } from "@/lib/revision/rubricaFichas";
import type { PuntoRubrica } from "@/lib/revision/rubricaPasantia";
import type { ObservacionRubrica } from "@/lib/revision/configRevision";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion } from "@/lib/fichas/tipos";
import { CATEGORIAS_COMENTARIO, leerComentarios, validarComentariosCompletos, type ComentariosDecanato } from "@/lib/comentariosAsesor";
import { registrarEvento } from "@/lib/bitacora";

type Resultado<T = object> = ({ success: true } & T) | { success: false; error: string };

export interface RevisionInformePeriodo {
  periodo: number;
  estado: string;
  comentarioAsesor: string | null;
  puedeRevisar: boolean;
  /** proyecto | investigacion: define las preguntas para el decanato. */
  modalidad: string;
  rubrica: PuntoRubrica[];
  casillas: { opciones: ObservacionRubrica[]; marcadas: string[] };
  /** Preguntas del asesor para el decanato (Q3), si la ficha las pide. */
  decanato: { inicial: ComentariosDecanato } | null;
}

/** Casillas marcadas, solo las que la ficha tiene. */
function leerCasillas(v: unknown, ids: string[]): string[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ids.includes(x)))] : [];
}

async function filaGeneral(propuestaId: number, periodo: number) {
  const [fila] = await db.select().from(informesPlan).where(and(eq(informesPlan.propuestaId, propuestaId), eq(informesPlan.periodo, periodo), isNull(informesPlan.egresadoId)));
  return fila ?? null;
}

async function decanatoActivo(propuestaId: number) {
  const ficha = await fichaDePropuesta(propuestaId);
  return !!ficha?.definicion.etapas.find(esEtapaEjecucion)?.informe.comentariosDecanato?.activo;
}

/** Rúbrica del informe de período (14 puntos): lo que el sistema comprueba y las casillas marcadas. */
async function rubricaDelPeriodo(datos: DatosEjecucion, periodo: number, fila: typeof informesPlan.$inferSelect | null): Promise<PuntoRubrica[]> {
  const { plan, registros, periodos, reglas, entregas, revision } = datos;
  const arbol = plan.plan.arbol;
  const codigo = new Map(aplanar(arbol).map((n) => [n.id, n.codigo]));
  const inf = armarInformePeriodo({ arbol, columnas: plan.columnas, periodo, registros, integrante: null, arrastre: reglas.avance });
  const delPeriodo = registros.filter((r) => r.periodo === periodo && (r.estado === "enviado" || r.estado === "aprobado"));
  const cod = (id: string) => codigo.get(id) ?? id;
  const componente = (nodoId: string) => elementoDe(arbol, nodoId)?.componente;

  // Casillas de las actividades del período (R2) y en qué actividades se marcaron.
  const observadas: Record<string, string[]> = {};
  for (const r of delPeriodo) for (const id of r.comentariosRevision?.estandar ?? []) (observadas[id] ??= []).push(cod(r.nodoId));

  const hasta = periodos[periodo - 1]?.hasta ?? null;
  // 10-dic-2026: a tiempo hasta el cierre del período más el margen (lib/entregaInforme.ts).
  const enviado = fila?.enviadoEn.toLocaleDateString("en-CA", { timeZone: "America/El_Salvador" });
  const cumplimiento = !fila ? null : !hasta || enviado! <= fechaEntregaInforme(hasta) ? "a_tiempo" : "tarde";
  const dudosas = [...new Set((await Promise.all(delPeriodo.map((r) => palabrasDudosas(r.acciones, r.resultado, r.marcoTeorico)))).flat())];

  return rubricaPeriodoFicha({
    investigacion: plan.propuesta.tipo === "investigacion",
    cumplimiento,
    sinRegistro: inf.filas.filter((f) => f.hoja && !f.registro).map((f) => f.codigo),
    sinAvance: inf.filas.filter((f) => f.registro && f.registro.avance === null).map((f) => f.codigo),
    avanceTrabajo: Math.round(inf.avanceProyecto),
    presupuestoEjecutado: plan.etapa.presupuesto.activo ? inf.totalPeriodo : null,
    sinEvidencia: datos.evidencias.max > 0 ? delPeriodo.filter((r) => r.evidencias.length === 0).map((r) => cod(r.nodoId)) : [],
    sinResultado: delPeriodo.filter((r) => !r.resultado.trim()).map((r) => cod(r.nodoId)),
    conclusionesParciales: delPeriodo.filter((r) => { const c = componente(r.nodoId); return !!c && TEXTOS_ELEMENTO[c].conclusion; }).length,
    metodos: delPeriodo.filter((r) => componente(r.nodoId) === "metodologia").length,
    productos: entregas.filter((e) => e.periodo === periodo && (e.estado === "enviado" || e.estado === "aprobado")).length,
    bitacora: entradasBitacora({ arbol, registros, entregas, periodo }).length,
    dudosas,
    arrastradas: inf.filas.filter((f) => f.vieneDe !== null).map((f) => f.codigo),
    sinDeclaracion: delPeriodo.filter((r) => !r.declaracionAutoriaEn).map((r) => cod(r.nodoId)),
    observaciones: revision.observaciones,
    observadas,
    casillas: revision.observacionesInforme,
    marcadas: leerCasillas(fila?.casillasAsesor, revision.observacionesInforme.map((o) => o.id)),
  });
}

/** Lo que necesita la pantalla del asesor para revisar el informe general de un período. */
export async function getRevisionInformePeriodo(propuestaId: number, periodo: number): Promise<Resultado<{ revision: RevisionInformePeriodo }>> {
  try {
    const res = await getEjecucionProyecto(propuestaId);
    if (!res.success) return { success: false, error: res.error };
    const { plan, revision } = res.datos;
    if (plan.rol !== "asesor") return { success: false, error: "Solo el asesor asignado revisa el informe." };
    const fila = await filaGeneral(propuestaId, periodo);
    return {
      success: true,
      revision: {
        periodo,
        estado: fila?.estado ?? "sin_entregar",
        comentarioAsesor: fila?.comentarioAsesor ?? null,
        puedeRevisar: fila?.estado === "enviado",
        modalidad: plan.propuesta.tipo,
        rubrica: await rubricaDelPeriodo(res.datos, periodo, fila),
        casillas: { opciones: revision.observacionesInforme, marcadas: leerCasillas(fila?.casillasAsesor, revision.observacionesInforme.map((o) => o.id)) },
        decanato: (await decanatoActivo(propuestaId)) ? { inicial: leerComentarios(fila?.comentariosDecanato) } : null,
      },
    };
  } catch (e) {
    console.error("Error getRevisionInformePeriodo:", e);
    return { success: false, error: "No se pudo cargar la revisión del informe." };
  }
}

async function informeEnRevision(propuestaId: number, periodo: number) {
  const res = await getEjecucionProyecto(propuestaId);
  if (!res.success) return { error: res.error };
  if (res.datos.plan.rol !== "asesor") return { error: "Solo el asesor asignado revisa el informe." };
  const fila = await filaGeneral(propuestaId, periodo);
  if (!fila || fila.estado !== "enviado") return { error: "El informe no está pendiente de revisión." };
  return { datos: res.datos, fila };
}

/** Guarda las casillas del informe que marcó el asesor (lo que el sistema no puede comprobar). */
export async function guardarCasillasInformePeriodo(propuestaId: number, periodo: number, ids: string[]): Promise<Resultado<{ casillas: string[] }>> {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const r = await informeEnRevision(propuestaId, periodo);
    if ("error" in r) return { success: false, error: r.error ?? "No autorizado." };
    const casillas = leerCasillas(ids, r.datos.revision.observacionesInforme.map((o) => o.id));
    await db.update(informesPlan).set({ casillasAsesor: casillas }).where(eq(informesPlan.id, r.fila.id));
    revalidatePath(`/asesor/ejecucion/${propuestaId}/informe`);
    return { success: true, casillas };
  } catch (e) {
    console.error("Error guardarCasillasInformePeriodo:", e);
    return { success: false, error: "No se pudieron guardar las casillas." };
  }
}

/** Guarda (borrador o completas) las respuestas del asesor para el decanato del informe del período. */
export async function guardarComentariosDecanatoPeriodo(propuestaId: number, periodo: number, datos: ComentariosDecanato): Promise<Resultado> {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitado(propuestaId, "informe_final");
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const r = await informeEnRevision(propuestaId, periodo);
    if ("error" in r) return { success: false, error: r.error ?? "No autorizado." };
    const limpio: ComentariosDecanato = {
      respuestas: Object.fromEntries(CATEGORIAS_COMENTARIO.map((c) => [c.id, (datos.respuestas?.[c.id] || "").trim()])),
      general: (datos.general || "").trim(),
    };
    await db.update(informesPlan).set({ comentariosDecanato: limpio }).where(eq(informesPlan.id, r.fila.id));
    await registrarEvento({
      propuestaId,
      actorId: r.datos.plan.miId,
      actorRol: "asesor",
      tipo: "comentarios_asesor",
      descripcion: `Registró sus comentarios para el decanato del informe del período ${periodo} (${validarComentariosCompletos(limpio, r.datos.plan.propuesta.tipo).length === 0 ? "completos" : "en borrador"}).`,
      referencia: `informe:${periodo}`,
      agruparMinutos: 60,
    });
    revalidatePath(`/asesor/ejecucion/${propuestaId}/informe`);
    return { success: true };
  } catch (e) {
    console.error("Error guardarComentariosDecanatoPeriodo:", e);
    return { success: false, error: "No se pudieron guardar los comentarios." };
  }
}
