import {
  pgTable,
  serial,
  text,
  varchar,
  boolean,
  integer,
  smallint,
  date,
  timestamp,
  jsonb,
  numeric,
  unique,
  uniqueIndex,
  index,
  check,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─────────────────────────── Catálogo ───────────────────────────

export const facultades = pgTable("facultades", {
  id: serial("id").primaryKey(),
  nombre: varchar("nombre", { length: 255 }).notNull(),
  codigo: varchar("codigo", { length: 50 }),
  activo: boolean("activo").notNull().default(true),
});

export const carreras = pgTable("carreras", {
  id: serial("id").primaryKey(),
  facultadId: integer("facultad_id")
    .notNull()
    .references(() => facultades.id, { onDelete: "cascade" }),
  nombre: varchar("nombre", { length: 255 }).notNull(),
  codigo: varchar("codigo", { length: 50 }),
  activo: boolean("activo").notNull().default(true),
  // Título que otorga la carrera, como va en la portada ("Ingeniero o Ingeniera en Sistemas Informáticos").
  // Script: scripts/cargar_facultades_carreras.ts
  titulo: varchar("titulo", { length: 255 }),
});

// Otras facultades o sedes donde también se ofrece una carrera (por ejemplo, la Facultad Multidisciplinaria de
// Ilobasco). La carrera es una sola: no se duplica por ofrecerse en otra sede. El egresado lleva su carrera y la
// facultad donde la cursa (usuarios.facultad_id).
export const carrerasSedes = pgTable(
  "carreras_sedes",
  {
    id: serial("id").primaryKey(),
    carreraId: integer("carrera_id")
      .notNull()
      .references(() => carreras.id, { onDelete: "cascade" }),
    facultadId: integer("facultad_id")
      .notNull()
      .references(() => facultades.id, { onDelete: "cascade" }),
  },
  (table) => [unique("carreras_sedes_unique").on(table.carreraId, table.facultadId)]
);

// ─────────────────────────── Usuarios ───────────────────────────

export const usuarios = pgTable(
  "usuarios",
  {
    id: serial("id").primaryKey(),
    nombreCompleto: varchar("nombre_completo", { length: 255 }).notNull(),
    correo: varchar("correo", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    rol: varchar("rol", { length: 20 }).notNull(),
    carnet: varchar("carnet", { length: 50 }),
    carreraId: integer("carrera_id").references(() => carreras.id),
    facultadId: integer("facultad_id").references(() => facultades.id),
    activo: boolean("activo").notNull().default(true),
    cohorte: varchar("cohorte", { length: 20 }),
    carrerasAsignadas: jsonb("carreras_asignadas"), // para asesor/decanato
    cohortesAsignadas: jsonb("cohortes_asignadas"), // para historial de cohortes de asesor/decanato [{cohorte: "C12026", activa: true}]
  },
  (table) => [
    check(
      "rol_check",
      sql`${table.rol} IN ('admin', 'decanato', 'decano', 'coordinador', 'asesor', 'egresado', 'asistencia_academica', 'auditor')`
    ),
  ]
);

// ─────────────────────────── Periodos ───────────────────────────

export const periodos = pgTable("periodos", {
  id: serial("id").primaryKey(),
  nombre: varchar("nombre", { length: 50 }).notNull(), // Ej: C2-2025
  inicioRecepcion: date("inicio_recepcion").notNull(),
  finRecepcion: date("fin_recepcion").notNull(),
  
  // Fechas máximas calculadas para la cohorte
  maxAprobacionPropuesta: date("max_aprobacion_propuesta").notNull(),
  maxInicioProceso: date("max_inicio_proceso").notNull(),
  maxPrimerInforme: date("max_primer_informe").notNull(),
  maxSegundoInforme: date("max_segundo_informe").notNull(),
  maxTercerInforme: date("max_tercer_informe").notNull(),
  maxCuartoInforme: date("max_cuarto_informe").notNull(),
  visitaAsesorInicio: date("visita_asesor_inicio").notNull(),
  visitaAsesorFin: date("visita_asesor_fin").notNull(),
  maxInformeFinal: date("max_informe_final").notNull(),
  // Fecha 5 (specs/FECHAS_CRITICAS_COHORTE.md): finalización del período técnico.
  maxAprobacionFinal: date("max_aprobacion_final").notNull(),
  // Fecha 6 (F1): finalización del período administrativo, cierre de la cohorte.
  // Script: scripts/crear_fin_periodo_administrativo.ts
  finPeriodoAdministrativo: date("fin_periodo_administrativo").notNull(),

  activo: boolean("activo").notNull().default(true),
});

// ─────────────────────────── Empresas y Supervisores ───────────────────────────

export const empresas = pgTable("empresas", {
  id: serial("id").primaryKey(),
  nombre: varchar("nombre", { length: 255 }).notNull(),
  area: varchar("area", { length: 255 }),
  descripcion: text("descripcion"),
  antecedentes: text("antecedentes"),
  direccion: text("direccion"),
  organigramaUrl: text("organigrama_url"),
  mapaUrl: text("mapa_url"),
  habilitada: boolean("habilitada").notNull().default(true),
  verificada: boolean("verificada").notNull().default(false),
  /** CR8 (specs/CIERRE_DECANO_ASISTENCIA.md): la universidad como actor. Una propuesta con esta «empresa» es
   * institucional y pasa por la preaprobación del Decano. Script: scripts/crear_preaprobaciones_institucionales.ts */
  esUniversidad: boolean("es_universidad").notNull().default(false),
  actualizadaEn: timestamp("actualizada_en", { withTimezone: true }).defaultNow(),
});

export const supervisores = pgTable("supervisores", {
  id: serial("id").primaryKey(),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  sucursalId: integer("sucursal_id"), // Reference to sucursales.id
  titulo: varchar("titulo", { length: 50 }),
  especialidad: varchar("especialidad", { length: 255 }),
  nombres: varchar("nombres", { length: 255 }).notNull(),
  apellidos: varchar("apellidos", { length: 255 }).notNull(),
  cargo: varchar("cargo", { length: 255 }),
  telefono: varchar("telefono", { length: 50 }),
  correo: varchar("correo", { length: 255 }),
  firmaUrl: text("firma_url"),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
});

export const firmantes = pgTable("firmantes", {
  id: serial("id").primaryKey(),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  sucursalId: integer("sucursal_id"), // Reference to sucursales.id
  titulo: varchar("titulo", { length: 50 }),
  nombres: varchar("nombres", { length: 255 }).notNull(),
  apellidos: varchar("apellidos", { length: 255 }).notNull(),
  cargo: varchar("cargo", { length: 255 }),
  telefono: varchar("telefono", { length: 50 }),
  correo: varchar("correo", { length: 255 }),
  firmaUrl: text("firma_url"),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
});

export const organigramasEmpresa = pgTable("organigramas_empresa", {
  id: serial("id").primaryKey(),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  subidoEn: timestamp("subido_en", { withTimezone: true }).defaultNow(),
});

export const historialEmpresas = pgTable("historial_empresas", {
  id: serial("id").primaryKey(),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  adminId: integer("admin_id").references(() => usuarios.id),
  cambios: jsonb("cambios").notNull(), // { before: {...}, after: {...} } or text
  fecha: timestamp("fecha", { withTimezone: true }).defaultNow(),
});

// Bitácora de la empresa (historial_empresas.cambios.type):
//   'create' | 'update'  → solicitudes de empresa aprobadas (actions/solicitudes.ts)
//   'edicion'            → el administrador editó datos: { campos: string[] }
//   'estado'             → habilitar o deshabilitar: { habilitada, motivo, reporteId? }
//   'reporte'            → reporte registrado o archivado: { reporteId, accion: 'registrado' | 'archivado', nota? }

// Reportes en contra de una empresa (specs/VALORACIONES_EMPRESAS_ASESORES.md, entrega V2). Sirven al administrador
// para decidir si deshabilita una empresa aunque su valoración sea buena. Script: scripts/crear_reportes_empresa.ts
export const reportesEmpresa = pgTable(
  "reportes_empresa",
  {
    id: serial("id").primaryKey(),
    empresaId: integer("empresa_id")
      .notNull()
      .references(() => empresas.id, { onDelete: "cascade" }),
    fecha: date("fecha").notNull(), // fecha del hecho reportado
    origen: varchar("origen", { length: 20 }).notNull(), // quién reporta: egresado, asesor, coordinador, supervisor, otro
    propuestaId: integer("propuesta_id").references(() => propuestas.id, { onDelete: "set null" }), // proceso relacionado (opcional)
    descripcion: text("descripcion").notNull(),
    archivo: jsonb("archivo"), // { url (data URL), nombre }
    estado: varchar("estado", { length: 20 }).notNull().default("vigente"), // vigente | archivado
    registradoPor: integer("registrado_por").references(() => usuarios.id),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("reportes_empresa_origen_check", sql`${table.origen} IN ('egresado', 'asesor', 'coordinador', 'supervisor', 'otro')`),
    check("reportes_empresa_estado_check", sql`${table.estado} IN ('vigente', 'archivado')`),
    index("reportes_empresa_empresa_idx").on(table.empresaId),
  ]
);

// Valoraciones al cierre del proceso (entrega V3). Escala de 1 a 10 por aspecto (aspectos en src/lib/valoraciones.ts).
// evaluado_id es el id de la empresa (objetivo 'empresa') o del usuario (objetivo 'asesor' o 'egresado').
// Script: scripts/crear_valoraciones.ts
export const valoraciones = pgTable(
  "valoraciones",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    evaluadorId: integer("evaluador_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    evaluadorRol: varchar("evaluador_rol", { length: 20 }).notNull(), // egresado | asesor
    objetivo: varchar("objetivo", { length: 20 }).notNull(), // empresa | asesor | egresado
    evaluadoId: integer("evaluado_id").notNull(),
    puntajes: jsonb("puntajes").notNull(), // { [aspecto]: 1..10 }
    promedio: numeric("promedio", { precision: 4, scale: 2, mode: "number" }).notNull(),
    comentario: text("comentario"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("valoraciones_unica").on(table.propuestaId, table.evaluadorId, table.objetivo, table.evaluadoId),
    check("valoraciones_rol_check", sql`${table.evaluadorRol} IN ('egresado', 'asesor')`),
    check("valoraciones_objetivo_check", sql`${table.objetivo} IN ('empresa', 'asesor', 'egresado')`),
    index("valoraciones_evaluado_idx").on(table.objetivo, table.evaluadoId),
  ]
);

// Bitácora de decisiones sobre un usuario (entrega V5): habilitar o deshabilitar un asesor con su motivo.
// detalle: { activo: boolean, motivo: string, origen: 'asesores' | 'usuarios' }. Script: scripts/crear_bitacora_usuarios.ts
export const bitacoraUsuarios = pgTable(
  "bitacora_usuarios",
  {
    id: serial("id").primaryKey(),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    adminId: integer("admin_id").references(() => usuarios.id),
    tipo: varchar("tipo", { length: 30 }).notNull(), // estado
    detalle: jsonb("detalle").notNull(),
    fecha: timestamp("fecha", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bitacora_usuarios_usuario_idx").on(table.usuarioId)]
);

// ─────────────────────────── Configuración de la cohorte (specs/CONFIGURACION_COHORTE.md, C1) ───────────────────────────
// Script: scripts/crear_configuracion_cohorte.ts

// Cómo se organiza cada facultad en una cohorte: quién la administra y cómo se coordina.
export const cohorteFacultades = pgTable(
  "cohorte_facultades",
  {
    id: serial("id").primaryKey(),
    periodoId: integer("periodo_id").notNull().references(() => periodos.id, { onDelete: "cascade" }),
    facultadId: integer("facultad_id").notNull().references(() => facultades.id, { onDelete: "cascade" }),
    administracion: varchar("administracion", { length: 20 }).notNull().default("central"), // central | facultad
    adminFacultadId: integer("admin_facultad_id").references(() => usuarios.id, { onDelete: "set null" }), // rol decanato
    coordinacion: varchar("coordinacion", { length: 20 }).notNull().default("general"), // sin_coordinador | general | por_carrera
    adminCoordina: boolean("admin_coordina").notNull().default(false), // el administrador de facultad es también coordinador
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("cohorte_facultades_unica").on(table.periodoId, table.facultadId),
    check("cohorte_facultades_admin_check", sql`${table.administracion} IN ('central', 'facultad')`),
    check("cohorte_facultades_coord_check", sql`${table.coordinacion} IN ('sin_coordinador', 'general', 'por_carrera')`),
  ]
);

// Coordinadores y asesores que participan en una cohorte por facultad. carreras: ids que atiende (vacío = todas).
export const cohorteParticipantes = pgTable(
  "cohorte_participantes",
  {
    id: serial("id").primaryKey(),
    periodoId: integer("periodo_id").notNull().references(() => periodos.id, { onDelete: "cascade" }),
    facultadId: integer("facultad_id").notNull().references(() => facultades.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    funcion: varchar("funcion", { length: 20 }).notNull(), // coordinador | asesor
    carreras: jsonb("carreras").notNull().default([]),
    activo: boolean("activo").notNull().default(true),
  },
  (table) => [
    unique("cohorte_participantes_unica").on(table.periodoId, table.facultadId, table.usuarioId, table.funcion),
    check("cohorte_participantes_funcion_check", sql`${table.funcion} IN ('coordinador', 'asesor')`),
    index("cohorte_participantes_periodo_idx").on(table.periodoId),
  ]
);

// D5 (specs/COORDINADOR_ASIGNACION.md): cupo máximo de procesos de un asesor en la cohorte (sin fila = 5).
// Script: scripts/crear_cupos_asesor.ts
export const cohorteCuposAsesor = pgTable(
  "cohorte_cupos_asesor",
  {
    periodoId: integer("periodo_id").notNull().references(() => periodos.id, { onDelete: "cascade" }),
    facultadId: integer("facultad_id").notNull().references(() => facultades.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    cupo: integer("cupo").notNull(),
  },
  (table) => [primaryKey({ columns: [table.periodoId, table.facultadId, table.usuarioId] })]
);

// Bitácora de la configuración: qué cambió, quién, cuándo y, desde el inicio de la cohorte, la justificación.
export const cohorteConfigBitacora = pgTable(
  "cohorte_config_bitacora",
  {
    id: serial("id").primaryKey(),
    periodoId: integer("periodo_id").notNull().references(() => periodos.id, { onDelete: "cascade" }),
    facultadId: integer("facultad_id").references(() => facultades.id, { onDelete: "set null" }),
    adminId: integer("admin_id").references(() => usuarios.id),
    cambios: jsonb("cambios").notNull(), // string[]
    justificacion: text("justificacion"),
    fecha: timestamp("fecha", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("cohorte_config_bitacora_periodo_idx").on(table.periodoId)]
);

/**
 * F3 (specs/FECHAS_CRITICAS_COHORTE.md): casos especiales que autoriza el superadministrador (D6) sobre las fechas de la
 * cohorte. Tipos: aprobacion_tardia (aprobar después de la fecha 3), continuar_retraso_tecnico (seguir después de la
 * fecha 5) y continuar_fuera_proceso (seguir después de la fecha 6, con la referencia del aval de la universidad).
 */
export const autorizacionesCohorte = pgTable(
  "autorizaciones_cohorte",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id").notNull().references(() => propuestas.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 40 }).notNull(),
    motivo: text("motivo").notNull(),
    referenciaAval: varchar("referencia_aval", { length: 255 }),
    otorgadaPor: integer("otorgada_por").references(() => usuarios.id),
    otorgadaEn: timestamp("otorgada_en", { withTimezone: true }).notNull().defaultNow(),
    vigente: boolean("vigente").notNull().default(true),
    revocadaPor: integer("revocada_por").references(() => usuarios.id),
    revocadaEn: timestamp("revocada_en", { withTimezone: true }),
    motivoRevocacion: text("motivo_revocacion"),
  },
  (table) => [index("autorizaciones_cohorte_propuesta_idx").on(table.propuestaId)]
);

export const sucursales = pgTable("sucursales", {
  id: serial("id").primaryKey(),
  empresaId: integer("empresa_id")
    .notNull()
    .references(() => empresas.id, { onDelete: "cascade" }),
  nombre: varchar("nombre", { length: 255 }).notNull(), // Ej: "Santa Ana Bypass"
  direccion: text("direccion"),
  telefono: varchar("telefono", { length: 50 }),
  mapaUrl: text("mapa_url"),
  descripcion: text("descripcion"),
  antecedentes: text("antecedentes"),
  creadaEn: timestamp("creada_en", { withTimezone: true }).defaultNow(),
});

// ─────────────────────────── Gate de documentos del egresado ───────────────────────────

export const documentosEgresado = pgTable(
  "documentos_egresado",
  {
    id: serial("id").primaryKey(),
    egresadoId: integer("egresado_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 30 }).notNull(),
    archivoUrl: text("archivo_url").notNull(),
    subidoEn: timestamp("subido_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("documentos_egresado_unique").on(table.egresadoId, table.tipo),
    check(
      "tipo_doc_check",
      sql`${table.tipo} IN ('servicio_social', 'certificacion_notas', 'pago_tg')`
    ),
  ]
);

// ─────────────────────────── Propuestas ───────────────────────────

export const propuestas = pgTable(
  "propuestas",
  {
    id: serial("id").primaryKey(),
    egresadoId: integer("egresado_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    periodoId: integer("periodo_id")
      .notNull()
      .references(() => periodos.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 20 }).notNull(),
    numero: smallint("numero").notNull(),
    estado: varchar("estado", { length: 30 }).notNull().default("redactando"),
    empresaId: integer("empresa_id").references(() => empresas.id),
    sucursalId: integer("sucursal_id").references(() => sucursales.id),
    supervisorId: integer("supervisor_id").references(() => supervisores.id),
    justificacionProceso: text("justificacion_proceso"),
    asesorId: integer("asesor_id").references(() => usuarios.id),
    coordinadorId: integer("coordinador_id").references(() => usuarios.id),
    observaciones: text("observaciones"),
    // R7 (specs/fichas/REVISION_ASESOR.md): comentarios del asesor por paso de la propuesta y huella de lo revisado.
    comentariosRevision: jsonb("comentarios_revision"),
    // CF2/CF5 (specs/CIERRE_PROCESO.md): autorización de impresión del documento final. Sin ella, el documento final se
    // imprime y se descarga con marca de agua. Script: scripts/fichas/crear_documentos_cierre.ts
    impresionAutorizadaEn: timestamp("impresion_autorizada_en", { withTimezone: true }),
    impresionAutorizadaPor: integer("impresion_autorizada_por").references(() => usuarios.id),
    /** CF5: dictamen final de la coordinación al autorizar (en pasantía, en nombre del decanato). */
    impresionDictamen: text("impresion_dictamen"),
    titulo: text("titulo"),
    enviadaEn: timestamp("enviada_en", { withTimezone: true }),
    fechaAprobacion: timestamp("fecha_aprobacion", { withTimezone: true }),
    bloqueada: boolean("bloqueada").notNull().default(false),
    // Versión de ficha con la que se redacta (entrega P2). null = propuesta anterior: flujo de la fase 1.
    // Script: scripts/fichas/ligar_propuestas_fichas.ts
    fichaVersionId: integer("ficha_version_id").references(() => fichasVersiones.id),
  },
  (table) => [
    unique("propuestas_egresado_periodo_numero").on(
      table.egresadoId,
      table.periodoId,
      table.numero
    ),
    check(
      "tipo_propuesta_check",
      sql`${table.tipo} IN ('pasantia', 'proyecto', 'investigacion')`
    ),
    check(
      "numero_propuesta_check",
      sql`${table.numero} BETWEEN 1 AND 3`
    ),
    check(
      "estado_propuesta_check",
      sql`${table.estado} IN ('redactando', 'pend_empresa_nueva', 'pend_revision_datos', 'empresa_aprobada', 'empresa_rechazada', 'datos_aprobados', 'datos_rechazados', 'enviada', 'coordinador_asignado', 'aprobada', 'primer_contacto_completado', 'en_ejecucion', 'finalizada', 'rechazada', 'anulada')`
    ),
  ]
);

// ─────────────────────────── Rechazo por requisitos (A2) ───────────────────────────

// La administración (antes de asignar) o el coordinador (antes de que un asesor acepte) rechazan una propuesta que no
// cumple los requisitos previos. Script: scripts/crear_rechazos_propuesta.ts
export const rechazosPropuesta = pgTable("rechazos_propuesta", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  /** [{ clave, integranteId? }] (lib/rechazoPropuesta.ts) */
  motivos: jsonb("motivos").notNull().$type<{ clave: string; integranteId?: number }[]>(),
  mensaje: text("mensaje").notNull(),
  rechazadoPor: integer("rechazado_por").references(() => usuarios.id),
  /** "administracion" o "coordinador" */
  funcion: varchar("funcion", { length: 20 }).notNull(),
  estadoAnterior: varchar("estado_anterior", { length: 30 }).notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────── Propuestas eliminadas (A5) ───────────────────────────

// Registro de lo que elimina el superadministrador. Sin referencia a «propuestas» (ya no existe).
// Script: scripts/crear_propuestas_eliminadas.ts
export const propuestasEliminadas = pgTable("propuestas_eliminadas", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id").notNull(),
  numero: integer("numero").notNull(),
  titulo: text("titulo"),
  tipo: varchar("tipo", { length: 30 }).notNull(),
  estado: varchar("estado", { length: 30 }).notNull(),
  /** [{ id, nombre, carnet, lider }] */
  integrantes: jsonb("integrantes").notNull().$type<{ id: number; nombre: string; carnet: string | null; lider: boolean }[]>(),
  empresa: text("empresa"),
  justificacion: text("justificacion").notNull(),
  eliminadaPor: integer("eliminada_por").references(() => usuarios.id, { onDelete: "set null" }),
  eliminadaEn: timestamp("eliminada_en", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────── Verificación de firmas de la carta (A4) ───────────────────────────

// «Firmas verificadas»: la administración comparó a simple vista la carta con las firmas registradas en la empresa.
// Vale mientras no cambien la carta ni las personas elegidas (huella). Script: scripts/crear_verificacion_firmas.ts
export const verificacionesFirmas = pgTable("verificaciones_firmas", {
  propuestaId: integer("propuesta_id")
    .primaryKey()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  huella: text("huella").notNull(),
  verificadaPor: integer("verificada_por").references(() => usuarios.id),
  verificadaEn: timestamp("verificada_en", { withTimezone: true }).notNull().defaultNow(),
});

// D2 (specs/COORDINADOR_ASIGNACION.md): mensaje de la administración al aprobar una carta «sin supervisor empresarial».
// Lo ven el coordinador y el asesor como constancia. Script: scripts/crear_validaciones_sin_supervisor.ts
export const validacionesSinSupervisor = pgTable(
  "validaciones_sin_supervisor",
  {
    solicitudId: integer("solicitud_id")
      .primaryKey()
      .references(() => solicitudesEmpresa.id, { onDelete: "cascade" }),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    mensaje: text("mensaje").notNull(),
    validadaPor: integer("validada_por").references(() => usuarios.id),
    validadaEn: timestamp("validada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("validaciones_sin_supervisor_propuesta_idx").on(table.propuestaId)]
);

// ─────────────────────────── Revisión del documento (R6) ───────────────────────────

// El líder confirmó que revisó el documento completo antes de enviar. Vale mientras la huella de la propuesta no cambie
// (lib/revisionPropuestaServidor.ts). Tabla aparte para no tocar «propuestas». Script: scripts/crear_revision_propuesta.ts
export const revisionesPropuesta = pgTable("revisiones_propuesta", {
  propuestaId: integer("propuesta_id")
    .primaryKey()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  huella: text("huella").notNull(),
  confirmadaEn: timestamp("confirmada_en", { withTimezone: true }).notNull().defaultNow(),
  confirmadaPor: integer("confirmada_por").references(() => usuarios.id),
});

// ─────────────────────────── Carta de aceptación ───────────────────────────

export const cartasAceptacion = pgTable("cartas_aceptacion", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .unique()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  archivoUrl: text("archivo_url"),
  fechaEmision: date("fecha_emision"),
  fechaInicio: date("fecha_inicio"),
  fechaFin: date("fecha_fin"),
  supTitulo: varchar("sup_titulo", { length: 50 }),
  supNombres: varchar("sup_nombres", { length: 255 }),
  supApellidos: varchar("sup_apellidos", { length: 255 }),
  supCargo: varchar("sup_cargo", { length: 255 }),
  supTelefono: varchar("sup_telefono", { length: 50 }),
  supCorreo: varchar("sup_correo", { length: 255 }),
  emisorNombre: varchar("emisor_nombre", { length: 255 }),
  emisorCargo: varchar("emisor_cargo", { length: 255 }),
  emisorFirmaUrl: text("emisor_firma_url"),
  bloqueada: boolean("bloqueada").notNull().default(false),
  // R5: firmantes (ids de `firmantes`) y supervisor de la empresa elegidos en la carta, o «sin supervisor empresarial»
  // con su motivo (lo valida la administración). Los nuevos van como solicitud de empresa de tipo «carta».
  firmanteIds: jsonb("firmante_ids").$type<number[]>(),
  supervisorId: integer("supervisor_id"),
  sinSupervisor: boolean("sin_supervisor").notNull().default(false),
  motivoSinSupervisor: text("motivo_sin_supervisor"),
});

// ─────────────────────────── Actividades ───────────────────────────

export const actividades = pgTable(
  "actividades",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    egresadoId: integer("egresado_id").references(() => usuarios.id),
    periodo: smallint("periodo").notNull(),
    semana: smallint("semana").notNull(),
    numero: smallint("numero").notNull(),
    titulo: text("titulo"),
    descripcion: text("descripcion").notNull(),
    tituloAnterior: text("titulo_anterior"),
    descripcionAnterior: text("descripcion_anterior"),
    esNueva: boolean("es_nueva").default(false),
    esModificada: boolean("es_modificada").default(false),
    eliminada: boolean("eliminada").notNull().default(false), // baja lógica durante ejecución (Fase 3)
  },
  (table) => [
    // Único solo entre actividades vigentes: las eliminadas conservan su código histórico.
    uniqueIndex("actividades_codigo_unico")
      .on(table.propuestaId, table.periodo, table.semana, table.numero)
      .where(sql`${table.eliminada} = false`),
  ]
);

// Solicitudes de cambio al Gantt durante la ejecución (agregar/modificar/eliminar/posponer)
export const solicitudesCambioActividad = pgTable(
  "solicitudes_cambio_actividad",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    actividadId: integer("actividad_id").references(() => actividades.id, { onDelete: "cascade" }), // null cuando tipo='agregar'
    tipo: varchar("tipo", { length: 20 }).notNull(), // 'agregar', 'modificar', 'eliminar', 'posponer', 'reubicar'
    // 'reubicar': actividad de la semana destino que toma la posición original (intercambio). Null = solo reubicar.
    actividadIntercambioId: integer("actividad_intercambio_id").references(() => actividades.id, { onDelete: "set null" }),

    periodoDestino: smallint("periodo_destino"), // para 'agregar' y 'posponer'
    semanaDestino: smallint("semana_destino"),
    // CC8 (CAMBIOS_CRONOGRAMA.md): código que tenía la actividad justo antes de aplicar el cambio. Con él se reconstruye
    // el cronograma original (posponer y reubicar sin intercambio no lo conservan en otro lado).
    origen: varchar("origen", { length: 20 }),
    tituloPropuesto: text("titulo_propuesto"), // para 'agregar' y 'modificar'
    descripcionPropuesta: text("descripcion_propuesta"),

    // Nota de solicitud o aprobación del supervisor empresarial (obligatoria en todo cambio)
    documentoSupervisorUrl: text("documento_supervisor_url"),
    documentoSupervisorNombre: varchar("documento_supervisor_nombre", { length: 255 }),

    justificacion: text("justificacion").notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // 'pendiente', 'aprobada', 'rechazada'
    respuestaAsesor: text("respuesta_asesor"),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),

    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "tipo_cambio_actividad_check",
      sql`${table.tipo} IN ('agregar', 'modificar', 'eliminar', 'posponer', 'reubicar')`
    ),
    check(
      "estado_cambio_actividad_check",
      sql`${table.estado} IN ('pendiente', 'aprobada', 'rechazada')`
    ),
  ]
);

// Registro de contenido/avance de cada actividad del Gantt (habilitación progresiva)
export const registrosActividad = pgTable(
  "registros_actividad",
  {
    id: serial("id").primaryKey(),
    actividadId: integer("actividad_id")
      .notNull()
      .unique()
      .references(() => actividades.id, { onDelete: "cascade" }),

    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // 'pendiente', 'guardado', 'enviado', 'observado', 'aprobado'

    fecha: date("fecha"), // fecha de realización; se asigna automáticamente al enviar la semana
    descriptor: text("descriptor"), // 200-300 palabras
    marcoTeorico: text("marco_teorico"), // antes de la descripción
    citaApa: text("cita_apa"), // referencia/citación APA 7 (texto ya formateado)
    citaApaDatos: jsonb("cita_apa_datos"), // campos de la referencia (citaApa.ts); null en referencias de texto libre
    conclusionTecnica: text("conclusion_tecnica"), // 40-60 palabras, después de la imagen de soporte

    imagenUrl: text("imagen_url"), // PNG recortado a 5x5cm, opcional; si existe requiere pie de imagen
    leyendaImagen: varchar("leyenda_imagen", { length: 255 }),
    numeroImagen: integer("numero_imagen"), // numeración correlativa para índice/tabla de contenido
    imagenOrigen: varchar("imagen_origen", { length: 10 }), // 'propia' | 'externa' (imagen de soporte principal)
    imagenFuente: jsonb("imagen_fuente"), // datos de la fuente cuando la imagen es externa (fuenteImagen.ts)

    comentarioAsesor: text("comentario_asesor"),
    comentariosSecciones: jsonb("comentarios_secciones"), // comentarios del asesor por apartado (comentariosRevision.ts)
    versionRevisada: jsonb("version_revisada"), // contenido al momento de la última revisión, para comparar al reenviar
    declaracionAutoriaEn: timestamp("declaracion_autoria_en", { withTimezone: true }), // el egresado declaró que el contenido es de su autoría al enviar
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),

    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    check(
      "estado_registro_actividad_check",
      sql`${table.estado} IN ('pendiente', 'guardado', 'enviado', 'observado', 'aprobado')`
    ),
  ]
);

// Imágenes adicionales de una actividad: de soporte (van en el informe y cuentan para el límite semanal, junto con la
// imagen principal del registro) y anexos (figuras adicionales para los anexos del informe final).
export const imagenesActividad = pgTable(
  "imagenes_actividad",
  {
    id: serial("id").primaryKey(),
    registroId: integer("registro_id")
      .notNull()
      .references(() => registrosActividad.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 10 }).notNull(), // 'soporte' | 'anexo'
    url: text("url").notNull(),
    leyenda: varchar("leyenda", { length: 255 }).notNull(),
    origen: varchar("origen", { length: 10 }).notNull(), // 'propia' | 'externa'
    fuente: jsonb("fuente"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("imagenes_actividad_registro_idx").on(table.registroId),
    check("tipo_imagen_actividad_check", sql`${table.tipo} IN ('soporte', 'anexo')`),
    check("origen_imagen_actividad_check", sql`${table.origen} IN ('propia', 'externa')`),
  ]
);

// Borrador de la revisión semanal del asesor: comentarios aún no registrados. El egresado no lo ve.
// Borrador de la revisión del asesor con fichas (R1): lo que lleva comentado antes de registrar la revisión, por ámbito
// (por ejemplo «registros:2:5» = registros del período 2 del integrante 5). Script: scripts/fichas/crear_revision_ficha.ts
export const borradoresRevisionFicha = pgTable(
  "borradores_revision_ficha",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    ambito: varchar("ambito", { length: 120 }).notNull(),
    asesorId: integer("asesor_id")
      .notNull()
      .references(() => usuarios.id),
    datos: jsonb("datos").notNull(), // { comentarios: Record<clave, ComentariosRevision>, vistas: string[] }
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("borradores_revision_ficha_unico").on(table.propuestaId, table.ambito)]
);

export const borradoresRevision = pgTable(
  "borradores_revision",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    periodo: smallint("periodo").notNull(),
    semana: smallint("semana").notNull(),
    asesorId: integer("asesor_id")
      .notNull()
      .references(() => usuarios.id),
    datos: jsonb("datos").notNull(), // { comentarios: Record<actividadId, ComentariosSecciones>, vistas: number[] }
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("borradores_revision_semana_unica").on(table.propuestaId, table.periodo, table.semana)]
);

export const semanasJustificadas = pgTable(
  "semanas_justificadas",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    periodo: smallint("periodo").notNull(),
    semana: smallint("semana").notNull(),
    justificacion: text("justificacion").notNull(),
  },
  (table) => [
    unique("semanas_justificadas_unico").on(
      table.propuestaId,
      table.periodo,
      table.semana
    ),
  ]
);

// ─────────────────────────── Solicitudes de Asesoría ───────────────────────────

export const solicitudesAsesor = pgTable(
  "solicitudes_asesor",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    asesorId: integer("asesor_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    coordinadorId: integer("coordinador_id").references(() => usuarios.id),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // 'pendiente', 'aceptada', 'rechazada'
    justificacionRechazo: text("justificacion_rechazo"),
    respondidoEn: timestamp("respondido_en", { withTimezone: true }),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "estado_solicitud_asesor_check",
      sql`${table.estado} IN ('pendiente', 'aceptada', 'rechazada')`
    ),
  ]
);

// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): preaprobación de las propuestas institucionales (beneficiario: la
// universidad). Cada envío abre un intento. El Decano aprueba, rechaza (la propuesta vuelve al egresado) o la remite
// al Consejo Directivo; en ese caso registra después la resolución del Consejo. Mientras no esté aprobada, la
// administración no asigna la propuesta. Script: scripts/crear_preaprobaciones_institucionales.ts
export const preaprobacionesInstitucionales = pgTable(
  "preaprobaciones_institucionales",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id").notNull().references(() => propuestas.id, { onDelete: "cascade" }),
    intento: integer("intento").notNull(),
    estado: varchar("estado", { length: 12 }).notNull().default("pendiente"), // pendiente | consejo | aprobada | rechazada
    solicitadaEn: timestamp("solicitada_en", { withTimezone: true }).notNull().defaultNow(),
    remitidaConsejoEn: timestamp("remitida_consejo_en", { withTimezone: true }),
    notaConsejo: text("nota_consejo"),
    /** Quién resolvió al final: el Decano o el Consejo Directivo (lo registra el Decano). */
    resolvio: varchar("resolvio", { length: 10 }),
    resueltaPor: integer("resuelta_por").references(() => usuarios.id, { onDelete: "set null" }),
    resueltaEn: timestamp("resuelta_en", { withTimezone: true }),
    justificacion: text("justificacion"),
  },
  (table) => [
    unique("preaprobaciones_institucionales_intento_unique").on(table.propuestaId, table.intento),
    check("preaprobaciones_institucionales_estado_check", sql`${table.estado} IN ('pendiente', 'consejo', 'aprobada', 'rechazada')`),
  ]
);

// ─────────────────────────── Solicitudes de Baja de Proyecto ───────────────────────────

export const solicitudesBaja = pgTable(
  "solicitudes_baja",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    asesorId: integer("asesor_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    coordinadorId: integer("coordinador_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    motivo: text("motivo").notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // 'pendiente', 'aprobada', 'rechazada'
    respuestaCoordinador: text("respuesta_coordinador"),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
    respondidoEn: timestamp("respondido_en", { withTimezone: true }),
  },
  (table) => [
    check(
      "estado_solicitud_baja_check",
      sql`${table.estado} IN ('pendiente', 'aprobada', 'rechazada')`
    ),
  ]
);

// G5 (specs/SEGUIMIENTO_COORDINADOR.md): recordatorios enviados desde el seguimiento del coordinador al egresado o al asesor.
// Script: scripts/crear_recordatorios_seguimiento.ts
export const recordatoriosSeguimiento = pgTable(
  "recordatorios_seguimiento",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    destinatario: varchar("destinatario", { length: 10 }).notNull(), // egresado | asesor
    enviadoPor: integer("enviado_por").references(() => usuarios.id, { onDelete: "set null" }),
    rolRemitente: varchar("rol_remitente", { length: 20 }).notNull(),
    motivo: varchar("motivo", { length: 200 }),
    mensaje: text("mensaje").notNull(),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("recordatorios_seguimiento_propuesta_idx").on(table.propuestaId, table.creadoEn)]
);

// D8 (specs/COORDINADOR_ASIGNACION.md): quién resolvió cada baja (coordinador o administración).
// Script: scripts/crear_cambio_asesor.ts
export const bajasResueltas = pgTable("bajas_resueltas", {
  solicitudBajaId: integer("solicitud_baja_id")
    .primaryKey()
    .references(() => solicitudesBaja.id, { onDelete: "cascade" }),
  resueltoPor: integer("resuelto_por").references(() => usuarios.id, { onDelete: "set null" }),
});

// D8: cambio de asesor. Lo pide el egresado líder o el asesor actual; lo atiende el coordinador o la administración.
// pendiente → rechazada | esperando_asesor (se envió la solicitud al nuevo asesor) → completada (aceptó) |
// por_reasignar (la rechazó: hay que elegir otro). Script: scripts/crear_cambio_asesor.ts
export const solicitudesCambioAsesor = pgTable(
  "solicitudes_cambio_asesor",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id").notNull().references(() => propuestas.id, { onDelete: "cascade" }),
    solicitanteId: integer("solicitante_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    rolSolicitante: varchar("rol_solicitante", { length: 10 }).notNull(),
    asesorActualId: integer("asesor_actual_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    motivo: text("motivo").notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"),
    nuevoAsesorId: integer("nuevo_asesor_id").references(() => usuarios.id, { onDelete: "set null" }),
    solicitudAsesorId: integer("solicitud_asesor_id").references(() => solicitudesAsesor.id, { onDelete: "set null" }),
    respuesta: text("respuesta"),
    resueltoPor: integer("resuelto_por").references(() => usuarios.id, { onDelete: "set null" }),
    resueltoEn: timestamp("resuelto_en", { withTimezone: true }),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("solicitudes_cambio_asesor_rol_check", sql`${table.rolSolicitante} IN ('egresado', 'asesor')`),
    check("solicitudes_cambio_asesor_estado_check", sql`${table.estado} IN ('pendiente', 'esperando_asesor', 'por_reasignar', 'completada', 'rechazada')`),
    index("solicitudes_cambio_asesor_propuesta_idx").on(table.propuestaId),
  ]
);

// ─────────────────────────── Solicitudes de empresa ───────────────────────────

export const solicitudesEmpresa = pgTable(
  "solicitudes_empresa",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    empresaId: integer("empresa_id").references(() => empresas.id),
    tipo: varchar("tipo", { length: 20 }).notNull(),
    datos: jsonb("datos"), // empresa + supervisor propuestos por el egresado
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"),
    justificacionRechazo: text("justificacion_rechazo"),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
    creadaEn: timestamp("creada_en", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    check(
      "tipo_solicitud_check",
      sql`${table.tipo} IN ('nueva', 'actualizacion', 'modificacion', 'datos_alumno', 'carta')`
    ),
    check(
      "estado_solicitud_check",
      sql`${table.estado} IN ('pendiente', 'aprobada', 'rechazada')`
    ),
  ]
);

// ─────────────────────────── Trazabilidad ───────────────────────────

export const historialEstados = pgTable("historial_estados", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  de: varchar("de", { length: 30 }).notNull(),
  a: varchar("a", { length: 30 }).notNull(),
  usuarioId: integer("usuario_id").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const notificaciones = pgTable("notificaciones", {
  id: serial("id").primaryKey(),
  usuarioId: integer("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  tipo: varchar("tipo", { length: 50 }).notNull(),
  mensaje: text("mensaje").notNull(),
  leida: boolean("leida").notNull().default(false),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────── Temas históricos ───────────────────────────

export const temasHistoricos = pgTable("temas_historicos", {
  id: serial("id").primaryKey(),
  titulo: varchar("titulo", { length: 500 }).notNull(),
  asesorNombre: varchar("asesor_nombre", { length: 255 }),
  tipo: varchar("tipo", { length: 20 }),
  estado: varchar("estado", { length: 30 }),
  carreraId: integer("carrera_id").references(() => carreras.id),
  facultadId: integer("facultad_id").references(() => facultades.id),
  carnets: text("carnets").array(), // TEXT[] in PostgreSQL
  fechaInicio: date("fecha_inicio"),
  fechaFin: date("fecha_fin"),
});

// ─────────────────────────── Proyecto Específico ───────────────────────────

export const integrantesProyecto = pgTable(
  "integrantes_proyecto",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    egresadoId: integer("egresado_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    invitadoPorId: integer("invitado_por_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // 'pendiente', 'aceptado', 'rechazado'
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("unique_propuesta_egresado_integrante").on(
      table.propuestaId,
      table.egresadoId
    ),
    check(
      "estado_integrante_check",
      sql`${table.estado} IN ('pendiente', 'aceptado', 'rechazado', 'retirado', 'concluido')`
    ),
  ]
);

export const ratificacionesPropuesta = pgTable(
  "ratificaciones_propuesta",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    huellaFirmada: text("huella_firmada").notNull(),
    momento: timestamp("momento", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("unique_ratificacion_propuesta_usuario").on(
      table.propuestaId,
      table.usuarioId
    ),
  ]
);

export const detallesProyecto = pgTable("detalles_proyecto", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .unique()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  // Step 2: Actores intervinientes
  actorPatrocinador: text("actor_patrocinador"),
  actorBeneficiario: text("actor_beneficiario"),
  actorEjecutor: text("actor_ejecutor"),
  actorFinancista: text("actor_financista"),
  // Step 4: Descripción del problema
  descripcionProblema: text("descripcion_problema"),
  // Step 5: Justificación del proyecto
  justificacion: text("justificacion"),
  // Step 6: Alcance del proyecto
  alcance: text("alcance"),
  // Step 7: Objetivos del proyecto
  objetivoGeneral: text("objetivo_general"),
  objetivosEspecificos: jsonb("objetivos_especificos"), // Array of { titulo: string, descripcion: string }
  // R3 (specs/REDACTAR_PROPUESTA_AJUSTES.md): partes de cada elemento ({ [clave]: texto }); las columnas de texto de
  // arriba guardan el texto armado con subtítulos. Script: scripts/crear_partes_propuesta.ts
  problemaPartes: jsonb("problema_partes"),
  justificacionPartes: jsonb("justificacion_partes"),
  alcancePartes: jsonb("alcance_partes"),
  objetivoGeneralAnterior: text("objetivo_general_anterior"),
  objetivosEspecificosAnteriores: jsonb("objetivos_especificos_anteriores"),
});

// ─────────────────────────── Documentos de Aprobación de Propuesta ───────────────────────────

export const documentosPropuesta = pgTable(
  "documentos_propuesta",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 50 }).notNull(), // 'propuesta_aceptada', 'plan_trabajo_firmado', 'dictamen_plan_trabajo', 'dictamen_propuesta'
    archivoUrl: text("archivo_url").notNull(),
    nombreArchivo: varchar("nombre_archivo", { length: 255 }),
    subidoEn: timestamp("subido_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("documentos_propuesta_unique").on(table.propuestaId, table.tipo),
  ]
);

// Propuesta original (specs/ROL_AUDITOR.md, AU4): copia congelada de la propuesta en su primer envío, para el
// expediente del auditor. La columna datos es DatosPropuestaWord (src/lib/expedienteWord.ts). Script: scripts/crear_propuestas_originales.ts
export const propuestasOriginales = pgTable("propuestas_originales", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .unique()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  datos: jsonb("datos").notNull(),
  enviadaEn: timestamp("enviada_en", { withTimezone: true }).notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

// ─────────────────────────── Informes de Seguimiento — Hito 1: Primer Contacto ───────────────────────────

export const informesPrimerContacto = pgTable(
  "informes_primer_contacto",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .unique()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    asesorId: integer("asesor_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    supervisorId: integer("supervisor_id")
      .notNull()
      .references(() => supervisores.id, { onDelete: "cascade" }),

    // Estado del informe
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"), // 'borrador', 'enviado', 'anulado'

    // Metadatos de cumplimiento congelados
    fechaLimite: timestamp("fecha_limite", { withTimezone: true }).notNull(),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    cumplimiento: varchar("cumplimiento", { length: 25 }), // 'a_tiempo', 'fuera_de_tiempo'
    desviacionDias: integer("desviacion_dias"),

    // Pantalla 1: Verificación de Interlocutor
    contactoPrevio: boolean("contacto_previo"),
    medioContacto: varchar("medio_contacto", { length: 50 }), // Para rama SÍ: 'llamada', 'correo', 'videollamada', 'whatsapp', 'visita'
    fechaCita: date("fecha_cita"), // Para rama NO
    modalidadCita: varchar("modalidad_cita", { length: 50 }), // Para rama NO: 'visita_fisica', 'videollamada'
    evidenciaUrls: jsonb("evidencia_urls"), // Array de URLs de archivos subidos

    // Pantalla 2: Guion y Acuerdos
    objetivosEntrevista: jsonb("objetivos_entrevista"), // Array de strings
    mecanismosComunicacion: jsonb("mecanismos_comunicacion"), // Array de strings
    aceptaInformesMensuales: boolean("acepta_informes_mensuales"),
    // PC2 (specs/PRIMER_CONTACTO_AJUSTES.md): decisión de cada tema del guion. Script: scripts/crear_acuerdos_primer_contacto.ts
    acuerdos: jsonb("acuerdos"),

    // Campo Crítico: Validación de Actividades
    resultadoValidacion: varchar("resultado_validacion", { length: 30 }), // 'aprobada', 'con_modificaciones', 'rechazada'
    justificacionResultado: text("justificacion_resultado"),

    // Anulación administrativa
    anuladoPor: integer("anulado_por").references(() => usuarios.id),
    anuladoEn: timestamp("anulado_en", { withTimezone: true }),
    motivoAnulacion: text("motivo_anulacion"),

    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    check(
      "estado_informe_check",
      sql`${table.estado} IN ('borrador', 'enviado', 'anulado')`
    ),
    check(
      "resultado_validacion_check",
      sql`${table.resultadoValidacion} IS NULL OR ${table.resultadoValidacion} IN ('aprobada', 'con_modificaciones', 'rechazada')`
    ),
  ]
);

// ─────────────────────────── Evidencias de Informe Primer Contacto ───────────────────────────

export const evidenciasInformePrimerContacto = pgTable(
  "evidencias_informe_primer_contacto",
  {
    id: serial("id").primaryKey(),
    informeId: integer("informe_id")
      .notNull()
      .references(() => informesPrimerContacto.id, { onDelete: "cascade" }),
    nombreArchivo: varchar("nombre_archivo", { length: 255 }),
    archivoUrl: text("archivo_url").notNull(),
    subidoEn: timestamp("subido_en", { withTimezone: true }).notNull().defaultNow(),
  }
);

// ─────────────────────────── Informes Mensuales de Seguimiento (Pasantía) ───────────────────────────
// numero 1-4 coincide con periodos.max_primer_informe..max_cuarto_informe y con actividades.periodo (mes del cronograma)

export const informesMensuales = pgTable(
  "informes_mensuales",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    numero: smallint("numero").notNull(),

    // Encabezado del informe (periodo reportado)
    periodoDesde: date("periodo_desde"),
    periodoHasta: date("periodo_hasta"),
    fechaPresentacion: date("fecha_presentacion"),

    estado: varchar("estado", { length: 20 }).notNull().default("redactando"), // 'redactando', 'enviado', 'observado', 'aprobado'

    // Cumplimiento contra la fecha límite del periodo académico
    fechaLimite: date("fecha_limite").notNull(),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    cumplimiento: varchar("cumplimiento", { length: 20 }), // 'a_tiempo', 'fuera_de_tiempo'
    desviacionDias: integer("desviacion_dias"),

    // Retroalimentación del asesor
    comentarioAsesor: text("comentario_asesor"),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),

    // Cierre del periodo (Fase 4 — registro progresivo de actividades)
    alertaCierreEnviada: boolean("alerta_cierre_enviada").notNull().default(false),
    cerrado: boolean("cerrado").notNull().default(false),
    cerradoEn: timestamp("cerrado_en", { withTimezone: true }),

    // Comentarios del asesor para el decanato (categorías del documento institucional + comentario general)
    comentariosDecanato: jsonb("comentarios_decanato"),
    comentariosDecanatoEn: timestamp("comentarios_decanato_en", { withTimezone: true }),

    // Elementos propios del informe final (informe 5): agradecimientos del egresado y carta de finalización satisfactoria
    agradecimientos: text("agradecimientos"), // opcional; una página, máximo 4 párrafos
    glosario: jsonb("glosario"), // términos opcionales del anexo «Glosario de términos» ({ termino, definicion }[])
    introduccion: jsonb("introduccion"), // cuatro párrafos (string[]) redactados por el egresado según los criterios de la métrica
    // Pasantía con ficha (entrega W3): texto de los capítulos que agrega la ficha al documento final ({ [clave]: texto }).
    // Script: scripts/fichas/crear_apartados_extra_informe.ts
    apartadosExtra: jsonb("apartados_extra"),
    cartaFinalizacion: jsonb("carta_finalizacion"), // { url, nombre, subidaEn }: imagen de la carta emitida por la empresa
    // Revisión del asesor R4: casillas del informe final que marcó el asesor (ids de la ficha). Script: crear_revision_ficha
    casillasAsesor: jsonb("casillas_asesor"),
    cartaFinalizacionVerificadaEn: timestamp("carta_finalizacion_verificada_en", { withTimezone: true }),
    cartaFinalizacionVerificadaPor: integer("carta_finalizacion_verificada_por").references(() => usuarios.id),
    // CF1 (specs/CIERRE_PROCESO.md): cronograma final firmado (lib/documentosCierre.ts). Script: crear_documentos_cierre
    documentosCierre: jsonb("documentos_cierre"),

    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    unique("informes_mensuales_unique").on(table.propuestaId, table.numero),
    check("numero_informe_mensual_check", sql`${table.numero} BETWEEN 1 AND 5`),
    check(
      "estado_informe_mensual_check",
      sql`${table.estado} IN ('redactando', 'enviado', 'observado', 'aprobado')`
    ),
  ]
);

export const bitacorasSemanales = pgTable(
  "bitacoras_semanales",
  {
    id: serial("id").primaryKey(),
    informeId: integer("informe_id")
      .notNull()
      .references(() => informesMensuales.id, { onDelete: "cascade" }),
    semana: smallint("semana").notNull(), // coincide con actividades.semana dentro del mismo periodo
    descripcion: text("descripcion"), // desarrollo de actividades (bitácora redactada)
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    unique("bitacoras_semanales_unique").on(table.informeId, table.semana),
  ]
);

export const evidenciasInformeMensual = pgTable(
  "evidencias_informe_mensual",
  {
    id: serial("id").primaryKey(),
    informeId: integer("informe_id")
      .notNull()
      .references(() => informesMensuales.id, { onDelete: "cascade" }),
    semana: smallint("semana").notNull(),
    nombreArchivo: varchar("nombre_archivo", { length: 255 }),
    archivoUrl: text("archivo_url").notNull(),
    leyenda: varchar("leyenda", { length: 255 }),
    subidoEn: timestamp("subido_en", { withTimezone: true }).notNull().defaultNow(),
  }
);

// Notas de seguimiento semanal del asesor (opcionales; apoyan los comentarios del informe al cierre del período)
export const notasSeguimientoAsesor = pgTable(
  "notas_seguimiento_asesor",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    periodo: smallint("periodo").notNull(),
    semana: smallint("semana").notNull(),
    nota: text("nota").notNull(), // resumen en texto de la nota
    respuestas: jsonb("respuestas"), // respuestas por pregunta de los comentarios del asesor (comentariosAsesor.ts)
    asesorId: integer("asesor_id").references(() => usuarios.id),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("notas_seguimiento_asesor_unique").on(table.propuestaId, table.periodo, table.semana)]
);

// Informe de visita del asesor a la empresa (formulario institucional + fotografías); se exige para aprobar el informe 3
export const informesVisita = pgTable(
  "informes_visita",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .unique()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    asesorId: integer("asesor_id").references(() => usuarios.id),
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"), // 'borrador', 'completado'
    respuestas: jsonb("respuestas").notNull().default({}),
    fotos: jsonb("fotos").notNull().default([]), // [{ url, leyenda }]
    autorizacion: jsonb("autorizacion"), // { url, nombre }: correo de autorización del decanato para la visita virtual
    completadoEn: timestamp("completado_en", { withTimezone: true }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("estado_informe_visita_check", sql`${table.estado} IN ('borrador', 'completado')`)]
);

// Bitácora del proceso de seguimiento: registro inmutable de lo que hace cada parte (egresado, asesor, sistema).
// Es visible para el egresado, su asesor y la coordinación; garantiza la transparencia del proceso.
export const bitacoraEventos = pgTable(
  "bitacora_eventos",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    actorId: integer("actor_id").references(() => usuarios.id), // null = sistema
    actorRol: varchar("actor_rol", { length: 20 }).notNull(), // 'egresado', 'asesor', 'coordinador', 'admin', 'sistema'
    tipo: varchar("tipo", { length: 50 }).notNull(),
    descripcion: text("descripcion").notNull(),
    detalle: text("detalle"), // texto completo de observaciones, justificaciones o comentarios
    referencia: varchar("referencia", { length: 60 }), // p. ej. 'actividad:265', 'informe:3'; agrupa eventos repetidos
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("bitacora_eventos_propuesta_idx").on(table.propuestaId, table.creadoEn)]
);

// ─────────────────────────── Notificaciones por correo (preferencias) ───────────────────────────
// Configuración independiente de las notificaciones internas: estas siempre se muestran en el sistema.

// Qué notificaciones pueden enviarse por correo a cada rol y si el usuario puede desactivarlas (definido por el administrador)
export const configNotificacionesCorreo = pgTable(
  "config_notificaciones_correo",
  {
    id: serial("id").primaryKey(),
    rol: varchar("rol", { length: 20 }).notNull(), // 'egresado', 'asesor', 'admin'
    clave: varchar("clave", { length: 50 }).notNull(),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    descripcion: text("descripcion"),
    correoHabilitado: boolean("correo_habilitado").notNull().default(true),
    obligatoria: boolean("obligatoria").notNull().default(false), // true = el usuario no puede desactivarla
    orden: smallint("orden").notNull().default(0),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("config_notificaciones_correo_unique").on(table.rol, table.clave)]
);

// Elección de cada usuario sobre las notificaciones configurables (sin registro = recibir por correo)
export const preferenciasNotificacionCorreo = pgTable(
  "preferencias_notificacion_correo",
  {
    id: serial("id").primaryKey(),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    configId: integer("config_id")
      .notNull()
      .references(() => configNotificacionesCorreo.id, { onDelete: "cascade" }),
    recibirCorreo: boolean("recibir_correo").notNull(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("preferencias_notificacion_correo_unique").on(table.usuarioId, table.configId)]
);

// ─────────────────────────── Fichas dinámicas (fase 2) ───────────────────────────
// Una ficha es la configuración de un tipo de trabajo de graduación. Su contenido vive en versiones: solo una
// versión en borrador por ficha; las habilitadas no se editan (se crea una versión nueva a partir de ellas).
// El formato de `definicion` está en src/lib/fichas/tipos.ts.

export const fichas = pgTable(
  "fichas",
  {
    id: serial("id").primaryKey(),
    // Identificador automático: MOD-FAC-NNN[-CAR] (src/lib/fichas/codigo.ts)
    codigo: varchar("codigo", { length: 40 }).unique("fichas_codigo_unique"),
    nombre: varchar("nombre", { length: 150 }).notNull(),
    modalidad: varchar("modalidad", { length: 20 }).notNull(),
    // Alcance: null = todas las facultades / todas las carreras de la facultad
    facultadId: integer("facultad_id").references(() => facultades.id),
    carreraId: integer("carrera_id").references(() => carreras.id),
    // true = describe el comportamiento de la fase 1 (sembrada por scripts/fichas/sembrar_fichas_base.ts)
    esBase: boolean("es_base").notNull().default(false),
    creadaPor: integer("creada_por").references(() => usuarios.id),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadaEn: timestamp("actualizada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("fichas_modalidad_check", sql`${table.modalidad} IN ('pasantia', 'proyecto', 'investigacion')`)]
);

export const fichasVersiones = pgTable(
  "fichas_versiones",
  {
    id: serial("id").primaryKey(),
    fichaId: integer("ficha_id")
      .notNull()
      .references(() => fichas.id, { onDelete: "cascade" }),
    numero: smallint("numero").notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"),
    definicion: jsonb("definicion").notNull(),
    basadaEnId: integer("basada_en_id"), // versión de la que se copió (puede ser de otra ficha)
    notas: text("notas"),
    creadaPor: integer("creada_por").references(() => usuarios.id),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadaEn: timestamp("actualizada_en", { withTimezone: true }).notNull().defaultNow(),
    habilitadaEn: timestamp("habilitada_en", { withTimezone: true }),
    retiradaEn: timestamp("retirada_en", { withTimezone: true }),
  },
  (table) => [
    unique("fichas_versiones_numero_unique").on(table.fichaId, table.numero),
    uniqueIndex("fichas_versiones_un_borrador").on(table.fichaId).where(sql`${table.estado} = 'borrador'`),
    check("fichas_versiones_estado_check", sql`${table.estado} IN ('borrador', 'habilitada', 'retirada')`),
  ]
);

// Figuras de los apartados académicos (informe final, entrega F2): imágenes con leyenda en el análisis, los resultados
// o la comprobación de hipótesis. El contenido del capítulo guarda solo el id, así cada versión no repite la imagen.
// Script: scripts/fichas/crear_figuras_documento.ts
export const figurasDocumento = pgTable("figuras_documento", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id")
    .notNull()
    .references(() => propuestas.id, { onDelete: "cascade" }),
  url: text("url").notNull(), // data URL (PNG o JPG)
  nombre: varchar("nombre", { length: 255 }),
  subidoPor: integer("subido_por").references(() => usuarios.id),
  subidoEn: timestamp("subido_en", { withTimezone: true }).notNull().defaultNow(),
});

// Cohortes que usan cada versión de ficha (H1, la "entrega 3"): se marcan al habilitar la versión. Una cohorte queda en
// una sola versión de cada ficha; las propuestas ya creadas conservan la suya (propuestas.ficha_version_id).
// Script: scripts/fichas/crear_cohortes_fichas.ts
export const fichasVersionesCohortes = pgTable(
  "fichas_versiones_cohortes",
  {
    id: serial("id").primaryKey(),
    versionId: integer("version_id")
      .notNull()
      .references(() => fichasVersiones.id, { onDelete: "cascade" }),
    periodoId: integer("periodo_id")
      .notNull()
      .references(() => periodos.id, { onDelete: "cascade" }),
    asignadaEn: timestamp("asignada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("fichas_versiones_cohortes_unique").on(table.versionId, table.periodoId)]
);

// Elementos propios del catálogo (catálogo editable, entrega C1): formularios armados con campos de tipos conocidos
// (src/lib/fichas/elementosPropios.ts). Los crea el administrador; al agregarlos a una ficha se copia la definición.
// Script: scripts/fichas/crear_elementos_catalogo.ts
export const elementosCatalogo = pgTable(
  "elementos_catalogo",
  {
    id: serial("id").primaryKey(),
    nombre: varchar("nombre", { length: 150 }).notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"),
    definicion: jsonb("definicion").notNull(),
    creadoPor: integer("creado_por").references(() => usuarios.id),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
    publicadoEn: timestamp("publicado_en", { withTimezone: true }),
  },
  (table) => [check("elementos_catalogo_estado_check", sql`${table.estado} IN ('borrador', 'publicado')`)]
);

// Respuestas de los espacios de la ficha que no existían en la fase 1 (por ejemplo, un bloque de texto nuevo).
// espacio_id es el id estable del espacio dentro de la ficha. Script: scripts/fichas/ligar_propuestas_fichas.ts
export const respuestasEspacios = pgTable(
  "respuestas_espacios",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    espacioId: varchar("espacio_id", { length: 80 }).notNull(),
    contenido: text("contenido"),
    actualizadoPor: integer("actualizado_por").references(() => usuarios.id),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("respuestas_espacios_unique").on(table.propuestaId, table.espacioId)]
);

// Plan de trabajo del equipo (entrega P3, proyecto). El árbol va en JSON con ids estables por nodo
// (ver src/lib/fichas/planTrabajo.ts). Script: scripts/fichas/crear_planes_trabajo.ts
export const planesTrabajo = pgTable(
  "planes_trabajo",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .unique()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    fichaVersionId: integer("ficha_version_id").references(() => fichasVersiones.id),
    arbol: jsonb("arbol").notNull(),
    columnas: smallint("columnas").notNull(),
    version: integer("version").notNull().default(1),
    estado: varchar("estado", { length: 20 }).notNull().default("redactando"), // redactando | enviado | observado | aprobado
    comentarioAsesor: text("comentario_asesor"),
    // R6: comentarios del asesor por nodo y por capítulo del protocolo, con la huella de lo revisado.
    comentariosRevision: jsonb("comentarios_revision"),
    // CC1 (specs/CAMBIOS_CRONOGRAMA.md): copia del árbol tal como lo aprobó el asesor. «arbol» pasa a ser el cronograma
    // vigente (con los cambios aprobados en la ejecución); el protocolo y el «cronograma original» leen esta copia.
    // Script: scripts/fichas/crear_arbol_original.ts
    arbolOriginal: jsonb("arbol_original"),
    originalEn: timestamp("original_en", { withTimezone: true }),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
    actualizadoPor: integer("actualizado_por").references(() => usuarios.id),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("planes_trabajo_estado_check", sql`${table.estado} IN ('redactando', 'enviado', 'observado', 'aprobado')`)]
);

// Cambios al cronograma de proyecto e investigación (CC3, specs/CAMBIOS_CRONOGRAMA.md): el equipo los solicita durante la
// ejecución y el asesor los aprueba (CC4). nodo_id: el nodo que cambia o, al agregar, el nodo bajo el que se agrega.
// detalle: lo pedido y una foto del nodo al solicitar (ver DetalleCambioPlan en lib/fichas/cambiosPlan.ts).
// Script: scripts/fichas/crear_solicitudes_cambio_plan.ts
export const solicitudesCambioPlan = pgTable(
  "solicitudes_cambio_plan",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    nodoId: varchar("nodo_id", { length: 64 }).notNull(),
    tipo: varchar("tipo", { length: 20 }).notNull(), // reprogramar | agregar | quitar | modificar
    detalle: jsonb("detalle").notNull(),
    justificacion: text("justificacion").notNull(),
    // Documento de respaldo obligatorio (respuesta 11): PDF, PNG o JPG de 5 MB como máximo, en data: URL.
    documentoUrl: text("documento_url").notNull(),
    documentoNombre: varchar("documento_nombre", { length: 255 }).notNull(),
    // CC5: registro o entrega por objetivo de la ejecución en cuya bitácora nació el cambio.
    registroId: integer("registro_id").references(() => registrosPlan.id, { onDelete: "set null" }),
    entregaId: integer("entrega_id"),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // pendiente | aprobada | rechazada
    solicitadoPor: integer("solicitado_por")
      .notNull()
      .references(() => usuarios.id),
    respuestaAsesor: text("respuesta_asesor"),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("solicitudes_cambio_plan_propuesta_idx").on(table.propuestaId),
    check("solicitudes_cambio_plan_tipo_check", sql`${table.tipo} IN ('reprogramar', 'agregar', 'quitar', 'modificar')`),
    check("solicitudes_cambio_plan_estado_check", sql`${table.estado} IN ('pendiente', 'aprobada', 'rechazada')`),
  ]
);

// Registros de la ejecución del proyecto (entrega P4): uno por actividad del plan (nodo_id de planes_trabajo.arbol)
// y período. Lo redacta el integrante responsable; lo revisa el asesor. Script: scripts/fichas/crear_registros_plan.ts
export const registrosPlan = pgTable(
  "registros_plan",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    nodoId: varchar("nodo_id", { length: 64 }).notNull(),
    periodo: smallint("periodo").notNull(),
    egresadoId: integer("egresado_id")
      .notNull()
      .references(() => usuarios.id),
    avance: smallint("avance"),
    acciones: text("acciones"),
    resultado: text("resultado"),
    marcoTeorico: text("marco_teorico"),
    // Fechas reales en que se ejecutó la actividad (notas del 13-nov-2026). Script: scripts/fichas/crear_registros_plan.ts
    fechaInicio: date("fecha_inicio"),
    fechaFin: date("fecha_fin"),
    // Bitácora (notas del 13-nov-2026): cambio o acontecimiento opcional. Script: scripts/fichas/crear_entregas_objetivo.ts
    modificacionTipo: varchar("modificacion_tipo", { length: 20 }),
    modificacion: text("modificacion"),
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"), // borrador | enviado | observado | aprobado
    comentarioAsesor: text("comentario_asesor"),
    // Revisión del asesor (R1): comentarios por apartado, sobre frases y casillas de la rúbrica (lib/revision/comentarios.ts).
    // Script: scripts/fichas/crear_revision_ficha.ts
    comentariosRevision: jsonb("comentarios_revision"),
    // Rúbrica (R4f, punto 12): declaración de autoría al enviar el registro, como en pasantía.
    declaracionAutoriaEn: timestamp("declaracion_autoria_en", { withTimezone: true }),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("registros_plan_unique").on(table.propuestaId, table.nodoId, table.periodo),
    check("registros_plan_estado_check", sql`${table.estado} IN ('borrador', 'enviado', 'observado', 'aprobado')`),
  ]
);

// Informes del período del proyecto (entrega P5). egresado_id = integrante (individual) o NULL (general del equipo).
// El contenido se arma con el plan y los registros; aquí va el estado. Script: scripts/fichas/crear_informes_plan.ts
export const informesPlan = pgTable(
  "informes_plan",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    periodo: smallint("periodo").notNull(),
    egresadoId: integer("egresado_id").references(() => usuarios.id),
    estado: varchar("estado", { length: 20 }).notNull().default("enviado"), // enviado | observado | aprobado
    comentarioAsesor: text("comentario_asesor"),
    // R4f: casillas del informe que marca el asesor y sus preguntas para el decanato. Script: crear_revision_ficha
    casillasAsesor: jsonb("casillas_asesor"),
    comentariosDecanato: jsonb("comentarios_decanato"),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }).notNull().defaultNow(),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
  },
  (table) => [check("informes_plan_estado_check", sql`${table.estado} IN ('enviado', 'observado', 'aprobado')`)]
);

// Evidencias de un registro de la ejecución del proyecto (reunión 6-nov-2026): imágenes, documentos PDF o enlaces
// (por ejemplo, a un video) que respaldan el resultado de la actividad. Script: scripts/fichas/crear_evidencias_plan.ts
export const evidenciasPlan = pgTable(
  "evidencias_plan",
  {
    id: serial("id").primaryKey(),
    registroId: integer("registro_id")
      .notNull()
      .references(() => registrosPlan.id, { onDelete: "cascade" }),
    tipo: varchar("tipo", { length: 10 }).notNull(), // 'imagen' | 'documento' | 'enlace'
    url: text("url").notNull(), // data: URL (imagen o documento) o https:// (enlace)
    nombre: varchar("nombre", { length: 255 }), // nombre original del documento
    leyenda: varchar("leyenda", { length: 255 }).notNull(),
    origen: varchar("origen", { length: 10 }), // solo imágenes: 'propia' | 'externa'
    fuente: jsonb("fuente"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("evidencias_plan_registro_idx").on(table.registroId),
    check("evidencias_plan_tipo_check", sql`${table.tipo} IN ('imagen', 'documento', 'enlace')`),
  ]
);

// Registro de fuentes del trabajo (ajustes al protocolo, 19-nov-2026): cada fuente con sus campos APA 7 (los mismos de
// pasantía, lib/citaApa.ts). Los párrafos citados del protocolo apuntan a ellas y las referencias se arman solas.
// Script: scripts/fichas/crear_fuentes_trabajo.ts
export const fuentesTrabajo = pgTable(
  "fuentes_trabajo",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    datos: jsonb("datos").notNull(),
    creadoPor: integer("creado_por").references(() => usuarios.id),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("fuentes_trabajo_propuesta_idx").on(table.propuestaId)]
);

// Productos por objetivo específico (notas del 13-nov-2026): al terminar las actividades de un objetivo, el egresado
// entrega los productos prometidos en el plan con la conclusión del objetivo; el asesor revisa todo junto.
// Una fila por propuesta y objetivo (nodo de nivel 2). Script: scripts/fichas/crear_entregas_objetivo.ts
export const entregasObjetivo = pgTable(
  "entregas_objetivo",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    nodoId: varchar("nodo_id", { length: 64 }).notNull(),
    egresadoId: integer("egresado_id")
      .notNull()
      .references(() => usuarios.id),
    conclusion: text("conclusion"),
    modificacionTipo: varchar("modificacion_tipo", { length: 20 }),
    modificacion: text("modificacion"),
    estado: varchar("estado", { length: 20 }).notNull().default("borrador"), // borrador | enviado | observado | aprobado
    /** Período de la ejecución en que se envió por última vez (aparece en su informe). */
    periodo: smallint("periodo"),
    comentarioAsesor: text("comentario_asesor"),
    /** Revisión del asesor R3: comentarios por producto, sobre frases y casillas, con la versión revisada. */
    comentariosRevision: jsonb("comentarios_revision"),
    enviadoEn: timestamp("enviado_en", { withTimezone: true }),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    revisadoEn: timestamp("revisado_en", { withTimezone: true }),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("entregas_objetivo_unique").on(table.propuestaId, table.nodoId),
    check("entregas_objetivo_estado_check", sql`${table.estado} IN ('borrador', 'enviado', 'observado', 'aprobado')`),
  ]
);

// Archivos de una entrega de objetivo: como las evidencias de actividad, pero cada uno dice a qué producto prometido
// corresponde (índice en la lista del objetivo en el plan).
export const productosObjetivo = pgTable(
  "productos_objetivo",
  {
    id: serial("id").primaryKey(),
    entregaId: integer("entrega_id")
      .notNull()
      .references(() => entregasObjetivo.id, { onDelete: "cascade" }),
    producto: smallint("producto").notNull(),
    tipo: varchar("tipo", { length: 10 }).notNull(), // 'imagen' | 'documento' | 'enlace'
    url: text("url").notNull(),
    nombre: varchar("nombre", { length: 255 }),
    leyenda: varchar("leyenda", { length: 255 }).notNull(),
    origen: varchar("origen", { length: 10 }),
    fuente: jsonb("fuente"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("productos_objetivo_entrega_idx").on(table.entregaId),
    check("productos_objetivo_tipo_check", sql`${table.tipo} IN ('imagen', 'documento', 'enlace')`),
  ]
);

// Ratificación del protocolo y el plan de trabajo (entrega I3, investigación): en equipo, cada integrante firma la
// versión que se envía al asesor. La huella cubre las respuestas del protocolo y el árbol del plan; si algo cambia,
// las firmas anteriores dejan de valer. Script: scripts/fichas/crear_ratificaciones_plan.ts
export const ratificacionesPlan = pgTable(
  "ratificaciones_plan",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    huellaFirmada: text("huella_firmada").notNull(),
    momento: timestamp("momento", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("ratificaciones_plan_propuesta_usuario").on(table.propuestaId, table.usuarioId)]
);

// Informe final por capítulos (entrega I5, investigación): cada guardado de un capítulo es una fila nueva (nada se
// sobrescribe), con su autor; el estado del informe y de cada capítulo vive en informes_finales_ficha. Al entregar,
// todos ratifican la versión completa, que queda congelada con su huella. Script: scripts/fichas/crear_informe_final_ficha.ts
export const versionesCapitulo = pgTable(
  "versiones_capitulo",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    espacioId: varchar("espacio_id", { length: 64 }).notNull(),
    numero: integer("numero").notNull(),
    contenido: text("contenido").notNull(),
    autorId: integer("autor_id").references(() => usuarios.id),
    /** Guardado automático (true) o versión guardada a mano / restaurada (false). */
    automatica: boolean("automatica").notNull().default(false),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("versiones_capitulo_numero").on(table.propuestaId, table.espacioId, table.numero),
    index("versiones_capitulo_propuesta_idx").on(table.propuestaId),
  ]
);

export const informesFinalesFicha = pgTable(
  "informes_finales_ficha",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .unique()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    // redactando | entregado (versión final congelada, en revisión del asesor) | aprobado
    estado: varchar("estado", { length: 20 }).notNull().default("redactando"),
    /** Estado de cada capítulo: { [espacioId]: { estado, version, comentario, enviadoEn, revisadoEn, editando } }. */
    capitulos: jsonb("capitulos").notNull().default({}),
    huellaFinal: text("huella_final"),
    entregadoEn: timestamp("entregado_en", { withTimezone: true }),
    aprobadoEn: timestamp("aprobado_en", { withTimezone: true }),
    comentarioFinal: text("comentario_final"),
    // R5: casillas del informe final que marca el asesor. Script: crear_revision_ficha
    casillasAsesor: jsonb("casillas_asesor"),
    // CF1 (specs/CIERRE_PROCESO.md): cronograma final firmado y carta de finalización (lib/documentosCierre.ts).
    // Script: crear_documentos_cierre
    documentosCierre: jsonb("documentos_cierre"),
    // CF3 (specs/CIERRE_PROCESO.md): presentación de revisión, dictamen de finalización y presentación pública
    // (lib/presentaciones.ts). Script: crear_documentos_cierre
    presentaciones: jsonb("presentaciones"),
    revisadoPor: integer("revisado_por").references(() => usuarios.id),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("informes_finales_ficha_estado_check", sql`${table.estado} IN ('redactando', 'entregado', 'aprobado')`)]
);

export const ratificacionesInformeFinal = pgTable(
  "ratificaciones_informe_final",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id")
      .notNull()
      .references(() => propuestas.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    huellaFirmada: text("huella_firmada").notNull(),
    momento: timestamp("momento", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("ratificaciones_informe_final_propuesta_usuario").on(table.propuestaId, table.usuarioId)]
);

// ─────────────────────────── Presentación de revisión (specs/CIERRE_DECANO_ASISTENCIA.md, CR2–CR3) ───────────────────────────
// Script: scripts/crear_presentaciones_revision.ts. Cada intento es un registro propio: un rechazo no borra nada y el
// siguiente intento empieza de nuevo (RF-04, RN-12). La lógica pura está en lib/presentacionRevision.ts.

export const presentacionesRevision = pgTable(
  "presentaciones_revision",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id").notNull().references(() => propuestas.id, { onDelete: "cascade" }),
    intento: integer("intento").notNull(),
    // solicitada | programada | confirmada | realizada (evidencias enviadas) | aprobada | rechazada | cancelada
    estado: varchar("estado", { length: 20 }).notNull().default("solicitada"),
    solicitadaEn: timestamp("solicitada_en", { withTimezone: true }).notNull().defaultNow(),
    /** null: la creó el sistema al aprobar el informe final; si no, el asesor que pidió una nueva fecha. */
    solicitadaPor: integer("solicitada_por").references(() => usuarios.id),
    confirmadaEn: timestamp("confirmada_en", { withTimezone: true }),
    /** El Decano la confirmó sin todas las respuestas; la nota explica por qué. */
    confirmadaManual: boolean("confirmada_manual").notNull().default(false),
    notaConfirmacion: text("nota_confirmacion"),
    // CR3: evidencias del asesor y resolución del Decano o el Administrador
    evidencias: jsonb("evidencias"),
    realizadaEl: varchar("realizada_el", { length: 10 }),
    observacionesEvidencias: text("observaciones_evidencias"),
    evidenciasEnviadasEn: timestamp("evidencias_enviadas_en", { withTimezone: true }),
    resueltaPor: integer("resuelta_por").references(() => usuarios.id),
    resueltaEn: timestamp("resuelta_en", { withTimezone: true }),
    justificacion: text("justificacion"),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("presentaciones_revision_intento").on(table.propuestaId, table.intento),
    check("presentaciones_revision_estado_check", sql`${table.estado} IN ('solicitada', 'programada', 'confirmada', 'realizada', 'aprobada', 'rechazada', 'cancelada')`),
  ]
);

// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19): revisión institucional del informe final de pasantía. Cada vez que el
// asesor aprueba el informe final se abre un intento; el Decano o la administración lo aprueba o lo rechaza con
// justificación. Con el intento aprobado, el asesor carga el dictamen final (finalización académica). El número de
// intento es la versión del documento (RF-20). Script: scripts/crear_revisiones_pasantia.ts
export const revisionesPasantia = pgTable(
  "revisiones_pasantia",
  {
    id: serial("id").primaryKey(),
    propuestaId: integer("propuesta_id").notNull().references(() => propuestas.id, { onDelete: "cascade" }),
    informeId: integer("informe_id").notNull().references(() => informesMensuales.id, { onDelete: "cascade" }),
    intento: integer("intento").notNull(),
    estado: varchar("estado", { length: 20 }).notNull().default("pendiente"), // pendiente | aprobada | rechazada
    solicitadaEn: timestamp("solicitada_en", { withTimezone: true }).notNull().defaultNow(),
    resueltaPor: integer("resuelta_por").references(() => usuarios.id),
    resueltaEn: timestamp("resuelta_en", { withTimezone: true }),
    justificacion: text("justificacion"),
    /** { url, nombre, subidoEn, subidoPor }: dictamen final firmado que carga el asesor (solo en el intento aprobado). */
    dictamen: jsonb("dictamen"),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("revisiones_pasantia_intento").on(table.propuestaId, table.intento),
    check("revisiones_pasantia_estado_check", sql`${table.estado} IN ('pendiente', 'aprobada', 'rechazada')`),
  ]
);

// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-14 a RF-18 y RN-11): entrega del expediente físico a Asistencia Académica.
// Una por proceso; con ella el proceso queda «Finalizado exitosamente» (cierre administrativo). Guarda quién recibió,
// cuándo, los egresados y el número de constancia. Script: scripts/crear_entregas_expediente.ts
export const entregasExpediente = pgTable("entregas_expediente", {
  id: serial("id").primaryKey(),
  propuestaId: integer("propuesta_id").notNull().unique().references(() => propuestas.id, { onDelete: "cascade" }),
  /** «CR-2026-0001»: correlativo por año. */
  numeroConstancia: varchar("numero_constancia", { length: 20 }).notNull().unique(),
  recibidoPor: integer("recibido_por").notNull().references(() => usuarios.id),
  recibidoEn: timestamp("recibido_en", { withTimezone: true }).notNull().defaultNow(),
  /** Nombre de quien entregó físicamente (un egresado o alguien en su nombre). */
  entregadoPor: varchar("entregado_por", { length: 200 }).notNull(),
  /** Copia de los egresados y del trabajo al recibir: { egresados: { id, nombre, carnet }[], titulo, modalidad, carrera }. */
  datos: jsonb("datos").notNull(),
  observaciones: text("observaciones"),
});

/** Convocatorias de un intento. Al reprogramar se crea una nueva y la anterior queda en el historial (vigente = false). */
export const convocatoriasRevision = pgTable(
  "convocatorias_revision",
  {
    id: serial("id").primaryKey(),
    presentacionId: integer("presentacion_id").notNull().references(() => presentacionesRevision.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    fecha: varchar("fecha", { length: 10 }).notNull(), // YYYY-MM-DD
    hora: varchar("hora", { length: 5 }).notNull(), // HH:MM
    modalidad: varchar("modalidad", { length: 12 }).notNull(), // presencial | virtual
    lugar: varchar("lugar", { length: 200 }).notNull(), // sala, o enlace de la reunión virtual
    observaciones: text("observaciones"),
    creadaPor: integer("creada_por").notNull().references(() => usuarios.id),
    creadaEn: timestamp("creada_en", { withTimezone: true }).notNull().defaultNow(),
    vigente: boolean("vigente").notNull().default(true),
  },
  (table) => [
    unique("convocatorias_revision_version").on(table.presentacionId, table.version),
    check("convocatorias_revision_modalidad_check", sql`${table.modalidad} IN ('presencial', 'virtual')`),
  ]
);

/** Respuesta de cada participante convocado. */
export const respuestasConvocatoria = pgTable(
  "respuestas_convocatoria",
  {
    id: serial("id").primaryKey(),
    convocatoriaId: integer("convocatoria_id").notNull().references(() => convocatoriasRevision.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id").notNull().references(() => usuarios.id, { onDelete: "cascade" }),
    papel: varchar("papel", { length: 20 }).notNull(), // decano | administrador | coordinador | asesor | egresado
    respuesta: varchar("respuesta", { length: 10 }).notNull().default("pendiente"), // pendiente | aceptada | rechazada
    motivo: text("motivo"),
    respondidaEn: timestamp("respondida_en", { withTimezone: true }),
  },
  (table) => [
    unique("respuestas_convocatoria_usuario").on(table.convocatoriaId, table.usuarioId),
    check("respuestas_convocatoria_papel_check", sql`${table.papel} IN ('decano', 'administrador', 'coordinador', 'asesor', 'egresado')`),
    check("respuestas_convocatoria_respuesta_check", sql`${table.respuesta} IN ('pendiente', 'aceptada', 'rechazada')`),
  ]
);
