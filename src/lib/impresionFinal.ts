// CF2 (specs/CIERRE_PROCESO.md): el documento final solo se imprime limpio cuando la impresión está autorizada. Antes,
// cada página lleva una marca de agua. Módulo puro: servidor y cliente.

export const TEXTO_MARCA_AGUA = "NO APTO PARA IMPRESIÓN";
export const SUBTEXTO_MARCA_AGUA = "Pendiente de autorización";

export type PasoImpresion = "informe_aprobado" | "revision_institucional" | "presentacion_revision" | "presentacion_programada" | "presentacion_publica" | "autorizacion";

const NOMBRE_PASO: Record<PasoImpresion, string> = {
  informe_aprobado: "El asesor aprueba el informe final",
  revision_institucional: "El Decano o la administración aprueba el informe final (revisión institucional)",
  presentacion_revision: "El Decano o la administración aprueba la presentación de revisión",
  presentacion_programada: "El asesor sube el dictamen de finalización y programa la presentación pública",
  presentacion_publica: "Se registra la presentación pública",
  autorizacion: "La coordinación autoriza la impresión",
};

/**
 * Pasos hasta la autorización, por modalidad (CF3–CF5). Pasantía: aprobación del asesor y autorización del decanato.
 * CR4: en proyecto e investigación la «autorización» es la aprobación de la presentación pública por el asesor
 * (finalización académica). CR5: en pasantía, la revisión institucional del Decano y el dictamen final del asesor.
 */
export function pasosImpresion(tipo: string, hechos: Partial<Record<PasoImpresion, boolean>>): { paso: PasoImpresion; texto: string; hecho: boolean }[] {
  const orden: PasoImpresion[] = tipo === "pasantia"
    ? ["informe_aprobado", "revision_institucional", "autorizacion"]
    : ["informe_aprobado", "presentacion_revision", "presentacion_programada", "presentacion_publica", "autorizacion"];
  return orden.map((paso) => ({
    paso,
    texto: paso === "autorizacion"
      ? (tipo === "pasantia" ? "El asesor carga el dictamen final (finalización académica)" : "El asesor aprueba la presentación pública (finalización académica)")
      : paso === "presentacion_publica" && tipo !== "pasantia" ? "El equipo registra la presentación pública y la envía al asesor"
      : NOMBRE_PASO[paso],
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
