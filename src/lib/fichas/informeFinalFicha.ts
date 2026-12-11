// Informe final por capítulos (entrega I5, investigación): reglas compartidas por el servidor y la pantalla. Módulo puro.
// Es el documento final de la investigación (la tesis): todo el equipo redacta, cada guardado es una versión nueva,
// el asesor revisa por capítulo (o el documento completo) y al final todos ratifican la versión que se entrega.
import { precargaEspacio, problemasProtocolo, type DatosPropuestaPrecarga } from "./protocolo";
import { PRECARGA_CONCLUSIONES_OBJETIVOS, PRECARGA_MARCO_REGISTROS, type Espacio, type EtapaInformeFinal } from "./tipos";
import { guardarComoTexto, leerApartado, parteVacia, tipoApartado } from "./apartadosAcademicos";
import { respuestaVacia } from "./respuestasPropias";
import { filasObjetivos, TIPOS_APARTADO } from "./apartadosAcademicos";

/** Capítulo que genera el sistema (resultados por objetivo): no se redacta, no se envía ni se aprueba aparte. */
export const capituloGenerado = (e: Pick<Espacio, "elemento">) =>
  ["resultados_objetivos", "reporte_modificaciones", "referencias_citadas", "anexo_involucrados", "anexo_recursos", "derechos_autoria", "cronograma_comparado"].includes(e.elemento);

/** Un capítulo sin contenido: texto vacío, lista vacía o apartado académico con todos sus subapartados vacíos. */
export function contenidoVacio(e: Espacio, contenido: string | null | undefined): boolean {
  const v = (contenido ?? "").trim();
  if (!v || v === "[]") return true;
  if (e.elemento === "propio") return !e.propio || respuestaVacia(e.propio.definicion, v);
  const tipo = e.elemento === "apartado" ? tipoApartado(e) : undefined;
  if (!tipo) return false;
  const c = leerApartado(tipo, v);
  return tipo.partes.every((p) => parteVacia(p, c.partes[p.id]));
}

export type EstadoCapitulo = "borrador" | "enviado" | "observado" | "aprobado";
export type EstadoInformeFinal = "redactando" | "entregado" | "aprobado";

export interface EstadoDeCapitulo {
  estado: EstadoCapitulo;
  /** Número de versión que se envió o se aprobó. */
  version: number | null;
  comentario: string | null;
  enviadoEn: string | null;
  revisadoEn: string | null;
  /** Último integrante que estuvo editando (se renueva con el guardado automático). */
  editando: { usuarioId: number; nombre: string; desde: string } | null;
}

export const CAPITULO_NUEVO: EstadoDeCapitulo = { estado: "borrador", version: null, comentario: null, enviadoEn: null, revisadoEn: null, editando: null };

/** Minutos durante los que se avisa que otro integrante está editando un capítulo. */
export const MINUTOS_EDITANDO = 2;

/** Lee el estado guardado (jsonb) de forma segura. */
export function leerCapitulos(x: unknown): Record<string, EstadoDeCapitulo> {
  if (!x || typeof x !== "object" || Array.isArray(x)) return {};
  const r: Record<string, EstadoDeCapitulo> = {};
  for (const [k, v] of Object.entries(x as Record<string, Partial<EstadoDeCapitulo>>)) r[k] = { ...CAPITULO_NUEVO, ...v };
  return r;
}

/** El equipo puede modificar el capítulo ahora. */
export function capituloEditable(estadoInforme: string, cap: EstadoDeCapitulo): boolean {
  return estadoInforme === "redactando" && (cap.estado === "borrador" || cap.estado === "observado");
}

/** Otro integrante editó el capítulo hace poco (para el aviso). */
export function editandoOtro(cap: EstadoDeCapitulo, miId: number, ahora = new Date()): EstadoDeCapitulo["editando"] {
  const e = cap.editando;
  if (!e || e.usuarioId === miId) return null;
  return ahora.getTime() - new Date(e.desde).getTime() < MINUTOS_EDITANDO * 60_000 ? e : null;
}

/** Marco teórico registrado en las actividades, en el orden del plan, para precargar el capítulo. */
export function textoMarcoRegistros(registros: { codigo: string; titulo: string; marco: string }[]): string {
  return registros
    .filter((r) => r.marco.trim())
    .map((r) => `${r.codigo} ${r.titulo}\n${r.marco.trim()}`)
    .join("\n\n");
}

/**
 * Contenido inicial de un capítulo que todavía no tiene versiones: de la propuesta, del protocolo (sus respuestas están
 * en datos.respuestas), del marco teórico de los registros o de las conclusiones aprobadas de los objetivos. Las listas
 * se copian tal cual (JSON).
 */
export function precargaCapitulo(
  e: Espacio,
  fuentes: Espacio[],
  datos: DatosPropuestaPrecarga,
  marcoRegistros: string,
  conclusionesObjetivos = ""
): string {
  if (!e.precargarDe) return "";
  if (e.precargarDe === PRECARGA_MARCO_REGISTROS || e.precargarDe === PRECARGA_CONCLUSIONES_OBJETIVOS) {
    const texto = e.precargarDe === PRECARGA_MARCO_REGISTROS ? marcoRegistros : conclusionesObjetivos;
    if (e.elemento === "texto") return texto;
    // Apartado académico: el texto de la ejecución queda en su primer subapartado.
    const tipo = e.elemento === "apartado" && texto.trim() ? tipoApartado(e) : undefined;
    return tipo ? guardarComoTexto(leerApartado(tipo, texto)) : "";
  }
  return precargaEspacio(e, fuentes, datos);
}

/**
 * Objetivos del informe final (notas del 20-nov-2026, Q3): a la precarga de los objetivos del protocolo (los originales)
 * se agregan los del plan al cierre, solo si son distintos, y la justificación con lo reportado en la bitácora.
 */
export function conObjetivosFinales(contenido: string, finales: string[][], justificacion: string): string {
  const tipo = TIPOS_APARTADO.objetivos_informe;
  const c = leerApartado(tipo, contenido);
  // Se comparan los títulos: [título, descripción] por fila (11-dic-2026).
  const norm = (xs: string[][]) => xs.map((x) => x[0].trim().toLowerCase().replace(/\s+/g, " ")).filter(Boolean).join("|");
  const limpios = finales.map((f) => [f[0]?.trim() ?? "", f[1]?.trim() ?? ""]).filter((f) => f[0]);
  if (!limpios.length || norm(limpios) === norm(filasObjetivos(c.partes.especificos))) return contenido;
  const partes: Record<string, string> = { ...c.partes, especificos_finales: JSON.stringify(limpios) };
  if (!partes.justificacion_cambio?.trim() && justificacion.trim()) partes.justificacion_cambio = justificacion.trim();
  return guardarComoTexto({ ...c, partes });
}

/** Pendientes del informe por capítulo (contenido de la última versión de cada uno). */
export function problemasInformeFinal(
  etapa: EtapaInformeFinal,
  contenidos: Record<string, string | null | undefined>,
  integrantes: { id: number; nombre: string }[] = [],
  /** Cantidad de objetivos específicos del trabajo (la del plan): en un equipo, de 3 a 4 por integrante (CF6). */
  rangoObjetivos?: { min: number; max: number },
) {
  return problemasProtocolo(etapa, contenidos, { integrantes, rangoObjetivos });
}

/** Capítulos que faltan aprobar para poder ratificar y entregar (los opcionales vacíos no cuentan). */
/**
 * CF4 (specs/CIERRE_PROCESO.md, §4 pregunta 10): la «Evidencia de presentación pública» ya no es un capítulo del informe
 * final: se registra después, en la fase de presentación (RegistroPresentacionPublica), y va en los anexos.
 */
const TIPOS_FUERA_DEL_INFORME = ["presentacion_publica"];
export function sinCapitulosFuera(etapa: EtapaInformeFinal): EtapaInformeFinal {
  return { ...etapa, espacios: etapa.espacios.filter((e) => !(e.elemento === "apartado" && TIPOS_FUERA_DEL_INFORME.includes(tipoApartado(e)?.clave ?? ""))) };
}

export function capitulosPendientes(etapa: EtapaInformeFinal, estados: Record<string, EstadoDeCapitulo>, contenidos: Record<string, string | null | undefined>) {
  return etapa.espacios.filter((e) => {
    if (capituloGenerado(e)) return false;
    const vacio = contenidoVacio(e, contenidos[e.id]);
    if (!e.obligatorio && vacio) return false;
    return (estados[e.id]?.estado ?? "borrador") !== "aprobado";
  });
}

export const ETIQUETA_ESTADO_CAPITULO: Record<EstadoCapitulo, string> = {
  borrador: "En redacción",
  enviado: "En revisión del asesor",
  observado: "Con observaciones",
  aprobado: "Aprobado",
};

/** Conclusiones aprobadas de los objetivos, una por párrafo y en el orden del plan (precarga del capítulo de conclusiones). */
export function textoConclusionesObjetivos(objetivos: { id: string }[], entregas: { nodoId: string; estado: string; conclusion: string | null }[]): string {
  return objetivos
    .map((o) => entregas.find((e) => e.nodoId === o.id && e.estado === "aprobado")?.conclusion?.trim() ?? "")
    .filter(Boolean)
    .join("\n\n");
}
