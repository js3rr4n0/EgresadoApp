// Tipos de evento de la bitácora del proceso y su etiqueta. Módulo puro (servidor y cliente).

export const TIPOS_EVENTO = {
  actividad_borrador: "Borrador de actividad",
  actividad_imagen: "Imagen de soporte",
  actividad_enviada: "Actividad enviada",
  semana_enviada: "Subperíodo enviado",
  actividad_aprobada: "Actividad aprobada",
  actividad_observada: "Actividad con observaciones",
  semana_aprobada: "Subperíodo aprobado",
  semana_observada: "Subperíodo con observaciones",
  cambio_solicitado: "Solicitud de cambio",
  cambio_aprobado: "Cambio aprobado",
  cambio_rechazado: "Cambio rechazado",
  informe_enviado: "Informe enviado",
  informe_aprobado: "Informe aprobado",
  informe_observado: "Informe con correcciones",
  comentarios_asesor: "Comentarios para el decanato",
  nota_seguimiento: "Nota de seguimiento",
  visita_actualizada: "Informe de visita",
  visita_completada: "Visita completada",
  alerta_cierre: "Aviso de cierre",
  periodo_cerrado: "Cierre de período",
  informe_final_elemento: "Informe final",
  carta_finalizacion_verificada: "Carta de finalización verificada",
  documento_cierre_verificado: "Documento firmado del cierre verificado",
  // CF3 (specs/CIERRE_PROCESO.md): agenda de presentaciones
  presentacion_revision_fijada: "Presentación de revisión fijada",
  dictamen_finalizacion_subido: "Dictamen de finalización subido",
  presentacion_publica_programada: "Presentación pública programada",
  // CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): presentación de revisión con el Decano
  presentacion_revision_solicitada: "Presentación de revisión solicitada",
  presentacion_revision_programada: "Presentación de revisión programada",
  presentacion_revision_reprogramada: "Presentación de revisión reprogramada",
  convocatoria_revision_respondida: "Respuesta a la convocatoria de revisión",
  presentacion_revision_confirmada: "Presentación de revisión confirmada",
  // CR3: evidencias y resolución de la revisión
  presentacion_revision_evidencias: "Evidencias de la presentación de revisión enviadas",
  presentacion_revision_aprobada: "Presentación de revisión aprobada",
  presentacion_revision_rechazada: "Presentación de revisión rechazada",
  // CR5: revisión institucional de la pasantía
  revision_pasantia_solicitada: "Revisión institucional solicitada",
  revision_pasantia_aprobada: "Revisión institucional aprobada",
  revision_pasantia_rechazada: "Revisión institucional rechazada",
  dictamen_final_pasantia: "Dictamen final cargado",
  // CR8: preaprobación de propuestas institucionales
  preaprobacion_solicitada: "Preaprobación institucional solicitada",
  preaprobacion_aprobada: "Propuesta institucional preaprobada",
  preaprobacion_rechazada: "Preaprobación institucional rechazada",
  preaprobacion_consejo: "Remitida al Consejo Directivo",
  // CR7: solicitudes de baja que resuelve el Decano
  baja_solicitada: "Solicitud de baja",
  baja_aprobada: "Baja aprobada (proceso anulado)",
  baja_rechazada: "Baja rechazada",
  // CR6: entrega del expediente físico
  expediente_entregado: "Expediente físico entregado",
  recordatorio_entrega: "Recordatorio de entrega del expediente",
  // CF4: registro de la presentación pública
  presentacion_publica_borrador: "Registro de la presentación pública",
  presentacion_publica_enviada: "Presentación pública enviada",
  presentacion_publica_devuelta: "Presentación pública devuelta",
  // CF5: autorización de impresión y fin del proceso
  impresion_autorizada: "Impresión autorizada",
  // Proyecto e investigación (specs/SEGUIMIENTO_COORDINADOR.md, G4)
  plan_enviado: "Plan de trabajo enviado",
  plan_aprobado: "Plan de trabajo aprobado",
  plan_observado: "Plan de trabajo con observaciones",
  objetivo_ajustado: "Objetivo ajustado por observación del asesor",
  registro_enviado: "Registro de actividad enviado",
  registro_aprobado: "Registro de actividad aprobado",
  registro_observado: "Registro con observaciones",
  objetivo_enviado: "Productos del objetivo enviados",
  objetivo_aprobado: "Productos del objetivo aprobados",
  objetivo_observado: "Productos con observaciones",
  capitulo_enviado: "Informe final enviado a revisión",
  capitulo_aprobado: "Capítulo aprobado",
  capitulo_observado: "Capítulo con observaciones",
  informe_final_entregado: "Versión final entregada",
  informe_final_aprobado: "Informe final aprobado",
  informe_final_devuelto: "Informe final devuelto",
  // Seguimiento del coordinador (G5)
  recordatorio: "Recordatorio de coordinación",
} as const;

export type TipoEvento = keyof typeof TIPOS_EVENTO;

export const ACTORES: Record<string, string> = {
  egresado: "Egresado",
  asesor: "Asesor",
  coordinador: "Coordinación",
  admin: "Administración",
  decanato: "Administración",
  decano: "Decano",
  asistencia_academica: "Asistencia Académica",
  sistema: "Sistema",
};

/** Filtros de la bitácora por parte involucrada. */
export const FILTROS_BITACORA = [
  { id: "todos", label: "Todo" },
  { id: "egresado", label: "Egresado" },
  { id: "asesor", label: "Asesor" },
  { id: "sistema", label: "Sistema" },
] as const;

export type FiltroBitacora = (typeof FILTROS_BITACORA)[number]["id"];

export function leerFiltroBitacora(valor?: string): FiltroBitacora {
  return FILTROS_BITACORA.some((f) => f.id === valor) ? (valor as FiltroBitacora) : "todos";
}

export const DESCRIPCION_BITACORA =
  "Registro de todo lo que realizan el egresado, su asesor y el sistema durante el proceso. Es visible para el egresado, su asesor y la coordinación.";
