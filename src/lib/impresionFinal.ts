// CF2 (specs/CIERRE_PROCESO.md): el documento final solo se imprime limpio cuando la impresión está autorizada. Antes,
// cada página lleva una marca de agua. Módulo puro: servidor y cliente.

export const TEXTO_MARCA_AGUA = "NO APTO PARA IMPRESIÓN";
export const SUBTEXTO_MARCA_AGUA = "Pendiente de autorización";

export type PasoImpresion = "informe_aprobado" | "presentacion_revision" | "presentacion_programada" | "presentacion_publica" | "autorizacion";

const NOMBRE_PASO: Record<PasoImpresion, string> = {
  informe_aprobado: "El asesor aprueba el informe final",
  presentacion_revision: "La coordinación fija la presentación de revisión",
  presentacion_programada: "El asesor sube el dictamen de finalización y programa la presentación pública",
  presentacion_publica: "Se registra la presentación pública",
  autorizacion: "La coordinación autoriza la impresión",
};

/** Pasos hasta la autorización, por modalidad (CF3–CF5). Pasantía: aprobación del asesor y autorización del decanato. */
export function pasosImpresion(tipo: string, hechos: Partial<Record<PasoImpresion, boolean>>): { paso: PasoImpresion; texto: string; hecho: boolean }[] {
  const orden: PasoImpresion[] = tipo === "pasantia"
    ? ["informe_aprobado", "autorizacion"]
    : ["informe_aprobado", "presentacion_revision", "presentacion_programada", "presentacion_publica", "autorizacion"];
  return orden.map((paso) => ({
    paso,
    texto: tipo === "pasantia" && paso === "autorizacion" ? "El decanato revisa el informe final y autoriza la impresión" : NOMBRE_PASO[paso],
    hecho: !!hechos[paso],
  }));
}

export interface EstadoImpresion {
  autorizada: boolean;
  autorizadaEn: string | null;
  pasos: { paso: PasoImpresion; texto: string; hecho: boolean }[];
}

/** CF5: dictamen final al autorizar (obligatorio en pasantía) y observaciones al devolver. */
export const DICTAMEN_MIN_PASANTIA = 30;
export const DICTAMEN_MAX = 3000;
export const OBSERVACION_MIN = 15;

/** Lista para autorizar: todos los pasos hechos menos la autorización misma. */
export const listaParaAutorizar = (e: EstadoImpresion) => !e.autorizada && e.pasos.length > 0 && e.pasos.every((p) => p.paso === "autorizacion" || p.hecho);
