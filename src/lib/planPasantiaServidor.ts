// PS2 (specs/PASANTIA_PESTANAS.md): plan de trabajo de la pasantía para el egresado, de solo lectura. El cronograma de
// actividades por período y subperíodo, con el estado de cada registro, los cambios aprobados en la ejecución y la
// aprobación del asesor. Solo servidor.
import { and, asc, desc, eq, like } from "drizzle-orm";
import { db } from "@/lib/db";
import { actividades, historialEstados, propuestas, registrosActividad, solicitudesCambioActividad, usuarios } from "@/lib/schema";
import { getPeriodosPropuesta } from "@/lib/habilitacionActividades";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { hoyISOElSalvador, rangoSemanaISO } from "@/lib/periodosPasantia";
import { codigoActividad } from "@/lib/revision/revisionCronograma";
import { reconstruirOriginal } from "@/lib/cronogramaOriginalPasantia";

export type CambioActividad = "agregada" | "modificada" | "pospuesta" | "reubicada";

export interface ActividadPlan {
  codigo: string;
  titulo: string;
  descripcion: string;
  estado: string;
  cambio: CambioActividad | null;
}

export interface PeriodoPlan {
  numero: number;
  nombre: string;
  inicio: string | null;
  fin: string | null;
  actual: boolean;
  semanas: { semana: number; inicio: string | null; fin: string | null; actividades: ActividadPlan[] }[];
}

export interface PlanPasantia {
  propuestaId: number;
  titulo: string;
  estado: string;
  enEjecucion: boolean;
  aprobacion: { fecha: string; quien: string | null } | null;
  periodos: PeriodoPlan[];
  cambios: { fecha: string; texto: string }[];
  /** CC8: el cronograma original, reconstruido; null si no hubo cambios aprobados. */
  original: { periodos: PeriodoPlan[]; sinDeshacer: number } | null;
}

const CAMBIO_POR_TIPO: Record<string, CambioActividad> = { modificar: "modificada", posponer: "pospuesta", reubicar: "reubicada" };
const TEXTO_CAMBIO: Record<string, string> = {
  agregar: "Se agregó",
  modificar: "Se modificó",
  eliminar: "Se eliminó",
  posponer: "Se pospuso",
  reubicar: "Se reubicó",
};

export async function planPasantiaDe(propuestaId: number): Promise<PlanPasantia | null> {
  const [prop] = await db.select({ id: propuestas.id, titulo: propuestas.titulo, estado: propuestas.estado, tipo: propuestas.tipo })
    .from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop || prop.tipo !== "pasantia") return null;

  const [reglas, periodosBase, todas, solicitudes, [aprobada]] = await Promise.all([
    reglasPasantiaDePropuesta(propuestaId),
    getPeriodosPropuesta(propuestaId),
    db.select({
      id: actividades.id, periodo: actividades.periodo, semana: actividades.semana, numero: actividades.numero,
      titulo: actividades.titulo, descripcion: actividades.descripcion, estado: registrosActividad.estado,
      eliminada: actividades.eliminada, esNueva: actividades.esNueva,
    })
      .from(actividades)
      .leftJoin(registrosActividad, eq(registrosActividad.actividadId, actividades.id))
      .where(eq(actividades.propuestaId, propuestaId))
      .orderBy(asc(actividades.periodo), asc(actividades.semana), asc(actividades.numero)),
    db.select({
      tipo: solicitudesCambioActividad.tipo, actividadId: solicitudesCambioActividad.actividadId,
      intercambioId: solicitudesCambioActividad.actividadIntercambioId,
      tituloPropuesto: solicitudesCambioActividad.tituloPropuesto, periodoDestino: solicitudesCambioActividad.periodoDestino,
      semanaDestino: solicitudesCambioActividad.semanaDestino, revisado: solicitudesCambioActividad.revisadoEn, origen: solicitudesCambioActividad.origen,
      creada: solicitudesCambioActividad.creadaEn, titulo: actividades.titulo, descripcion: actividades.descripcion,
      periodo: actividades.periodo, semana: actividades.semana, numero: actividades.numero,
    })
      .from(solicitudesCambioActividad)
      .leftJoin(actividades, eq(actividades.id, solicitudesCambioActividad.actividadId))
      .where(and(eq(solicitudesCambioActividad.propuestaId, propuestaId), eq(solicitudesCambioActividad.estado, "aprobada")))
      .orderBy(desc(solicitudesCambioActividad.creadaEn)),
    db.select({ fecha: historialEstados.creadoEn, quien: usuarios.nombreCompleto })
      .from(historialEstados)
      .leftJoin(usuarios, eq(usuarios.id, historialEstados.usuarioId))
      .where(and(eq(historialEstados.propuestaId, propuestaId), like(historialEstados.a, "aprobada%")))
      .orderBy(desc(historialEstados.creadoEn)).limit(1),
  ]);
  const acts = todas.filter((a) => !a.eliminada);

  // Actividades que cambiaron por una solicitud aprobada. La agregada se reconoce por su título y su lugar de destino.
  const cambioDe = new Map<number, CambioActividad>();
  for (const s of solicitudes) {
    if (s.actividadId && CAMBIO_POR_TIPO[s.tipo] && !cambioDe.has(s.actividadId)) cambioDe.set(s.actividadId, CAMBIO_POR_TIPO[s.tipo]);
    if (s.tipo === "agregar") {
      const nueva = acts.find((a) => a.periodo === s.periodoDestino && a.semana === s.semanaDestino && (a.titulo ?? "") === (s.tituloPropuesto ?? ""));
      if (nueva && !cambioDe.has(nueva.id)) cambioDe.set(nueva.id, "agregada");
    }
  }

  const hoy = hoyISOElSalvador();
  type Fila = { id: number; periodo: number; semana: number; numero: number; titulo: string | null; descripcion: string; estado: string | null };
  const armar = (lista: Fila[], conCambio: boolean): PeriodoPlan[] => {
    const periodos: PeriodoPlan[] = periodosBase.filter((p) => p.num <= reglas.periodos).map((p) => ({
      numero: p.num,
      nombre: p.nombre,
      inicio: p.inicio,
      fin: p.fin,
      actual: !!p.inicio && !!p.fin && p.inicio <= hoy && hoy <= p.fin,
      semanas: [],
    }));
    for (const a of [...lista].sort((x, y) => x.periodo - y.periodo || x.semana - y.semana || x.numero - y.numero)) {
      let p = periodos.find((x) => x.numero === a.periodo);
      if (!p) periodos.push((p = { numero: a.periodo, nombre: `Período ${a.periodo}`, inicio: null, fin: null, actual: false, semanas: [] }));
      let s = p.semanas.find((x) => x.semana === a.semana);
      if (!s) {
        const total = periodosBase.find((x) => x.num === a.periodo)?.semanas ?? a.semana;
        const r = p.inicio && p.fin ? rangoSemanaISO(p.inicio, p.fin, a.semana, total) : null;
        p.semanas.push((s = { semana: a.semana, inicio: r?.inicio ?? null, fin: r?.fin ?? null, actividades: [] }));
      }
      s.actividades.push({
        codigo: codigoActividad(a),
        titulo: a.titulo || a.descripcion || "Actividad",
        descripcion: a.titulo ? a.descripcion : "",
        estado: a.estado ?? "pendiente",
        cambio: conCambio ? cambioDe.get(a.id) ?? null : null,
      });
    }
    periodos.sort((a, b) => a.numero - b.numero);
    for (const p of periodos) p.semanas.sort((a, b) => a.semana - b.semana);
    return periodos;
  };
  const periodos = armar(acts, true);

  // CC8: el original, reconstruido deshaciendo los cambios aprobados (null si no hubo cambios).
  let original: PlanPasantia["original"] = null;
  if (solicitudes.length > 0) {
    const r = reconstruirOriginal(
      todas.map((a) => ({ id: a.id, periodo: a.periodo, semana: a.semana, numero: a.numero, eliminada: a.eliminada, esNueva: !!a.esNueva, titulo: a.titulo })),
      solicitudes.map((s) => ({ tipo: s.tipo, actividadId: s.actividadId, intercambioId: s.intercambioId, periodoDestino: s.periodoDestino, semanaDestino: s.semanaDestino, tituloPropuesto: s.tituloPropuesto, origen: s.origen, revisado: s.revisado ?? s.creada })),
    );
    const porId = new Map(todas.map((a) => [a.id, a]));
    original = {
      periodos: armar(r.actividades.map((o) => ({ ...porId.get(o.id)!, ...o, estado: null })), false),
      sinDeshacer: r.sinDeshacer,
    };
  }

  // El texto describe el resultado: la posición de la actividad hoy, que ya refleja el cambio aplicado (11-dic-2026).
  const tituloDe = new Map(acts.map((a) => [a.id, a.titulo || a.descripcion || "actividad"]));
  const cambios = solicitudes.map((s) => {
    const nombre = `«${s.titulo || s.descripcion || "actividad"}»`;
    const ahora = s.periodo && !(s.tipo === "eliminar") ? `; ahora es la ${codigoActividad({ periodo: s.periodo, semana: s.semana!, numero: s.numero! })}` : "";
    let texto: string;
    if (s.tipo === "agregar") texto = `${TEXTO_CAMBIO.agregar} «${s.tituloPropuesto ?? "actividad"}»${s.periodoDestino ? ` en el período ${s.periodoDestino}, subperíodo ${s.semanaDestino}` : ""}.`;
    else if (s.tipo === "reubicar" && s.intercambioId) texto = `${TEXTO_CAMBIO.reubicar} ${nombre}: intercambió su lugar con «${tituloDe.get(s.intercambioId) ?? "otra actividad"}»${ahora}.`;
    else if (s.tipo === "eliminar") texto = `${TEXTO_CAMBIO.eliminar} ${nombre}.`;
    else texto = `${TEXTO_CAMBIO[s.tipo] ?? "Se cambió"} ${nombre}${ahora}.`;
    return { fecha: (s.revisado ?? s.creada).toISOString(), texto };
  });

  return {
    propuestaId,
    titulo: prop.titulo ?? "",
    estado: prop.estado,
    enEjecucion: prop.estado === "en_ejecucion" || prop.estado === "finalizada",
    aprobacion: aprobada?.fecha ? { fecha: aprobada.fecha.toISOString(), quien: aprobada.quien } : null,
    periodos,
    cambios,
    original,
  };
}
