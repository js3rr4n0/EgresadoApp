// PC1 (specs/PRIMER_CONTACTO_AJUSTES.md): medio del contacto previo con el supervisor, en el paso 1 del informe de
// primer contacto. Solo cuatro opciones; «Otro» lleva cuál. Se guarda en `medio_contacto` (varchar 50) como el id, o como
// «otro:<cuál>». Los informes viejos con «correo» o «whatsapp» se muestran como «Otro: Correo» y «Otro: WhatsApp», sin
// cambiar la base. Módulo puro: lo usan el formulario, el envío y el Word del expediente.

export type MedioContactoPrevio = "llamada" | "videollamada" | "visita" | "otro";

export const MEDIOS_CONTACTO_PREVIO: { id: MedioContactoPrevio; nombre: string }[] = [
  { id: "llamada", nombre: "Llamada" },
  { id: "videollamada", nombre: "Videollamada" },
  { id: "visita", nombre: "Visita presencial" },
  { id: "otro", nombre: "Otro" },
];

/** Largo máximo de «¿cuál?» para que «otro:<cuál>» quepa en la columna. */
export const MAX_OTRO_MEDIO = 40;

/** Valores de antes de PC1 que ya no son opción. */
const VIEJOS: Record<string, string> = { correo: "Correo", whatsapp: "WhatsApp" };

/** Lee lo guardado: la opción y, si es «Otro», cuál. Sin valor: ninguna opción elegida. */
export function leerMedioContacto(valor: string | null | undefined): { medio: MedioContactoPrevio | null; otro: string } {
  const v = (valor ?? "").trim();
  if (!v) return { medio: null, otro: "" };
  if (v.startsWith("otro:")) return { medio: "otro", otro: v.slice(5).trim() };
  if (v === "otro") return { medio: "otro", otro: "" };
  if (VIEJOS[v]) return { medio: "otro", otro: VIEJOS[v] };
  if (MEDIOS_CONTACTO_PREVIO.some((m) => m.id === v)) return { medio: v as MedioContactoPrevio, otro: "" };
  return { medio: "otro", otro: v };
}

/** Lo que se guarda en `medio_contacto`. */
export function guardarMedioContacto(medio: MedioContactoPrevio | null, otro: string): string | null {
  if (!medio) return null;
  return medio === "otro" ? `otro:${otro.trim().slice(0, MAX_OTRO_MEDIO)}` : medio;
}

/** Texto para mostrar: «Llamada», «Otro: Correo»… */
export function nombreMedioContacto(valor: string | null | undefined): string {
  const { medio, otro } = leerMedioContacto(valor);
  if (!medio) return "—";
  if (medio === "otro") return otro ? `Otro: ${otro}` : "Otro";
  return MEDIOS_CONTACTO_PREVIO.find((m) => m.id === medio)!.nombre;
}

/** Error del envío, o null si el medio es válido. */
export function errorMedioContacto(valor: string | null | undefined): string | null {
  const v = (valor ?? "").trim();
  if (!v) return "Elige el medio por el que ya habías tenido contacto con el supervisor.";
  if (v !== "otro" && !v.startsWith("otro:") && !MEDIOS_CONTACTO_PREVIO.some((m) => m.id === v && m.id !== "otro")) {
    return "El medio del contacto previo debe ser Llamada, Videollamada, Visita presencial u Otro.";
  }
  const { medio, otro } = leerMedioContacto(v);
  if (medio === "otro" && otro.length < 3) return "Con «Otro», escribe cuál fue el medio del contacto previo.";
  if (medio === "otro" && otro.length > MAX_OTRO_MEDIO) return `El medio «Otro» admite hasta ${MAX_OTRO_MEDIO} caracteres.`;
  return null;
}
