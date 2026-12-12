import "server-only";
// AU4 (specs/ROL_AUDITOR.md): los Word del expediente que no existían como archivo:
//   - la propuesta (la copia congelada del primer envío o, si no hay, la versión actual marcada como final);
//   - el informe de primer contacto;
//   - el informe de período de proyecto e investigación;
//   - el dictamen del informe final.
// Mismo formato que los demás Word del sistema (Times New Roman 12, carta, márgenes de informeWord). Solo lee.

import { and, asc, eq, inArray } from "drizzle-orm";
import { AlignmentType, Document, Footer, Packer, PageNumber, Paragraph, Table, TableRow, TextRun, WidthType } from "docx";
import { db } from "@/lib/db";
import {
  actividades,
  carreras,
  detallesProyecto,
  empresas,
  informesFinalesFicha,
  informesPrimerContacto,
  integrantesProyecto,
  periodos,
  propuestas,
  propuestasOriginales,
  sucursales,
  supervisores,
  usuarios,
} from "@/lib/schema";
import { ANCHO_CONTENIDO, cargarLogo, celda, FUENTE, INTERLINEADO, PAGINA, parrafo, TAMANO_LEYENDA, TAMANO_TEXTO, texto } from "@/lib/informeWord";
import { espaciosExtraDePropuesta } from "@/lib/fichas/espaciosExtraPropuesta";
import { armarInformePeriodo } from "@/lib/fichas/informePeriodo";
import { getEjecucionProyecto } from "@/app/actions/ejecucionProyecto";
import { fechaLargaSV } from "@/lib/fechasTexto";
import { nombreMedioContacto } from "@/lib/medioContactoPrevio";
import { leerAcuerdos, resumenTemas } from "@/lib/acuerdosPrimerContacto";

const MODALIDAD: Record<string, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

// ───────────── Piezas comunes ─────────────

type Bloque = Paragraph | Table;

const titulo = (t: string) =>
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 240, line: INTERLINEADO }, children: [texto(t.toUpperCase(), { bold: true })] });

const apartado = (t: string) => new Paragraph({ spacing: { before: 240, after: 120, line: INTERLINEADO }, keepNext: true, children: [texto(t, { bold: true })] });

/** Texto en párrafos (uno por línea no vacía); «Sin información» si está vacío. */
function cuerpo(contenido: string | null | undefined): Paragraph[] {
  const lineas = (contenido ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lineas.length ? lineas.map((l) => parrafo(l, { justificado: true })) : [parrafo([texto("Sin información.", { italics: true })])];
}

/** Tabla de dos columnas «dato: valor». */
function tablaDatos(filas: [string, string][]): Table {
  const izq = Math.round(ANCHO_CONTENIDO * 0.32);
  const der = ANCHO_CONTENIDO - izq;
  return new Table({
    width: { size: ANCHO_CONTENIDO, type: WidthType.DXA },
    columnWidths: [izq, der],
    rows: filas.map(([a, b]) => new TableRow({ children: [celda(a, izq, { bold: true, sombra: "F2F2F2", size: TAMANO_LEYENDA }), celda(b || "—", der, { size: TAMANO_LEYENDA })] })),
  });
}

/** Tabla con encabezado; `proporciones` suma 1. */
function tabla(columnas: string[], filas: string[][], proporciones?: number[]): Table {
  const anchos = (proporciones ?? columnas.map(() => 1 / columnas.length)).map((p) => Math.floor(ANCHO_CONTENIDO * p));
  return new Table({
    width: { size: ANCHO_CONTENIDO, type: WidthType.DXA },
    columnWidths: anchos,
    rows: [
      new TableRow({ tableHeader: true, children: columnas.map((c, i) => celda(c, anchos[i], { bold: true, sombra: "D9D9D9", size: TAMANO_LEYENDA })) }),
      ...filas.map((f) => new TableRow({ children: columnas.map((_, i) => celda(f[i] ?? "", anchos[i], { size: TAMANO_LEYENDA })) })),
    ],
  });
}

const espacio = () => new Paragraph({ spacing: { after: 120 }, children: [] });

/** Documento de una sección con el logo, el nombre de la universidad y el número de página. */
async function documento(nombre: string, bloques: Bloque[]): Promise<Buffer> {
  const logo = await cargarLogo(70);
  const encabezado: Paragraph[] = [
    ...(logo ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [logo] })] : []),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [texto("UNIVERSIDAD CATÓLICA DE EL SALVADOR", { bold: true })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [texto("Sistema de Procesos de Graduación", { size: TAMANO_LEYENDA })] }),
  ];
  const doc = new Document({
    creator: "Sistema de Procesos de Graduación - UNICAES",
    title: nombre,
    styles: { default: { document: { run: { font: FUENTE, size: TAMANO_TEXTO }, paragraph: { spacing: { line: INTERLINEADO } } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGINA.ancho, height: PAGINA.alto },
            margin: { top: PAGINA.margenOtros, right: PAGINA.margenOtros, bottom: PAGINA.margenOtros, left: PAGINA.margenIzq },
          },
        },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: FUENTE, size: TAMANO_LEYENDA })] })] }) },
        children: [...encabezado, ...bloques],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

const fecha = (iso: string | null | undefined) => (iso ? fechaLargaSV(iso) : "—");

interface EgresadoWord {
  nombre: string;
  carnet: string | null;
  carrera: string | null;
}

/** Líder e integrantes aceptados del trabajo, con carnet y carrera. */
async function egresadosDe(propuestaId: number, liderId: number): Promise<EgresadoWord[]> {
  const otros = await db
    .select({ id: integrantesProyecto.egresadoId })
    .from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), inArray(integrantesProyecto.estado, ["aceptado", "concluido"])));
  const ids = [liderId, ...otros.map((o) => o.id).filter((x) => x !== liderId)];
  const filas = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto, carnet: usuarios.carnet, carrera: carreras.nombre })
    .from(usuarios)
    .leftJoin(carreras, eq(carreras.id, usuarios.carreraId))
    .where(inArray(usuarios.id, ids));
  return ids.map((id) => filas.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f).map(({ nombre, carnet, carrera }) => ({ nombre, carnet, carrera }));
}

interface Encabezado {
  titulo: string | null;
  modalidad: string;
  cohorte: string;
  egresados: EgresadoWord[];
  asesor: string | null;
}

async function encabezadoTrabajo(propuestaId: number): Promise<Encabezado | null> {
  const [p] = await db
    .select({ titulo: propuestas.titulo, tipo: propuestas.tipo, egresadoId: propuestas.egresadoId, asesorId: propuestas.asesorId, cohorte: periodos.nombre })
    .from(propuestas)
    .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(eq(propuestas.id, propuestaId));
  if (!p) return null;
  const [asesor] = p.asesorId ? await db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, p.asesorId)) : [];
  return { titulo: p.titulo, modalidad: MODALIDAD[p.tipo] ?? p.tipo, cohorte: p.cohorte, egresados: await egresadosDe(propuestaId, p.egresadoId), asesor: asesor?.nombre ?? null };
}

const textoEgresados = (e: EgresadoWord[]) => e.map((x) => [x.nombre, x.carnet, x.carrera].filter(Boolean).join(" · ")).join("\n");

function datosTrabajo(h: Encabezado, extra: [string, string][] = []): Table {
  return tablaDatos([
    ["Trabajo de graduación", h.titulo || "Sin título"],
    ["Modalidad", h.modalidad],
    ["Cohorte", h.cohorte],
    [h.egresados.length > 1 ? "Egresados" : "Egresado", textoEgresados(h.egresados)],
    ["Asesor", h.asesor ?? "—"],
    ...extra,
  ]);
}

// ───────────── Propuesta ─────────────

/** Lo que se guarda congelado en propuestas_originales.datos y con lo que se arma el Word de la propuesta. */
export interface DatosPropuestaWord {
  titulo: string | null;
  tipo: string;
  numero: number;
  cohorte: string;
  enviadaEn: string | null;
  egresados: EgresadoWord[];
  asesor: string | null;
  empresa: { nombre: string; direccion: string | null; sucursal: string | null } | null;
  supervisor: { nombre: string; cargo: string | null } | null;
  detalles: {
    actores: { etiqueta: string; texto: string }[];
    problema: string | null;
    justificacion: string | null;
    alcance: string | null;
    objetivoGeneral: string | null;
    objetivosEspecificos: { titulo: string; descripcion: string }[];
  } | null;
  justificacionProceso: string | null;
  actividades: { periodo: number; semana: number; numero: number; titulo: string | null; descripcion: string }[];
  otros: { titulo: string; texto: string; bloques: { persona: string | null; campos: { etiqueta: string; texto: string }[] }[] }[];
}

/** Contenido actual de la propuesta, para congelarlo en su primer envío o para la versión final. */
export async function datosPropuestaActual(propuestaId: number): Promise<DatosPropuestaWord | null> {
  const [p] = await db
    .select({ prop: propuestas, cohorte: periodos.nombre })
    .from(propuestas)
    .innerJoin(periodos, eq(periodos.id, propuestas.periodoId))
    .where(eq(propuestas.id, propuestaId));
  if (!p) return null;
  const prop = p.prop;
  const [egresados, [asesor], [empresa], [sucursal], [supervisor], [det], acts] = await Promise.all([
    egresadosDe(propuestaId, prop.egresadoId),
    prop.asesorId ? db.select({ nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, prop.asesorId)) : Promise.resolve([]),
    prop.empresaId ? db.select({ nombre: empresas.nombre, direccion: empresas.direccion }).from(empresas).where(eq(empresas.id, prop.empresaId)) : Promise.resolve([]),
    prop.sucursalId ? db.select({ nombre: sucursales.nombre, direccion: sucursales.direccion }).from(sucursales).where(eq(sucursales.id, prop.sucursalId)) : Promise.resolve([]),
    prop.supervisorId
      ? db.select({ titulo: supervisores.titulo, nombres: supervisores.nombres, apellidos: supervisores.apellidos, cargo: supervisores.cargo }).from(supervisores).where(eq(supervisores.id, prop.supervisorId))
      : Promise.resolve([]),
    db.select().from(detallesProyecto).where(eq(detallesProyecto.propuestaId, propuestaId)),
    db
      .select({ periodo: actividades.periodo, semana: actividades.semana, numero: actividades.numero, titulo: actividades.titulo, descripcion: actividades.descripcion })
      .from(actividades)
      .where(and(eq(actividades.propuestaId, propuestaId), eq(actividades.eliminada, false)))
      .orderBy(asc(actividades.periodo), asc(actividades.semana), asc(actividades.numero)),
  ]);
  // Los apartados propios por integrante llevan el nombre de cada uno
  const otrosIds = await db
    .select({ id: integrantesProyecto.egresadoId })
    .from(integrantesProyecto)
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), inArray(integrantesProyecto.estado, ["aceptado", "concluido"])));
  const integrantes = await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(inArray(usuarios.id, [prop.egresadoId, ...otrosIds.map((o) => o.id)]));
  const otros = await espaciosExtraDePropuesta(propuestaId, integrantes).catch(() => []);
  const objetivos = Array.isArray(det?.objetivosEspecificos) ? (det.objetivosEspecificos as unknown[]) : [];
  return {
    titulo: prop.titulo,
    tipo: prop.tipo,
    numero: prop.id, // número de la propuesta (su id), como en toda la app
    cohorte: p.cohorte,
    enviadaEn: prop.enviadaEn ? prop.enviadaEn.toISOString() : null,
    egresados,
    asesor: asesor?.nombre ?? null,
    empresa: empresa ? { nombre: empresa.nombre, direccion: sucursal?.direccion ?? empresa.direccion, sucursal: sucursal?.nombre ?? null } : null,
    supervisor: supervisor ? { nombre: [supervisor.titulo, supervisor.nombres, supervisor.apellidos].filter(Boolean).join(" "), cargo: supervisor.cargo } : null,
    detalles: det
      ? {
          actores: [
            ["Patrocinador", det.actorPatrocinador],
            ["Beneficiario", det.actorBeneficiario],
            ["Ejecutor", det.actorEjecutor],
            ["Financista", det.actorFinancista],
          ]
            .filter(([, t]) => !!t)
            .map(([etiqueta, t]) => ({ etiqueta: etiqueta!, texto: t! })),
          problema: det.descripcionProblema,
          justificacion: det.justificacion,
          alcance: det.alcance,
          objetivoGeneral: det.objetivoGeneral,
          objetivosEspecificos: objetivos.map((o) =>
            typeof o === "string" ? { titulo: o, descripcion: "" } : { titulo: String((o as { titulo?: unknown }).titulo ?? ""), descripcion: String((o as { descripcion?: unknown }).descripcion ?? "") },
          ),
        }
      : null,
    justificacionProceso: prop.justificacionProceso,
    actividades: acts,
    otros: otros.map((o) => ({ titulo: o.titulo, texto: o.texto, bloques: o.bloques.map((b) => ({ persona: b.persona, campos: b.campos.map((c) => ({ etiqueta: c.etiqueta, texto: c.texto })) })) })),
  };
}

/**
 * Guarda la copia congelada de la propuesta en su primer envío (respuesta B). Si ya hay una, no la toca: los reenvíos
 * con ajustes no cambian la original. Nunca lanza: un fallo aquí no debe impedir el envío.
 */
export async function guardarPropuestaOriginal(propuestaId: number): Promise<void> {
  try {
    const [ya] = await db.select({ id: propuestasOriginales.id }).from(propuestasOriginales).where(eq(propuestasOriginales.propuestaId, propuestaId));
    if (ya) return;
    const datos = await datosPropuestaActual(propuestaId);
    if (!datos) return;
    await db
      .insert(propuestasOriginales)
      .values({ propuestaId, datos, enviadaEn: datos.enviadaEn ? new Date(datos.enviadaEn) : new Date() })
      .onConflictDoNothing();
  } catch (e) {
    console.error("No se pudo guardar la propuesta original:", e);
  }
}

/** ¿Hay copia congelada de la propuesta? */
export async function tienePropuestaOriginal(propuestaId: number): Promise<boolean> {
  const [o] = await db.select({ id: propuestasOriginales.id }).from(propuestasOriginales).where(eq(propuestasOriginales.propuestaId, propuestaId));
  return !!o;
}

/** Word de la propuesta para el expediente: la original congelada o, si no se guardó, la versión actual como final. */
export async function propuestaWordExpediente(propuestaId: number): Promise<Buffer | null> {
  const [orig] = await db.select({ datos: propuestasOriginales.datos }).from(propuestasOriginales).where(eq(propuestasOriginales.propuestaId, propuestaId));
  if (orig) return generarPropuestaWord(orig.datos as DatosPropuestaWord, "Propuesta original: copia guardada al enviarla por primera vez.");
  const actual = await datosPropuestaActual(propuestaId);
  return actual ? generarPropuestaWord(actual, "Versión final (no se guardó la original): contenido de la propuesta al descargar el expediente.") : null;
}

/**
 * Word de la propuesta. `marca` explica qué versión es: la original del primer envío o, en las propuestas anteriores a
 * AU4, la versión final porque no se guardó la original.
 */
export async function generarPropuestaWord(d: DatosPropuestaWord, marca: string): Promise<Buffer> {
  const conDetalles = d.tipo !== "pasantia" || !!d.detalles;
  const b: Bloque[] = [
    titulo("Hoja de inscripción de trabajo de graduación"),
    parrafo([texto(marca, { italics: true, size: TAMANO_LEYENDA })], { centrado: true, despues: 240 }),
    tablaDatos([
      ["Título", d.titulo || `Propuesta #${d.numero}`],
      ["Modalidad", `${MODALIDAD[d.tipo] ?? d.tipo} · propuesta #${d.numero}`],
      ["Cohorte", d.cohorte],
      ["Enviada", fecha(d.enviadaEn)],
      [d.egresados.length > 1 ? "Egresados" : "Egresado", textoEgresados(d.egresados)],
      ["Asesor", d.asesor ?? "Sin asignar al enviar"],
      ["Empresa o institución", d.empresa ? [d.empresa.nombre, d.empresa.sucursal].filter(Boolean).join(" · ") : "—"],
      ["Dirección", d.empresa?.direccion ?? "—"],
      ["Supervisor", d.supervisor ? [d.supervisor.nombre, d.supervisor.cargo].filter(Boolean).join(" · ") : "Sin supervisor empresarial"],
    ]),
  ];
  if (d.justificacionProceso) b.push(apartado("Justificación"), ...cuerpo(d.justificacionProceso));
  if (conDetalles && d.detalles) {
    const det = d.detalles;
    if (det.actores.length) b.push(apartado("Actores intervinientes"), tablaDatos(det.actores.map((a) => [a.etiqueta, a.texto])));
    b.push(apartado("Descripción del problema o la oportunidad"), ...cuerpo(det.problema));
    b.push(apartado("Justificación"), ...cuerpo(det.justificacion));
    if (det.alcance) b.push(apartado("Alcance"), ...cuerpo(det.alcance));
    b.push(apartado("Objetivo general"), ...cuerpo(det.objetivoGeneral));
    if (det.objetivosEspecificos.length) {
      b.push(apartado("Objetivos específicos"));
      det.objetivosEspecificos.forEach((o, i) => b.push(parrafo([texto(`${i + 1}. `, { bold: true }), texto([o.titulo, o.descripcion].filter(Boolean).join(": "))], { justificado: true })));
    }
  }
  for (const o of d.otros) {
    if (!o.texto.trim() && !o.bloques.some((x) => x.campos.length)) continue;
    b.push(apartado(o.titulo));
    if (o.texto.trim()) b.push(...cuerpo(o.texto));
    for (const x of o.bloques) {
      if (x.persona) b.push(parrafo([texto(x.persona, { bold: true })]));
      for (const c of x.campos) b.push(parrafo([texto(`${c.etiqueta}: `, { bold: true }), texto(c.texto)], { justificado: true }));
    }
  }
  if (d.actividades.length) {
    b.push(apartado(`Cronograma de actividades (${d.actividades.length})`));
    b.push(
      tabla(
        ["Período", "Semana", "Actividad"],
        d.actividades.map((a) => [String(a.periodo), String(a.semana), [a.titulo, a.descripcion].filter(Boolean).join(": ")]),
        [0.12, 0.12, 0.76],
      ),
    );
  }
  return documento(d.titulo ?? "Propuesta", b);
}

// ───────────── Informe de primer contacto ─────────────

const MODALIDAD_CITA: Record<string, string> = { visita_fisica: "Visita presencial", videollamada: "Videollamada" };
const RESULTADO: Record<string, string> = { aprobada: "Actividades validadas", con_modificaciones: "Validadas con modificaciones", rechazada: "No validadas" };
const lista = (v: unknown) => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);

type InformePC = typeof informesPrimerContacto.$inferSelect;

function formatoViejoPrimerContacto(i: InformePC): Bloque[] {
  return [
    apartado("Guion y acuerdos"),
    parrafo([texto("Objetivos de la entrevista", { bold: true })]),
    ...(lista(i.objetivosEntrevista).length ? lista(i.objetivosEntrevista).map((o) => parrafo(`• ${o}`)) : cuerpo(null)),
    parrafo([texto("Mecanismos de comunicación", { bold: true })]),
    ...(lista(i.mecanismosComunicacion).length ? lista(i.mecanismosComunicacion).map((o) => parrafo(`• ${o}`)) : cuerpo(null)),
    parrafo([texto("Acepta informes mensuales: ", { bold: true }), texto(i.aceptaInformesMensuales === null ? "—" : i.aceptaInformesMensuales ? "Sí" : "No")]),
    apartado("Validación de actividades"),
    parrafo([texto("Resultado: ", { bold: true }), texto(RESULTADO[i.resultadoValidacion ?? ""] ?? i.resultadoValidacion ?? "—")]),
    ...cuerpo(i.justificacionResultado),
  ];
}

function temasPrimerContacto(i: InformePC, modalidad: string): Bloque[] {
  const temas = resumenTemas(
    leerAcuerdos(i.acuerdos),
    {
      mecanismosComunicacion: lista(i.mecanismosComunicacion),
      resultadoValidacion: i.resultadoValidacion,
      justificacionResultado: i.justificacionResultado ?? "",
      aceptaInformesMensuales: i.aceptaInformesMensuales,
    },
    modalidad === MODALIDAD.pasantia ? "los informes mensuales" : "los informes de período",
  );
  const b: Bloque[] = [apartado("Guion de la entrevista por temas")];
  for (const t of temas) {
    b.push(parrafo([texto(`Tema ${t.numero}. ${t.titulo}`, { bold: true })]));
    b.push(tablaDatos(t.datos));
    if (t.observaciones?.length) {
      b.push(parrafo([texto("Actividades con las que el supervisor no está de acuerdo (observaciones)", { bold: true })]));
      b.push(tabla(["Período", "Semana", "Actividad", "Motivo"], t.observaciones.map((o) => [String(o.periodo), String(o.semana), o.titulo, o.motivo]), [0.12, 0.12, 0.33, 0.43]));
    }
    if (t.detalle) {
      b.push(parrafo([texto(`${t.detalle.titulo}: `, { bold: true })]));
      b.push(...cuerpo(t.detalle.texto));
    }
    b.push(parrafo([texto(`${t.tituloDecision}: `, { bold: true })]));
    b.push(...cuerpo(t.decision || null));
    b.push(espacio());
  }
  return b;
}

export async function generarPrimerContactoWord(propuestaId: number): Promise<Buffer | null> {
  const [h, [i]] = await Promise.all([encabezadoTrabajo(propuestaId), db.select().from(informesPrimerContacto).where(eq(informesPrimerContacto.propuestaId, propuestaId))]);
  if (!h || !i || i.estado !== "enviado") return null;
  const [sup] = await db.select({ titulo: supervisores.titulo, nombres: supervisores.nombres, apellidos: supervisores.apellidos, cargo: supervisores.cargo }).from(supervisores).where(eq(supervisores.id, i.supervisorId));
  const supervisor = sup ? [[sup.titulo, sup.nombres, sup.apellidos].filter(Boolean).join(" "), sup.cargo].filter(Boolean).join(" · ") : "—";
  const b: Bloque[] = [
    titulo("Informe de primer contacto"),
    datosTrabajo(h, [
      ["Supervisor empresarial", supervisor],
      ["Enviado", fecha(i.enviadoEn?.toISOString())],
      ["Fecha límite", fecha(i.fechaLimite.toISOString())],
      ["Cumplimiento", i.cumplimiento === "a_tiempo" ? "A tiempo" : i.cumplimiento === "fuera_de_tiempo" ? `Fuera de tiempo (${i.desviacionDias ?? 0} días)` : "—"],
    ]),
    apartado("Verificación del interlocutor"),
    tablaDatos([
      ["Contacto previo", i.contactoPrevio === null ? "—" : i.contactoPrevio ? "Sí" : "No"],
      ...(i.contactoPrevio ? ([["Medio de contacto", nombreMedioContacto(i.medioContacto)]] as [string, string][]) : []),
      ...(i.contactoPrevio === false
        ? ([
            ["Fecha de la cita", i.fechaCita ? fecha(String(i.fechaCita)) : "—"],
            ["Modalidad de la cita", MODALIDAD_CITA[i.modalidadCita ?? ""] ?? i.modalidadCita ?? "—"],
          ] as [string, string][])
        : []),
    ]),
    // PC5 (specs/PRIMER_CONTACTO_AJUSTES.md): los informes con el guion por temas salen con sus siete temas; los
    // anteriores, con el formato viejo (respuesta 7).
    ...(i.acuerdos ? temasPrimerContacto(i, h.modalidad) : formatoViejoPrimerContacto(i)),
  ];
  return documento("Informe de primer contacto", b);
}

// ───────────── Dictamen del informe final ─────────────

export async function generarDictamenFinalWord(propuestaId: number): Promise<Buffer | null> {
  const [h, [f]] = await Promise.all([
    encabezadoTrabajo(propuestaId),
    db.select({ estado: informesFinalesFicha.estado, aprobadoEn: informesFinalesFicha.aprobadoEn, comentario: informesFinalesFicha.comentarioFinal }).from(informesFinalesFicha).where(eq(informesFinalesFicha.propuestaId, propuestaId)),
  ]);
  if (!h || !f || f.estado !== "aprobado" || !f.comentario) return null;
  return documento("Dictamen del informe final", [
    titulo("Dictamen del informe final"),
    datosTrabajo(h, [["Fecha del dictamen", fecha(f.aprobadoEn?.toISOString())], ["Resultado", "Informe final aprobado"]]),
    apartado("Dictamen del asesor"),
    ...cuerpo(f.comentario),
    espacio(),
    parrafo([texto(h.asesor ?? "", { bold: true })], { centrado: true, despues: 0 }),
    parrafo("Asesor", { centrado: true }),
  ]);
}

// ───────────── Informe de período (proyecto e investigación) ─────────────

const ESTADO_INFORME: Record<string, string> = { enviado: "Enviado, en revisión", observado: "Con correcciones", aprobado: "Aprobado" };

/**
 * Informe general del período: avance, estado de cada nivel del plan y lo que se registró en cada actividad (acciones y
 * resultado). Lo arma con los mismos datos que la página del informe; no lleva el Gantt ni las imágenes de evidencia.
 */
export async function generarInformePeriodoWord(propuestaId: number, periodo: number): Promise<{ archivo: Buffer } | { error: string }> {
  const [h, res] = await Promise.all([encabezadoTrabajo(propuestaId), getEjecucionProyecto(propuestaId)]);
  if (!h) return { error: "El trabajo no existe." };
  if (!res.success) return { error: res.error };
  const { plan, registros, periodos: pers, informes, reglas } = res.datos;
  if (!Number.isInteger(periodo) || periodo < 1 || periodo > pers.length) return { error: "Período no válido." };
  const inf = armarInformePeriodo({ arbol: plan.plan.arbol, columnas: plan.columnas, periodo, registros, integrante: null, arrastre: reglas.avance });
  const p = pers[periodo - 1];
  const estado = informes.find((x) => x.periodo === periodo && x.egresadoId === null) ?? informes.find((x) => x.periodo === periodo);
  const nombre = (id: number | null) => plan.equipo.find((x) => x.id === id)?.nombre ?? "";
  const conRegistro = inf.filas.filter((f) => f.registro);

  const b: Bloque[] = [
    titulo(`Informe del período ${periodo}`),
    datosTrabajo(h, [
      ["Período", p?.desde ? `${fecha(p.desde)} al ${fecha(p.hasta)}` : `Período ${periodo}`],
      ["Estado del informe", estado ? ESTADO_INFORME[estado.estado] ?? estado.estado : "—"],
      ["Avance del trabajo al cierre", `${Math.round(inf.avanceProyecto)} %`],
    ]),
    apartado("Avance por nivel del plan"),
    inf.filas.length
      ? tabla(
          ["Código", "Nivel del plan", "Responsable", "Avance", "Estado"],
          inf.filas.map((f) => [f.codigo, f.titulo, nombre(f.responsable), `${Math.round(f.avance)} %`, f.estado]),
          [0.12, 0.44, 0.2, 0.1, 0.14],
        )
      : parrafo([texto("El plan no tiene actividades en este período.", { italics: true })]),
    apartado("Desarrollo de las actividades"),
  ];
  if (!conRegistro.length) b.push(parrafo([texto("No hay actividades registradas en este período.", { italics: true })]));
  for (const f of conRegistro) {
    const r = f.registro!;
    b.push(parrafo([texto(`${f.codigo} ${f.titulo}`, { bold: true })], { despues: 60 }));
    if (r.fechaInicio) b.push(parrafo([texto("Fechas: ", { bold: true }), texto(`${fecha(r.fechaInicio)}${r.fechaFin ? ` al ${fecha(r.fechaFin)}` : ""}`)]));
    b.push(parrafo([texto("Acciones: ", { bold: true }), texto(r.acciones || "—")], { justificado: true }));
    b.push(parrafo([texto("Resultado: ", { bold: true }), texto(r.resultado || "—")], { justificado: true }));
  }
  return { archivo: await documento(`Informe del período ${periodo}`, b) };
}
