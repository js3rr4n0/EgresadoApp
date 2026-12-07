// Entrega AU2 (specs/ROL_AUDITOR.md): datos de prueba para el panel del auditor. Crea la cohorte cerrada
// «DEMO-AUDITOR-2026» (fin del período administrativo el 20-nov-2026) con egresados de cuatro facultades:
//   - dos pasantías concluidas (Ingeniería; una sin coordinador),
//   - una investigación individual concluida (Salud),
//   - un proyecto en equipo concluido, dos integrantes (Empresariales),
//   - una pasantía sin concluir (Humanidades: el informe final está enviado, no aprobado), que NO debe salir.
// AU3: además, archivos de prueba (PDF) de propuesta aceptada, dictámenes y plan firmado, informe de primer contacto e
// informes de período, con algunos huecos para ver «No se entregó» y «No aplica».
// Solo en la base de desarrollo. Se puede ejecutar más de una vez (primero borra lo que creó).
// AU4: la pasantía de Laura y el proyecto de Diego tienen copia congelada de la propuesta (la de Laura cambió de
// título después, para ver la diferencia); las demás descargan la versión final.
// Uso:      npx tsx --conditions=react-server --env-file=.env.local scripts/demo_auditor.ts
// Deshacer: npx tsx --conditions=react-server --env-file=.env.local scripts/demo_auditor.ts --restaurar
import { eq, inArray, like } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { jsPDF } from "jspdf";
import { documentosPropuesta, fichasVersiones, actividades, detallesProyecto, historialEstados, informesFinalesFicha, informesMensuales, informesPlan, informesPrimerContacto, integrantesProyecto, periodos, planesTrabajo, propuestas, usuarios } from "../src/lib/schema";
import { exigirBaseDesarrollo } from "./fichas/guardia";
import { guardarPropuestaOriginal } from "../src/lib/expedienteWord";

const COHORTE = "DEMO-AUDITOR-2026";
const DOMINIO = "@auditor-demo.test";

// Asesores y coordinadores que ya existen en la base de desarrollo
const MARCO = 39, MATEO = 50, JOSE_LUIS = 38, ASESORIA_SALUD = 99, COORD_SALUD = 94, ASESORIA_EMPRESARIALES = 100, COORD_EMPRESARIALES = 95;
// Versiones de ficha con etapa «Informe final» (las de las propuestas 71 y 76)
const FICHA_INVESTIGACION = 12, FICHA_PROYECTO = 38;
// Un supervisor que ya existe (para el informe de primer contacto)
const SUPERVISOR = 17;

async function restaurar() {
  const [p] = await db.select({ id: periodos.id }).from(periodos).where(eq(periodos.nombre, COHORTE));
  if (p) {
    const ids = (await db.select({ id: propuestas.id }).from(propuestas).where(eq(propuestas.periodoId, p.id))).map((x) => x.id);
    if (ids.length) await db.delete(propuestas).where(inArray(propuestas.id, ids));
    await db.delete(periodos).where(eq(periodos.id, p.id));
  }
  const borrados = await db.delete(usuarios).where(like(usuarios.correo, `%${DOMINIO}`)).returning({ id: usuarios.id });
  console.log(`Restaurado: cohorte ${COHORTE} ${p ? "borrada" : "no existía"}, ${borrados.length} egresados de prueba borrados.`);
}

const fecha = (iso: string) => new Date(`${iso}T16:00:00Z`);

/** PDF de una página con el nombre del documento, como data URL (así guarda la app los archivos subidos). */
function pdf(titulo: string, trabajo: string): string {
  const d = new jsPDF();
  d.setFontSize(16);
  d.text(titulo, 20, 30);
  d.setFontSize(11);
  d.text(trabajo, 20, 42, { maxWidth: 170 });
  d.text("Documento de prueba (scripts/demo_auditor.ts).", 20, 60);
  return `data:application/pdf;base64,${Buffer.from(d.output("arraybuffer")).toString("base64")}`;
}

const NOMBRES_ARCHIVO: Record<string, string> = {
  propuesta_aceptada: "Propuesta aceptada",
  dictamen_propuesta: "Dictamen de la propuesta",
  plan_trabajo_firmado: "Plan de trabajo firmado",
  dictamen_plan_trabajo: "Dictamen del plan de trabajo",
};

async function archivos(propuestaId: number, trabajo: string, tipos: string[], subido: string) {
  await db.insert(documentosPropuesta).values(
    tipos.map((tipo) => ({ propuestaId, tipo, archivoUrl: pdf(NOMBRES_ARCHIVO[tipo], trabajo), nombreArchivo: `${NOMBRES_ARCHIVO[tipo]}.pdf`, subidoEn: fecha(subido) })),
  );
}

async function primerContacto(propuestaId: number, asesorId: number, supervisorId: number, enviado: string) {
  await db.update(propuestas).set({ supervisorId }).where(eq(propuestas.id, propuestaId));
  await db.insert(informesPrimerContacto).values({
    propuestaId, asesorId, supervisorId, estado: "enviado", fechaLimite: fecha(enviado), enviadoEn: fecha(enviado), cumplimiento: "a_tiempo", desviacionDias: 0,
    contactoPrevio: true, medioContacto: "videollamada", objetivosEntrevista: ["Presentar el plan de trabajo", "Acordar la comunicación"],
    mecanismosComunicacion: ["Correo", "Reunión quincenal"], aceptaInformesMensuales: true, resultadoValidacion: "aprobada",
    justificacionResultado: "Las actividades corresponden con lo acordado con la institución.",
  });
}

/** Plan de trabajo aprobado, copiado del de una propuesta real con la misma ficha (el informe final lo necesita). */
async function planDe(propuestaId: number, copiaDe: number, asesorId: number) {
  const [origen] = await db.select().from(planesTrabajo).where(eq(planesTrabajo.propuestaId, copiaDe));
  if (!origen) throw new Error(`La propuesta ${copiaDe} no tiene plan de trabajo para copiar.`);
  await db.insert(planesTrabajo).values({
    propuestaId, fichaVersionId: origen.fichaVersionId, arbol: origen.arbol, columnas: origen.columnas, estado: "aprobado",
    enviadoEn: fecha("2026-03-06"), revisadoPor: asesorId, revisadoEn: fecha("2026-03-09"),
  });
}

/** Informes de período aprobados (el general del trabajo), tantos como períodos tenga la ejecución de su ficha. */
async function informesDePeriodo(propuestaId: number, fichaVersionId: number, asesorId: number) {
  const [v] = await db.select({ definicion: fichasVersiones.definicion }).from(fichasVersiones).where(eq(fichasVersiones.id, fichaVersionId));
  const etapas = ((v?.definicion as { etapas?: { tipo: string; periodos?: number }[] })?.etapas ?? []);
  const total = etapas.find((e) => e.tipo === "ejecucion")?.periodos ?? 4;
  await db.insert(informesPlan).values(
    Array.from({ length: total }, (_, i) => ({ propuestaId, periodo: i + 1, estado: "aprobado", enviadoEn: fecha(LIMITES[Math.min(i, LIMITES.length - 1)]), revisadoPor: asesorId, revisadoEn: fecha(LIMITES[Math.min(i, LIMITES.length - 1)]) })),
  );
  return total;
}

const LIMITES = ["2026-04-24", "2026-05-29", "2026-06-26", "2026-07-31", "2026-10-16"];

async function run() {
  exigirBaseDesarrollo("demo_auditor");
  await restaurar();
  if (process.argv.includes("--restaurar")) return;

  const [periodo] = await db
    .insert(periodos)
    .values({
      nombre: COHORTE,
      inicioRecepcion: "2026-01-12",
      finRecepcion: "2026-02-06",
      maxAprobacionPropuesta: "2026-02-27",
      maxInicioProceso: "2026-03-20",
      maxPrimerInforme: "2026-04-24",
      maxSegundoInforme: "2026-05-29",
      maxTercerInforme: "2026-06-26",
      maxCuartoInforme: "2026-07-31",
      visitaAsesorInicio: "2026-05-04",
      visitaAsesorFin: "2026-06-12",
      maxInformeFinal: "2026-10-16",
      maxAprobacionFinal: "2026-11-05",
      finPeriodoAdministrativo: "2026-11-20",
      activo: false,
    })
    .returning({ id: periodos.id });

  const hash = await bcrypt.hash("Test123!", 10);
  const egresado = async (nombre: string, correo: string, carnet: string, carreraId: number, facultadId: number) => {
    const [u] = await db
      .insert(usuarios)
      .values({ nombreCompleto: nombre, correo: `${correo}${DOMINIO}`, passwordHash: hash, rol: "egresado", carnet, carreraId, facultadId, cohorte: COHORTE })
      .returning({ id: usuarios.id });
    return u.id;
  };
  const laura = await egresado("Laura Beatriz Méndez Cruz", "laura.mendez", "2021MC101", 1, 1);
  const carlos = await egresado("Carlos Ernesto Hernández Paz", "carlos.hernandez", "2021HP102", 9, 1);
  const sofia = await egresado("Sofía Alejandra Ramírez Díaz", "sofia.ramirez", "2021RD103", 19, 4);
  const diego = await egresado("Diego Andrés Castillo Ruiz", "diego.castillo", "2021CR104", 31, 6);
  const valeria = await egresado("Valeria Isabel Orellana Mejía", "valeria.orellana", "2021OM105", 31, 6);
  const mario = await egresado("Mario José Flores Guevara", "mario.flores", "2021FG106", 11, 5);

  const propuesta = async (d: { egresadoId: number; tipo: string; titulo: string; asesorId: number; coordinadorId: number | null; fichaVersionId?: number; aprobada: string; inicio: string }) => {
    const [p] = await db
      .insert(propuestas)
      .values({
        egresadoId: d.egresadoId,
        periodoId: periodo.id,
        tipo: d.tipo,
        numero: 1,
        estado: "en_ejecucion",
        titulo: d.titulo,
        asesorId: d.asesorId,
        coordinadorId: d.coordinadorId,
        fichaVersionId: d.fichaVersionId ?? null,
        enviadaEn: fecha("2026-02-02"),
        fechaAprobacion: fecha(d.aprobada),
        bloqueada: true,
      })
      .returning({ id: propuestas.id });
    await db.insert(historialEstados).values([
      { propuestaId: p.id, de: "enviada", a: "aprobada", usuarioId: d.coordinadorId ?? d.asesorId, creadoEn: fecha(d.aprobada) },
      { propuestaId: p.id, de: "aprobada", a: "en_ejecucion", creadoEn: fecha(d.inicio) },
    ]);
    return p.id;
  };

  // Pasantía (fase 1: cinco informes; el quinto es el informe final)
  const informesPasantia = async (propuestaId: number, asesorId: number, ultimo: "aprobado" | "enviado", aprobadoFinal: string) => {
    await db.insert(informesMensuales).values(
      LIMITES.map((limite, i) => {
        const final = i === LIMITES.length - 1;
        const estado = final ? ultimo : "aprobado";
        return {
          propuestaId,
          numero: i + 1,
          estado,
          fechaLimite: limite,
          enviadoEn: fecha(limite),
          cumplimiento: "a_tiempo",
          revisadoPor: estado === "aprobado" ? asesorId : null,
          revisadoEn: estado === "aprobado" ? fecha(final ? aprobadoFinal : limite) : null,
          cerrado: true,
        };
      }),
    );
  };

  const p1 = await propuesta({ egresadoId: laura, tipo: "pasantia", titulo: "Automatización del control de inventarios en una distribuidora", asesorId: MARCO, coordinadorId: JOSE_LUIS, aprobada: "2026-02-20", inicio: "2026-03-16" });
  await db.insert(actividades).values([
    { propuestaId: p1, egresadoId: laura, periodo: 1, semana: 1, numero: 1, titulo: "Diagnóstico", descripcion: "Levantar el proceso actual de control de inventarios." },
    { propuestaId: p1, egresadoId: laura, periodo: 1, semana: 3, numero: 1, titulo: "Requerimientos", descripcion: "Documentar los requerimientos con el área de bodega." },
    { propuestaId: p1, egresadoId: laura, periodo: 2, semana: 1, numero: 1, titulo: "Diseño", descripcion: "Diseñar el modelo de datos y las pantallas principales." },
    { propuestaId: p1, egresadoId: laura, periodo: 3, semana: 2, numero: 1, titulo: "Desarrollo", descripcion: "Construir el módulo de entradas y salidas." },
    { propuestaId: p1, egresadoId: laura, periodo: 4, semana: 1, numero: 1, titulo: "Implementación", descripcion: "Capacitar al personal y poner el sistema en marcha." },
  ]);
  // Primer envío: se congela la propuesta. Después, con los ajustes, cambió el título.
  await guardarPropuestaOriginal(p1);
  await db.update(propuestas).set({ titulo: "Automatización del control de inventarios en una distribuidora de alimentos" }).where(eq(propuestas.id, p1));
  await informesPasantia(p1, MARCO, "aprobado", "2026-10-28");
  await archivos(p1, "Automatización del control de inventarios", ["propuesta_aceptada", "dictamen_propuesta", "plan_trabajo_firmado", "dictamen_plan_trabajo"], "2026-03-02");
  await primerContacto(p1, MARCO, SUPERVISOR, "2026-03-10");
  const p2 = await propuesta({ egresadoId: carlos, tipo: "pasantia", titulo: "Aplicación móvil para el registro de visitas técnicas", asesorId: MATEO, coordinadorId: null, aprobada: "2026-02-24", inicio: "2026-03-18" });
  await informesPasantia(p2, MATEO, "aprobado", "2026-11-03");
  // Sin dictamen del plan ni supervisor: «No se entregó» y «No aplica»
  await archivos(p2, "Aplicación móvil para el registro de visitas técnicas", ["propuesta_aceptada", "dictamen_propuesta", "plan_trabajo_firmado"], "2026-03-04");

  const p3 = await propuesta({ egresadoId: sofia, tipo: "investigacion", titulo: "Adherencia al tratamiento de hipertensión en adultos mayores de Santa Ana", asesorId: ASESORIA_SALUD, coordinadorId: COORD_SALUD, fichaVersionId: FICHA_INVESTIGACION, aprobada: "2026-02-18", inicio: "2026-03-12" });
  await db.insert(informesFinalesFicha).values({ propuestaId: p3, estado: "aprobado", entregadoEn: fecha("2026-10-14"), aprobadoEn: fecha("2026-10-30"), comentarioFinal: "El informe cumple con los objetivos planteados. Se aprueba.", revisadoPor: ASESORIA_SALUD });
  await archivos(p3, "Adherencia al tratamiento de hipertensión", ["propuesta_aceptada", "dictamen_propuesta", "plan_trabajo_firmado", "dictamen_plan_trabajo"], "2026-02-28");
  await planDe(p3, 71, ASESORIA_SALUD);
  await informesDePeriodo(p3, FICHA_INVESTIGACION, ASESORIA_SALUD);

  const p4 = await propuesta({ egresadoId: diego, tipo: "proyecto", titulo: "Plan de mercadeo digital para cooperativas de café", asesorId: ASESORIA_EMPRESARIALES, coordinadorId: COORD_EMPRESARIALES, fichaVersionId: FICHA_PROYECTO, aprobada: "2026-02-26", inicio: "2026-03-20" });
  await db.insert(detallesProyecto).values({
    propuestaId: p4,
    actorBeneficiario: "Cooperativas cafetaleras de la zona occidental",
    actorEjecutor: "Equipo de egresados de Mercadeo",
    descripcionProblema: "Las cooperativas venden casi todo su café a intermediarios y no tienen presencia digital.",
    justificacion: "Un canal digital propio permite vender directamente y mejorar el precio que recibe el productor.",
    alcance: "Diagnóstico, plan de mercadeo digital y piloto de tienda en línea para dos cooperativas.",
    objetivoGeneral: "Diseñar un plan de mercadeo digital para cooperativas de café de la zona occidental.",
    objetivosEspecificos: [
      { titulo: "Diagnosticar", descripcion: "la presencia digital actual de las cooperativas" },
      { titulo: "Diseñar", descripcion: "la estrategia de contenidos y canales" },
      { titulo: "Evaluar", descripcion: "un piloto de venta en línea" },
    ],
  });
  await db.insert(integrantesProyecto).values({ propuestaId: p4, egresadoId: valeria, invitadoPorId: diego, estado: "aceptado" });
  await guardarPropuestaOriginal(p4);
  await db.insert(informesFinalesFicha).values({ propuestaId: p4, estado: "aprobado", entregadoEn: fecha("2026-10-15"), aprobadoEn: fecha("2026-11-04"), comentarioFinal: "Proyecto completo y bien fundamentado. Se aprueba.", revisadoPor: ASESORIA_EMPRESARIALES });
  await archivos(p4, "Plan de mercadeo digital para cooperativas de café", ["propuesta_aceptada", "dictamen_propuesta", "plan_trabajo_firmado", "dictamen_plan_trabajo"], "2026-03-05");
  await primerContacto(p4, ASESORIA_EMPRESARIALES, SUPERVISOR, "2026-03-14");
  await planDe(p4, 76, ASESORIA_EMPRESARIALES);
  await informesDePeriodo(p4, FICHA_PROYECTO, ASESORIA_EMPRESARIALES);

  // Sin concluir: el informe final está enviado, no aprobado
  const p5 = await propuesta({ egresadoId: mario, tipo: "pasantia", titulo: "Gestión documental en un juzgado de paz", asesorId: MARCO, coordinadorId: JOSE_LUIS, aprobada: "2026-02-25", inicio: "2026-03-19" });
  await informesPasantia(p5, MARCO, "enviado", "");

  console.log(`Cohorte ${COHORTE} (id ${periodo.id}) creada. Concluidas: ${p1}, ${p2}, ${p3}, ${p4} (equipo). Sin concluir: ${p5}.`);
  console.log(`Egresados: ${[laura, carlos, sofia, diego, valeria, mario].join(", ")} (correo *${DOMINIO}).`);
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
