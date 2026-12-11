// CF1 (specs/CIERRE_PROCESO.md): documentos firmados que el egresado sube para cerrar el informe final y que el asesor
// verifica. Módulo puro (servidor y cliente).
//
// - Cronograma final firmado, en las tres modalidades. El sistema genera el cronograma con los espacios de firma; el
//   egresado lo descarga, lo hace firmar y lo sube escaneado (una imagen por página). En pasantía es el anexo «Cronograma
//   real de desarrollo», que ya llevaba las firmas del pasante, el supervisor y el asesor.
// - Carta de finalización: en pasantía ya existía con sus propias columnas (informes_mensuales.carta_finalizacion) y en
//   proyecto e investigación es un capítulo del informe final de la ficha. La clave «carta» queda disponible, sin usarse.
//
// Se guardan en la columna `documentos_cierre` (jsonb) de informes_mensuales (informe final de la pasantía) y de
// informes_finales_ficha. Script: scripts/fichas/crear_documentos_cierre.ts

export type ClaveDocumentoCierre = "cronograma" | "carta";

export interface PaginaDocumento {
  url: string;
  nombre: string;
}

export interface DocumentoCierre {
  paginas: PaginaDocumento[];
  subidoEn: string;
  subidoPor: number | null;
  verificadoEn: string | null;
  verificadoPor: number | null;
}

export type DocumentosCierre = Partial<Record<ClaveDocumentoCierre, DocumentoCierre>>;

export const MAX_PAGINAS_DOCUMENTO = 4;
export const TAMANO_MAXIMO_PAGINA = 5 * 1024 * 1024;
export const TIPOS_PAGINA = ["image/png", "image/jpeg"];

export const NOMBRE_DOCUMENTO_CIERRE: Record<ClaveDocumentoCierre, string> = {
  cronograma: "Cronograma final firmado",
  carta: "Carta de finalización satisfactoria",
};

export type EstadoDocumentoCierre = "falta" | "por_verificar" | "verificado";

export const estadoDocumentoCierre = (d: DocumentoCierre | undefined | null): EstadoDocumentoCierre =>
  !d || d.paginas.length === 0 ? "falta" : d.verificadoEn ? "verificado" : "por_verificar";

export const TEXTO_ESTADO_DOCUMENTO: Record<EstadoDocumentoCierre, string> = {
  falta: "Falta subir",
  por_verificar: "Por verificar",
  verificado: "Verificado por el asesor",
};

function leerDocumento(v: unknown): DocumentoCierre | undefined {
  if (!v || typeof v !== "object") return undefined;
  const d = v as Partial<DocumentoCierre>;
  const paginas = Array.isArray(d.paginas)
    ? d.paginas.filter((p): p is PaginaDocumento => !!p && typeof p.url === "string" && p.url.length > 0).map((p) => ({ url: p.url, nombre: p.nombre || "Página" }))
    : [];
  if (paginas.length === 0) return undefined;
  return {
    paginas,
    subidoEn: typeof d.subidoEn === "string" ? d.subidoEn : "",
    subidoPor: typeof d.subidoPor === "number" ? d.subidoPor : null,
    verificadoEn: typeof d.verificadoEn === "string" ? d.verificadoEn : null,
    verificadoPor: typeof d.verificadoPor === "number" ? d.verificadoPor : null,
  };
}

export function leerDocumentosCierre(valor: unknown): DocumentosCierre {
  if (!valor || typeof valor !== "object") return {};
  const v = valor as Record<string, unknown>;
  const r: DocumentosCierre = {};
  for (const clave of ["cronograma", "carta"] as const) {
    const d = leerDocumento(v[clave]);
    if (d) r[clave] = d;
  }
  return r;
}

/** Quién firma el cronograma final (decisión provisional, §4 pregunta 2 de CIERRE_PROCESO.md). */
export function firmantesCronograma(m: {
  pasantia: boolean;
  integrantes: string[];
  asesor: string | null;
  supervisor?: string | null;
}): { nombre: string; cargo: string }[] {
  if (m.pasantia) {
    return [
      { nombre: m.integrantes[0] ?? "", cargo: "Pasante" },
      ...(m.supervisor !== null ? [{ nombre: m.supervisor ?? "", cargo: "Supervisor empresarial" }] : []),
      { nombre: m.asesor ?? "", cargo: "Asesor designado" },
    ];
  }
  return [
    ...m.integrantes.map((nombre) => ({ nombre, cargo: m.integrantes.length === 1 ? "Egresado" : "Integrante" })),
    { nombre: m.asesor ?? "", cargo: "Asesor designado" },
  ];
}

export const AYUDA_DOCUMENTO_CIERRE: Record<ClaveDocumentoCierre, string> = {
  cronograma:
    "Descargue el cronograma final que genera el sistema, imprímalo y fírmelo con las personas indicadas. Suba el documento firmado escaneado o fotografiado: una imagen PNG o JPG por página.",
  carta:
    "Carta emitida por la empresa o institución en su papelería oficial, firmada por quien la representa, en la que expresa su satisfacción con el trabajo realizado. Una imagen PNG o JPG por página.",
};

/** Problemas de los documentos requeridos para entregar el informe final (vacío si están todos). */
export function faltantesCierre(requeridos: ClaveDocumentoCierre[], docs: DocumentosCierre): string[] {
  return requeridos.filter((c) => estadoDocumentoCierre(docs[c]) === "falta").map((c) => `Suba el ${NOMBRE_DOCUMENTO_CIERRE[c].charAt(0).toLowerCase()}${NOMBRE_DOCUMENTO_CIERRE[c].slice(1)}.`);
}

/** Documentos requeridos que el asesor todavía no verifica. */
export function sinVerificarCierre(requeridos: ClaveDocumentoCierre[], docs: DocumentosCierre): ClaveDocumentoCierre[] {
  return requeridos.filter((c) => estadoDocumentoCierre(docs[c]) !== "verificado");
}
