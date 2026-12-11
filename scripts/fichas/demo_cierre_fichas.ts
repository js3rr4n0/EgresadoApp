// CF6 (specs/CIERRE_PROCESO.md): investigación 75 y proyecto 76 al final de la ejecución, para demostrar el cierre.
// Solo base de desarrollo. Se corre sobre la ejecución avanzada (scripts/fichas/demo_ejecucion_avanzada.ts), que deja las
// dos propuestas a la mitad del período 4.
//
// Qué hace:
//   - Corre 49 días hacia atrás todas las fechas de las dos propuestas, su carta y su cohorte (DEMO-EJECUCION-2026): hoy
//     (10-dic-2026) el período 5 termina ese día: la entrega del informe final es a tiempo (la rúbrica la compara con el fin del último período).
//   - Completa la ejecución: todos los elementos y actividades aprobados al 100 %, los productos de cada objetivo
//     aprobados (proyecto) y los informes de los períodos 4 y 5 aprobados.
//   - Informe final: escribe los capítulos que falten (con la precarga del protocolo cuando la hay), los deja aprobados
//     por el asesor y ratificados por el equipo. Queda en redacción: falta subir el cronograma firmado y entregarlo.
//
// Uso:
//   npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_fichas.ts
//   npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_fichas.ts --restaurar
// El respaldo queda en scripts/respaldos/cierre_75_76.json; --restaurar vuelve a la ejecución avanzada (mitad del
// período 4) y borra lo hecho después en la demostración (presentaciones, autorización, avisos).
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import {
  bitacoraEventos, cartasAceptacion, detallesProyecto, entregasObjetivo, evidenciasPlan, fuentesTrabajo, historialEstados, informesFinalesFicha,
  informesPlan, integrantesProyecto, notificaciones, periodos, planesTrabajo, productosObjetivo, propuestas, ratificacionesInformeFinal,
  registrosPlan, respuestasEspacios, usuarios, versionesCapitulo,
} from "../../src/lib/schema";
import { aplanar, numerar, type NodoPlan } from "../../src/lib/fichas/planTrabajo";
import { categoriasComentario } from "../../src/lib/comentariosAsesor";
import { fichaDePropuesta, espaciosPropuesta } from "../../src/lib/fichas/fichaDePropuesta";
import { esEtapaInformeFinal, esEtapaProtocolo, type Espacio, type EtapaInformeFinal } from "../../src/lib/fichas/tipos";
import { capituloGenerado, precargaCapitulo, problemasInformeFinal, textoConclusionesObjetivos } from "../../src/lib/fichas/informeFinalFicha";
import { conIntegrantes, guardarComoTexto, leerApartado, parteVacia, tipoApartado, type ParteApartado } from "../../src/lib/fichas/apartadosAcademicos";
import { citaDeFuentes, leerFuente } from "../../src/lib/fichas/fuentes";
import { rangoObjetivos, reglaUniforme } from "../../src/lib/fichas/objetivos";
import { hoyISOElSalvador } from "../../src/lib/periodosPasantia";
import { exigirBaseDesarrollo } from "./guardia";

const INV = 75;
const PRO = 76;
const PROPS = [INV, PRO];
const ASESOR = 79;
const COHORTE = "DEMO-EJECUCION-2026";
const DIAS = -49;
/** Inicio de la ejecución después de correr las fechas (la avanzada usa el 1-sep-2026). */
const INICIO = "2026-07-14";
const RESPALDO = path.join("scripts", "respaldos", "cierre_75_76.json");
const RESPALDO_AVANZADA = path.join("scripts", "respaldos", "ejecucion_avanzada_75_76.json");
const TABLAS_NUEVAS = ["registros_plan", "evidencias_plan", "entregas_objetivo", "productos_objetivo", "informes_plan", "bitacora_eventos", "historial_estados", "versiones_capitulo", "ratificaciones_informe_final", "notificaciones"];

// ── Fechas ──

const sumarDias = (f: string, n: number) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const fechaPeriodo = (periodo: number, dia: number) => sumarDias(INICIO, (periodo - 1) * 30 + dia - 1);
const INICIO_SUB = [1, 8, 15, 23];
const FIN_SUB = [7, 14, 22, 30];
const momento = (fecha: string, hora = "10:00") => new Date(`${fecha}T${hora}:00-06:00`);
/** Ninguna fecha sembrada en el futuro: lo enviado, a más tardar ayer; lo revisado, a más tardar hoy. */
const HOY = hoyISOElSalvador();
const hastaAyer = (f: string) => (f >= HOY ? sumarDias(HOY, -1) : f);
const hastaHoy = (f: string) => (f > HOY ? HOY : f);
/** Columna del cronograma (0-19) → período (1-5) y subperíodo (1-4). */
const deColumna = (c: number) => ({ periodo: Math.floor(c / 4) + 1, sub: (c % 4) + 1 });

// ── Respaldo ──

interface Respaldo {
  creado: string;
  maximos: Record<string, number>;
  usuarios: number[];
  corridas: { tabla: string; columna: string }[];
  registros: Record<string, unknown>[];
  entregas: Record<string, unknown>[];
  informesFinales: Record<string, unknown>[];
  propuestas: { id: number; estado: string }[];
  cohorte: Record<string, unknown>;
  cartas: { propuestaId: number; fechaInicio: string | null; fechaFin: string | null }[];
}

async function maxId(tabla: string) {
  const r = await db.execute(sql.raw(`SELECT COALESCE(MAX(id), 0) AS m FROM ${tabla}`));
  return Number((r.rows[0] as { m: number }).m);
}

async function columnasDeFecha() {
  const r = await db.execute(sql`
    SELECT c.table_name AS tabla, c.column_name AS columna
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name IN (SELECT table_name FROM information_schema.columns WHERE column_name = 'propuesta_id' AND table_schema = 'public')
      AND c.table_name NOT IN ('cartas_aceptacion')
      AND (c.data_type LIKE 'timestamp%' OR c.data_type = 'date')
    ORDER BY 1, 2`);
  const filas = r.rows as { tabla: string; columna: string }[];
  const p = await db.execute(sql`SELECT column_name AS columna FROM information_schema.columns WHERE table_name = 'propuestas' AND (data_type LIKE 'timestamp%' OR data_type = 'date')`);
  return [...filas, ...(p.rows as { columna: string }[]).map((x) => ({ tabla: "propuestas", columna: x.columna }))];
}

async function correrFechas(corridas: { tabla: string; columna: string }[], dias: number) {
  const lista = PROPS.join(",");
  for (const { tabla, columna } of corridas) {
    const llave = tabla === "propuestas" ? "id" : "propuesta_id";
    await db.execute(sql.raw(`UPDATE ${tabla} SET "${columna}" = "${columna}" + INTERVAL '${dias} days' WHERE ${llave} IN (${lista}) AND "${columna}" IS NOT NULL`));
  }
}

const COLUMNAS_COHORTE = ["inicioRecepcion", "finRecepcion", "maxAprobacionPropuesta", "maxInicioProceso", "maxPrimerInforme", "maxSegundoInforme", "maxTercerInforme",
  "maxCuartoInforme", "visitaAsesorInicio", "visitaAsesorFin", "maxInformeFinal", "maxAprobacionFinal", "finPeriodoAdministrativo"] as const;

async function usuariosDelDemo() {
  const props = await db.select({ e: propuestas.egresadoId }).from(propuestas).where(inArray(propuestas.id, PROPS));
  const ints = await db.select({ e: integrantesProyecto.egresadoId }).from(integrantesProyecto).where(inArray(integrantesProyecto.propuestaId, PROPS));
  const coord = await db.execute(sql`SELECT DISTINCT coordinador_id AS id FROM propuestas WHERE id IN (75, 76) AND coordinador_id IS NOT NULL`);
  return [...new Set([...props.map((x) => x.e), ...ints.map((x) => x.e), ASESOR, ...(coord.rows as { id: number }[]).map((x) => x.id)])];
}

async function respaldar(cohorteId: number): Promise<Respaldo> {
  if (fs.existsSync(RESPALDO)) throw new Error(`Ya existe ${RESPALDO}: corre primero --restaurar.`);
  if (!fs.existsSync(RESPALDO_AVANZADA)) throw new Error("Primero hay que dejar 75 y 76 en la ejecución avanzada (demo_ejecucion_avanzada.ts).");
  const props = await db.select({ id: propuestas.id, estado: propuestas.estado }).from(propuestas).where(inArray(propuestas.id, PROPS));
  if (props.some((p) => p.estado !== "en_ejecucion")) throw new Error("Las propuestas 75 y 76 deben estar en ejecución.");
  const maximos: Record<string, number> = {};
  for (const t of TABLAS_NUEVAS) maximos[t] = await maxId(t);
  const [cohorte] = await db.select().from(periodos).where(eq(periodos.id, cohorteId));
  const r: Respaldo = {
    creado: new Date().toISOString(),
    maximos,
    usuarios: await usuariosDelDemo(),
    corridas: await columnasDeFecha(),
    registros: (await db.select().from(registrosPlan).where(inArray(registrosPlan.propuestaId, PROPS))) as unknown as Record<string, unknown>[],
    entregas: (await db.select().from(entregasObjetivo).where(inArray(entregasObjetivo.propuestaId, PROPS))) as unknown as Record<string, unknown>[],
    informesFinales: (await db.select().from(informesFinalesFicha).where(inArray(informesFinalesFicha.propuestaId, PROPS))) as unknown as Record<string, unknown>[],
    propuestas: props,
    cohorte: Object.fromEntries(COLUMNAS_COHORTE.map((k) => [k, (cohorte as Record<string, unknown>)[k]])),
    cartas: await db.select({ propuestaId: cartasAceptacion.propuestaId, fechaInicio: cartasAceptacion.fechaInicio, fechaFin: cartasAceptacion.fechaFin }).from(cartasAceptacion).where(inArray(cartasAceptacion.propuestaId, PROPS)),
  };
  fs.mkdirSync(path.dirname(RESPALDO), { recursive: true });
  fs.writeFileSync(RESPALDO, JSON.stringify(r, null, 2));
  console.log(`Respaldo en ${RESPALDO}.`);
  return r;
}

// ── Ejecución completa ──

async function evento(propuestaId: number, actorId: number, actorRol: string, tipo: string, descripcion: string, cuando: Date, referencia: string) {
  await db.insert(bitacoraEventos).values({ propuestaId, actorId, actorRol, tipo, descripcion, referencia, creadoEn: cuando });
}

const TEXTOS: Record<number, { acciones: string; resultado: string }> = {
  [INV]: {
    acciones: "Se trabajó el elemento según lo previsto en el cronograma y se revisó con el asesor en la reunión de seguimiento del subperíodo.",
    resultado: "El elemento quedó terminado y validado por el asesor; sus resultados se integran al capítulo correspondiente del informe final.",
  },
  [PRO]: {
    acciones: "Se completaron las tareas pendientes de la actividad y se revisaron con el equipo antes de enviarlas al asesor.",
    resultado: "La actividad quedó terminada al 100 % y sus productos se entregaron con la conclusión del objetivo.",
  },
};

/** Aprueba lo que esté enviado u observado y agrega el registro final (100 %) de cada hoja que no llegó al 100 %. */
async function completarRegistros(propuestaId: number, egresadoUnico: number | null) {
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId));
  const arbol = numerar(plan.arbol as NodoPlan);
  // Todas las hojas; las que no tienen columnas en el cronograma (elementos de discusión) van al último período de su objetivo.
  const hojas = aplanar(arbol).filter((n) => n.hijos.length === 0);
  const objetivoDe = (id: string) => arbol.hijos.find((o) => aplanar(o).some((x) => x.id === id));
  const columnas = (n: NodoPlan) => (n.montos ?? []).map((m, i) => (m > 0 ? i : -1)).filter((i) => i >= 0);
  const regs = await db.select().from(registrosPlan).where(eq(registrosPlan.propuestaId, propuestaId));
  let nuevos = 0;
  for (const r of regs.filter((x) => x.estado !== "aprobado")) {
    const revisado = momento(hastaHoy(fechaPeriodo(r.periodo, FIN_SUB[3])), "09:30");
    await db.update(registrosPlan).set({
      estado: "aprobado", comentarioAsesor: null, revisadoPor: ASESOR, revisadoEn: revisado,
      enviadoEn: r.enviadoEn ?? momento(fechaPeriodo(r.periodo, 26), "18:00"), declaracionAutoriaEn: r.declaracionAutoriaEn ?? momento(fechaPeriodo(r.periodo, 26), "18:00"),
      comentariosRevision: { version: { acciones: r.acciones, resultado: r.resultado, marcoTeorico: r.marcoTeorico ?? "", modificacion: r.modificacion ?? "" } },
    }).where(eq(registrosPlan.id, r.id));
  }
  for (const h of hojas) {
    const propios = regs.filter((r) => r.nodoId === h.id);
    if (propios.some((r) => (r.avance ?? 0) >= 100)) continue;
    const propias = columnas(h);
    const cols = propias.length ? propias : aplanar(objetivoDe(h.id) ?? h).flatMap(columnas);
    if (!cols.length) continue;
    const ultima = deColumna(Math.max(...cols));
    const primera = deColumna(Math.min(...cols.filter((c) => deColumna(c).periodo === ultima.periodo)));
    const mismo = propios.find((r) => r.periodo === ultima.periodo);
    const egresadoId = egresadoUnico ?? h.responsable ?? propios[0]?.egresadoId ?? objetivoDe(h.id)?.responsable ?? null;
    const enviado = momento(hastaAyer(sumarDias(fechaPeriodo(ultima.periodo, FIN_SUB[ultima.sub - 1]), 1)), "18:30");
    const revisado = momento(hastaHoy(sumarDias(fechaPeriodo(ultima.periodo, FIN_SUB[ultima.sub - 1]), 3)), "09:15");
    if (mismo) {
      await db.update(registrosPlan).set({ avance: 100, resultado: TEXTOS[propuestaId].resultado }).where(eq(registrosPlan.id, mismo.id));
      continue;
    }
    const [fila] = await db.insert(registrosPlan).values({
      propuestaId, nodoId: h.id, periodo: ultima.periodo, egresadoId: egresadoId!, avance: 100, ...TEXTOS[propuestaId], marcoTeorico: "",
      fechaInicio: fechaPeriodo(ultima.periodo, INICIO_SUB[primera.sub - 1]), fechaFin: fechaPeriodo(ultima.periodo, FIN_SUB[ultima.sub - 1]),
      estado: "aprobado", comentariosRevision: { version: { ...TEXTOS[propuestaId], marcoTeorico: "", modificacion: "" } },
      declaracionAutoriaEn: enviado, enviadoEn: enviado, revisadoPor: ASESOR, revisadoEn: revisado, actualizadoEn: revisado,
    }).returning({ id: registrosPlan.id });
    await db.insert(evidenciasPlan).values({ registroId: fila.id, tipo: "enlace", url: `https://drive.example.org/demo/${propuestaId}/${h.codigo}-p${ultima.periodo}`, leyenda: `Evidencia de ${h.codigo} «${h.titulo}», período ${ultima.periodo}`, creadoEn: enviado });
    await evento(propuestaId, egresadoId!, "egresado", "registro_enviado", `Envió el registro de ${h.codigo} "${h.titulo}" (período ${ultima.periodo}, 100 %). Declaró que el contenido es de su autoría.`, enviado, `registro:${h.id}:${ultima.periodo}`);
    await evento(propuestaId, ASESOR, "asesor", "registro_aprobado", `Aprobó el registro de ${h.codigo} "${h.titulo}" (período ${ultima.periodo}).`, revisado, `registro:${h.id}:${ultima.periodo}`);
    nuevos++;
  }
  console.log(`Propuesta ${propuestaId}: ${nuevos} registros finales nuevos; lo pendiente quedó aprobado.`);
}

/** Proyecto: productos de cada objetivo aprobados (los enviados se aprueban; los que faltan se entregan y aprueban). */
async function completarEntregas() {
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, PRO));
  const arbol = numerar(plan.arbol as NodoPlan);
  const entregas = await db.select().from(entregasObjetivo).where(eq(entregasObjetivo.propuestaId, PRO));
  for (const e of entregas.filter((x) => x.estado !== "aprobado")) {
    await db.update(entregasObjetivo).set({ estado: "aprobado", revisadoPor: ASESOR, revisadoEn: momento(fechaPeriodo(5, 4), "10:00"),
      comentariosRevision: { version: { conclusion: e.conclusion ?? "", modificacion: "", archivos: {} } } }).where(eq(entregasObjetivo.id, e.id));
  }
  for (const obj of arbol.hijos) {
    if (entregas.some((e) => e.nodoId === obj.id)) continue;
    const cols = aplanar(obj).flatMap((n) => (n.montos ?? []).map((m, i) => (m > 0 ? i : -1))).filter((i) => i >= 0);
    const periodo = Math.min(5, deColumna(Math.max(...cols)).periodo);
    const enviado = momento(hastaAyer(fechaPeriodo(periodo, 29)), "16:00");
    const revisado = momento(hastaHoy(sumarDias(fechaPeriodo(periodo, 29), 2)), "10:00");
    const conclusion = `Se cumplió el objetivo «${obj.titulo}». Las actividades previstas se terminaron dentro del período ${periodo} y sus productos quedaron entregados y revisados por el asesor, como base para el cierre del proyecto.`;
    const egresadoId = obj.responsable ?? 82;
    const [fila] = await db.insert(entregasObjetivo).values({
      propuestaId: PRO, nodoId: obj.id, egresadoId, conclusion, estado: "aprobado", periodo,
      comentariosRevision: { version: { conclusion, modificacion: "", archivos: {} } }, enviadoEn: enviado, revisadoPor: ASESOR, revisadoEn: revisado, actualizadoEn: revisado,
    }).returning({ id: entregasObjetivo.id });
    const productos = obj.productos?.length ? obj.productos : ["Producto"];
    for (let i = 0; i < productos.length; i++) {
      await db.insert(productosObjetivo).values({ entregaId: fila.id, producto: i, tipo: "enlace", url: `https://drive.example.org/demo/76/objetivo-${obj.codigo}-producto-${i + 1}`, leyenda: productos[i], creadoEn: enviado });
    }
    await evento(PRO, egresadoId, "egresado", "objetivo_enviado", `Entregó los productos y la conclusión del objetivo ${obj.codigo} "${obj.titulo}".`, enviado, `objetivo:${obj.id}`);
    await evento(PRO, ASESOR, "asesor", "objetivo_aprobado", `Aprobó los productos del objetivo ${obj.codigo} "${obj.titulo}".`, revisado, `objetivo:${obj.id}`);
  }
  console.log("Proyecto 76: productos de todos los objetivos aprobados.");
}

async function completarInformesPeriodo(propuestaId: number, actorEnvia: number, equipo: boolean) {
  const ids = categoriasComentario(equipo ? "proyecto" : "investigacion").map((c) => c.id);
  const hechos = await db.select({ periodo: informesPlan.periodo }).from(informesPlan).where(eq(informesPlan.propuestaId, propuestaId));
  for (const p of [4, 5]) {
    if (hechos.some((h) => h.periodo === p)) continue;
    const enviado = momento(hastaAyer(sumarDias(fechaPeriodo(p, 30), 1)), "17:00");
    const revisado = momento(hastaHoy(sumarDias(fechaPeriodo(p, 30), 2)), "11:30");
    const texto = `En el período ${p} ${equipo ? "el equipo" : "la egresada"} terminó lo planificado y preparó el cierre del trabajo. El asesor acompañó la revisión de cada entrega y no quedan pendientes del período.`;
    await db.insert(informesPlan).values({
      propuestaId, periodo: p, egresadoId: null, estado: "aprobado", comentarioAsesor: null,
      comentariosDecanato: { respuestas: Object.fromEntries(ids.map((id) => [id, texto])), general: "" }, enviadoEn: enviado, revisadoPor: ASESOR, revisadoEn: revisado,
    });
    await evento(propuestaId, actorEnvia, "egresado", "informe_enviado", `Envió el informe del período ${p} al asesor.`, enviado, `informe:${p}`);
    await evento(propuestaId, ASESOR, "asesor", "informe_aprobado", `Aprobó el informe del período ${p}.`, revisado, `informe:${p}`);
  }
}

// ── Informe final ──

const ORACIONES: Record<number, string[]> = {
  [INV]: [
    "La investigación analizó el uso de herramientas de inteligencia artificial generativa en estudiantes de primer año de programación.",
    "Se aplicó un instrumento validado a una muestra de estudiantes de las secciones de Programación I.",
    "Los datos se procesaron con estadística descriptiva y correlacional para responder a cada objetivo específico.",
    "Los resultados muestran que el uso orientado de estas herramientas se relaciona con un mayor aprendizaje autónomo.",
    "El uso sin orientación, en cambio, se asocia con una dependencia que limita la comprensión de los conceptos básicos.",
    "Las orientaciones propuestas buscan que los docentes integren la herramienta como apoyo y no como sustituto del razonamiento.",
    "El trabajo de campo se desarrolló según el cronograma, con ajustes menores que se documentaron en la bitácora.",
    "Las conclusiones responden a la pregunta de investigación y abren líneas para estudios en otras asignaturas.",
  ],
  [PRO]: [
    "El proyecto desarrolló un sistema web para reservar los laboratorios de cómputo de la facultad.",
    "Antes del sistema, las reservas se hacían en formularios de papel y era común que dos grupos reservaran el mismo horario.",
    "El equipo levantó los requerimientos con la jefatura de laboratorios y diseñó una arquitectura en tres capas.",
    "Se desarrollaron los módulos de reservas, reportes de uso y administración, con pruebas funcionales en cada entrega.",
    "La implementación incluyó una capacitación al personal de laboratorios y la documentación técnica del sistema.",
    "Los reportes permiten a la jefatura conocer el uso de cada laboratorio por carrera y por franja horaria.",
    "Los cambios al plan se registraron en la bitácora y no afectaron el alcance acordado con la institución.",
    "El sistema quedó en producción y la jefatura de laboratorios lo usa para las reservas del siguiente ciclo.",
  ],
};

function texto(propuestaId: number, min: number, max = 0, unParrafo = false) {
  const base = ORACIONES[propuestaId];
  const partes: string[] = [];
  let n = 0;
  const objetivo = Math.max(min + 5, 40);
  for (let i = 0; n < objetivo; i++) {
    const o = base[i % base.length];
    partes.push(o);
    n += o.split(/\s+/).length;
    if (max && n > max - 25) break;
  }
  if (unParrafo) return partes.join(" ");
  const parrafos: string[] = [];
  for (let i = 0; i < partes.length; i += 3) parrafos.push(partes.slice(i, i + 3).join(" "));
  return parrafos.join("\n\n");
}

function parteDePrueba(propuestaId: number, p: ParteApartado, fuenteId: number | null, cita: string, objetivos: string[]): string {
  switch (p.formato) {
    case "texto":
      return texto(propuestaId, p.min ?? 0, p.max ?? 0, !!p.parrafoEstricto);
    case "pregunta":
      return propuestaId === INV ? "¿Qué relación existe entre el uso de herramientas de inteligencia artificial generativa y el aprendizaje autónomo en estudiantes de primer año de programación?" : "¿Cómo mejorar la reserva de los laboratorios de cómputo de la facultad?";
    case "seleccion":
      return p.opciones?.[0]?.valor ?? "";
    case "lista": {
      if (p.id === "especificos" && objetivos.length) return objetivos.join("\n");
      const n = Math.max(p.minItems ?? 3, 3);
      return ORACIONES[propuestaId].slice(0, Math.min(n, p.maxItems || n)).map((o) => o.replace(/\.$/, "")).join("\n");
    }
    case "tabla":
      return JSON.stringify(Array.from({ length: Math.max(p.minItems ?? 1, 1) }, (_, i) => (p.columnas ?? ["Dato"]).map((c) => `${c} ${i + 1}`)));
    case "referencias":
      return [
        "García, M. (2023). Inteligencia artificial en la educación superior. Editorial Universitaria.",
        "López, R., y Pérez, A. (2024). Aprendizaje autónomo en programación. Revista de Educación en Ingeniería, 12(2), 45-60.",
        "Martínez, J. (2022). Metodología de la investigación aplicada. Ediciones Académicas.",
      ].join("\n");
    case "citado": {
      const parrafos = texto(propuestaId, p.min ?? 0, p.max ?? 0).split("\n\n");
      return JSON.stringify(parrafos.map((t) => ({ texto: t, fuentes: fuenteId ? [fuenteId] : [], ...(cita ? { cita } : {}) })));
    }
    default:
      return "";
  }
}

const huella = (contenidos: [string, number | null, string][]) => crypto.createHash("sha256").update(JSON.stringify(contenidos)).digest("hex");
const TIPOS_FUERA_DEL_INFORME = ["presentacion_publica"];

async function escribirInformeFinal(propuestaId: number) {
  const ficha = await fichaDePropuesta(propuestaId);
  const etapaFicha = ficha!.definicion.etapas.find(esEtapaInformeFinal)!;
  const etapa: EtapaInformeFinal = { ...etapaFicha, espacios: etapaFicha.espacios.filter((e) => !(e.elemento === "apartado" && TIPOS_FUERA_DEL_INFORME.includes(tipoApartado(e)?.clave ?? ""))) };
  const [prop] = await db.select().from(propuestas).where(eq(propuestas.id, propuestaId));
  const ints = await db.select({ id: integrantesProyecto.egresadoId }).from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), eq(integrantesProyecto.estado, "aceptado"))).orderBy(asc(integrantesProyecto.id));
  const ids = [prop.egresadoId, ...ints.map((x) => x.id).filter((x) => x !== prop.egresadoId)];
  const nombres = await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(inArray(usuarios.id, ids));
  const integrantes = ids.map((id) => ({ id, nombre: nombres.find((n) => n.id === id)!.nombre }));

  // Precargas como en la pantalla del informe final (de la propuesta, del protocolo y de las conclusiones aprobadas).
  const fuentesEsp = [...espaciosPropuesta(ficha!.definicion), ...(ficha!.definicion.etapas.find(esEtapaProtocolo)?.espacios ?? [])];
  const [det] = await db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId));
  const resp = await db.select({ id: respuestasEspacios.espacioId, c: respuestasEspacios.contenido }).from(respuestasEspacios).where(eq(respuestasEspacios.propuestaId, propuestaId));
  const datos = { ...det, respuestas: Object.fromEntries(resp.map((r) => [r.id, r.c ?? ""])) };
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId));
  const arbol = numerar(plan.arbol as NodoPlan);
  const entregas = await db.select({ nodoId: entregasObjetivo.nodoId, estado: entregasObjetivo.estado, conclusion: entregasObjetivo.conclusion }).from(entregasObjetivo).where(eq(entregasObjetivo.propuestaId, propuestaId));
  const conclusiones = textoConclusionesObjetivos(arbol.hijos, entregas);
  // Objetivos del plan con la descripción de la propuesta cuando el título coincide (tabla desde el 11-dic-2026).
  const descripciones = new Map(((Array.isArray(det?.objetivosEspecificos) ? det.objetivosEspecificos : []) as { titulo?: string; descripcion?: string }[])
    .map((o) => [String(o?.titulo ?? "").trim().toLowerCase(), String(o?.descripcion ?? "").trim()]));
  const objetivos = arbol.hijos.filter((o) => !o.cierre).map((o) => o.titulo);
  const tablaObjetivos = JSON.stringify(objetivos.map((t) => [t, descripciones.get(t.trim().toLowerCase()) ?? ""]));

  // Una fuente del registro para los párrafos que piden cita.
  const fuentes = await db.select().from(fuentesTrabajo).where(eq(fuentesTrabajo.propuestaId, propuestaId)).orderBy(asc(fuentesTrabajo.id));
  const fuente = fuentes.map((f) => ({ id: f.id, l: leerFuente(f.datos) })).find((f) => f.l.ok);
  const cita = fuente && fuente.l.ok ? citaDeFuentes([fuente.id], new Map([[fuente.id, fuente.l.datos]])) : "";

  const ultimas = new Map<string, { numero: number; contenido: string }>();
  for (const v of await db.select().from(versionesCapitulo).where(eq(versionesCapitulo.propuestaId, propuestaId)).orderBy(asc(versionesCapitulo.numero))) {
    ultimas.set(v.espacioId, { numero: v.numero, contenido: v.contenido });
  }
  // Carta de finalización: la de la investigación 75 (ya subida) sirve de muestra.
  const [cartaMuestra] = await db.select({ c: versionesCapitulo.contenido }).from(versionesCapitulo).where(and(eq(versionesCapitulo.propuestaId, INV), eq(versionesCapitulo.espacioId, "if_carta")));

  const contenidos: Record<string, string> = {};
  for (const e of etapa.espacios) {
    if (capituloGenerado(e)) continue;
    const previo = ultimas.get(e.id)?.contenido ?? "";
    let c = previo || precargaCapitulo(e, fuentesEsp, datos, "", conclusiones);
    if (e.elemento === "apartado") {
      const tipo = conIntegrantes(tipoApartado(e), integrantes);
      // Obligatorios, agradecimientos y los opcionales que ya traen precarga: con todos sus subapartados.
      if (tipo && (e.obligatorio || e.id === "if_agradecimientos" || c.trim())) {
        const a = leerApartado(tipo, c);
        for (const p of tipo.partes) if (!p.opcional && parteVacia(p, a.partes[p.id])) a.partes[p.id] = parteDePrueba(propuestaId, p, fuente?.id ?? null, cita, objetivos);
        // Los objetivos específicos, los del plan (la propuesta de demostración trae menos de los que pide el equipo).
        if (tipo.especiales.includes("objetivos") && objetivos.length) a.partes.especificos = tablaObjetivos;
        c = guardarComoTexto(a);
      }
    } else if (e.elemento === "texto") {
      // Lo precargado se completa hasta el mínimo de palabras del capítulo.
      const min = Number(e.parametros?.minPalabras) || 80;
      const n = c.trim() ? c.trim().split(/\s+/).length : 0;
      if (n < min) c = [c.trim(), texto(propuestaId, min - n, Number(e.parametros?.maxPalabras) || 0)].filter(Boolean).join("\n\n");
    } else if (e.elemento === "archivo" && e.obligatorio && (!c.trim() || c.trim() === "[]")) {
      c = cartaMuestra?.c ?? "[]";
    }
    if (c && c !== previo) contenidos[e.id] = c;
  }
  // Rango de objetivos del trabajo, como el plan: de N a M por integrante.
  const etapaPlan = ficha!.definicion.etapas.find((x) => (x as { minimos?: { objetivosPorIntegrante?: number } }).minimos?.objetivosPorIntegrante != null) as { minimos: { objetivosPorIntegrante: number; maxObjetivosPorIntegrante?: number } } | undefined;
  const rango = etapaPlan ? rangoObjetivos(reglaUniforme({ min: etapaPlan.minimos.objetivosPorIntegrante, max: etapaPlan.minimos.maxObjetivosPorIntegrante ?? Math.max(etapaPlan.minimos.objetivosPorIntegrante, 4) }), integrantes.length) : undefined;
  // Los capítulos opcionales que la precarga deja incompletos se dejan sin escribir.
  for (const e of etapa.espacios) {
    if (e.obligatorio || !contenidos[e.id]) continue;
    if (problemasInformeFinal({ ...etapa, espacios: [e] }, { [e.id]: contenidos[e.id] }, integrantes, rango).length) delete contenidos[e.id];
  }
  const vigentes = Object.fromEntries(etapa.espacios.map((e) => [e.id, contenidos[e.id] ?? ultimas.get(e.id)?.contenido ?? ""]));
  const problemas = problemasInformeFinal(etapa, vigentes, integrantes, rango);
  if (problemas.length) throw new Error(`Informe final de ${propuestaId} con problemas:\n${problemas.slice(0, 12).map((p) => `- ${p.mensaje}`).join("\n")}`);

  // Versiones nuevas (las escribe el líder o la egresada) y todos los capítulos aprobados por el asesor.
  const enviado = momento(hastaAyer(fechaPeriodo(5, 27)), "17:00");
  const revisado = momento(hastaHoy(fechaPeriodo(5, 29)), "10:00");
  for (const [id, c] of Object.entries(contenidos)) {
    const numero = (ultimas.get(id)?.numero ?? 0) + 1;
    await db.insert(versionesCapitulo).values({ propuestaId, espacioId: id, numero, contenido: c, autorId: prop.egresadoId, creadoEn: enviado });
    ultimas.set(id, { numero, contenido: c });
  }
  const estados: Record<string, unknown> = {};
  for (const e of etapa.espacios) {
    if (capituloGenerado(e) || !ultimas.has(e.id)) continue;
    estados[e.id] = { estado: "aprobado", version: ultimas.get(e.id)!.numero, comentario: null, enviadoEn: enviado.toISOString(), revisadoEn: revisado.toISOString(), editando: null };
    await evento(propuestaId, ASESOR, "asesor", "capitulo_aprobado", `Aprobó el capítulo "${e.titulo}" del informe final.`, revisado, `capitulo:${e.id}`);
  }
  await db.update(informesFinalesFicha).set({ capitulos: estados, estado: "redactando", huellaFinal: null, entregadoEn: null, aprobadoEn: null, comentarioFinal: null, documentosCierre: null, presentaciones: null, actualizadoEn: revisado })
    .where(eq(informesFinalesFicha.propuestaId, propuestaId));

  // Ratificación de todo el equipo, con la huella de todos los capítulos de la ficha (como la app).
  const partes: [string, number | null, string][] = etapaFicha.espacios.map((e) => [e.id, ultimas.get(e.id)?.numero ?? null, ultimas.get(e.id)?.contenido ?? ""]);
  const h = huella(partes);
  for (const i of integrantes) {
    await db.insert(ratificacionesInformeFinal).values({ propuestaId, usuarioId: i.id, huellaFirmada: h, momento: momento(hastaHoy(fechaPeriodo(5, 30)), "15:00") })
      .onConflictDoUpdate({ target: [ratificacionesInformeFinal.propuestaId, ratificacionesInformeFinal.usuarioId], set: { huellaFirmada: h, momento: momento(hastaHoy(fechaPeriodo(5, 30)), "15:00") } });
  }
  console.log(`Propuesta ${propuestaId}: ${Object.keys(contenidos).length} capítulos escritos, ${Object.keys(estados).length} aprobados, ratificado por ${integrantes.length}.`);
}

// ── Preparar y restaurar ──

async function cohorteId() {
  const [c] = await db.select({ id: periodos.id }).from(periodos).where(eq(periodos.nombre, COHORTE));
  if (!c) throw new Error(`No existe la cohorte ${COHORTE}: corre primero demo_ejecucion_avanzada.ts.`);
  return c.id;
}

async function preparar() {
  const idCohorte = await cohorteId();
  const r = await respaldar(idCohorte);
  await correrFechas(r.corridas, DIAS);
  const cohorte = Object.fromEntries(Object.entries(r.cohorte).map(([k, v]) => [k, typeof v === "string" ? sumarDias(v, DIAS) : v]));
  await db.update(periodos).set(cohorte).where(eq(periodos.id, idCohorte));
  for (const c of r.cartas) await db.update(cartasAceptacion).set({ fechaInicio: c.fechaInicio ? sumarDias(c.fechaInicio, DIAS) : null, fechaFin: c.fechaFin ? sumarDias(c.fechaFin, DIAS) : null }).where(eq(cartasAceptacion.propuestaId, c.propuestaId));

  await completarRegistros(INV, 85);
  await completarRegistros(PRO, null);
  await completarEntregas();
  await completarInformesPeriodo(INV, 85, false);
  await completarInformesPeriodo(PRO, 82, true);
  await escribirInformeFinal(INV);
  await escribirInformeFinal(PRO);
  console.log("Listo: 75 y 76 con el informe final aprobado por capítulos y ratificado. Falta subir el cronograma firmado y entregarlo.");
}

async function restaurar() {
  if (!fs.existsSync(RESPALDO)) throw new Error(`No existe ${RESPALDO}.`);
  const r = JSON.parse(fs.readFileSync(RESPALDO, "utf8")) as Respaldo;
  const m = r.maximos;
  // Lo creado después del respaldo (por el script o en la demostración).
  await db.delete(ratificacionesInformeFinal).where(and(inArray(ratificacionesInformeFinal.propuestaId, PROPS), gt(ratificacionesInformeFinal.id, m.ratificaciones_informe_final)));
  await db.delete(versionesCapitulo).where(and(inArray(versionesCapitulo.propuestaId, PROPS), gt(versionesCapitulo.id, m.versiones_capitulo)));
  await db.delete(registrosPlan).where(and(inArray(registrosPlan.propuestaId, PROPS), gt(registrosPlan.id, m.registros_plan)));
  await db.delete(entregasObjetivo).where(and(inArray(entregasObjetivo.propuestaId, PROPS), gt(entregasObjetivo.id, m.entregas_objetivo)));
  await db.delete(informesPlan).where(and(inArray(informesPlan.propuestaId, PROPS), gt(informesPlan.id, m.informes_plan)));
  await db.delete(bitacoraEventos).where(and(inArray(bitacoraEventos.propuestaId, PROPS), gt(bitacoraEventos.id, m.bitacora_eventos)));
  await db.delete(historialEstados).where(and(inArray(historialEstados.propuestaId, PROPS), gt(historialEstados.id, m.historial_estados)));
  await db.delete(notificaciones).where(and(inArray(notificaciones.usuarioId, r.usuarios), gt(notificaciones.id, m.notificaciones)));
  // Fechas de vuelta; después, las filas cambiadas con sus valores (y fechas) originales.
  await correrFechas(r.corridas, -DIAS);
  const fecha = (v: unknown) => (v ? new Date(v as string) : null);
  for (const g of r.registros) {
    await db.update(registrosPlan).set({
      ...(g as typeof registrosPlan.$inferInsert),
      declaracionAutoriaEn: fecha(g.declaracionAutoriaEn), enviadoEn: fecha(g.enviadoEn), revisadoEn: fecha(g.revisadoEn), actualizadoEn: fecha(g.actualizadoEn) ?? new Date(),
    }).where(eq(registrosPlan.id, g.id as number));
  }
  for (const g of r.entregas) {
    await db.update(entregasObjetivo).set({
      ...(g as typeof entregasObjetivo.$inferInsert),
      enviadoEn: fecha(g.enviadoEn), revisadoEn: fecha(g.revisadoEn), actualizadoEn: fecha(g.actualizadoEn) ?? new Date(),
    }).where(eq(entregasObjetivo.id, g.id as number));
  }
  for (const g of r.informesFinales) {
    const datos = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v) : v]));
    await db.update(informesFinalesFicha).set(datos as typeof informesFinalesFicha.$inferInsert).where(eq(informesFinalesFicha.id, g.id as number));
  }
  for (const p of r.propuestas) {
    await db.update(propuestas).set({ estado: p.estado, impresionAutorizadaEn: null, impresionAutorizadaPor: null, impresionDictamen: null }).where(eq(propuestas.id, p.id));
  }
  await db.update(periodos).set(r.cohorte).where(eq(periodos.id, await cohorteId()));
  for (const c of r.cartas) await db.update(cartasAceptacion).set({ fechaInicio: c.fechaInicio, fechaFin: c.fechaFin }).where(eq(cartasAceptacion.propuestaId, c.propuestaId));
  fs.renameSync(RESPALDO, RESPALDO.replace(".json", `.restaurado-${Date.now()}.json`));
  console.log("75 y 76 de vuelta a la ejecución avanzada (mitad del período 4).");
}

async function main() {
  exigirBaseDesarrollo("demo_cierre_fichas");
  if (process.argv.includes("--restaurar")) await restaurar();
  else await preparar();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
