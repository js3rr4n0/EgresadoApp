// Siembra pasantías de prueba completas (fase de inicio, cronograma, actividades, revisión del asesor, informes y visita).
// Uso: npx tsx --env-file=.env.local scripts/sembrar_pasantias_prueba.ts [a|b|todos|ana]
// Es idempotente: elimina primero los usuarios sembrados (por correo) y todo lo que depende de ellos.
// «ana» (10-dic-2026) no crea un usuario: avanza la pasantía 117 de ana.recinos@catolica.edu.sv hasta el período 4 de la
// ejecución, en una cohorte de demostración. Guarda antes un respaldo en scripts/respaldos/ y se deshace con
// «ana --restaurar». Guía: specs/fichas/DEMO_PASANTIA_AVANZADA.md.
// «ana --cierre» (CF6, specs/CIERRE_PROCESO.md): la misma pasantía 60 días antes, con los 5 períodos aprobados y el informe
// final enviado (cronograma firmado por verificar), para demostrar el cierre. «ana» la devuelve a la mitad del período 4.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { createHash } from "crypto";
import path from "path";
import { db } from "../src/lib/db";
import { eq, inArray, sql } from "drizzle-orm";
import {
  actividades,
  bitacoraEventos,
  borradoresRevision,
  cartasAceptacion,
  historialEstados,
  imagenesActividad,
  informesMensuales,
  informesPrimerContacto,
  informesVisita,
  notasSeguimientoAsesor,
  notificaciones,
  periodos,
  propuestas,
  registrosActividad,
  solicitudesAsesor,
  solicitudesCambioActividad,
  usuarios,
} from "../src/lib/schema";
import sharp from "sharp";
import { generarPeriodosPasantia, fechaLocalDesdeISO, aISOLocal, nombreInforme } from "../src/lib/periodosPasantia";
import { textoCitaApa } from "../src/lib/citaApa";
import { fechasMaximasInformes } from "../src/lib/fechasCohorte";
import { reglasPasantiaDePropuesta } from "../src/lib/reglasPasantiaPropuesta";
import { validarContenidoRegistro } from "../src/lib/reglasRegistroActividad";
import { validarComentariosCompletos, resumenNotaSemanal } from "../src/lib/comentariosAsesor";
import { validarOrigenImagen } from "../src/lib/fuenteImagen";
import { resumenComentarios } from "../src/lib/comentariosRevision";
import {
  SECCIONES_VISITA,
  preguntaVisible,
  seccionVisible,
  requiereExplicacion,
  idExplicacion,
  validarInformeVisita,
  type Respuestas,
} from "../src/lib/formularioVisita";
import {
  CRONOGRAMA_CREDITOS,
  CRONOGRAMA_HOSPITAL,
  MARCOS,
  MARCOS_POR_PERIODO,
  DESCRIPCIONES,
  CONCLUSIONES,
  comentariosDecanato,
  notaSemanal,
} from "./datos_pasantias_prueba";

// Asesor y coordinación de las pasantías A y B; la de Ana usa los de su facultad (ver main).
let ASESOR_ID = 39;
let COORDINADOR_ID = 38;
const ADMIN_ID = 1;
const EGRESADO_PLANTILLA_ID = 40; // de aquí se copian la contraseña de demostración y los documentos de la fase de inicio
const PROPUESTA_PLANTILLA_ID = 40;

// Imagen de ejemplo recortada en cuadro (como la deja el recortador); ruta en IMAGEN_PRUEBA.
// Sin images/2.png, se usa la imagen neutra de scripts/datos (10-dic-2026).
const RUTA_IMAGEN = process.env.IMAGEN_PRUEBA || [path.join(process.cwd(), "images", "2.png"), path.join(process.cwd(), "scripts", "datos", "imagen_prueba.png")].find((r) => existsSync(r))!;
const IMAGEN = `data:image/png;base64,${readFileSync(RUTA_IMAGEN).toString("base64")}`;
/** CF6: página escaneada de demostración del cronograma final firmado. */
const CRONOGRAMA_FIRMADO = `data:image/png;base64,${readFileSync(path.join(process.cwd(), "scripts", "datos", "cronograma_firmado_demo.png")).toString("base64")}`;

const filas = <T = Record<string, unknown>>(r: unknown) => ((r as { rows?: T[] }).rows ?? r) as T[];

/** Fecha ISO + días. */
function mas(iso: string, dias: number) {
  const d = fechaLocalDesdeISO(iso);
  d.setDate(d.getDate() + dias);
  return aISOLocal(d);
}
/** Instante en hora de El Salvador (UTC-6). */
function en(iso: string, hora: string) {
  return new Date(`${iso}T${hora}:00-06:00`);
}

interface ConfigPasantia {
  clave: "a" | "b" | "ana";
  nombre: string;
  primerNombre: string;
  correo: string;
  carnet: string;
  /** Con `fechas`, la cohorte se crea con esas fechas; con `facultadId`, se configura para esa facultad. */
  cohorte: { id?: number; nombre: string; fechas?: Partial<typeof periodos.$inferInsert>; facultadId?: number };
  /** Pasantía que ya existe: se avanza en su lugar, sin crear el usuario ni la propuesta. */
  existente?: { propuestaId: number; asesorId: number };
  inicio: string;
  empresaId: number;
  supervisorId: number;
  titulo: string;
  justificacion: string;
  cronograma: string[][][];
  /** Semanas aprobadas por el asesor, en orden (p. ej. 20 = todo el cronograma). */
  semanasAprobadas: number;
  informesAprobados: number;
  /** Cambios aprobados al cronograma (actividad eliminada, agregada y pospuesta) para los anexos del informe final. */
  cambiosCronograma?: boolean;
  /** Informe enviado que espera la revisión del asesor (el siguiente a los aprobados). */
  informeEnRevision?: number;
  /** Semana reenviada por revisar, semana adelantada en borrador y solicitud de cambio pendiente (ver sembrarEnCurso). */
  escenarioEnCurso?: boolean;
}

const PASANTIA_A: ConfigPasantia = {
  clave: "a",
  nombre: "Andrea Sofía Martínez López",
  primerNombre: "Andrea",
  correo: "andrea.martinez@catolica.edu.sv",
  carnet: "2021ML502",
  cohorte: { nombre: "C1-2026" },
  inicio: "2026-04-13",
  empresaId: 22,
  supervisorId: 23,
  titulo: "Sistema de gestión de créditos y cobros para la Caja de Crédito de Santa Ana",
  justificacion: [
    "La Caja de Crédito de Santa Ana atiende a más de cuatro mil asociados y administra cada mes alrededor de trescientas solicitudes de crédito. Actualmente el registro de solicitudes, el cálculo de cuotas y el seguimiento de la cartera se realizan en hojas de cálculo independientes que mantiene cada analista, lo que provoca información duplicada, errores de digitación y demoras en la respuesta a los asociados.",
    "El área de cobros no cuenta con una vista consolidada de la cartera vencida: los gestores elaboran sus listados de forma manual y la jefatura recibe los reportes de mora con varios días de retraso, lo que limita la toma de decisiones oportunas y aumenta el riesgo crediticio de la institución.",
    "Por ello se propone desarrollar un sistema web de gestión de créditos y cobros que centralice el registro de solicitudes, automatice el cálculo de cuotas y de mora, asigne la cartera a los gestores y genere reportes gerenciales confiables. El proyecto permitirá al pasante aplicar sus conocimientos de ingeniería de software en un entorno real y dejará a la institución una herramienta que mejora la calidad de su servicio.",
  ].join("\n\n"),
  cronograma: CRONOGRAMA_CREDITOS,
  semanasAprobadas: 20,
  informesAprobados: 5,
  cambiosCronograma: true,
};

const PASANTIA_B: ConfigPasantia = {
  clave: "b",
  nombre: "Kevin Alexander Rivas Portillo",
  primerNombre: "Kevin",
  correo: "kevin.rivas@catolica.edu.sv",
  carnet: "2021RP318",
  cohorte: { id: 7, nombre: "C3-2026 Ejemplo" },
  inicio: "2026-06-01",
  empresaId: 23,
  supervisorId: 24,
  titulo: "Sistema de citas médicas y expediente clínico electrónico para el Hospital Centro Médico de Santa Ana",
  justificacion: [
    "El Hospital Centro Médico de Santa Ana programa diariamente más de ciento cincuenta citas de consulta externa mediante llamadas telefónicas y una agenda en papel por especialidad. Esta forma de trabajo provoca citas duplicadas, tiempos de espera prolongados y dificultad para reprogramar a los pacientes cuando un médico no puede atender.",
    "Los expedientes clínicos se archivan en físico, por lo que el médico no siempre dispone de los antecedentes del paciente durante la consulta y la información de diagnósticos y recetas no puede consultarse de forma oportuna ni analizarse para la toma de decisiones de la dirección médica.",
    "Se propone desarrollar un sistema de citas médicas y expediente clínico electrónico que centralice la agenda, registre la atención de cada consulta y permita al paciente consultar sus citas y resultados. El proyecto mejorará la calidad de la atención y permitirá al pasante aplicar sus conocimientos de ingeniería de software en un entorno real.",
  ].join("\n\n"),
  cronograma: CRONOGRAMA_HOSPITAL,
  // Períodos 1 a 4 y la primera semana del 5 aprobados; la semana 5.2 por revisar y la 5.3 adelantada.
  semanasAprobadas: 17,
  informesAprobados: 3,
  informeEnRevision: 4,
  escenarioEnCurso: true,
};

/**
 * Pasantía de Ana (10-dic-2026): la propuesta 117 ya existe (Ciencias Empresariales, sin ficha). Se pasa a una cohorte de
 * demostración con fechas pasadas para que hoy (10-dic-2026) esté a mitad del período 4: los períodos 1 a 3 y sus informes
 * aprobados, la visita hecha, el subperíodo 4.1 devuelto y reenviado, el 4.2 en borrador y una solicitud de cambio.
 * El contenido de las actividades es el de la pasantía A (desarrollo de software): sirve para revisar las pantallas.
 */
const PASANTIA_ANA: ConfigPasantia = {
  clave: "ana",
  nombre: "Ana Esmeralda Recinos",
  primerNombre: "Ana",
  correo: "ana.recinos@catolica.edu.sv",
  carnet: "",
  cohorte: {
    nombre: "DEMO-PASANTIA-2026",
    facultadId: 6,
    fechas: {
      inicioRecepcion: "2026-06-15",
      finRecepcion: "2026-07-15",
      maxAprobacionPropuesta: "2026-08-05",
      maxInicioProceso: "2026-09-01",
      // Derivadas de la aprobación final como en la pantalla de cohortes (fechasInformesCohorte), 10-dic-2026.
      maxPrimerInforme: "2026-11-07",
      maxSegundoInforme: "2026-12-07",
      maxTercerInforme: "2027-01-06",
      maxCuartoInforme: "2027-02-05",
      visitaAsesorInicio: "2026-12-07",
      visitaAsesorFin: "2027-01-06",
      maxInformeFinal: "2027-03-07",
      maxAprobacionFinal: "2027-03-07",
      finPeriodoAdministrativo: "2027-03-22",
      activo: true,
    },
  },
  inicio: "2026-09-01",
  empresaId: 21,
  supervisorId: 22,
  titulo: "Sistema de seguimiento de solicitudes de servicio al cliente para AES CLESA",
  justificacion: [
    "AES CLESA recibe cada mes miles de solicitudes de servicio de sus clientes: reconexiones, revisiones de medidor, cambios de tarifa y reclamos por facturación. Hoy se registran en hojas de cálculo por agencia y por canal, lo que impide saber en qué etapa está cada solicitud y cuánto tarda en resolverse.",
    "La jefatura no cuenta con indicadores confiables del tiempo de respuesta ni de las causas más frecuentes de reclamo, y los clientes deben llamar varias veces para conocer el estado de su trámite, lo que afecta la percepción del servicio.",
    "Se propone desarrollar un sistema de seguimiento de solicitudes que centralice su registro, las asigne a los equipos responsables, informe al cliente del avance y genere reportes de tiempos y causas. La pasantía permitirá aplicar en un entorno real los conocimientos de la carrera y dejará a la empresa una herramienta para mejorar la atención al cliente.",
  ].join("\n\n"),
  cronograma: CRONOGRAMA_CREDITOS,
  semanasAprobadas: 12,
  informesAprobados: 3,
  escenarioEnCurso: true,
  existente: { propuestaId: 117, asesorId: 100 },
};

/** Fecha ISO corrida n días (para el escenario de cierre). */
const correrISO = (f: string, n: number) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * CF6 (specs/CIERRE_PROCESO.md): la pasantía de Ana 60 días antes, para que hoy (10-dic-2026) los 5 períodos ya hayan
 * terminado: todo aprobado salvo el informe final, enviado con el cronograma firmado por verificar. Comparte el respaldo
 * con «ana»; «ana» la devuelve a la mitad del período 4 y «ana --restaurar», a como estaba.
 */
const DIAS_CIERRE = -60;
const PASANTIA_ANA_CIERRE: ConfigPasantia = {
  ...PASANTIA_ANA,
  cohorte: {
    ...PASANTIA_ANA.cohorte,
    fechas: Object.fromEntries(
      Object.entries(PASANTIA_ANA.cohorte.fechas!).map(([k, v]) => [k, typeof v === "string" ? correrISO(v, DIAS_CIERRE) : v]),
    ) as Partial<typeof periodos.$inferInsert>,
  },
  inicio: correrISO(PASANTIA_ANA.inicio, DIAS_CIERRE),
  semanasAprobadas: 20,
  informesAprobados: 4,
  informeEnRevision: 5,
  escenarioEnCurso: false,
};

const RESPALDOS = path.join(process.cwd(), "scripts", "respaldos");
const respaldoDe = (c: ConfigPasantia) => path.join(RESPALDOS, `pasantia_${c.clave}_${c.existente!.propuestaId}.json`);
/** Tablas de la ejecución que llena este script (todas con propuesta_id). */
const TABLAS_EJECUCION = [
  "actividades",
  "bitacora_eventos",
  "borradores_revision",
  "historial_estados",
  "informes_mensuales",
  "informes_primer_contacto",
  "informes_visita",
  "notas_seguimiento_asesor",
  "solicitudes_asesor",
  "solicitudes_cambio_actividad",
  "documentos_propuesta",
];

interface Respaldo {
  usuario: { id: number; cohorte: string | null };
  propuesta: Record<string, unknown>;
  carta: { fechaEmision: string | null; fechaInicio: string | null; fechaFin: string | null; bloqueada: boolean | null } | null;
  /** Mayor id de cada tabla al respaldar: lo que se agregue después es de este script. */
  maxIds: Record<string, number>;
}

const maxId = async (tabla: string) => Number(filas<{ m: number | null }>(await db.execute(sql.raw(`SELECT max(id) AS m FROM ${tabla}`)))[0]?.m ?? 0);

/** Respalda la pasantía existente la primera vez (las siguientes corridas conservan el respaldo original). */
async function respaldar(c: ConfigPasantia): Promise<Respaldo> {
  const archivo = respaldoDe(c);
  if (existsSync(archivo)) return JSON.parse(readFileSync(archivo, "utf8"));
  const [u] = await db.select({ id: usuarios.id, cohorte: usuarios.cohorte }).from(usuarios).where(eq(usuarios.correo, c.correo));
  if (!u) throw new Error(`No existe el usuario ${c.correo}.`);
  const [p] = await db.select().from(propuestas).where(eq(propuestas.id, c.existente!.propuestaId));
  if (!p || p.egresadoId !== u.id || p.tipo !== "pasantia") throw new Error(`La propuesta ${c.existente!.propuestaId} no es una pasantía de ${c.correo}.`);
  const [carta] = await db.select().from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, p.id));
  const maxIds: Record<string, number> = {};
  for (const t of [...TABLAS_EJECUCION, "registros_actividad", "imagenes_actividad", "notificaciones", "documentos_egresado"]) maxIds[t] = await maxId(t);
  const respaldo: Respaldo = {
    usuario: u,
    propuesta: {
      estado: p.estado,
      periodoId: p.periodoId,
      asesorId: p.asesorId,
      coordinadorId: p.coordinadorId,
      titulo: p.titulo,
      justificacionProceso: p.justificacionProceso,
      enviadaEn: p.enviadaEn,
      fechaAprobacion: p.fechaAprobacion,
    },
    carta: carta ? { fechaEmision: carta.fechaEmision, fechaInicio: carta.fechaInicio, fechaFin: carta.fechaFin, bloqueada: carta.bloqueada } : null,
    maxIds,
  };
  mkdirSync(RESPALDOS, { recursive: true });
  writeFileSync(archivo, JSON.stringify(respaldo, null, 2));
  console.log(`  Respaldo guardado en ${path.relative(process.cwd(), archivo)}.`);
  return respaldo;
}

/** Quita lo que este script agregó a la pasantía existente (lo posterior al respaldo). */
async function limpiarExistente(c: ConfigPasantia, r: Respaldo) {
  const pid = c.existente!.propuestaId;
  for (const t of TABLAS_EJECUCION) await db.execute(sql.raw(`DELETE FROM ${t} WHERE propuesta_id = ${pid} AND id > ${r.maxIds[t]}`));
  await db.execute(sql.raw(`DELETE FROM notificaciones WHERE usuario_id IN (${r.usuario.id}, ${c.existente!.asesorId}) AND id > ${r.maxIds.notificaciones}`));
  await db.execute(sql.raw(`DELETE FROM documentos_egresado WHERE egresado_id = ${r.usuario.id} AND id > ${r.maxIds.documentos_egresado}`));
}

/** Avanza la pasantía existente hasta el inicio de la ejecución (lo que en las otras hace faseInicio). */
async function prepararExistente(c: ConfigPasantia, periodoId: number) {
  const r = await respaldar(c);
  await limpiarExistente(c, r);
  const usuarioId = r.usuario.id;
  const propuestaId = c.existente!.propuestaId;
  const t0 = mas(c.inicio, -28);
  await db.update(usuarios).set({ cohorte: c.cohorte.nombre }).where(eq(usuarios.id, usuarioId));
  await db
    .update(propuestas)
    .set({
      estado: "en_ejecucion",
      periodoId,
      asesorId: c.existente!.asesorId,
      coordinadorId: null,
      empresaId: c.empresaId,
      supervisorId: c.supervisorId,
      titulo: c.titulo,
      justificacionProceso: c.justificacion,
      enviadaEn: en(mas(t0, 2), "10:30"),
      fechaAprobacion: en(mas(t0, 9), "11:00"),
      // PS4 (11-dic-2026): vuelve a ejecución, así que sin la autorización de impresión del cierre (CF5).
      impresionAutorizadaEn: null,
      impresionAutorizadaPor: null,
      impresionDictamen: null,
    })
    .where(eq(propuestas.id, propuestaId));
  // Documentos del egresado que falten (servicio social, notas, pago): los PDF de demostración.
  await db.execute(sql`
    INSERT INTO documentos_egresado (egresado_id, tipo, archivo_url, subido_en)
    SELECT ${usuarioId}, d.tipo, d.archivo_url, ${en(t0, "09:00")} FROM documentos_egresado d
    WHERE d.egresado_id = ${EGRESADO_PLANTILLA_ID}
      AND NOT EXISTS (SELECT 1 FROM documentos_egresado x WHERE x.egresado_id = ${usuarioId} AND x.tipo = d.tipo)`);
  return faseInicioComun(c, usuarioId, propuestaId, t0);
}

/** Deja la pasantía existente como estaba antes de la primera corrida. */
async function restaurarExistente(c: ConfigPasantia) {
  const archivo = respaldoDe(c);
  if (!existsSync(archivo)) return console.log(`No hay respaldo (${path.relative(process.cwd(), archivo)}): nada que restaurar.`);
  const r: Respaldo = JSON.parse(readFileSync(archivo, "utf8"));
  await limpiarExistente(c, r);
  const p = r.propuesta;
  await db
    .update(propuestas)
    .set({
      estado: p.estado as string,
      periodoId: p.periodoId as number,
      asesorId: p.asesorId as number | null,
      coordinadorId: p.coordinadorId as number | null,
      titulo: p.titulo as string | null,
      justificacionProceso: p.justificacionProceso as string | null,
      enviadaEn: p.enviadaEn ? new Date(p.enviadaEn as string) : null,
      fechaAprobacion: p.fechaAprobacion ? new Date(p.fechaAprobacion as string) : null,
    })
    .where(eq(propuestas.id, c.existente!.propuestaId));
  await db.update(usuarios).set({ cohorte: r.usuario.cohorte }).where(eq(usuarios.id, r.usuario.id));
  if (r.carta) await db.update(cartasAceptacion).set({ ...r.carta, bloqueada: r.carta.bloqueada ?? false }).where(eq(cartasAceptacion.propuestaId, c.existente!.propuestaId));
  // La cohorte de demostración se quita si ya nadie la usa.
  const [cohorte] = await db.select({ id: periodos.id }).from(periodos).where(eq(periodos.nombre, c.cohorte.nombre));
  if (cohorte) {
    const [uso] = filas<{ n: number }>(await db.execute(sql`SELECT count(*)::int AS n FROM propuestas WHERE periodo_id = ${cohorte.id}`));
    if (!uso.n) {
      await db.execute(sql`DELETE FROM cohorte_facultades WHERE periodo_id = ${cohorte.id}`);
      await db.delete(periodos).where(eq(periodos.id, cohorte.id));
    }
  }
  writeFileSync(archivo.replace(/\.json$/, `.restaurado-${Date.now()}.json`), JSON.stringify(r, null, 2));
  const { unlinkSync } = await import("fs");
  unlinkSync(archivo);
  console.log(`Pasantía ${c.existente!.propuestaId} restaurada como estaba antes de la primera corrida.`);
}

// ── Limpieza ──

async function eliminarSembrado(correo: string) {
  const [u] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.correo, correo));
  if (!u) return;
  const props = await db.select({ id: propuestas.id }).from(propuestas).where(eq(propuestas.egresadoId, u.id));
  if (props.length) await db.delete(propuestas).where(inArray(propuestas.id, props.map((p) => p.id)));
  await db.delete(usuarios).where(eq(usuarios.id, u.id));
  console.log(`  Eliminado el usuario sembrado anterior (${correo}).`);
}

// ── Cohorte ──

async function asegurarCohorte(c: ConfigPasantia) {
  if (c.cohorte.id) return c.cohorte.id;
  const [existe] = await db.select({ id: periodos.id }).from(periodos).where(eq(periodos.nombre, c.cohorte.nombre));
  const id = existe?.id ?? (await crearCohorte(c));
  // Las fechas de la cohorte de demostración siguen al escenario (avanzada o cierre, CF6).
  if (existe && c.cohorte.fechas) await db.update(periodos).set(c.cohorte.fechas).where(eq(periodos.id, existe.id));
  // Configuración de la cohorte para la facultad del egresado (como la de su cohorte real: administración central).
  if (c.cohorte.facultadId) {
    await db.execute(sql`
      INSERT INTO cohorte_facultades (periodo_id, facultad_id, administracion, coordinacion, admin_coordina)
      SELECT ${id}, ${c.cohorte.facultadId}, 'central', 'sin_coordinador', false
      WHERE NOT EXISTS (SELECT 1 FROM cohorte_facultades WHERE periodo_id = ${id} AND facultad_id = ${c.cohorte.facultadId})`);
  }
  return id;
}

async function crearCohorte(c: ConfigPasantia) {
  const [nueva] = await db
    .insert(periodos)
    .values({
      nombre: c.cohorte.nombre,
      inicioRecepcion: "2026-02-02",
      finRecepcion: "2026-03-02",
      maxAprobacionPropuesta: "2026-03-23",
      maxInicioProceso: "2026-04-15",
      maxPrimerInforme: "2026-05-20",
      maxSegundoInforme: "2026-06-20",
      maxTercerInforme: "2026-07-20",
      maxCuartoInforme: "2026-08-20",
      visitaAsesorInicio: "2026-06-20",
      visitaAsesorFin: "2026-07-25",
      maxInformeFinal: "2026-09-20",
      maxAprobacionFinal: "2026-10-20",
      finPeriodoAdministrativo: "2026-11-04",
      activo: false,
      ...c.cohorte.fechas,
    })
    .returning({ id: periodos.id });
  console.log(`  Cohorte ${c.cohorte.nombre} creada (id ${nueva.id}).`);
  return nueva.id;
}

// ── Fase de inicio: usuario, documentos, propuesta, asesor, carta, primer contacto, aprobación del plan ──

async function faseInicio(c: ConfigPasantia, periodoId: number) {
  const [plantilla] = await db
    .select({ passwordHash: usuarios.passwordHash })
    .from(usuarios)
    .where(eq(usuarios.id, EGRESADO_PLANTILLA_ID));
  const [u] = await db
    .insert(usuarios)
    .values({
      nombreCompleto: c.nombre,
      correo: c.correo,
      passwordHash: plantilla.passwordHash,
      rol: "egresado",
      carnet: c.carnet,
      carreraId: 1,
      facultadId: 1,
      cohorte: c.cohorte.nombre,
    })
    .returning({ id: usuarios.id });

  const t0 = mas(c.inicio, -28); // documentos y redacción de la propuesta, cuatro semanas antes del inicio
  // Documentos del egresado (servicio social, notas, pago): se copian los PDF de demostración.
  await db.execute(sql`
    INSERT INTO documentos_egresado (egresado_id, tipo, archivo_url, subido_en)
    SELECT ${u.id}, tipo, archivo_url, ${en(t0, "09:00")} FROM documentos_egresado WHERE egresado_id = ${EGRESADO_PLANTILLA_ID}`);

  const [p] = await db
    .insert(propuestas)
    .values({
      egresadoId: u.id,
      periodoId,
      tipo: "pasantia",
      numero: 1,
      estado: "en_ejecucion",
      empresaId: c.empresaId,
      supervisorId: c.supervisorId,
      justificacionProceso: c.justificacion,
      asesorId: ASESOR_ID,
      coordinadorId: COORDINADOR_ID,
      titulo: c.titulo,
      enviadaEn: en(mas(t0, 2), "10:30"),
      fechaAprobacion: en(mas(t0, 9), "11:00"),
    })
    .returning({ id: propuestas.id });

  return faseInicioComun(c, u.id, p.id, t0);
}

/** Lo que comparten una pasantía nueva y una existente: documentos, asesor, carta, primer contacto e historial. */
async function faseInicioComun(c: ConfigPasantia, usuarioId: number, propuestaId: number, t0: string) {
  const u = { id: usuarioId };
  const p = { id: propuestaId };
  // Documentos de la propuesta: revisiones del egresado y documentos firmados (se copian los PDF de demostración).
  await db.execute(sql`
    INSERT INTO documentos_propuesta (propuesta_id, tipo, archivo_url, nombre_archivo, subido_en)
    SELECT ${p.id}, CASE WHEN tipo LIKE 'pdf_revisado_%' THEN 'pdf_revisado_' || (extract(epoch from ${en(mas(t0, 2), "10:30")}::timestamptz) * 1000 + id)::bigint ELSE tipo END,
           CASE WHEN tipo LIKE 'pdf_revisado_%' THEN '/egresado/redactar/imprimir?id=' || ${p.id} ELSE archivo_url END,
           CASE WHEN tipo LIKE 'pdf_revisado_%' THEN 'Propuesta_Revisada_' || ${p.id} || '.pdf' ELSE nombre_archivo END,
           ${en(mas(t0, 12), "15:00")}
    FROM documentos_propuesta WHERE propuesta_id = ${PROPUESTA_PLANTILLA_ID}`);

  await db.insert(solicitudesAsesor).values({
    propuestaId: p.id,
    asesorId: ASESOR_ID,
    coordinadorId: COORDINADOR_ID,
    estado: "aceptada",
    creadaEn: en(mas(t0, 4), "08:30"),
    respondidoEn: en(mas(t0, 4), "14:00"),
  });

  // Carta de aceptación (se copia el PDF y la firma de demostración con las fechas de esta pasantía). Si la pasantía ya
  // tiene carta, se conserva y solo se ajustan sus fechas.
  const [cartaPrevia] = await db.select({ id: cartasAceptacion.id }).from(cartasAceptacion).where(eq(cartasAceptacion.propuestaId, p.id));
  if (cartaPrevia) {
    await db
      .update(cartasAceptacion)
      .set({ fechaEmision: mas(c.inicio, -21), fechaInicio: c.inicio, fechaFin: mas(c.inicio, 149), bloqueada: true })
      .where(eq(cartasAceptacion.id, cartaPrevia.id));
  } else await db.execute(sql`
    INSERT INTO cartas_aceptacion (propuesta_id, archivo_url, fecha_emision, fecha_inicio, fecha_fin, emisor_nombre, emisor_cargo, emisor_firma_url, bloqueada)
    SELECT ${p.id}, archivo_url, ${mas(c.inicio, -14)}, ${c.inicio}, ${mas(c.inicio, 149)}, emisor_nombre, emisor_cargo, emisor_firma_url, true
    FROM cartas_aceptacion WHERE propuesta_id = ${PROPUESTA_PLANTILLA_ID}`);

  // Primer contacto del asesor con la empresa (con la evidencia de demostración).
  const [ipc] = filas<{ id: number }>(
    await db.execute(sql`
    INSERT INTO informes_primer_contacto (propuesta_id, asesor_id, supervisor_id, estado, fecha_limite, enviado_en, cumplimiento, desviacion_dias,
      contacto_previo, fecha_cita, modalidad_cita, evidencia_urls, objetivos_entrevista, mecanismos_comunicacion, acepta_informes_mensuales,
      resultado_validacion, creado_en, actualizado_en)
    SELECT ${p.id}, ${ASESOR_ID}, ${c.supervisorId}, 'enviado', ${en(mas(t0, 16), "14:00")}, ${en(mas(t0, 11), "16:00")}, 'a_tiempo', -5,
      false, ${mas(t0, 10)}, 'visita_fisica', evidencia_urls, objetivos_entrevista, mecanismos_comunicacion, true,
      'aprobada', ${en(mas(t0, 9), "14:00")}, ${en(mas(t0, 11), "16:00")}
    FROM informes_primer_contacto WHERE propuesta_id = ${PROPUESTA_PLANTILLA_ID}
    RETURNING id`)
  );
  await db.execute(sql`
    INSERT INTO evidencias_informe_primer_contacto (informe_id, nombre_archivo, archivo_url, subido_en)
    SELECT ${ipc.id}, e.nombre_archivo, e.archivo_url, ${en(mas(t0, 11), "15:50")}
    FROM evidencias_informe_primer_contacto e JOIN informes_primer_contacto i ON i.id = e.informe_id
    WHERE i.propuesta_id = ${PROPUESTA_PLANTILLA_ID}`);

  await db.insert(historialEstados).values([
    // Sin coordinación (pasantía existente en una cohorte sin coordinador): la administración solicita el asesor directamente.
    ...(c.existente
      ? [{ propuestaId: p.id, de: "enviada", a: "asesor_solicitado_directo", usuarioId: ADMIN_ID, creadoEn: en(mas(t0, 4), "08:30") }]
      : [
          { propuestaId: p.id, de: "enviada", a: "coordinador_asignado", usuarioId: ADMIN_ID, creadoEn: en(mas(t0, 3), "09:00") },
          { propuestaId: p.id, de: "coordinador_asignado", a: "solicitud_asesor_enviada", usuarioId: COORDINADOR_ID, creadoEn: en(mas(t0, 4), "08:30") },
        ]),
    { propuestaId: p.id, de: "coordinador_asignado", a: "ajustes_solicitados", usuarioId: ASESOR_ID, creadoEn: en(mas(t0, 6), "10:00") },
    { propuestaId: p.id, de: "redactando", a: "ajustes_completados", usuarioId: u.id, creadoEn: en(mas(t0, 8), "17:00") },
    { propuestaId: p.id, de: "coordinador_asignado", a: "aprobada", usuarioId: ASESOR_ID, creadoEn: en(mas(t0, 9), "11:00") },
    { propuestaId: p.id, de: "aprobada", a: "primer_contacto_completado", usuarioId: ASESOR_ID, creadoEn: en(mas(t0, 11), "16:00") },
    { propuestaId: p.id, de: "primer_contacto_completado", a: "en_ejecucion", usuarioId: COORDINADOR_ID, creadoEn: en(mas(t0, 13), "09:30") },
  ]);

  return { usuarioId: u.id, propuestaId: p.id };
}

// ── Cronograma y contenido de las actividades ──

interface SemanaPlan {
  periodo: number;
  semana: number;
  inicio: string;
  fin: string;
  enviadaEl: string;
  revisadaEl: string;
}

function planSemanas(inicio: string): SemanaPlan[] {
  const plan: SemanaPlan[] = [];
  for (const p of generarPeriodosPasantia(fechaLocalDesdeISO(inicio))) {
    const ini = aISOLocal(p.inicio);
    const fin = aISOLocal(p.fin);
    for (let s = 1; s <= 4; s++) {
      const sIni = mas(ini, (s - 1) * 7);
      const sFin = s === 4 ? fin : mas(sIni, 6);
      // Se envía al quinto día de la semana (la cuarta, tres días antes del cierre del período) y se revisa dos días después.
      const enviadaEl = s === 4 ? mas(fin, -3) : mas(sIni, 4);
      plan.push({ periodo: p.num, semana: s, inicio: sIni, fin: sFin, enviadaEl, revisadaEl: mas(enviadaEl, 2) });
    }
  }
  return plan;
}

/** Recorta un texto en una palabra completa sin superar el largo indicado. */
function recortar(texto: string, largo: number) {
  return texto.length <= largo ? texto : texto.slice(0, texto.lastIndexOf(" ", largo)).replace(/[,:;]$/, "");
}

function contenido(c: ConfigPasantia, periodo: number, semana: number, numero: number, titulo: string) {
  const idx = (semana - 1) * 4 + (numero - 1);
  const marco = MARCOS[MARCOS_POR_PERIODO[periodo - 1][idx % MARCOS_POR_PERIODO[periodo - 1].length]];
  const actividad = titulo.charAt(0).toLowerCase() + titulo.slice(1);
  const sustituir = (t: string) => t.replace(/\{actividad\}/g, actividad).replace(/\{proyecto\}/g, `«${c.titulo}»`);
  return {
    marcoTeorico: marco.texto,
    citaApaDatos: marco.cita,
    citaApa: textoCitaApa(marco.cita),
    descriptor: DESCRIPCIONES[(idx + periodo) % DESCRIPCIONES.length].map(sustituir).join("\n"),
    conclusionTecnica: sustituir(CONCLUSIONES[(idx + periodo) % CONCLUSIONES.length]),
    imagenUrl: IMAGEN,
    // Pie de imagen de máximo 80 caracteres (dos líneas en el documento).
    leyendaImagen: recortar(`Evidencia de la actividad: ${actividad}`, 80),
    imagenOrigen: "propia",
    imagenFuente: null,
  };
}

const FUENTE_EXTERNA = {
  uso: "adaptada" as const,
  autor: "Object Management Group",
  anio: "2011",
  titulo: "Business Process Model and Notation (BPMN) Version 2.0",
  sitio: "Object Management Group",
  url: "https://www.omg.org/spec/BPMN/2.0/",
};

async function sembrarCronograma(c: ConfigPasantia, ids: { usuarioId: number; propuestaId: number }) {
  const plan = planSemanas(c.inicio);
  const valores = plan.flatMap((s) =>
    c.cronograma[s.periodo - 1][s.semana - 1].map((titulo, i) => ({
      propuestaId: ids.propuestaId,
      egresadoId: ids.usuarioId,
      periodo: s.periodo,
      semana: s.semana,
      numero: i + 1,
      titulo,
      descripcion: `${titulo} como parte del proyecto.`,
    }))
  );
  const acts = await db.insert(actividades).values(valores).returning();
  acts.sort((a, b) => a.periodo - b.periodo || a.semana - b.semana || a.numero - b.numero);
  return { plan, acts };
}

// ── Formulario de visita: respuestas completas y favorables, con la explicación donde el formulario la pide ──

function respuestasVisita(fecha: string, c: ConfigPasantia): Respuestas {
  const r: Respuestas = {
    fecha_visita: fecha,
    modalidad: "Presencial",
    programada: "Quince días antes",
    dificultades_ingreso: "No (ninguna dificultad)",
    recibido_supervisor: "Sí",
    egresado_presente: "Sí",
    pasantes_otras_instituciones: ["Universidad de El Salvador (UES)"],
    pasantes_fiya: "Sí",
    numero_pasantes_unicaes: "De 1 a 5",
    familiar_horarios: "Parcialmente",
    familiar_horarios_explicacion: "El supervisor conoce el horario general, pero no los días de asesoría en la universidad.",
    satisfaccion_desempeno: "Muy satisfecha",
    satisfaccion_actitud: "Muy satisfecha",
    conoce_demanda_contratacion: "Sí",
    conoce_numero_contratacion: "Sí",
    numero_contrataciones: "Dos contrataciones de personal de informática en el último año.",
    conoce_graduados_unicaes: "Sí",
    numero_graduados_unicaes: "Tres graduados de Ingeniería en Sistemas Informáticos.",
    carta_recomendacion: "Sí",
    contratar_pasante: "Sí",
    egresado_comodo: "Sí",
    espera_contratacion: "Sí",
    recomendacion_universidad: `La empresa recomienda reforzar en la carrera el trabajo con metodologías ágiles y la redacción de documentación técnica. Destaca la disposición de ${c.primerNombre} para aprender y su responsabilidad en las entregas por subperíodo.`,
  };
  // Completa las demás preguntas visibles con la primera opción (las respuestas favorables van primero).
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (const s of SECCIONES_VISITA) {
      if (!seccionVisible(s, r)) continue;
      for (const p of s.preguntas) {
        if (!preguntaVisible(p, r) || r[p.id] !== undefined) continue;
        if (p.tipo === "opcion") r[p.id] = p.opciones![0];
        else if (p.tipo === "multiple") r[p.id] = [p.opciones![0]];
        else if (p.tipo === "fecha") r[p.id] = fecha;
        else r[p.id] = "Sin observaciones adicionales; la situación es favorable para el egresado.";
      }
    }
  }
  for (const s of SECCIONES_VISITA) {
    for (const p of s.preguntas) {
      if (preguntaVisible(p, r) && requiereExplicacion(p, r) && !r[idExplicacion(p)]) {
        r[idExplicacion(p)] = "Se conversó con el supervisor y se acordó dar seguimiento en la siguiente reunión.";
      }
    }
  }
  return r;
}

// ── Elementos del informe final ──

const AGRADECIMIENTOS = (c: ConfigPasantia) =>
  [
    "Agradezco a Dios por la sabiduría y la fortaleza que me permitieron culminar esta etapa de mi formación profesional.",
    "A mi familia, por su apoyo incondicional durante toda la carrera y especialmente durante los meses de la pasantía.",
    `Al personal de la empresa y a mi supervisor empresarial, por la confianza depositada y por compartir su experiencia en cada una de las actividades desarrolladas en el proyecto «${c.titulo}».`,
    "A mi asesor designado y a la Universidad Católica de El Salvador, por su acompañamiento y orientación durante todo el proceso.",
  ].join("\n");

/** Introducción de prueba: cuatro párrafos según los criterios de la métrica (presente, futuro, pasado y documentación). */
const INTRODUCCION = (c: ConfigPasantia) => {
  const empresa = c.empresaId === 22 ? "la Caja de Crédito de Santa Ana" : "el Hospital Centro Médico de Santa Ana";
  return [
    `Se seleccionó a ${empresa} porque es una institución con procesos definidos, un área de informática activa y una necesidad concreta de automatizar su operación. Cuenta con personal dispuesto a acompañar a un pasante y con la infraestructura necesaria para desarrollar y poner en marcha un sistema de información.`,
    "Al realizar la pasantía, el egresado logrará aplicar en un entorno real los conocimientos de ingeniería de software adquiridos en la carrera. Obtendrá experiencia en el análisis, el diseño y la implementación de un sistema, y fortalecerá su comunicación con usuarios y supervisores.",
    `Durante la pasantía se le asignaron actividades de análisis de requerimientos, diseño de la base de datos y de la interfaz, desarrollo de los módulos del proyecto «${c.titulo}», pruebas de aceptación, migración de datos, capacitación de usuarios y puesta en producción.`,
    "Cada actividad se documentó con un marco teórico y su referencia en formato APA 7, una descripción de lo realizado, imágenes de soporte con su fuente y una conclusión técnica. Las actividades se presentan en orden cronológico por período, y los cambios al cronograma se detallan en los anexos.",
  ];
};

/** Glosario de prueba (opcional en el informe final). */
const GLOSARIO = [
  { termino: "BPMN", definicion: "Notación estándar para modelar procesos de negocio mediante diagramas de flujo." },
  { termino: "Cartera vencida", definicion: "Conjunto de créditos cuyos pagos no se realizaron en la fecha acordada." },
  { termino: "Caso de uso", definicion: "Descripción de la interacción entre un usuario y el sistema para lograr un objetivo concreto." },
  { termino: "Mora", definicion: "Retraso en el pago de una cuota de un crédito, que genera un recargo según la política de la institución." },
];

/** Carta de finalización de prueba (imagen PNG generada), firmada por el supervisor de la pasantía. */
async function generarCarta(c: ConfigPasantia) {
  const [sup] = filas<{ nombres: string; apellidos: string; cargo: string | null; empresa: string }>(
    await db.execute(
      sql`SELECT s.nombres, s.apellidos, s.cargo, e.nombre AS empresa FROM supervisores s JOIN empresas e ON e.id = s.empresa_id WHERE s.id = ${c.supervisorId}`
    )
  );
  const lineas = [
    "Santa Ana, septiembre de 2026",
    "",
    "A quien corresponda:",
    "",
    "Por medio de la presente expresamos nuestra satisfacción",
    "con el desempeño de",
    `${c.nombre},`,
    "durante su pasantía en nuestra institución, tanto en su",
    "comportamiento como en el desarrollo de sus actividades.",
    "",
    "(Carta de prueba generada para revisar el sistema)",
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100">
    <rect width="850" height="1100" fill="#ffffff"/>
    <rect width="850" height="90" fill="#800000"/>
    <text x="425" y="57" font-family="serif" font-size="30" font-weight="bold" fill="#ffffff" text-anchor="middle">${sup.empresa.toUpperCase()}</text>
    ${lineas.map((l, i) => `<text x="80" y="${180 + i * 36}" font-family="serif" font-size="19" fill="#000000">${l}</text>`).join("")}
    <line x1="80" y1="760" x2="420" y2="760" stroke="#000000"/>
    <text x="80" y="790" font-family="serif" font-size="19" fill="#000000">${sup.nombres} ${sup.apellidos}</text>
    <text x="80" y="820" font-family="serif" font-size="19" fill="#000000">${sup.cargo ?? "Supervisor empresarial"}</text>
  </svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

// ── Cambios aprobados al cronograma (anexos 1 y 2 del informe final) ──

type Actividad = typeof actividades.$inferSelect;
type Evento = (
  actorRol: string,
  tipo: string,
  descripcion: string,
  creadoEn: Date,
  extra?: Partial<typeof bitacoraEventos.$inferInsert>
) => void;

async function aplicarCambiosCronograma(
  ids: { usuarioId: number; propuestaId: number },
  plan: SemanaPlan[],
  acts: Actividad[],
  evento: Evento
) {
  const semana = (periodo: number, num: number) => plan.find((s) => s.periodo === periodo && s.semana === num)!;
  // Nota del supervisor que acompaña cada solicitud (se copia un PDF de demostración).
  const nota = sql`(SELECT archivo_url FROM cartas_aceptacion WHERE propuesta_id = ${PROPUESTA_PLANTILLA_ID})`;

  // Agregada: una actividad nueva en la semana 4.2 (se registra y aprueba como las demás).
  const [agregada] = await db
    .insert(actividades)
    .values({
      propuestaId: ids.propuestaId,
      egresadoId: ids.usuarioId,
      periodo: 4,
      semana: 2,
      numero: 5,
      titulo: "Implementación de notificaciones por correo electrónico",
      descripcion: "Implementación de notificaciones por correo electrónico como parte del proyecto.",
      esNueva: true,
    })
    .returning();
  acts.push(agregada);
  // Eliminada: actividad de la semana 2.3 que quedó fuera de alcance (conserva su código histórico).
  const [eliminada] = await db
    .insert(actividades)
    .values({
      propuestaId: ids.propuestaId,
      egresadoId: ids.usuarioId,
      periodo: 2,
      semana: 3,
      numero: 5,
      titulo: "Prototipo del módulo de cumplimiento normativo",
      descripcion: "Prototipo del módulo de cumplimiento normativo.",
      eliminada: true,
    })
    .returning();
  // Pospuesta: la actividad 1.2.4 pasó a la segunda semana.
  const pospuesta = acts.find((a) => a.periodo === 1 && a.semana === 2 && a.numero === 4)!;

  const cambios = [
    {
      tipo: "posponer",
      verbo: "posponer",
      actividadId: pospuesta.id,
      periodoDestino: 1,
      semanaDestino: 2,
      fecha: mas(semana(1, 1).inicio, 3),
      codigo: "1.2.4",
      nombre: pospuesta.titulo,
      justificacion:
        "El área de cobros reprogramó la sesión de levantamiento de requerimientos no funcionales por el cierre contable del mes; el supervisor solicitó trasladarla al subperíodo siguiente.",
    },
    {
      tipo: "eliminar",
      verbo: "eliminar",
      actividadId: eliminada.id,
      fecha: mas(semana(2, 3).inicio, 1),
      codigo: "2.3.5",
      nombre: eliminada.titulo,
      justificacion:
        "La jefatura decidió que el módulo de cumplimiento normativo lo desarrollará el proveedor del sistema contable, por lo que la actividad quedó fuera del alcance de la pasantía.",
    },
    {
      tipo: "agregar",
      verbo: "agregar",
      periodoDestino: 4,
      semanaDestino: 2,
      tituloPropuesto: agregada.titulo,
      fecha: mas(semana(4, 2).inicio, -2),
      codigo: "4.2.5",
      nombre: agregada.titulo,
      justificacion:
        "La jefatura de créditos solicitó que los asociados reciban por correo electrónico la confirmación de sus pagos, lo que requiere una actividad adicional en el período 4.",
    },
  ];
  for (const k of cambios) {
    await db.insert(solicitudesCambioActividad).values({
      propuestaId: ids.propuestaId,
      tipo: k.tipo,
      actividadId: k.actividadId ?? null,
      periodoDestino: k.periodoDestino ?? null,
      semanaDestino: k.semanaDestino ?? null,
      tituloPropuesto: k.tituloPropuesto ?? null,
      descripcionPropuesta: k.tipo === "agregar" ? `${k.tituloPropuesto} como parte del proyecto.` : null,
      documentoSupervisorUrl: nota,
      documentoSupervisorNombre: "nota_supervisor.pdf",
      justificacion: k.justificacion,
      estado: "aprobada",
      revisadoPor: ASESOR_ID,
      creadaEn: en(k.fecha, "09:00"),
      revisadoEn: en(k.fecha, "15:00"),
    });
    evento("egresado", "cambio_solicitado", `Solicitó ${k.verbo} la actividad ${k.codigo} (${k.nombre}) del cronograma.`, en(k.fecha, "09:00"), {
      detalle: k.justificacion,
    });
    evento("asesor", "cambio_aprobado", `Aprobó la solicitud para ${k.verbo} la actividad ${k.codigo} del cronograma.`, en(k.fecha, "15:00"));
  }
}

// ── Escenario en curso (pasantía B): semana reenviada por revisar, semana adelantada en borrador y solicitud pendiente ──

const huella = (url: string | null | undefined) => (url ? createHash("sha1").update(url).digest("hex") : null);

/** Descripción sin sujeto de ejecución («El pasante...»), para la observación estándar de involucramiento. */
const sinSujeto = (texto: string) => texto.replace(/^El pasante (\S+)/, (_m, verbo: string) => `Se ${verbo}`);

/**
 * Deja la pasantía a mitad del último período, de modo que puedan probarse todas las funciones del módulo:
 * - Semana `revision` (5.2): se envió, el asesor la devolvió con comentarios por apartado, marcas sobre frases y una
 *   observación estándar, y el egresado la reenvió corregida (comparación de versiones). Hay un borrador de revisión del asesor.
 *   Una actividad trae una palabra sin tilde y una descripción sin sujeto (avisos de ortografía y de sujeto de ejecución).
 * - Semana `adelantada` (5.3): una actividad completa y otra a medias, en borrador.
 * - Una solicitud de cambio pendiente sobre una actividad de la última semana.
 */
async function sembrarEnCurso(
  c: ConfigPasantia,
  ids: { usuarioId: number; propuestaId: number },
  plan: SemanaPlan[],
  acts: Actividad[],
  evento: Evento,
  numeroImagenInicial: number
) {
  const revision = plan[c.semanasAprobadas];
  const adelantada = plan[c.semanasAprobadas + 1];
  const deSemana = (s: SemanaPlan) => acts.filter((a) => a.periodo === s.periodo && a.semana === s.semana).sort((x, y) => x.numero - y.numero);
  const codigo = (a: Actividad) => `${a.periodo}.${a.semana}.${a.numero}`;
  const etiquetaSemana = `el Subperíodo ${revision.semana} del Período ${revision.periodo}`;
  let numeroImagen = numeroImagenInicial;

  // Fechas del ciclo de revisión: primer envío, devolución con observaciones y reenvío (pendiente desde hace dos días).
  const primerEnvio = mas(revision.fin, -2);
  const devolucion = mas(revision.fin, -1);
  const reenvio = mas(revision.fin, 1);

  const [r1, r2, r3, r4] = deSemana(revision);
  const base = (a: Actividad) => contenido(c, a.periodo, a.semana, a.numero, a.titulo!);

  // 5.2.2: la descripción original no detallaba resultados; la corregida agrega datos concretos y una imagen adicional.
  const original2 = base(r2);
  const parrafos2 = original2.descriptor.split("\n");
  parrafos2[2] = `${parrafos2[2]} Para ello registró 37 consultas de los usuarios en una hoja de seguimiento y resolvió 31 en la misma jornada.`;
  const corregida2 = { ...original2, descriptor: parrafos2.join("\n") };
  // 5.2.3: la descripción original no nombraba al pasante; la corregida sí, y la conclusión se enfocó en la utilidad.
  const corregida3 = base(r3);
  const original3 = { ...corregida3, descriptor: sinSujeto(corregida3.descriptor), conclusionTecnica: corregida3.conclusionTecnica };
  corregida3.conclusionTecnica =
    "La atención de incidencias permitió estabilizar el sistema durante la primera semana de uso y reducir los reportes repetidos. El registro ordenado de cada caso facilita al área de informática priorizar las mejoras y responder con rapidez a los usuarios del hospital.";
  // 5.2.4: no fue observada en la primera revisión, pero trae una palabra sin tilde y no nombra al pasante.
  const actual4 = base(r4);
  actual4.descriptor = sinSujeto(actual4.descriptor).replace("documentó cada decisión", "registró la documentacion de cada decisión");

  const comentarios2 = {
    descripcion: "Detalle con mayor precisión qué hizo durante el acompañamiento: cuántas consultas atendió y cómo las resolvió.",
    marcas: [
      {
        id: "m1",
        seccion: "descripcion" as const,
        fragmento: "preparó una lista de verificación con los elementos que debía entregar",
        texto: "Indique qué elementos incluía la lista de verificación y cómo la usó con los usuarios.",
      },
    ],
  };
  const comentarios3 = {
    conclusion: "La conclusión repite la descripción; enfóquela en la utilidad de la actividad para la empresa.",
    estandar: ["involucramiento" as const],
  };

  const valoresRevision = [
    { a: r1, actual: base(r1), anterior: base(r1), comentarios: null },
    { a: r2, actual: corregida2, anterior: original2, comentarios: comentarios2 },
    { a: r3, actual: corregida3, anterior: original3, comentarios: comentarios3 },
    { a: r4, actual: actual4, anterior: actual4, comentarios: null },
  ];
  const problemas = valoresRevision.flatMap((v) => validarContenidoRegistro(v.actual).map((p) => `${codigo(v.a)}: ${p}`));
  if (problemas.length) throw new Error(`Contenido inválido en el subperíodo en revisión:\n${problemas.join("\n")}`);

  const insertados = await db
    .insert(registrosActividad)
    .values(
      valoresRevision.map((v) => ({
        actividadId: v.a.id,
        estado: "enviado",
        fecha: v.comentarios ? reenvio : primerEnvio,
        ...v.actual,
        numeroImagen: ++numeroImagen,
        comentariosSecciones: v.comentarios,
        comentarioAsesor: null,
        // Contenido que el asesor vio en la primera revisión: permite comparar lo que cambió al reenviar.
        versionRevisada: {
          marcoTeorico: v.anterior.marcoTeorico,
          citaApa: v.anterior.citaApa,
          descriptor: v.anterior.descriptor,
          conclusionTecnica: v.anterior.conclusionTecnica,
          leyendaImagen: v.anterior.leyendaImagen,
          imagenHash: huella(v.anterior.imagenUrl),
          adicionales: [],
        },
        revisadoPor: v.comentarios ? ASESOR_ID : null,
        revisadoEn: v.comentarios ? en(devolucion, "11:00") : null,
        enviadoEn: en(v.comentarios ? reenvio : primerEnvio, v.comentarios ? "19:00" : "17:30"),
        declaracionAutoriaEn: en(v.comentarios ? reenvio : primerEnvio, v.comentarios ? "19:00" : "17:30"),
        creadoEn: en(revision.inicio, "08:00"),
        actualizadoEn: en(v.comentarios ? reenvio : primerEnvio, "19:00"),
      }))
    )
    .returning({ id: registrosActividad.id, actividadId: registrosActividad.actividadId });
  const registroDe = new Map(insertados.map((r) => [r.actividadId, r.id]));

  // Imagen adicional agregada al corregir 5.2.2 (aparece como cambio de imágenes) y una de fuente externa en 5.2.1.
  const adicionales = await db.insert(imagenesActividad).values([
    {
      registroId: registroDe.get(r2.id)!,
      tipo: "soporte",
      url: IMAGEN,
      leyenda: "Hoja de seguimiento de las consultas atendidas durante el acompañamiento",
      origen: "propia",
      creadoEn: en(reenvio, "18:40"),
    },
    {
      registroId: registroDe.get(r1.id)!,
      tipo: "soporte",
      url: IMAGEN,
      leyenda: "Modelo de despliegue por fases utilizado en la puesta en producción piloto",
      origen: "externa",
      fuente: { ...FUENTE_EXTERNA, titulo: "Guía de despliegue de aplicaciones web", autor: "Microsoft", anio: "2023", sitio: "Microsoft Learn", url: "https://learn.microsoft.com/es-es/azure/architecture/" },
      creadoEn: en(revision.inicio, "15:00"),
    },
  ]).returning({ id: imagenesActividad.id, registroId: imagenesActividad.registroId });
  // La imagen de 5.2.1 ya estaba en la primera revisión: forma parte de la versión revisada (no cuenta como cambio).
  const imagen521 = adicionales.find((i) => i.registroId === registroDe.get(r1.id))!;
  await db.execute(
    sql`UPDATE registros_actividad SET version_revisada = jsonb_set(version_revisada, '{adicionales}', ${JSON.stringify([imagen521.id])}::jsonb) WHERE id = ${imagen521.registroId}`
  );

  // Borrador de la revisión del asesor: ya vio la primera actividad y anotó un comentario en la última.
  await db.insert(borradoresRevision).values({
    propuestaId: ids.propuestaId,
    periodo: revision.periodo,
    semana: revision.semana,
    asesorId: ASESOR_ID,
    datos: {
      comentarios: { [r4.id]: { general: "Revise la redacción de esta actividad antes de la aprobación." } },
      vistas: [r1.id],
    },
    actualizadoEn: en(reenvio, "21:00"),
  });

  // Semana adelantada: la primera actividad completa y la segunda a medias (sin imagen ni conclusión).
  const [a1, a2] = deSemana(adelantada);
  const completa = base(a1);
  const mitad = base(a2);
  await db.insert(registrosActividad).values([
    {
      actividadId: a1.id,
      estado: "guardado",
      ...completa,
      numeroImagen: ++numeroImagen,
      creadoEn: en(adelantada.inicio, "08:00"),
      actualizadoEn: en(adelantada.inicio, "18:00"),
    },
    {
      actividadId: a2.id,
      estado: "guardado",
      marcoTeorico: mitad.marcoTeorico,
      citaApa: mitad.citaApa,
      citaApaDatos: mitad.citaApaDatos,
      descriptor: mitad.descriptor.split("\n").slice(0, 2).join("\n"),
      creadoEn: en(adelantada.inicio, "08:00"),
      actualizadoEn: en(mas(adelantada.inicio, 1), "19:30"),
    },
  ]);

  // Solicitud de cambio pendiente: agregar una actividad en la última semana del período en curso (los cambios solo
  // aplican al período actual).
  const ultimaSemana = plan.filter((s) => s.periodo === revision.periodo).at(-1)!;
  const tituloPropuesto = "Elaboración del plan de mantenimiento del sistema";
  const justificacionCambio =
    "El supervisor empresarial solicitó que, además de las recomendaciones, se entregue un plan de mantenimiento del sistema para el área de informática.";
  await db.insert(solicitudesCambioActividad).values({
    propuestaId: ids.propuestaId,
    tipo: "agregar",
    periodoDestino: ultimaSemana.periodo,
    semanaDestino: ultimaSemana.semana,
    tituloPropuesto,
    descripcionPropuesta: "Elaboración del plan de mantenimiento preventivo y correctivo del sistema para el área de informática.",
    documentoSupervisorUrl: sql`(SELECT archivo_url FROM cartas_aceptacion WHERE propuesta_id = ${PROPUESTA_PLANTILLA_ID})`,
    documentoSupervisorNombre: "nota_supervisor.pdf",
    justificacion: justificacionCambio,
    estado: "pendiente",
    creadaEn: en(reenvio, "10:00"),
  });

  // Bitácora y notificaciones del ciclo.
  const codigos = deSemana(revision).map(codigo).join(", ");
  evento("egresado", "semana_enviada", `Envió al asesor el Subperíodo ${revision.semana} del Período ${revision.periodo}: ${codigos}. Declaró que el contenido es de su autoría.`, en(primerEnvio, "17:30"), {
    referencia: `semana:${revision.periodo}.${revision.semana}`,
  });
  evento("asesor", "semana_observada", `Devolvió ${etiquetaSemana} con observaciones en las actividades ${codigo(r2)}, ${codigo(r3)}.`, en(devolucion, "11:00"), {
    referencia: `semana:${revision.periodo}.${revision.semana}`,
    detalle: `${codigo(r2)}\n${resumenComentarios(comentarios2)}\n\n${codigo(r3)}\n${resumenComentarios(comentarios3)}`,
  });
  evento("egresado", "semana_enviada", `Envió al asesor el Subperíodo ${revision.semana} del Período ${revision.periodo}: ${codigo(r2)}, ${codigo(r3)}. Declaró que el contenido es de su autoría.`, en(reenvio, "19:00"), {
    referencia: `semana:${revision.periodo}.${revision.semana}`,
  });
  evento("egresado", "actividad_borrador", `Guardó el borrador de la actividad ${codigo(a2)} (${a2.titulo}).`, en(mas(adelantada.inicio, 1), "19:30"), {
    referencia: `actividad:${a2.id}`,
  });
  evento("egresado", "cambio_solicitado", `Solicitó agregar la actividad «${tituloPropuesto}» en el Subperíodo ${ultimaSemana.semana} del Período ${ultimaSemana.periodo}.`, en(reenvio, "10:00"), {
    detalle: justificacionCambio,
  });

  await db.insert(notificaciones).values([
    {
      usuarioId: ids.usuarioId,
      tipo: "semana_observada",
      mensaje: `Su asesor designado solicitó correcciones en ${etiquetaSemana} (actividades ${codigo(r2)}, ${codigo(r3)}). Corríjalas y vuelva a enviar el subperíodo.`,
      leida: true,
      creadoEn: en(devolucion, "11:00"),
    },
    {
      usuarioId: ASESOR_ID,
      tipo: "semana_enviada",
      mensaje: `El estudiante de la propuesta #1 envió 2 actividades del Subperíodo ${revision.semana} del Período ${revision.periodo} para su revisión.`,
      creadoEn: en(reenvio, "19:00"),
    },
    {
      usuarioId: ASESOR_ID,
      tipo: "solicitud_cambio_actividad",
      mensaje: "El estudiante de la propuesta #1 solicitó agregar una actividad del cronograma. Requiere su validación.",
      creadoEn: en(reenvio, "10:00"),
    },
  ]);

  return { registros: insertados.length + 2 };
}

// ── Pasantía ──

async function sembrar(c: ConfigPasantia, hoy: string) {
  console.log(`\n== Pasantía ${c.clave.toUpperCase()}: ${c.nombre}`);
  if (!c.existente) await eliminarSembrado(c.correo);
  const periodoId = await asegurarCohorte(c);
  const ids = c.existente ? await prepararExistente(c, periodoId) : await faseInicio(c, periodoId);
  const { plan, acts } = await sembrarCronograma(c, ids);
  const periodosP = generarPeriodosPasantia(fechaLocalDesdeISO(c.inicio)).map((p) => ({ num: p.num, inicio: aISOLocal(p.inicio), fin: aISOLocal(p.fin) }));
  const [cohorte] = await db.select().from(periodos).where(eq(periodos.id, periodoId));
  const cartaFinalizacion = await generarCarta(c);
  // Límite de la cohorte de cada informe, como lo calcula la app (F2): hacia atrás desde la aprobación final, con la forma
  // de la ficha. Antes se copiaban las fechas maxPrimerInforme… de la cohorte, que la app ya no usa (10-dic-2026).
  const limites = fechasMaximasInformes(cohorte.maxAprobacionFinal, await reglasPasantiaDePropuesta(ids.propuestaId)).map((x) => x.limite);

  const eventos: (typeof bitacoraEventos.$inferInsert)[] = [];
  const evento = (actorRol: string, tipo: string, descripcion: string, creadoEn: Date, extra: Partial<typeof bitacoraEventos.$inferInsert> = {}) =>
    eventos.push({
      propuestaId: ids.propuestaId,
      actorId: actorRol === "egresado" ? ids.usuarioId : actorRol === "asesor" ? ASESOR_ID : null,
      actorRol,
      tipo,
      descripcion,
      creadoEn,
      ...extra,
    });

  if (c.cambiosCronograma) await aplicarCambiosCronograma(ids, plan, acts, evento);

  // Registros de las semanas aprobadas.
  let numeroImagen = 0;
  const registros: (typeof registrosActividad.$inferInsert)[] = [];
  const problemas: string[] = [];
  plan.slice(0, c.semanasAprobadas).forEach((s, k) => {
    const deSemana = acts.filter((a) => a.periodo === s.periodo && a.semana === s.semana);
    const codigos = deSemana.map((a) => `${a.periodo}.${a.semana}.${a.numero}`).join(", ");
    for (const a of deSemana) {
      const cont = contenido(c, a.periodo, a.semana, a.numero, a.titulo!);
      problemas.push(...validarContenidoRegistro(cont).map((x) => `${a.periodo}.${a.semana}.${a.numero}: ${x}`));
      registros.push({
        actividadId: a.id,
        estado: "aprobado",
        fecha: s.enviadaEl,
        ...cont,
        numeroImagen: ++numeroImagen,
        enviadoEn: en(s.enviadaEl, "17:30"),
        declaracionAutoriaEn: en(s.enviadaEl, "17:30"),
        revisadoPor: ASESOR_ID,
        revisadoEn: en(s.revisadaEl, "10:15"),
        creadoEn: en(s.inicio, "08:00"),
        actualizadoEn: en(s.revisadaEl, "10:15"),
      });
    }
    // Algunas semanas pasan por una corrección antes de aprobarse (queda en la bitácora).
    const conCorreccion = k % 5 === 1;
    evento(
      "egresado",
      "semana_enviada",
      `Envió al asesor el Subperíodo ${s.semana} del Período ${s.periodo}: ${codigos}. Declaró que el contenido es de su autoría.`,
      en(conCorreccion ? mas(s.enviadaEl, -2) : s.enviadaEl, "17:30"),
      { referencia: `semana:${s.periodo}.${s.semana}` }
    );
    if (conCorreccion) {
      const a = deSemana[1];
      evento(
        "asesor",
        "semana_observada",
        `Devolvió el Subperíodo ${s.semana} del Período ${s.periodo} con observaciones en las actividades ${a.periodo}.${a.semana}.${a.numero}.`,
        en(mas(s.enviadaEl, -1), "09:00"),
        {
          referencia: `semana:${s.periodo}.${s.semana}`,
          detalle: `${a.periodo}.${a.semana}.${a.numero}\nDescripción de la actividad: Detalle con mayor precisión qué artefactos elaboró y cómo los validó con el supervisor.`,
        }
      );
      evento(
        "egresado",
        "semana_enviada",
        `Envió al asesor el Subperíodo ${s.semana} del Período ${s.periodo}: ${a.periodo}.${a.semana}.${a.numero}. Declaró que el contenido es de su autoría.`,
        en(s.enviadaEl, "17:30"),
        { referencia: `semana:${s.periodo}.${s.semana}` }
      );
    }
    evento("asesor", "semana_aprobada", `Aprobó el Subperíodo ${s.semana} del Período ${s.periodo}: ${codigos}.`, en(s.revisadaEl, "10:15"), {
      referencia: `semana:${s.periodo}.${s.semana}`,
    });
  });
  if (problemas.length) throw new Error(`Contenido inválido:\n${problemas.slice(0, 10).join("\n")}`);
  const insertados = await db.insert(registrosActividad).values(registros).returning({ id: registrosActividad.id, actividadId: registrosActividad.actividadId });
  const registroDe = new Map(insertados.map((r) => [r.actividadId, r.id]));

  // Imágenes: una de soporte adicional por semana (una de fuente externa) y un anexo por período.
  const imagenes: (typeof imagenesActividad.$inferInsert)[] = [];
  plan.slice(0, c.semanasAprobadas).forEach((s) => {
    const deSemana = acts.filter((a) => a.periodo === s.periodo && a.semana === s.semana);
    const externa = s.periodo === 1 && s.semana === 3;
    if (externa && validarOrigenImagen("externa", FUENTE_EXTERNA).length) throw new Error("Fuente externa inválida");
    imagenes.push({
      registroId: registroDe.get(deSemana[0].id)!,
      tipo: "soporte",
      url: IMAGEN,
      leyenda: externa ? "Notación BPMN utilizada en el modelado de procesos" : `Detalle complementario de la actividad ${s.periodo}.${s.semana}.1`,
      origen: externa ? "externa" : "propia",
      fuente: externa ? FUENTE_EXTERNA : null,
      creadoEn: en(s.inicio, "15:00"),
    });
    if (s.semana === 4) {
      imagenes.push({
        registroId: registroDe.get(deSemana[3].id)!,
        tipo: "anexo",
        url: IMAGEN,
        leyenda: `Documento de respaldo del período ${s.periodo}`,
        origen: "propia",
        creadoEn: en(s.inicio, "15:10"),
      });
    }
  });
  if (imagenes.length) await db.insert(imagenesActividad).values(imagenes);
  const enCurso = c.escenarioEnCurso ? await sembrarEnCurso(c, ids, plan, acts, evento, numeroImagen) : null;

  // Notas semanales del asesor (opcionales): semanas 1 y 3 de cada período con semanas aprobadas.
  const notas = plan
    .slice(0, c.semanasAprobadas)
    .filter((s) => s.semana === 1 || s.semana === 3)
    .map((s) => {
      const respuestas = notaSemanal(s.semana);
      return {
        propuestaId: ids.propuestaId,
        periodo: s.periodo,
        semana: s.semana,
        nota: resumenNotaSemanal({ respuestas, general: "" }),
        respuestas,
        asesorId: ASESOR_ID,
        actualizadoEn: en(s.revisadaEl, "10:30"),
      };
    });
  if (notas.length) await db.insert(notasSeguimientoAsesor).values(notas);
  for (const n of notas) {
    evento("asesor", "nota_seguimiento", `Registró una nota de seguimiento del Subperíodo ${n.semana} del Período ${n.periodo}.`, n.actualizadoEn, {
      referencia: `nota:${n.periodo}.${n.semana}`,
      detalle: n.nota,
    });
  }

  // Visita del asesor (día 92 desde el inicio) si ya transcurrió.
  const fechaVisita = mas(c.inicio, 92);
  if (fechaVisita <= hoy) {
    const respuestas = respuestasVisita(fechaVisita, c);
    const fotos = [
      { url: IMAGEN, leyenda: `Reunión de visita con el supervisor empresarial y ${c.primerNombre} en las instalaciones de la empresa` },
      { url: IMAGEN, leyenda: `Puesto de trabajo asignado a ${c.primerNombre} durante la pasantía` },
    ];
    const prob = validarInformeVisita(respuestas, fotos, null);
    if (prob.length) throw new Error(`Visita inválida:\n${prob.join("\n")}`);
    await db.insert(informesVisita).values({
      propuestaId: ids.propuestaId,
      asesorId: ASESOR_ID,
      estado: "completado",
      respuestas,
      fotos,
      completadoEn: en(fechaVisita, "16:00"),
      creadoEn: en(fechaVisita, "15:00"),
      actualizadoEn: en(fechaVisita, "16:00"),
    });
    evento("asesor", "visita_completada", `Completó el informe de visita a la empresa (visita del ${fechaVisita.split("-").reverse().join("/")}).`, en(fechaVisita, "16:00"), {
      referencia: "visita",
    });
  }

  // Informes de período: enviados el penúltimo día y aprobados el último (los del período en curso quedan en redacción).
  const informes = periodosP.map((p, i) => {
    const aprobado = p.num <= c.informesAprobados;
    const enRevision = p.num === c.informeEnRevision;
    const enviado = mas(p.fin, -1);
    const comentarios = aprobado ? comentariosDecanato(p.num, c.nombre) : null;
    if (comentarios && validarComentariosCompletos(comentarios).length) throw new Error("Comentarios del decanato incompletos");
    return {
      propuestaId: ids.propuestaId,
      numero: p.num,
      periodoDesde: aprobado ? p.inicio : null,
      periodoHasta: aprobado ? p.fin : null,
      fechaPresentacion: aprobado || enRevision ? enviado : null,
      estado: aprobado ? "aprobado" : enRevision ? "enviado" : "redactando",
      fechaLimite: limites[i],
      enviadoEn: aprobado || enRevision ? en(enviado, "16:00") : null,
      cumplimiento: aprobado || enRevision ? "a_tiempo" : null,
      desviacionDias: aprobado || enRevision ? -1 : null,
      comentarioAsesor: aprobado ? `El ${nombreInforme(p.num).toLowerCase()} cumple con la extensión y la calidad esperadas.` : null,
      revisadoPor: aprobado ? ASESOR_ID : null,
      revisadoEn: aprobado ? en(p.fin, "11:00") : null,
      alertaCierreEnviada: aprobado,
      comentariosDecanato: comentarios,
      comentariosDecanatoEn: aprobado ? en(enviado, "18:00") : null,
      // Informe final aprobado: agradecimientos del egresado y carta de finalización verificada por el asesor.
      ...((aprobado || enRevision) && p.num === periodosP.length
        ? {
            agradecimientos: AGRADECIMIENTOS(c),
            introduccion: INTRODUCCION(c),
            glosario: GLOSARIO,
            cartaFinalizacion: { url: cartaFinalizacion, nombre: "carta_finalizacion.png", subidaEn: en(mas(p.fin, -2), "18:10").toISOString() },
            cartaFinalizacionVerificadaEn: en(p.fin, "10:30"),
            cartaFinalizacionVerificadaPor: ASESOR_ID,
          }
        : {}),
      // CF6: informe final enviado con el cronograma firmado (por verificar) y los comentarios para el decanato ya escritos.
      ...(enRevision && p.num === periodosP.length
        ? {
            comentariosDecanato: comentariosDecanato(p.num, c.nombre),
            comentariosDecanatoEn: en(enviado, "18:00"),
            documentosCierre: { cronograma: { paginas: [{ url: CRONOGRAMA_FIRMADO, nombre: "cronograma_firmado_1.png" }], subidoEn: en(mas(p.fin, -2), "17:40").toISOString(), subidoPor: ids.usuarioId, verificadoEn: null, verificadoPor: null } },
          }
        : {}),
      creadoEn: en(c.inicio, "08:00"),
      actualizadoEn: aprobado ? en(p.fin, "11:00") : en(c.inicio, "08:00"),
    };
  });
  const infs = await db.insert(informesMensuales).values(informes).returning({ id: informesMensuales.id, numero: informesMensuales.numero });
  const notifs: (typeof notificaciones.$inferInsert)[] = [];
  for (const inf of infs.filter((x) => x.numero <= c.informesAprobados)) {
    const p = periodosP[inf.numero - 1];
    const nombre = nombreInforme(inf.numero);
    evento("egresado", "informe_enviado", `Envió el ${nombre} al asesor (a tiempo).`, en(mas(p.fin, -1), "16:00"), { referencia: `informe:${inf.id}` });
    evento("asesor", "comentarios_asesor", `Registró sus comentarios para el decanato del ${nombre} (completos).`, en(mas(p.fin, -1), "18:00"), {
      referencia: `informe:${inf.id}`,
    });
    evento("asesor", "informe_aprobado", `Aprobó el ${nombre}.`, en(p.fin, "11:00"), {
      referencia: `informe:${inf.id}`,
      detalle: informes[inf.numero - 1].comentarioAsesor,
    });
    notifs.push({ usuarioId: ids.usuarioId, tipo: "informe_mensual_aprobado", mensaje: `Su asesor designado aprobó el ${nombre}.`, leida: true, creadoEn: en(p.fin, "11:00") });
  }
  for (const inf of infs.filter((x) => x.numero === c.informeEnRevision)) {
    const p = periodosP[inf.numero - 1];
    const nombre = nombreInforme(inf.numero);
    evento("egresado", "informe_enviado", `Envió el ${nombre} al asesor (a tiempo).`, en(mas(p.fin, -1), "16:00"), { referencia: `informe:${inf.id}` });
    notifs.push({
      usuarioId: ASESOR_ID,
      tipo: "informe_mensual_enviado",
      mensaje: `El estudiante de la propuesta #1 envió el ${nombre} para su revisión.`,
      creadoEn: en(mas(p.fin, -1), "16:00"),
    });
  }
  if (notifs.length) await db.insert(notificaciones).values(notifs);

  if (eventos.length) await db.insert(bitacoraEventos).values(eventos);

  console.log(
    `  Usuario ${ids.usuarioId}, propuesta ${ids.propuestaId}: ${acts.length} actividades, ${registros.length} aprobadas${enCurso ? `, ${enCurso.registros} en revisión o en borrador` : ""}, ${imagenes.length} imágenes adicionales, ${notas.length} notas, ${infs.length} informes, ${eventos.length} eventos.`
  );
  return { ...ids, plan, acts, registroDe, periodosP };
}

async function main() {
  const cual = (process.argv[2] || "a").toLowerCase();
  const hoy = aISOLocal(new Date());
  if (cual === "a" || cual === "todos") await sembrar(PASANTIA_A, hoy);
  if (cual === "b" || cual === "todos") await sembrar(PASANTIA_B, hoy);
  if (cual === "ana") {
    // Asesor de su facultad (Ciencias Empresariales); su cohorte no tiene coordinación: la administración hace esos pasos.
    ASESOR_ID = PASANTIA_ANA.existente!.asesorId;
    COORDINADOR_ID = ADMIN_ID;
    if (process.argv.includes("--restaurar")) return restaurarExistente(PASANTIA_ANA);
    await sembrar(process.argv.includes("--cierre") ? PASANTIA_ANA_CIERRE : PASANTIA_ANA, hoy);
  }
  console.log("\nListo. Contraseña de los usuarios sembrados: la misma del egresado de demostración.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

