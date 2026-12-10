// Ejecución avanzada de investigación y proyecto (solo base de desarrollo). Ver specs/fichas/DEMO_EJECUCION_AVANZADA.md.
//
// Deja dos trabajos con ficha a la mitad del período 4 (10-dic-2026), como la pasantía de Ana (propuesta 117), para
// revisar las pantallas del egresado, del asesor y del coordinador con datos realistas:
//   Propuesta 75 — investigación individual (inv.solo.demo@demo.test), INV-ING-002-SOFT v4.
//   Propuesta 76 — proyecto en equipo (pro.lider.demo, pro.int1.demo, pro.int2.demo), PRO-ING-002-SOFT v4.
//
// Qué hace:
//   - Pasa las dos propuestas a la cohorte nueva DEMO-EJECUCION-2026 (fechas como DEMO-PASANTIA-2026) e inicia la
//     ejecución el 1-sep-2026 (fecha de inicio de la carta). Todo lo que ya tenían se corre 80 días hacia atrás, para que
//     la historia quede antes del inicio.
//   - Proyecto: reparte las 9 actividades del plan en los 5 períodos (antes estaban todas en el período 1).
//   - Registra y aprueba los períodos 1 a 3, con sus informes aprobados (con los comentarios para el decanato) y, en el
//     proyecto, las entregas de productos de los objetivos terminados.
//   - Período 4 en curso: un registro aprobado, uno enviado al asesor, uno en borrador y uno observado; en el proyecto,
//     además, una entrega de productos pendiente de revisión.
//
// Uso: npx tsx --env-file=.env.local scripts/fichas/demo_ejecucion_avanzada.ts [--restaurar]
// El respaldo queda en scripts/respaldos/ejecucion_avanzada_75_76.json; --restaurar deja todo como estaba.
import fs from "fs";
import path from "path";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "../../src/lib/db";
import {
  bitacoraEventos, cartasAceptacion, entregasObjetivo, evidenciasPlan, historialEstados, informesPlan, periodos, planesTrabajo,
  productosObjetivo, propuestas, registrosPlan, usuarios,
} from "../../src/lib/schema";
import { aplanar, numerar, responsables, type NodoPlan } from "../../src/lib/fichas/planTrabajo";
import { categoriasComentario } from "../../src/lib/comentariosAsesor";
import { exigirBaseDesarrollo } from "./guardia";

const INV = 75;
const PRO = 76;
const PROPS = [INV, PRO];
const ASESOR = 79;
const LIDER_PRO = 82;
/** Egresados de las dos propuestas: también cambian de cohorte. */
const EGRESADOS = [85, 82, 83, 84];
const COHORTE = "DEMO-EJECUCION-2026";
const COHORTE_ORIGEN = 11; // DEMO-2026
const INICIO = "2026-09-01";
const FIN = "2027-01-28";
const DESPLAZAMIENTO_DIAS = 80;
const RESPALDO = path.join("scripts", "respaldos", "ejecucion_avanzada_75_76.json");

const FECHAS_COHORTE = {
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
};

// ── Fechas ──

const sumarDias = (f: string, n: number) => {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Día del período (1-30) → fecha. Los subperíodos son de 7, 7, 8 y 8 días. */
const fechaPeriodo = (periodo: number, dia: number) => sumarDias(INICIO, (periodo - 1) * 30 + dia - 1);
const INICIO_SUB = [1, 8, 15, 23];
const FIN_SUB = [7, 14, 22, 30];
const rangoSub = (periodo: number, desde: number, hasta = desde) => ({ fechaInicio: fechaPeriodo(periodo, INICIO_SUB[desde - 1]), fechaFin: fechaPeriodo(periodo, FIN_SUB[hasta - 1]) });
const momento = (fecha: string, hora = "10:00") => new Date(`${fecha}T${hora}:00-06:00`);

// ── Textos ──

const COMENTARIOS_DECANATO = (periodo: number, equipo: boolean): Record<string, string> => {
  const quien = equipo ? "el equipo" : "la egresada";
  const sus = equipo ? "los integrantes" : "ella";
  return {
    retos: `Durante el período ${periodo}, el principal reto para ${quien} fue ajustar el ritmo de trabajo a las fechas del plan sin descuidar la calidad de lo entregado. También costó coordinar las reuniones con las personas que aportan la información, porque sus horarios cambiaron varias veces y hubo que reprogramar dos sesiones de trabajo previstas.`,
    mejora: `Como aspectos por mejorar, ${sus} reconoce${equipo ? "n" : ""} que conviene registrar las actividades apenas se terminan y no al final del período, para no perder detalles. También debe${equipo ? "n" : ""} cuidar la redacción de los resultados, que a veces describe lo que se hizo en lugar de lo que se obtuvo con ese trabajo.`,
    ambiente: `El ambiente de trabajo ha sido bueno y respetuoso. ${equipo ? "Los integrantes se comunican a diario por un grupo de mensajería y se reparten las tareas con claridad" : "La egresada mantiene una comunicación constante con las personas que colaboran en la investigación"}, y cuando surge un problema lo plantea${equipo ? "n" : ""} a tiempo en las reuniones de seguimiento con el asesor.`,
    supervisor: `La relación con la institución donde se desarrolla el trabajo es cordial. Las personas de contacto responden las consultas con prontitud, facilitan el acceso a la información necesaria y revisan los avances cuando se les presentan, lo que ha permitido validar las decisiones del período sin mayores retrasos.`,
    formacion: `De la formación recibida en la carrera han sido especialmente útiles la metodología de la investigación, la estadística aplicada, la programación y la redacción técnica. ${equipo ? "Los integrantes" : "La egresada"} aplica${equipo ? "n" : ""} estos conocimientos en el análisis de la información y en la preparación de los productos de cada objetivo.`,
    acciones: `Como asesor, mantendré reuniones de seguimiento cada quince días, revisaré los registros en cuanto se envíen para no acumular pendientes y acompañaré la preparación del siguiente informe, con atención especial a la redacción de los resultados y a la relación entre lo planificado y lo realizado en el período.`,
  };
};

interface RegistroDemo {
  codigo: string;
  periodo: number;
  /** Responsable: en el proyecto cada actividad tiene el suyo; en investigación, la egresada. */
  egresadoId?: number;
  avance: number;
  estado: "aprobado" | "enviado" | "borrador" | "observado";
  sub: [number, number];
  acciones: string;
  resultado: string;
  modificacion?: { tipo: string; texto: string };
  comentario?: string;
}

const TEXTOS_INV: Record<string, { acciones: string; resultado: string }> = {
  Metodología: {
    acciones: "Se definió el instrumento de recolección, se validó con dos docentes del área y se aplicó una prueba piloto con diez estudiantes para ajustar la redacción de las preguntas.",
    resultado: "Se obtuvo la versión final del instrumento, con 24 ítems agrupados en cuatro dimensiones y una consistencia interna aceptable en la prueba piloto.",
  },
  Desarrollo: {
    acciones: "Se aplicó el instrumento a la muestra seleccionada en tres jornadas y se digitaron las respuestas en la hoja de cálculo del proyecto, con una revisión cruzada de los datos.",
    resultado: "Se recolectaron 186 respuestas válidas de las 200 previstas; las 14 restantes se descartaron por estar incompletas.",
  },
  Resultados: {
    acciones: "Se procesaron los datos con estadística descriptiva y se elaboraron las tablas y figuras que resumen cada dimensión del instrumento.",
    resultado: "Se identificaron los patrones principales de la dimensión estudiada y se documentaron en cuatro tablas y dos figuras para el informe del período.",
  },
  "Conclusiones preliminares": {
    acciones: "Se contrastaron los resultados con la fundamentación del protocolo y se redactaron las conclusiones preliminares del objetivo.",
    resultado: "Se redactaron tres conclusiones preliminares que responden al objetivo y que servirán de base para el capítulo de discusión del informe final.",
  },
};

const TEXTOS_PRO: Record<string, { acciones: string; resultado: string }> = {
  "1.1.1.1": {
    acciones: "Se realizaron entrevistas con el personal de los laboratorios y se revisaron los formularios de reserva en papel que se usan actualmente.",
    resultado: "Se obtuvo el documento de requerimientos con 32 requisitos funcionales y 8 no funcionales, validado por la jefatura de laboratorios.",
  },
  "1.2.1.1": {
    acciones: "Se diseñó la arquitectura del sistema en tres capas y se elaboraron los diagramas de componentes y de despliegue.",
    resultado: "Se aprobó el documento de arquitectura y se configuró el repositorio con la estructura base del proyecto.",
  },
  "1.3.1.1": {
    acciones: "Se programaron las pantallas de búsqueda de horarios y de reserva, con las validaciones de choque de horario.",
    resultado: "El módulo de reservas permite consultar la disponibilidad y reservar un laboratorio; falta la cancelación y el aviso por correo.",
  },
  "1.4.1.1": {
    acciones: "Se construyeron los reportes de uso por laboratorio y por carrera, con filtros por fecha.",
    resultado: "Los cuatro reportes previstos están terminados y se exportan en PDF y en hoja de cálculo.",
  },
  "1.5.1.1": {
    acciones: "Se redactó el plan de pruebas y se ejecutaron las primeras pruebas funcionales del módulo de reservas.",
    resultado: "Se documentaron 12 casos de prueba; 9 pasaron y 3 se reportaron como errores al responsable del módulo.",
  },
  "1.7.1.1": {
    acciones: "Se redactó el manual técnico con la instalación, la configuración y la estructura de la base de datos.",
    resultado: "El manual técnico está completo y revisado por el líder del equipo.",
  },
  "1.8.1.1": {
    acciones: "Se definieron los criterios de calidad del código y se revisaron las entregas del período con la lista de verificación.",
    resultado: "Se revisaron dos entregas del código y se registraron las correcciones pendientes en el tablero del proyecto.",
  },
};

const REGISTROS_INV: RegistroDemo[] = (() => {
  const elementos = ["Metodología", "Desarrollo", "Resultados", "Conclusiones preliminares"];
  const r: RegistroDemo[] = [];
  for (let p = 1; p <= 3; p++) {
    elementos.forEach((el, k) => {
      r.push({
        codigo: `1.${p}.${k + 1}`, periodo: p, avance: 100, estado: "aprobado", sub: [k + 1, k + 1], ...TEXTOS_INV[el],
        ...(p === 2 && el === "Desarrollo"
          ? { modificacion: { tipo: "metodologia", texto: "Se aplicó el instrumento en línea a la mitad de la muestra, porque dos secciones no pudieron reunirse en el horario previsto." } }
          : {}),
        ...(p === 3 && el === "Conclusiones preliminares"
          ? { modificacion: { tipo: "hallazgo", texto: "La relación fue más fuerte en los estudiantes de primer año, un grupo que no se había considerado por separado en el protocolo." } }
          : {}),
      });
    });
  }
  r.push({ codigo: "1.4.1", periodo: 4, avance: 100, estado: "aprobado", sub: [1, 1], ...TEXTOS_INV["Metodología"] });
  r.push({ codigo: "1.4.2", periodo: 4, avance: 60, estado: "enviado", sub: [2, 2], ...TEXTOS_INV["Desarrollo"], resultado: "Se recolectaron 112 de las 200 respuestas previstas; la aplicación continúa la próxima semana." });
  return r;
})();

/** Proyecto: dónde se planifica cada actividad (columnas del cronograma, 0 = P1·S1) y su responsable. */
const PLAN_PRO: Record<string, number[]> = {
  "1.1.1.1": [0, 1, 2, 3],
  "1.2.1.1": [4, 5, 6],
  "1.3.1.1": [8, 9, 10, 11, 12, 13],
  "1.4.1.1": [6, 7, 8, 9, 10, 11],
  "1.5.1.1": [12, 13, 14, 15],
  "1.6.1.1": [16, 17],
  "1.7.1.1": [1, 2, 3, 4, 5],
  "1.8.1.1": [8, 9, 10, 11, 12, 13, 14, 15],
  "1.9.1.1": [17, 18, 19],
};

const REGISTROS_PRO: RegistroDemo[] = [
  { codigo: "1.1.1.1", periodo: 1, avance: 100, estado: "aprobado", sub: [1, 4], ...TEXTOS_PRO["1.1.1.1"] },
  { codigo: "1.7.1.1", periodo: 1, avance: 50, estado: "aprobado", sub: [2, 4], ...TEXTOS_PRO["1.7.1.1"], resultado: "Se redactó la mitad del manual técnico: instalación y configuración." },
  { codigo: "1.2.1.1", periodo: 2, avance: 100, estado: "aprobado", sub: [1, 3], ...TEXTOS_PRO["1.2.1.1"] },
  { codigo: "1.4.1.1", periodo: 2, avance: 40, estado: "aprobado", sub: [3, 4], ...TEXTOS_PRO["1.4.1.1"], resultado: "Están terminados dos de los cuatro reportes previstos." },
  { codigo: "1.7.1.1", periodo: 2, avance: 100, estado: "aprobado", sub: [1, 2], ...TEXTOS_PRO["1.7.1.1"] },
  {
    codigo: "1.3.1.1", periodo: 3, avance: 45, estado: "aprobado", sub: [1, 4], ...TEXTOS_PRO["1.3.1.1"], resultado: "Está terminada la búsqueda de horarios; la reserva quedó a medias.",
    modificacion: { tipo: "tiempo", texto: "El inicio del módulo se retrasó una semana porque la base de datos de horarios llegó tarde de la institución." },
  },
  { codigo: "1.4.1.1", periodo: 3, avance: 100, estado: "aprobado", sub: [1, 4], ...TEXTOS_PRO["1.4.1.1"] },
  { codigo: "1.8.1.1", periodo: 3, avance: 40, estado: "aprobado", sub: [1, 4], ...TEXTOS_PRO["1.8.1.1"] },
  { codigo: "1.3.1.1", periodo: 4, avance: 75, estado: "enviado", sub: [1, 2], ...TEXTOS_PRO["1.3.1.1"] },
  { codigo: "1.5.1.1", periodo: 4, avance: 35, estado: "borrador", sub: [1, 2], ...TEXTOS_PRO["1.5.1.1"] },
  {
    codigo: "1.8.1.1", periodo: 4, avance: 65, estado: "observado", sub: [1, 2], ...TEXTOS_PRO["1.8.1.1"],
    comentario: "El resultado repite las acciones. Indique cuántas correcciones se registraron y cuántas quedan pendientes, y adjunte la lista de verificación usada.",
  },
];

/** Proyecto: entregas de productos de los objetivos terminados. */
const ENTREGAS_PRO = [
  { objetivo: "1.1", periodo: 1, estado: "aprobado", conclusion: "Se levantaron y documentaron los requerimientos del sistema de reservas a partir de entrevistas con el personal de los laboratorios. El documento quedó validado por la jefatura y sirvió de base para el diseño de la arquitectura." },
  { objetivo: "1.7", periodo: 2, estado: "aprobado", conclusion: "Se elaboró el manual técnico del sistema, con la instalación, la configuración y la estructura de la base de datos. El manual quedó revisado por el líder del equipo y se actualizará al terminar el desarrollo." },
  { objetivo: "1.2", periodo: 2, estado: "aprobado", conclusion: "Se diseñó la arquitectura del sistema en tres capas, con sus diagramas de componentes y de despliegue. El diseño fue aprobado y permitió iniciar el desarrollo con una estructura común para todo el equipo." },
  { objetivo: "1.4", periodo: 4, estado: "enviado", conclusion: "Se desarrollaron los cuatro reportes de uso de los laboratorios, por laboratorio y por carrera, con filtros por fecha. Los reportes se exportan en PDF y en hoja de cálculo y quedaron listos para las pruebas del sistema." },
] as const;

// ── Respaldo ──

interface Respaldo {
  creado: string;
  propuestas: { id: number; periodoId: number | null }[];
  egresados: { id: number; cohorte: string | null }[];
  cartas: { propuestaId: number; fechaInicio: string | null; fechaFin: string | null }[];
  planPro: unknown;
  registros: Record<string, unknown>[];
  evidencias: Record<string, unknown>[];
  /** Eventos de registro de la prueba del 20-nov, que se reemplazan por la historia nueva. */
  eventos: Record<string, unknown>[];
  maximos: Record<string, number>;
  /** Tablas y columnas de fecha corridas hacia atrás. */
  corridas: { tabla: string; columna: string }[];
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
  // Las columnas de fecha de la propia tabla de propuestas también.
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

async function respaldar(): Promise<Respaldo> {
  if (fs.existsSync(RESPALDO)) throw new Error(`Ya existe ${RESPALDO}: corre primero --restaurar.`);
  const props = await db.select({ id: propuestas.id, periodoId: propuestas.periodoId, estado: propuestas.estado }).from(propuestas).where(inArray(propuestas.id, PROPS));
  if (props.length !== 2 || props.some((p) => p.estado !== "en_ejecucion")) throw new Error("Las propuestas 75 y 76 deben estar en ejecución.");
  const cartas = await db.select({ propuestaId: cartasAceptacion.propuestaId, fechaInicio: cartasAceptacion.fechaInicio, fechaFin: cartasAceptacion.fechaFin }).from(cartasAceptacion).where(inArray(cartasAceptacion.propuestaId, PROPS));
  const [plan] = await db.select({ arbol: planesTrabajo.arbol }).from(planesTrabajo).where(eq(planesTrabajo.propuestaId, PRO));
  const registros = await db.select().from(registrosPlan).where(inArray(registrosPlan.propuestaId, PROPS));
  const evidencias = registros.length ? await db.select().from(evidenciasPlan).where(inArray(evidenciasPlan.registroId, registros.map((r) => r.id))) : [];
  const eventos = await db.select().from(bitacoraEventos).where(and(inArray(bitacoraEventos.propuestaId, PROPS), inArray(bitacoraEventos.tipo, ["registro_enviado", "registro_aprobado"])));
  const maximos: Record<string, number> = {};
  for (const t of ["registros_plan", "evidencias_plan", "entregas_objetivo", "productos_objetivo", "informes_plan", "bitacora_eventos", "historial_estados"]) maximos[t] = await maxId(t);
  const r: Respaldo = {
    creado: new Date().toISOString(),
    propuestas: props.map((p) => ({ id: p.id, periodoId: p.periodoId })),
    egresados: await db.select({ id: usuarios.id, cohorte: usuarios.cohorte }).from(usuarios).where(inArray(usuarios.id, EGRESADOS)),
    cartas: cartas.map((c) => ({ propuestaId: c.propuestaId, fechaInicio: c.fechaInicio, fechaFin: c.fechaFin })),
    planPro: plan.arbol,
    registros: registros as unknown as Record<string, unknown>[],
    evidencias: evidencias as unknown as Record<string, unknown>[],
    eventos: eventos as unknown as Record<string, unknown>[],
    maximos,
    corridas: await columnasDeFecha(),
  };
  fs.mkdirSync(path.dirname(RESPALDO), { recursive: true });
  fs.writeFileSync(RESPALDO, JSON.stringify(r, null, 2));
  console.log(`Respaldo en ${RESPALDO}.`);
  return r;
}

// ── Preparar ──

async function asegurarCohorte() {
  const [existe] = await db.select({ id: periodos.id }).from(periodos).where(eq(periodos.nombre, COHORTE));
  if (existe) return existe.id;
  const [nueva] = await db.insert(periodos).values({ nombre: COHORTE, ...FECHAS_COHORTE }).returning({ id: periodos.id });
  await db.execute(sql`
    INSERT INTO cohorte_facultades (periodo_id, facultad_id, administracion, admin_facultad_id, coordinacion, admin_coordina)
    SELECT ${nueva.id}, facultad_id, administracion, admin_facultad_id, coordinacion, admin_coordina FROM cohorte_facultades WHERE periodo_id = ${COHORTE_ORIGEN}`);
  console.log(`Cohorte ${COHORTE} creada (id ${nueva.id}).`);
  return nueva.id;
}

async function evento(propuestaId: number, actorId: number, actorRol: string, tipo: string, descripcion: string, cuando: Date, referencia: string, detalle?: string | null) {
  await db.insert(bitacoraEventos).values({ propuestaId, actorId, actorRol, tipo, descripcion, detalle: detalle ?? null, referencia, creadoEn: cuando });
}

async function sembrarRegistros(propuestaId: number, lista: RegistroDemo[], egresadoUnico: number | null) {
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, propuestaId));
  const nodos = aplanar(numerar(plan.arbol as NodoPlan));
  const responsable = responsables(plan.arbol as NodoPlan);
  for (const r of lista) {
    const nodo = nodos.find((n) => n.codigo === r.codigo);
    if (!nodo) throw new Error(`No existe ${r.codigo} en el plan de la propuesta ${propuestaId}.`);
    const egresadoId = egresadoUnico ?? responsable.get(nodo.id) ?? LIDER_PRO;
    const fechas = rangoSub(r.periodo, r.sub[0], r.sub[1]);
    // Enviado dos días después del último día registrado (sin pasar de hoy); revisado tres días después.
    const enviado = r.estado === "borrador" ? null : momento(r.periodo === 4 ? fechaPeriodo(4, r.sub[1] === 1 ? 8 : 9) : sumarDias(fechas.fechaFin, 1), "18:30");
    const revisado = r.estado === "aprobado" || r.estado === "observado" ? momento(r.periodo === 4 ? fechaPeriodo(4, 10) : sumarDias(fechas.fechaFin, 3), "09:15") : null;
    const [fila] = await db
      .insert(registrosPlan)
      .values({
        propuestaId, nodoId: nodo.id, periodo: r.periodo, egresadoId, avance: r.avance, acciones: r.acciones, resultado: r.resultado, marcoTeorico: "",
        ...fechas,
        modificacionTipo: r.modificacion?.tipo ?? null, modificacion: r.modificacion?.texto ?? null,
        estado: r.estado, comentarioAsesor: r.comentario ?? null,
        comentariosRevision: revisado ? { version: { acciones: r.acciones, resultado: r.resultado, marcoTeorico: "", modificacion: r.modificacion?.texto ?? "" } } : null,
        declaracionAutoriaEn: enviado, enviadoEn: enviado, revisadoPor: revisado ? ASESOR : null, revisadoEn: revisado, actualizadoEn: enviado ?? momento(fechaPeriodo(4, 9), "20:00"),
      })
      .returning({ id: registrosPlan.id });
    await db.insert(evidenciasPlan).values({
      registroId: fila.id, tipo: "enlace", url: `https://drive.example.org/demo/${propuestaId}/${r.codigo}-p${r.periodo}`,
      nombre: null, leyenda: `Evidencia de ${r.codigo} «${nodo.titulo}», período ${r.periodo}`, creadoEn: enviado ?? new Date(),
    });
    if (enviado) {
      await evento(propuestaId, egresadoId, "egresado", "registro_enviado",
        `Envió el registro de ${nodo.codigo} "${nodo.titulo}" (período ${r.periodo}, ${r.avance} %). Declaró que el contenido es de su autoría.`, enviado, `registro:${nodo.id}:${r.periodo}`);
    }
    if (revisado) {
      const aprobado = r.estado === "aprobado";
      await evento(propuestaId, ASESOR, "asesor", aprobado ? "registro_aprobado" : "registro_observado",
        `${aprobado ? "Aprobó el" : "Hizo observaciones al"} registro de ${nodo.codigo} "${nodo.titulo}" (período ${r.periodo}).`, revisado, `registro:${nodo.id}:${r.periodo}`, r.comentario);
    }
  }
}

async function sembrarInformes(propuestaId: number, actorEnvia: number, equipo: boolean) {
  const ids = categoriasComentario(equipo ? "proyecto" : "investigacion").map((c) => c.id);
  for (let p = 1; p <= 3; p++) {
    const enviado = momento(fechaPeriodo(p + 1, 3), "17:00");
    const revisado = momento(fechaPeriodo(p + 1, 5), "11:30");
    const textos = COMENTARIOS_DECANATO(p, equipo);
    await db.insert(informesPlan).values({
      propuestaId, periodo: p, egresadoId: null, estado: "aprobado",
      comentarioAsesor: p === 2 ? "Buen avance. En el siguiente informe, relacione mejor los resultados con lo planificado." : null,
      comentariosDecanato: { respuestas: Object.fromEntries(ids.map((id) => [id, textos[id] ?? textos.acciones])), general: "" },
      enviadoEn: enviado, revisadoPor: ASESOR, revisadoEn: revisado,
    });
    await evento(propuestaId, actorEnvia, "egresado", "informe_enviado", `Envió el informe del período ${p} al asesor.`, enviado, `informe:${p}`);
    await evento(propuestaId, ASESOR, "asesor", "informe_aprobado", `Aprobó el informe del período ${p}.`, revisado, `informe:${p}`);
  }
}

async function sembrarEntregas() {
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, PRO));
  const nodos = aplanar(numerar(plan.arbol as NodoPlan));
  for (const e of ENTREGAS_PRO) {
    const obj = nodos.find((n) => n.codigo === e.objetivo)!;
    const hoja = aplanar(obj).find((n) => n.nivel === 4)!;
    const egresadoId = obj.responsable ?? hoja.responsable ?? LIDER_PRO;
    const enviado = e.estado === "enviado" ? momento(fechaPeriodo(4, 2), "16:00") : momento(fechaPeriodo(e.periodo + 1, 2), "16:00");
    const revisado = e.estado === "aprobado" ? momento(fechaPeriodo(e.periodo + 1, 4), "10:00") : null;
    const [fila] = await db
      .insert(entregasObjetivo)
      .values({
        propuestaId: PRO, nodoId: obj.id, egresadoId, conclusion: e.conclusion, estado: e.estado, periodo: e.estado === "enviado" ? 4 : e.periodo + 1,
        comentariosRevision: revisado ? { version: { conclusion: e.conclusion, modificacion: "", archivos: {} } } : null,
        enviadoEn: enviado, revisadoPor: revisado ? ASESOR : null, revisadoEn: revisado, actualizadoEn: enviado,
      })
      .returning({ id: entregasObjetivo.id });
    const productos = obj.productos?.length ? obj.productos : ["Producto"];
    for (let i = 0; i < productos.length; i++) {
      await db.insert(productosObjetivo).values({
        entregaId: fila.id, producto: i, tipo: "enlace", url: `https://drive.example.org/demo/76/objetivo-${e.objetivo}-producto-${i + 1}`,
        leyenda: productos[i], creadoEn: enviado,
      });
    }
    await evento(PRO, egresadoId, "egresado", "objetivo_enviado", `Entregó los productos y la conclusión del objetivo ${obj.codigo} "${obj.titulo}".`, enviado, `objetivo:${obj.id}`);
    if (revisado) await evento(PRO, ASESOR, "asesor", "objetivo_aprobado", `Aprobó los productos del objetivo ${obj.codigo} "${obj.titulo}".`, revisado, `objetivo:${obj.id}`);
  }
}

async function repartirPlanProyecto() {
  const [plan] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, PRO));
  // numerar() devuelve una copia: se modifica esa copia y se guarda.
  const arbol = numerar(structuredClone(plan.arbol as NodoPlan));
  const nodos = aplanar(arbol);
  for (const [codigo, cols] of Object.entries(PLAN_PRO)) {
    const n = nodos.find((x) => x.codigo === codigo);
    if (!n) throw new Error(`No existe ${codigo} en el plan del proyecto.`);
    n.montos = Array.from({ length: plan.columnas }, (_, i) => (cols.includes(i) ? 10 : 0));
  }
  await db.update(planesTrabajo).set({ arbol }).where(eq(planesTrabajo.id, plan.id));
  console.log("Proyecto: actividades repartidas en los 5 períodos.");
}

async function preparar() {
  const r = await respaldar();
  const cohorteId = await asegurarCohorte();
  await correrFechas(r.corridas, -DESPLAZAMIENTO_DIAS);
  await db.update(propuestas).set({ periodoId: cohorteId }).where(inArray(propuestas.id, PROPS));
  await db.update(usuarios).set({ cohorte: COHORTE }).where(inArray(usuarios.id, EGRESADOS));
  await db.update(cartasAceptacion).set({ fechaInicio: INICIO, fechaFin: FIN }).where(inArray(cartasAceptacion.propuestaId, PROPS));
  // Lo registrado antes se reemplaza por la historia nueva (queda en el respaldo).
  await db.delete(registrosPlan).where(inArray(registrosPlan.propuestaId, PROPS));
  await db.delete(bitacoraEventos).where(and(inArray(bitacoraEventos.propuestaId, PROPS), inArray(bitacoraEventos.tipo, ["registro_enviado", "registro_aprobado"])));
  await repartirPlanProyecto();

  await sembrarRegistros(INV, REGISTROS_INV, 85);
  await sembrarInformes(INV, 85, false);
  await sembrarRegistros(PRO, REGISTROS_PRO, null);
  await sembrarInformes(PRO, LIDER_PRO, true);
  await sembrarEntregas();
  console.log(`Investigación 75: ${REGISTROS_INV.length} registros, 3 informes aprobados.`);
  console.log(`Proyecto 76: ${REGISTROS_PRO.length} registros, 3 informes aprobados, ${ENTREGAS_PRO.length} entregas de productos.`);
}

// ── Restaurar ──

async function restaurar() {
  if (!fs.existsSync(RESPALDO)) throw new Error(`No existe ${RESPALDO}.`);
  const r = JSON.parse(fs.readFileSync(RESPALDO, "utf8")) as Respaldo;
  // Lo creado por la demostración (o después, en estas propuestas).
  await db.delete(registrosPlan).where(inArray(registrosPlan.propuestaId, PROPS));
  await db.delete(entregasObjetivo).where(and(inArray(entregasObjetivo.propuestaId, PROPS), gt(entregasObjetivo.id, r.maximos.entregas_objetivo)));
  await db.delete(informesPlan).where(and(inArray(informesPlan.propuestaId, PROPS), gt(informesPlan.id, r.maximos.informes_plan)));
  await db.delete(bitacoraEventos).where(and(inArray(bitacoraEventos.propuestaId, PROPS), gt(bitacoraEventos.id, r.maximos.bitacora_eventos)));
  await db.delete(historialEstados).where(and(inArray(historialEstados.propuestaId, PROPS), gt(historialEstados.id, r.maximos.historial_estados)));
  // Fechas de vuelta.
  await correrFechas(r.corridas, DESPLAZAMIENTO_DIAS);
  for (const u of r.egresados) await db.update(usuarios).set({ cohorte: u.cohorte }).where(eq(usuarios.id, u.id));
  for (const p of r.propuestas) await db.update(propuestas).set({ periodoId: p.periodoId as number }).where(eq(propuestas.id, p.id));
  for (const c of r.cartas) await db.update(cartasAceptacion).set({ fechaInicio: c.fechaInicio, fechaFin: c.fechaFin }).where(eq(cartasAceptacion.propuestaId, c.propuestaId));
  await db.update(planesTrabajo).set({ arbol: r.planPro as NodoPlan }).where(eq(planesTrabajo.propuestaId, PRO));
  // Registros originales con sus evidencias (y los eventos que se reemplazaron).
  const fecha = (v: unknown) => (v ? new Date(v as string) : null);
  for (const g of r.registros) {
    await db.insert(registrosPlan).values({
      ...(g as typeof registrosPlan.$inferInsert),
      declaracionAutoriaEn: fecha(g.declaracionAutoriaEn), enviadoEn: fecha(g.enviadoEn), revisadoEn: fecha(g.revisadoEn), actualizadoEn: fecha(g.actualizadoEn) ?? new Date(),
    });
  }
  for (const e of r.evidencias) await db.insert(evidenciasPlan).values({ ...(e as typeof evidenciasPlan.$inferInsert), creadoEn: fecha(e.creadoEn) ?? new Date() });
  for (const e of r.eventos) await db.insert(bitacoraEventos).values({ ...(e as typeof bitacoraEventos.$inferInsert), creadoEn: fecha(e.creadoEn) ?? new Date() });
  console.log("Propuestas 75 y 76 restauradas.");
  fs.renameSync(RESPALDO, RESPALDO.replace(".json", `.restaurado-${Date.now()}.json`));
}

async function main() {
  exigirBaseDesarrollo("demo_ejecucion_avanzada");
  if (process.argv.includes("--restaurar")) await restaurar();
  else await preparar();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
