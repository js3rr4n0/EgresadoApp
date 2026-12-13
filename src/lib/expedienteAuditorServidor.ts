import "server-only";
// Rol Auditor (specs/ROL_AUDITOR.md): datos de su panel. Solo lee.
//   - AU2: cohortes cerradas (pasó el fin del período administrativo) y trabajos concluidos (informe final aprobado),
//     una fila por egresado, con sus datos de identificación.
//   - AU3: datos y documentos del expediente de un trabajo; qué se descarga de cada uno.
//   - AU4: la propuesta original (copia congelada o versión final), el primer contacto, los informes de período y el
//     dictamen final se descargan en Word (src/lib/expedienteWord.ts).

import { and, asc, desc, eq, inArray, lt, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  carreras,
  carrerasSedes,
  documentosPropuesta,
  facultades,
  historialEstados,
  informesFinalesFicha,
  informesMensuales,
  informesPlan,
  informesPrimerContacto,
  integrantesProyecto,
  periodos,
  propuestas,
  propuestasOriginales,
  usuarios,
} from "@/lib/schema";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion, esEtapaInformeFinal } from "@/lib/fichas/tipos";
import { getSession } from "@/lib/session";
import { estadoInformeFinal } from "@/lib/reglasCohorteServidor";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

/** ¿La sesión es de un auditor? */
export async function esAuditor(): Promise<boolean> {
  const session = await getSession();
  return session?.rol === "auditor";
}

export interface CohorteCerrada {
  id: number;
  nombre: string;
  /** Fin del período administrativo (fecha 6), YYYY-MM-DD. */
  cierre: string;
}

/** Cohortes cerradas: ya pasó su fin del período administrativo (respuesta A). La más reciente primero. */
export async function cohortesCerradas(): Promise<CohorteCerrada[]> {
  const filas = await db
    .select({ id: periodos.id, nombre: periodos.nombre, cierre: periodos.finPeriodoAdministrativo })
    .from(periodos)
    .where(lt(periodos.finPeriodoAdministrativo, hoyISOElSalvador()))
    .orderBy(desc(periodos.finPeriodoAdministrativo), desc(periodos.id));
  return filas.map((f) => ({ ...f, cierre: String(f.cierre) }));
}

export interface OpcionFiltro {
  id: number;
  nombre: string;
}

export async function facultadesFiltro(): Promise<OpcionFiltro[]> {
  return db.select({ id: facultades.id, nombre: facultades.nombre }).from(facultades).orderBy(asc(facultades.nombre));
}

/** Carreras que se ofrecen en la facultad (la propia y las de sede, como Ilobasco). */
export async function carrerasFiltro(facultadId: number): Promise<OpcionFiltro[]> {
  const sedes = db.select({ id: carrerasSedes.carreraId }).from(carrerasSedes).where(eq(carrerasSedes.facultadId, facultadId));
  return db
    .select({ id: carreras.id, nombre: carreras.nombre })
    .from(carreras)
    .where(or(eq(carreras.facultadId, facultadId), inArray(carreras.id, sedes)))
    .orderBy(asc(carreras.nombre));
}

/** Estados en los que un trabajo puede haber concluido (el informe final solo existe en ejecución). */
const ESTADOS_CON_INFORME_FINAL = ["aprobada", "primer_contacto_completado", "en_ejecucion", "finalizada"];

export interface EgresadoConcluido {
  propuestaId: number;
  egresadoId: number;
  nombre: string;
  carnet: string | null;
  carreraId: number | null;
  carrera: string | null;
  facultadId: number | null;
  modalidad: string;
  asesor: string | null;
  coordinador: string | null;
  /** Inicio de la ejecución, YYYY-MM-DD (paso a «en ejecución» en el historial). */
  inicio: string | null;
  /** Aprobación del informe final, YYYY-MM-DD. */
  conclusion: string | null;
  /** Otros integrantes del mismo trabajo (en equipo). */
  companeros: string[];
}

/** Día en El Salvador (UTC−6) de un instante. */
const diaSV = (d: Date) => new Date(d.getTime() - 6 * 3_600_000).toISOString().slice(0, 10);

/**
 * AU2: trabajos concluidos de una cohorte cerrada, una fila por egresado (en equipo, una por integrante). Filtra por la
 * facultad y la carrera de cada egresado. Devuelve [] si la cohorte no está cerrada.
 */
export async function egresadosConcluidos(periodoId: number): Promise<EgresadoConcluido[]> {
  const cerrada = (await cohortesCerradas()).some((c) => c.id === periodoId);
  if (!cerrada) return [];

  const props = await db
    .select({ id: propuestas.id, tipo: propuestas.tipo, egresadoId: propuestas.egresadoId, asesorId: propuestas.asesorId, coordinadorId: propuestas.coordinadorId })
    .from(propuestas)
    .where(and(eq(propuestas.periodoId, periodoId), inArray(propuestas.estado, ESTADOS_CON_INFORME_FINAL)));
  const informes = await Promise.all(props.map(async (p) => ({ p, informe: await estadoInformeFinal(p.id, p.tipo) })));
  const concluidas = informes.filter((x) => x.informe.terminado);
  if (!concluidas.length) return [];
  const ids = concluidas.map((x) => x.p.id);

  const [integrantes, inicios] = await Promise.all([
    db
      .select({ propuestaId: integrantesProyecto.propuestaId, egresadoId: integrantesProyecto.egresadoId })
      .from(integrantesProyecto)
      .where(and(inArray(integrantesProyecto.propuestaId, ids), inArray(integrantesProyecto.estado, ["aceptado", "concluido"]))),
    db
      .select({ propuestaId: historialEstados.propuestaId, creadoEn: historialEstados.creadoEn })
      .from(historialEstados)
      .where(and(inArray(historialEstados.propuestaId, ids), eq(historialEstados.a, "en_ejecucion")))
      .orderBy(asc(historialEstados.creadoEn)),
  ]);

  const miembros = new Map<number, number[]>();
  for (const { p } of concluidas) miembros.set(p.id, [p.egresadoId]);
  for (const i of integrantes) {
    const lista = miembros.get(i.propuestaId)!;
    if (!lista.includes(i.egresadoId)) lista.push(i.egresadoId);
  }
  const idsPersonas = [...new Set([...[...miembros.values()].flat(), ...concluidas.flatMap(({ p }) => [p.asesorId, p.coordinadorId].filter((x): x is number => !!x))])];
  const personas = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, carreraId: usuarios.carreraId, carrera: carreras.nombre, facultadId: usuarios.facultadId, facultadCarrera: carreras.facultadId })
    .from(usuarios)
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(inArray(usuarios.id, idsPersonas));
  const persona = new Map(personas.map((p) => [p.id, p]));

  const filas: EgresadoConcluido[] = [];
  for (const { p, informe } of concluidas) {
    const lista = miembros.get(p.id)!;
    const inicio = inicios.find((h) => h.propuestaId === p.id);
    for (const egresadoId of lista) {
      const e = persona.get(egresadoId);
      if (!e) continue;
      filas.push({
        propuestaId: p.id,
        egresadoId,
        nombre: e.nombre,
        carnet: e.carnet,
        carreraId: e.carreraId,
        carrera: e.carrera,
        facultadId: e.facultadId ?? e.facultadCarrera,
        modalidad: p.tipo,
        asesor: p.asesorId ? persona.get(p.asesorId)?.nombre ?? null : null,
        coordinador: p.coordinadorId ? persona.get(p.coordinadorId)?.nombre ?? null : null,
        inicio: inicio ? diaSV(inicio.creadoEn) : null,
        conclusion: informe.aprobadoEn,
        companeros: lista.filter((x) => x !== egresadoId).map((x) => persona.get(x)?.nombre ?? "").filter(Boolean),
      });
    }
  }
  return filas.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Quita tildes y pasa a minúsculas, para buscar por nombre. */
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function filtrarConcluidos(filas: EgresadoConcluido[], f: { facultad?: number | null; carrera?: number | null; buscar?: string }): EgresadoConcluido[] {
  const q = normalizar(f.buscar?.trim() ?? "");
  return filas.filter(
    (x) =>
      (!f.facultad || x.facultadId === f.facultad) &&
      (!f.carrera || x.carreraId === f.carrera) &&
      (!q || normalizar(x.nombre).includes(q) || normalizar(x.carnet ?? "").includes(q)),
  );
}

/**
 * Guarda del expediente: la sesión es de un auditor y el trabajo concluyó en una cohorte cerrada. Devuelve la cohorte
 * del trabajo o null.
 */
export async function puedeVerExpediente(propuestaId: number): Promise<{ periodoId: number } | null> {
  if (!(await esAuditor())) return null;
  const [p] = await db.select({ periodoId: propuestas.periodoId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!p) return null;
  return (await egresadosConcluidos(p.periodoId)).some((x) => x.propuestaId === propuestaId) ? p : null;
}

// ───────────── Expediente (AU3) ─────────────

/** Archivos subidos que entran al expediente (respuesta 6), en su orden. */
export const ARCHIVOS_EXPEDIENTE: Record<string, string> = {
  propuesta_aceptada: "Propuesta ajustada o aceptada",
  dictamen_propuesta: "Dictamen de la propuesta",
  plan_trabajo_firmado: "Plan de trabajo firmado",
  dictamen_plan_trabajo: "Dictamen del plan de trabajo",
};

/**
 * Cómo está un documento del expediente:
 *   - disponible: se descarga (los generados se arman en Word al descargarlos, AU4);
 *   - no_entregado: no existe;
 *   - no_aplica: no corresponde a este trabajo (por ejemplo, el primer contacto sin supervisor).
 */
export type EstadoDocExpediente = "disponible" | "no_entregado" | "no_aplica";

export interface DocumentoExpediente {
  /** Clave de la descarga: /api/auditor/expediente/[propuestaId]/[clave]. */
  clave: string;
  nombre: string;
  estado: EstadoDocExpediente;
  /** Fecha del documento (subida, envío, aprobación), ISO. */
  fecha: string | null;
  queFecha?: string;
  /** «PDF», «Word»… */
  formato?: string;
  nota?: string;
}

export interface GrupoExpediente {
  clave: "propuesta" | "plan" | "ejecucion" | "cierre";
  nombre: string;
  documentos: DocumentoExpediente[];
}

const iso = (d: Date | string | null | undefined) => (d ? (typeof d === "string" ? d : d.toISOString()) : null);

/** Formato de un archivo guardado como data URL o con su nombre. */
function formatoArchivo(url: string, nombre: string | null): string {
  const mime = /^data:([^;,]+)/.exec(url)?.[1] ?? "";
  const ext = (nombre?.split(".").pop() ?? "").toLowerCase();
  if (mime === "application/pdf" || ext === "pdf") return "PDF";
  if (mime.includes("word") || ext === "docx" || ext === "doc") return "Word";
  if (mime.startsWith("image/")) return "Imagen";
  return ext ? ext.toUpperCase() : "Archivo";
}

/**
 * AU3: los documentos del expediente (respuesta 6), agrupados como en el «Expediente» del coordinador: propuesta original,
 * propuesta ajustada o aceptada, dictámenes, informe de primer contacto, plan firmado, informes de período, informe
 * final y otros dictámenes. Quien llama ya pasó por `puedeVerExpediente`.
 */
export async function documentosExpediente(propuestaId: number): Promise<GrupoExpediente[]> {
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const pasantia = prop.tipo === "pasantia";

  const [archivos, [contacto], mensuales, delPlan, [final], ficha, reglas, [original]] = await Promise.all([
    db.select({ tipo: documentosPropuesta.tipo, url: documentosPropuesta.archivoUrl, nombre: documentosPropuesta.nombreArchivo, subidoEn: documentosPropuesta.subidoEn }).from(documentosPropuesta).where(eq(documentosPropuesta.propuestaId, propuestaId)),
    db.select({ estado: informesPrimerContacto.estado, enviadoEn: informesPrimerContacto.enviadoEn }).from(informesPrimerContacto).where(eq(informesPrimerContacto.propuestaId, propuestaId)),
    db.select({ numero: informesMensuales.numero, estado: informesMensuales.estado, enviadoEn: informesMensuales.enviadoEn, revisadoEn: informesMensuales.revisadoEn }).from(informesMensuales).where(eq(informesMensuales.propuestaId, propuestaId)).orderBy(asc(informesMensuales.numero)),
    db.select({ periodo: informesPlan.periodo, egresadoId: informesPlan.egresadoId, estado: informesPlan.estado, enviadoEn: informesPlan.enviadoEn, revisadoEn: informesPlan.revisadoEn }).from(informesPlan).where(eq(informesPlan.propuestaId, propuestaId)).orderBy(asc(informesPlan.periodo), desc(informesPlan.enviadoEn)),
    db.select({ estado: informesFinalesFicha.estado, entregadoEn: informesFinalesFicha.entregadoEn, aprobadoEn: informesFinalesFicha.aprobadoEn, comentarioFinal: informesFinalesFicha.comentarioFinal }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId)),
    pasantia ? Promise.resolve(null) : fichaDePropuesta(propuestaId).catch(() => null),
    pasantia ? reglasPasantiaDePropuesta(propuestaId) : Promise.resolve(null),
    db.select({ enviadaEn: propuestasOriginales.enviadaEn }).from(propuestasOriginales).where(eq(propuestasOriginales.propuestaId, propuestaId)),
  ]);

  const archivo = (tipo: string): DocumentoExpediente => {
    const a = archivos.find((x) => x.tipo === tipo);
    if (a && !a.url.startsWith("data:")) return { clave: tipo, nombre: ARCHIVOS_EXPEDIENTE[tipo], estado: "no_entregado", fecha: iso(a.subidoEn), queFecha: "Registrado", nota: "El archivo no quedó guardado en el sistema." };
    return a
      ? { clave: tipo, nombre: ARCHIVOS_EXPEDIENTE[tipo], estado: "disponible", fecha: iso(a.subidoEn), queFecha: "Subido", formato: formatoArchivo(a.url, a.nombre) }
      : { clave: tipo, nombre: ARCHIVOS_EXPEDIENTE[tipo], estado: "no_entregado", fecha: null };
  };

  const grupoPropuesta: GrupoExpediente = {
    clave: "propuesta",
    nombre: "Propuesta",
    documentos: [
      original
        ? { clave: "propuesta_original", nombre: "Propuesta original", estado: "disponible", fecha: iso(original.enviadaEn), queFecha: "Enviada", formato: "Word" }
        : prop.enviadaEn
          ? { clave: "propuesta_original", nombre: "Propuesta original", estado: "disponible", fecha: iso(prop.enviadaEn), queFecha: "Enviada", formato: "Word", nota: "No se guardó la copia del primer envío: se descarga la versión final." }
          : { clave: "propuesta_original", nombre: "Propuesta original", estado: "no_entregado", fecha: null },
      archivo("propuesta_aceptada"),
      archivo("dictamen_propuesta"),
    ],
  };

  const grupoPlan: GrupoExpediente = { clave: "plan", nombre: "Plan de trabajo", documentos: [archivo("plan_trabajo_firmado"), archivo("dictamen_plan_trabajo")] };

  const ejecucion: DocumentoExpediente[] = [
    contacto?.estado === "enviado"
      ? { clave: "primer_contacto", nombre: "Informe de primer contacto", estado: "disponible", fecha: iso(contacto.enviadoEn), queFecha: "Enviado", formato: "Word" }
      : prop.supervisorId || contacto
        ? { clave: "primer_contacto", nombre: "Informe de primer contacto", estado: "no_entregado", fecha: null }
        : { clave: "primer_contacto", nombre: "Informe de primer contacto", estado: "no_aplica", fecha: null, nota: "Trabajó sin supervisor empresarial." },
  ];
  const cierre: DocumentoExpediente[] = [];

  if (pasantia) {
    // Informes mensuales: del 1 al penúltimo son de período; el último es el informe final.
    const total = reglas!.periodos;
    for (let n = 1; n <= total; n++) {
      const fila = mensuales.find((m) => m.numero === n);
      const esFinal = n === total;
      const nombre = esFinal ? "Informe final" : `Informe mensual #${n}`;
      const doc: DocumentoExpediente =
        fila && fila.estado !== "redactando"
          ? {
              clave: `informe:${n}`,
              nombre,
              estado: "disponible",
              fecha: fila.estado === "aprobado" ? iso(fila.revisadoEn) : iso(fila.enviadoEn),
              queFecha: fila.estado === "aprobado" ? "Aprobado" : "Enviado",
              formato: "Word",
            }
          : { clave: `informe:${n}`, nombre, estado: "no_entregado", fecha: null };
      (esFinal ? cierre : ejecucion).push(doc);
    }
  } else {
    // Informes de período del plan (el general del trabajo; en equipo, el de cualquier integrante si no hay general)
    const etapas = ficha?.definicion.etapas ?? [];
    const planeados = etapas.find(esEtapaEjecucion)?.periodos ?? 0;
    const numeros = [...new Set([...Array.from({ length: planeados }, (_, i) => i + 1), ...delPlan.map((x) => x.periodo)])].sort((a, b) => a - b);
    const conFinal = etapas.some(esEtapaInformeFinal);
    for (const n of numeros) {
      const filas = delPlan.filter((x) => x.periodo === n);
      const vigente = filas.find((x) => x.estado === "aprobado" && x.egresadoId === null) ?? filas.find((x) => x.estado === "aprobado") ?? filas[0];
      // Sin etapa «Informe final», el informe del último período hace de informe final (D3).
      const esFinal = !conFinal && n === numeros[numeros.length - 1];
      const doc: DocumentoExpediente = vigente
        ? {
            clave: `periodo:${n}`,
            nombre: esFinal ? `Informe final (informe del período ${n})` : `Informe del período ${n}`,
            estado: "disponible",
            fecha: vigente.estado === "aprobado" ? iso(vigente.revisadoEn) : iso(vigente.enviadoEn),
            queFecha: vigente.estado === "aprobado" ? "Aprobado" : "Enviado",
            formato: "Word",
          }
        : { clave: `periodo:${n}`, nombre: `Informe del período ${n}`, estado: "no_entregado", fecha: null };
      (esFinal ? cierre : ejecucion).push(doc);
    }
    if (conFinal) {
      cierre.push(
        final && final.estado !== "redactando"
          ? {
              clave: "informe_final",
              nombre: "Informe final",
              estado: "disponible",
              fecha: final.estado === "aprobado" ? iso(final.aprobadoEn) : iso(final.entregadoEn),
              queFecha: final.estado === "aprobado" ? "Aprobado" : "Entregado",
              formato: "Word",
            }
          : { clave: "informe_final", nombre: "Informe final", estado: "no_entregado", fecha: null },
      );
      cierre.push(
        final?.estado === "aprobado" && final.comentarioFinal
          ? { clave: "dictamen_final", nombre: "Dictamen del informe final", estado: "disponible", fecha: iso(final.aprobadoEn), queFecha: "Emitido", formato: "Word" }
          : { clave: "dictamen_final", nombre: "Dictamen del informe final", estado: "no_entregado", fecha: null },
      );
    }
  }

  const grupos: GrupoExpediente[] = [grupoPropuesta, grupoPlan, { clave: "ejecucion", nombre: "Ejecución", documentos: ejecucion }];
  if (cierre.length) grupos.push({ clave: "cierre", nombre: "Informe final y otros dictámenes", documentos: cierre });
  return grupos;
}

export interface DatosExpediente {
  propuestaId: number;
  titulo: string | null;
  cohorte: string;
  /** Integrantes con sus datos de identificación; el primero es el líder. */
  egresados: EgresadoConcluido[];
}

/** AU3: datos de identificación del expediente (los de la lista, de todos los integrantes). */
export async function datosExpediente(propuestaId: number): Promise<DatosExpediente | null> {
  const [p] = await db
    .select({ titulo: propuestas.titulo, periodoId: propuestas.periodoId, egresadoId: propuestas.egresadoId, cohorte: periodos.nombre })
    .from(propuestas)
    .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(eq(propuestas.id, propuestaId));
  if (!p) return null;
  const egresados = (await egresadosConcluidos(p.periodoId)).filter((x) => x.propuestaId === propuestaId);
  if (!egresados.length) return null;
  egresados.sort((a, b) => (a.egresadoId === p.egresadoId ? -1 : b.egresadoId === p.egresadoId ? 1 : 0));
  return { propuestaId, titulo: p.titulo, cohorte: p.cohorte, egresados };
}
