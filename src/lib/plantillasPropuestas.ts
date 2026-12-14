// PP1 (specs/PLANTILLAS_PROPUESTAS_DISENO.md §4): filtros de la lista de fichas en «Plantillas de Propuestas». Viven en
// la dirección (?estado=…&modalidad=…&facultad=…&carrera=…&cohorte=…&tipo=…&q=…&vista=catalogo), como los de Gestión de
// Propuestas, para que «← Fichas» vuelva con los mismos filtros y se pueda compartir un enlace. Módulo puro.
import { normalizar } from "@/lib/filtrosListado";
import type { EstadoVersion, Modalidad } from "@/lib/fichas/tipos";

/** Pestañas de estado. "" = todas. */
export type EstadoFiltro = "" | "borrador" | "habilitada" | "sin_habilitar";

export const ESTADOS: { clave: EstadoFiltro; nombre: string }[] = [
  { clave: "", nombre: "Todas" },
  { clave: "borrador", nombre: "Con borrador" },
  { clave: "habilitada", nombre: "Habilitadas" },
  { clave: "sin_habilitar", nombre: "Sin versión habilitada" },
];

export type TipoFicha = "" | "propias" | "base";

export const NOMBRE_TIPO: Record<Exclude<TipoFicha, "">, string> = {
  propias: "Propias",
  base: "Base (solo lectura)",
};

export interface ValoresPlantillas {
  estado: EstadoFiltro;
  modalidad: Modalidad | "";
  /** Id de la facultad, "general" (fichas de todas las facultades) o null (todas). */
  facultad: number | "general" | null;
  carrera: number | null;
  /** Id de la cohorte (periodo): solo las fichas que le llegan. */
  cohorte: number | null;
  tipo: TipoFicha;
  q: string;
  vista: "fichas" | "catalogo";
}

export const VALORES_INICIALES: ValoresPlantillas = { estado: "", modalidad: "", facultad: null, carrera: null, cohorte: null, tipo: "", q: "", vista: "fichas" };

type Parametros = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const entero = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);

export function leerValores(sp: Parametros): ValoresPlantillas {
  const estado = uno(sp.estado);
  const modalidad = uno(sp.modalidad);
  const facultad = uno(sp.facultad);
  const tipo = uno(sp.tipo);
  return {
    estado: ESTADOS.some((e) => e.clave === estado) ? (estado as EstadoFiltro) : "",
    modalidad: ["pasantia", "proyecto", "investigacion"].includes(modalidad) ? (modalidad as Modalidad) : "",
    facultad: facultad === "general" ? "general" : entero(facultad),
    carrera: entero(uno(sp.carrera)),
    cohorte: entero(uno(sp.cohorte)),
    tipo: tipo in NOMBRE_TIPO ? (tipo as TipoFicha) : "",
    q: uno(sp.q).trim(),
    vista: uno(sp.vista) === "catalogo" ? "catalogo" : "fichas",
  };
}

export const BASE_PLANTILLAS = "/admin/bloques-propuestas";

/** Dirección de la lista con estos filtros. */
export function hrefPlantillas(v: ValoresPlantillas): string {
  const p = new URLSearchParams();
  if (v.vista === "catalogo") p.set("vista", "catalogo");
  if (v.estado) p.set("estado", v.estado);
  if (v.modalidad) p.set("modalidad", v.modalidad);
  if (v.facultad) p.set("facultad", String(v.facultad));
  if (v.carrera) p.set("carrera", String(v.carrera));
  if (v.cohorte) p.set("cohorte", String(v.cohorte));
  if (v.tipo) p.set("tipo", v.tipo);
  if (v.q) p.set("q", v.q);
  const qs = p.toString();
  return qs ? `${BASE_PLANTILLAS}?${qs}` : BASE_PLANTILLAS;
}

/** ¿Hay algún filtro puesto? (el estado no cuenta: son las pestañas) */
export const hayFiltros = (v: ValoresPlantillas) => !!(v.modalidad || v.facultad || v.carrera || v.cohorte || v.tipo || v.q);

/** Lo que el filtro necesita de cada ficha. */
export interface FichaFiltrable {
  codigo: string | null;
  nombre: string;
  modalidad: Modalidad;
  esBase: boolean;
  facultadId: number | null;
  carreraId: number | null;
  /** Texto del alcance («Ingeniería Química · Facultad de …»). */
  alcance: string;
  vigente: number | null;
  borrador: number | null;
  versiones: { id: number; numero: number; estado: EstadoVersion; habilitadaEn: string | null; cohortes: number[]; notas: string | null }[];
}

export function cumpleEstado(f: FichaFiltrable, estado: EstadoFiltro): boolean {
  if (estado === "borrador") return f.borrador !== null;
  if (estado === "habilitada") return f.vigente !== null;
  if (estado === "sin_habilitar") return f.vigente === null;
  return true;
}

const NOMBRE_MODALIDAD: Record<Modalidad, string> = { pasantia: "Pasantía", proyecto: "Proyecto", investigacion: "Investigación" };

/** Cada palabra por separado, sin tildes ni mayúsculas: código, nombre, modalidad, alcance y notas de las versiones. */
export function coincideBusqueda(f: FichaFiltrable, consulta: string): boolean {
  const texto = normalizar([f.codigo, f.nombre, NOMBRE_MODALIDAD[f.modalidad], f.alcance, ...f.versiones.map((v) => v.notas)].filter(Boolean).join(" "));
  return normalizar(consulta).split(/\s+/).filter(Boolean).every((p) => texto.includes(p));
}

/**
 * Versión de la ficha que recibe una cohorte: la habilitada ligada a esa cohorte o, si no hay, la habilitada más
 * reciente sin cohortes (la regla de `elegirVersion`, dentro de una sola ficha). null = la ficha no le llega. Las fichas
 * base no se asignan a propuestas nuevas, así que nunca le llegan.
 */
export function versionParaCohorte(f: FichaFiltrable, cohorteId: number): { numero: number; ligada: boolean } | null {
  if (f.esBase) return null;
  const habilitadas = f.versiones.filter((v) => v.estado === "habilitada");
  const reciente = (lista: typeof habilitadas) =>
    [...lista].sort((a, b) => (b.habilitadaEn ? Date.parse(b.habilitadaEn) : 0) - (a.habilitadaEn ? Date.parse(a.habilitadaEn) : 0) || b.numero - a.numero)[0];
  const ligada = reciente(habilitadas.filter((v) => v.cohortes.includes(cohorteId)));
  if (ligada) return { numero: ligada.numero, ligada: true };
  const general = reciente(habilitadas.filter((v) => v.cohortes.length === 0));
  return general ? { numero: general.numero, ligada: false } : null;
}

/** Todos los filtros menos el estado (que son las pestañas, con su número). */
export function filtrarSinEstado<T extends FichaFiltrable>(filas: T[], v: ValoresPlantillas): T[] {
  return filas.filter(
    (f) =>
      (!v.modalidad || f.modalidad === v.modalidad) &&
      (v.facultad === null || (v.facultad === "general" ? f.facultadId === null : f.facultadId === v.facultad)) &&
      (!v.carrera || f.carreraId === v.carrera) &&
      (!v.cohorte || versionParaCohorte(f, v.cohorte) !== null) &&
      (!v.tipo || (v.tipo === "base") === f.esBase) &&
      (!v.q || coincideBusqueda(f, v.q))
  );
}

export function contarEstados(filas: FichaFiltrable[]): Record<EstadoFiltro, number> {
  return Object.fromEntries(ESTADOS.map((e) => [e.clave, filas.filter((f) => cumpleEstado(f, e.clave)).length])) as Record<EstadoFiltro, number>;
}

/** Clave de sessionStorage con la dirección de la lista y sus filtros, para que «← Fichas» vuelva a ella desde el editor. */
export const CLAVE_LISTA_FICHAS = "plantillas:lista";
