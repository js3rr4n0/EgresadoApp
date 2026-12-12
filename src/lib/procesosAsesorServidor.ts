import "server-only";
// Panel del asesor (specs/DASHBOARD_ASESOR.md, S1): cada proceso del asesor con su etapa, el conteo de los 21 días desde
// la presentación y los requisitos con quién debe actuar. Usa el mismo cálculo que el informe del administrador.

import { and, eq, inArray, isNotNull, notInArray, type SQL } from "drizzle-orm";
import { db } from "@/lib/db";
import { carreras, empresas, historialEstados, integrantesProyecto, periodos, propuestas, usuarios } from "@/lib/schema";
import { calcularPreEjecucion, isoDia, DIAS_PREEJECUCION } from "@/lib/seguimientoCohortes";
import { datosPreEjecucion } from "@/lib/preEjecucionServidor";
import { compararUrgencia, etapaDe, pendientesAsesor, pestanaDe, requisitosProceso, type EtapaProceso, type RequisitoProceso } from "@/lib/procesosAsesor";

export interface ProcesoAsesor {
  id: number;
  numero: number;
  tipo: string;
  titulo: string;
  estado: string;
  etapa: EtapaProceso;
  pestana: "propuesta" | "ejecucion";
  egresados: string[];
  carnet: string | null;
  carrera: string;
  empresa: string | null;
  cohorte: string;
  /** Inicio del conteo (presentación), AAAA-MM-DD. */
  presentacion: string | null;
  aprobacion: string | null;
  /** Solo antes de la ejecución. */
  dias: { transcurridos: number; restantes: number; retraso: number; total: number } | null;
  requisitos: RequisitoProceso[];
  pendientesAsesor: number;
  asesorId: number | null;
  /** La propuesta volvió con los ajustes que pidió el asesor (para destacarla en la revisión). */
  reenviada: boolean;
}

const COLUMNAS_PROCESO = {
  id: propuestas.id,
  numero: propuestas.numero,
  tipo: propuestas.tipo,
  titulo: propuestas.titulo,
  estado: propuestas.estado,
  supervisorId: propuestas.supervisorId,
  enviadaEn: propuestas.enviadaEn,
  fechaAprobacion: propuestas.fechaAprobacion,
  egresadoId: propuestas.egresadoId,
  empresaId: propuestas.empresaId,
  periodoId: propuestas.periodoId,
  asesorId: propuestas.asesorId,
};

const leerFilas = (condicion: SQL | undefined) => db.select(COLUMNAS_PROCESO).from(propuestas).where(condicion);

export async function procesosAsesor(asesorId: number): Promise<ProcesoAsesor[]> {
  return armarProcesos(await leerFilas(and(eq(propuestas.asesorId, asesorId), notInArray(propuestas.estado, ["anulada", "rechazada"]))));
}

/**
 * Seguimiento del coordinador (specs/SEGUIMIENTO_COORDINADOR.md, G1): los mismos procesos, pero de una lista de
 * propuestas ya filtrada por el alcance. Solo las que tienen asesor.
 */
export async function procesosDePropuestas(ids: number[], opciones: { incluirFinalizados?: boolean } = {}): Promise<ProcesoAsesor[]> {
  if (!ids.length) return [];
  return armarProcesos(await leerFilas(and(inArray(propuestas.id, ids), isNotNull(propuestas.asesorId), notInArray(propuestas.estado, ["anulada", "rechazada"]))), opciones);
}

type FilaProceso = Awaited<ReturnType<typeof leerFilas>>[number];

async function armarProcesos(props: FilaProceso[], opciones: { incluirFinalizados?: boolean } = {}): Promise<ProcesoAsesor[]> {
  if (!props.length) return [];
  const hoy = isoDia(new Date());
  const ids = props.map((p) => p.id);

  const [lideres, miembros, emps, cohortes, datos, reenvios] = await Promise.all([
    db
      .select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, carrera: carreras.nombre })
      .from(usuarios)
      .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
      .where(inArray(usuarios.id, [...new Set(props.map((p) => p.egresadoId))])),
    db
      .select({ propuestaId: integrantesProyecto.propuestaId, nombre: usuarios.nombreCompleto })
      .from(integrantesProyecto)
      .innerJoin(usuarios, eq(usuarios.id, integrantesProyecto.egresadoId))
      .where(and(inArray(integrantesProyecto.propuestaId, ids), eq(integrantesProyecto.estado, "aceptado"))),
    db.select({ id: empresas.id, nombre: empresas.nombre }).from(empresas).where(inArray(empresas.id, [...new Set(props.map((p) => p.empresaId).filter((x): x is number => x != null))].concat(-1))),
    db.select().from(periodos).where(inArray(periodos.id, [...new Set(props.map((p) => p.periodoId))])),
    datosPreEjecucion(props, hoy),
    db.selectDistinct({ propuestaId: historialEstados.propuestaId }).from(historialEstados)
      .where(and(inArray(historialEstados.propuestaId, ids), eq(historialEstados.a, "ajustes_completados"))),
  ]);
  const reenviadas = new Set(reenvios.map((r) => r.propuestaId));

  const lista: ProcesoAsesor[] = [];
  for (const p of props) {
    const etapa = etapaDe(p.estado);
    // CF5: el detalle de un proceso finalizado (impresión autorizada) se sigue mostrando como su ejecución.
    const pestana = pestanaDe(etapa) ?? (opciones.incluirFinalizados && p.estado === "finalizada" ? "ejecucion" : null);
    if (!pestana) continue;
    const d = datos.get(p.id)!;
    const lider = lideres.find((l) => l.id === p.egresadoId);
    const cohorte = cohortes.find((c) => c.id === p.periodoId);
    const requisitos = requisitosProceso(p.tipo, d.requisitos, d.estadoPlan, { propuestaId: p.id, reenviado: d.planReenviado });
    let dias: ProcesoAsesor["dias"] = null;
    if (pestana === "propuesta" && d.presentacion && cohorte) {
      const c = calcularPreEjecucion({ fechaAprobacion: d.presentacion, inicioEjecucion: null, requisitos: d.requisitos, cohorte }, hoy);
      dias = { transcurridos: c.diasTranscurridos, restantes: c.diasRestantes, retraso: c.diasRetraso, total: DIAS_PREEJECUCION };
    }
    lista.push({
      id: p.id,
      numero: p.id, // número de la propuesta (su id), como en toda la app
      tipo: p.tipo,
      titulo: p.titulo || `Propuesta #${p.id}`,
      estado: p.estado,
      etapa,
      pestana,
      egresados: [lider?.nombre ?? "Egresado", ...miembros.filter((m) => m.propuestaId === p.id).map((m) => m.nombre)].filter((x, i, a) => a.indexOf(x) === i),
      carnet: lider?.carnet ?? null,
      carrera: lider?.carrera ?? "Sin carrera",
      empresa: emps.find((e) => e.id === p.empresaId)?.nombre ?? null,
      cohorte: cohorte?.nombre ?? "",
      presentacion: d.presentacion,
      aprobacion: d.aprobacion,
      dias,
      requisitos,
      pendientesAsesor: pendientesAsesor(etapa, requisitos),
      asesorId: p.asesorId,
      reenviada: reenviadas.has(p.id),
    });
  }
  return lista.sort((a, b) => compararUrgencia({ ...a, diasRestantes: a.dias?.restantes ?? null }, { ...b, diasRestantes: b.dias?.restantes ?? null }));
}
