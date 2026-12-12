// GP1 (specs/GESTION_PROPUESTAS_ADMIN.md): filtros de Gestión de Propuestas del administrador. Módulo puro: etapas,
// lectura de los filtros de la dirección y filtrado de las filas. La lista se arma en el servidor (page.tsx).
import { normalizar } from "@/lib/filtrosListado";
import type { Tono } from "@/lib/tonos";

export type ClaveEtapa = "borrador" | "por_asignar" | "en_revision" | "aprobada" | "en_ejecucion" | "finalizada" | "fuera";

/** Los estados de la propuesta agrupados en lo que el administrador necesita hacer (§4 del spec). */
export const ETAPAS: { clave: ClaveEtapa; nombre: string; tono: Tono }[] = [
  { clave: "por_asignar", nombre: "Por asignar", tono: "accion" },
  { clave: "en_revision", nombre: "En revisión", tono: "espera" },
  { clave: "aprobada", nombre: "Aprobada, antes de ejecutar", tono: "espera" },
  { clave: "en_ejecucion", nombre: "En ejecución", tono: "espera" },
  { clave: "finalizada", nombre: "Finalizada", tono: "hecho" },
  { clave: "fuera", nombre: "Rechazada o anulada", tono: "cerrado" },
  { clave: "borrador", nombre: "Borrador", tono: "espera" },
];

export function etapaDe(estado: string): ClaveEtapa {
  const base = estado.split(":")[0];
  if (base === "enviada") return "por_asignar";
  if (base === "coordinador_asignado") return "en_revision";
  if (base === "aprobada" || base === "primer_contacto_completado") return "aprobada";
  if (base === "en_ejecucion") return "en_ejecucion";
  if (base === "finalizada") return "finalizada";
  if (base === "rechazada" || base === "anulada") return "fuera";
  // redactando y los pasos previos al envío (empresa nueva, corrección de datos)
  return "borrador";
}

export const datosEtapa = (clave: ClaveEtapa) => ETAPAS.find((e) => e.clave === clave)!;

export type Asignacion = "" | "sin_coordinador" | "sin_asesor" | "completa";

export const NOMBRE_ASIGNACION: Record<Exclude<Asignacion, "">, string> = {
  sin_coordinador: "Sin coordinador",
  sin_asesor: "Sin asesor",
  completa: "Con todo asignado",
};

export interface ValoresGestion {
  /** "activas" (por defecto), "todas" (incluidas las cerradas) o el id de una cohorte. */
  cohorte: "activas" | "todas" | number;
  /** "" = todas las etapas menos los borradores. */
  etapa: ClaveEtapa | "";
  modalidad: string;
  facultad: number | null;
  carrera: number | null;
  asignacion: Asignacion;
  q: string;
  /** GP4: solo las atrasadas. */
  atrasadas: boolean;
}

type Parametros = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const entero = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);

export function leerValores(sp: Parametros): ValoresGestion & { pagina: number } {
  const c = uno(sp.cohorte);
  const etapa = uno(sp.etapa);
  const asignacion = uno(sp.asignacion);
  return {
    cohorte: c === "todas" ? "todas" : entero(c) ?? "activas",
    etapa: ETAPAS.some((e) => e.clave === etapa) ? (etapa as ClaveEtapa) : "",
    modalidad: ["pasantia", "proyecto", "investigacion"].includes(uno(sp.modalidad)) ? uno(sp.modalidad) : "",
    facultad: entero(uno(sp.facultad)),
    carrera: entero(uno(sp.carrera)),
    asignacion: asignacion in NOMBRE_ASIGNACION ? (asignacion as Asignacion) : "",
    q: uno(sp.q).trim(),
    atrasadas: uno(sp.atrasadas) === "1",
    pagina: Math.max(1, entero(uno(sp.pagina)) ?? 1),
  };
}

export const BASE_GESTION = "/admin/propuestas";

/** Dirección de la lista con estos filtros (y la página, si no es la primera). */
export function hrefGestion(v: ValoresGestion, pagina = 1): string {
  const p = new URLSearchParams();
  if (v.cohorte !== "activas") p.set("cohorte", String(v.cohorte));
  if (v.etapa) p.set("etapa", v.etapa);
  if (v.modalidad) p.set("modalidad", v.modalidad);
  if (v.facultad) p.set("facultad", String(v.facultad));
  if (v.carrera) p.set("carrera", String(v.carrera));
  if (v.asignacion) p.set("asignacion", v.asignacion);
  if (v.q) p.set("q", v.q);
  if (v.atrasadas) p.set("atrasadas", "1");
  if (pagina > 1) p.set("pagina", String(pagina));
  const qs = p.toString();
  return qs ? `${BASE_GESTION}?${qs}` : BASE_GESTION;
}

export const VALORES_INICIALES: ValoresGestion = { cohorte: "activas", etapa: "", modalidad: "", facultad: null, carrera: null, asignacion: "", q: "", atrasadas: false };

/** ¿Hay algo distinto de lo que se ve al abrir la lista? (la etapa no cuenta: son las pestañas) */
export const hayFiltros = (v: ValoresGestion) =>
  v.cohorte !== "activas" || !!(v.modalidad || v.facultad || v.carrera || v.asignacion || v.q || v.atrasadas);

export interface Integrante {
  nombre: string;
  carnet: string | null;
  correo: string;
}

export interface FilaGestion {
  id: number;
  numero: number;
  titulo: string | null;
  tipo: string;
  estado: string;
  enviadaEn: Date | null;
  /** Fecha 3 de su cohorte: después de ella no se aprueba ninguna propuesta (AAAA-MM-DD). */
  limiteAprobacion: string;
  /** El superadministrador autorizó aprobarla fuera de fecha (caso especial vigente, F3). */
  aprobacionTardia: boolean;
  /** Desde cuándo está en su estado actual (null si el historial no lo dice, como en los borradores). */
  desde: Date | null;
  cohorteId: number;
  cohorte: string;
  cohorteActiva: boolean;
  facultadId: number | null;
  carreraId: number | null;
  carrera: string | null;
  /** El líder primero; después los integrantes del equipo que siguen en él. */
  integrantes: Integrante[];
  coordinadorId: number | null;
  coordinador: string | null;
  /** La facultad trabaja sin coordinador en esa cohorte (C2): la propuesta va directo al asesor. */
  sinCoordinacion: boolean;
  asesorId: number | null;
  asesor: string | null;
}

/**
 * «#76» busca la propuesta 76. Si no, cada palabra tiene que aparecer en algún dato (nombre, carnet o correo de cualquier
 * integrante, título, coordinador o asesor), sin importar tildes ni mayúsculas: «valeria orellana» encuentra a
 * «Valeria Isabel Orellana Mejía».
 */
export function coincideBusqueda(f: FilaGestion, consulta: string): boolean {
  const numero = consulta.trim().match(/^#(\d+)$/);
  if (numero) return f.id === Number(numero[1]);
  const texto = normalizar([f.titulo, String(f.id), f.coordinador, f.asesor, ...f.integrantes.flatMap((i) => [i.nombre, i.carnet, i.correo])].filter(Boolean).join(" "));
  return normalizar(consulta).split(/\s+/).filter(Boolean).every((p) => texto.includes(p));
}

/** Todos los filtros menos la etapa: sirve para contar cuántas hay en cada pestaña. */
export function filtrarSinEtapa(filas: FilaGestion[], v: ValoresGestion, hoy: string): FilaGestion[] {
  return filas.filter((f) => {
    if (v.cohorte === "activas" && !f.cohorteActiva) return false;
    if (typeof v.cohorte === "number" && f.cohorteId !== v.cohorte) return false;
    if (v.modalidad && f.tipo !== v.modalidad) return false;
    if (v.facultad && f.facultadId !== v.facultad) return false;
    if (v.carrera && f.carreraId !== v.carrera) return false;
    if (v.asignacion === "sin_coordinador" && (f.coordinadorId || f.sinCoordinacion)) return false;
    if (v.asignacion === "sin_asesor" && f.asesorId) return false;
    if (v.asignacion === "completa" && !((f.coordinadorId || f.sinCoordinacion) && f.asesorId)) return false;
    if (v.q && !coincideBusqueda(f, v.q)) return false;
    if (v.atrasadas && atraso(f, hoy) !== "atrasada") return false;
    return true;
  });
}

/**
 * GP4: una propuesta enviada que sigue sin aprobar (por asignar o en revisión) cuando ya pasó la fecha máxima de
 * aprobación de su cohorte. Con una aprobación fuera de fecha autorizada deja de estar atrasada. Los borradores no
 * cuentan: no llegaron a enviarse.
 */
export function atraso(f: Pick<FilaGestion, "estado" | "limiteAprobacion" | "aprobacionTardia">, hoy: string): "atrasada" | "autorizada" | null {
  const etapa = etapaDe(f.estado);
  if (etapa !== "por_asignar" && etapa !== "en_revision") return null;
  if (hoy <= f.limiteAprobacion) return null;
  return f.aprobacionTardia ? "autorizada" : "atrasada";
}

/** Cuántas hay en cada etapa y en «Todas» (que deja fuera los borradores). */
export function contarEtapas(filas: FilaGestion[]): Record<ClaveEtapa | "", number> {
  const cuenta = { "": 0, borrador: 0, por_asignar: 0, en_revision: 0, aprobada: 0, en_ejecucion: 0, finalizada: 0, fuera: 0 } as Record<ClaveEtapa | "", number>;
  for (const f of filas) {
    const e = etapaDe(f.estado);
    cuenta[e]++;
    if (e !== "borrador") cuenta[""]++;
  }
  return cuenta;
}

export function filtrarEtapa(filas: FilaGestion[], etapa: ClaveEtapa | ""): FilaGestion[] {
  return filas.filter((f) => (etapa ? etapaDe(f.estado) === etapa : etapaDe(f.estado) !== "borrador"));
}
