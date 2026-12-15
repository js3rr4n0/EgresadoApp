// Cambios al cronograma de proyecto e investigación (CC3, specs/CAMBIOS_CRONOGRAMA.md §4.2 y §4.3). Módulo puro: lo usan
// el formulario del equipo (para ofrecer solo lo que se puede pedir) y el servidor, que valida al solicitar y otra vez al
// aprobar (CC4) contra el cronograma de ese momento.
//
// El árbol que se recibe es el vigente completo, con lo quitado marcado (plan.completo). Lo quitado se queda en su lugar
// y lo nuevo va al final de su padre: así ningún código cambia (respuesta 6).
import { actividadesPorPeriodo, aplanar, esHojaPlan, normalizarArbol, numerar, podarQuitados, responsables, validarPlanEquipo, type NodoPlan } from "./planTrabajo";
import { esCronogramaInvestigacion, type EtapaPlan } from "./tipos";

export type TipoCambioPlan = "reprogramar" | "agregar" | "quitar" | "modificar";

export const TIPOS_CAMBIO_PLAN: Record<TipoCambioPlan, { titulo: string; ayuda: string }> = {
  reprogramar: { titulo: "Reprogramar", ayuda: "Mover lo planificado a otros subperíodos: posponer, adelantar o repartir." },
  agregar: { titulo: "Agregar", ayuda: "Una tarea nueva que no estaba en el plan (por ejemplo, por un hallazgo)." },
  quitar: { titulo: "Quitar", ayuda: "Algo que ya no se hará. Solo si no tiene trabajo informado." },
  modificar: { titulo: "Modificar", ayuda: "Cambiar el nombre o el monto, sin moverlo de subperíodo." },
};

/** Lo que se agrega. Una macroactividad nueva lleva su primera actividad. Los id los pone el servidor. */
export interface NodoNuevo {
  id: string;
  titulo: string;
  responsable: number | null;
  montos: number[];
  documento?: string;
  actividad?: { id: string; titulo: string; responsable: number | null; montos: number[]; documento?: string };
}

export type PedidoCambio =
  | { tipo: "reprogramar"; nodoId: string; montos: number[] }
  | { tipo: "modificar"; nodoId: string; titulo: string | null; montos: number[] | null }
  | { tipo: "quitar"; nodoId: string }
  | { tipo: "agregar"; padreId: string; nuevo: NodoNuevo };

/** Lo que se guarda en solicitudes_cambio_plan.detalle: el pedido y cómo estaba el nodo al solicitarlo. */
export interface DetalleCambioPlan {
  pedido: PedidoCambio;
  antes: { codigo: string; titulo: string; montos: number[] };
}

export interface ContextoCambio {
  etapa: EtapaPlan;
  columnas: { periodo: number; sub: number | null; texto: string }[];
  /** Por columna: se puede planificar en ella (ver columnasAbiertas). */
  abiertas: boolean[];
  equipo: number[];
  rol: "lider" | "integrante";
  miId: number;
  /** Nodos con algún registro en la ejecución (aunque sea un borrador). */
  conRegistro: Set<string>;
  /** Nodos con trabajo informado: registros enviados, observados o aprobados. */
  informados: Set<string>;
  /** Nodos que ya tienen una solicitud pendiente. */
  pendientes: Set<string>;
}

const diaUTC = (f: string) => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10));
const sumarDias = (f: string, d: number) => new Date(diaUTC(f) + d * 86_400_000).toISOString().slice(0, 10);

/**
 * Columnas en las que se puede planificar con un cambio (§4.3, respuesta 10): las del período actual por calendario y
 * las de los siguientes, sin las de un período con el informe enviado o aprobado ni las que ya terminaron antes de hoy.
 */
export function columnasAbiertas(
  columnas: { periodo: number; sub: number | null }[],
  diasColumna: number[],
  periodos: { numero: number; desde: string | null }[],
  periodoActual: number,
  cerrados: Set<number>,
  hoy: string,
): boolean[] {
  return columnas.map((c, i) => {
    if (c.periodo < periodoActual || cerrados.has(c.periodo)) return false;
    const desde = periodos.find((p) => p.numero === c.periodo)?.desde;
    if (!desde) return true;
    let inicio = 0;
    for (let j = 0; j < i; j++) if (columnas[j].periodo === c.periodo) inicio += diasColumna[j] ?? 0;
    return sumarDias(desde, inicio + (diasColumna[i] ?? 1) - 1) >= hoy;
  });
}

const investigacionDe = (ctx: Pick<ContextoCambio, "etapa">) => esCronogramaInvestigacion(ctx.etapa);

/** Se reprograma una hoja: lo que se planifica y se registra. */
export const puedeReprogramar = (n: NodoPlan) => !n.quitado && esHojaPlan(n);

/** Se quita o se renombra: en proyecto, desde las macroactividades; en investigación, solo las subactividades (respuesta 5). */
export const puedeQuitar = (n: NodoPlan, etapa: EtapaPlan) =>
  !n.quitado && (esCronogramaInvestigacion(etapa) ? n.nivel === 4 && !n.componente : n.nivel >= 3);
export const puedeRenombrar = puedeQuitar;

/**
 * Bajo qué nodos se agrega (respuesta 4): en proyecto, macroactividades bajo un objetivo, actividades bajo una
 * macroactividad y subactividades bajo una actividad si la ficha las usa; en investigación, subactividades bajo un elemento.
 */
export function puedeAgregarBajo(n: NodoPlan, etapa: EtapaPlan): boolean {
  if (n.quitado) return false;
  if (esCronogramaInvestigacion(etapa)) return !!n.componente;
  return (n.nivel === 2 && !n.cierre) || n.nivel === 3 || (n.nivel === 4 && etapa.subactividades !== "no");
}

/** Nombre del nivel que se agrega bajo un nodo. */
export function nivelNuevo(padre: NodoPlan, etapa: EtapaPlan): string {
  if (esCronogramaInvestigacion(etapa)) return "subactividad";
  return padre.nivel === 2 ? "macroactividad" : padre.nivel === 3 ? "actividad" : "subactividad";
}

/** Nodo y su padre, en el árbol completo. */
function ubicar(raiz: NodoPlan, id: string): { nodo: NodoPlan; padre: NodoPlan | null; enQuitado: boolean } | null {
  const rec = (n: NodoPlan, padre: NodoPlan | null, quitado: boolean): ReturnType<typeof ubicar> => {
    const q = quitado || !!n.quitado;
    if (n.id === id) return { nodo: n, padre, enQuitado: q };
    for (const h of n.hijos) {
      const r = rec(h, n, q);
      if (r) return r;
    }
    return null;
  };
  return rec(raiz, null, false);
}

const plan = (montos: number[], columnas: number) => Array.from({ length: columnas }, (_, i) => ((montos[i] ?? 0) > 0 ? 1 : 0)).join("");

function errorMontos(nuevos: unknown, actuales: number[], ctx: ContextoCambio): string | null {
  if (!Array.isArray(nuevos) || nuevos.length !== ctx.columnas.length || !nuevos.every((m) => typeof m === "number" && Number.isFinite(m) && m >= 0 && m <= 1e9)) {
    return "Los montos recibidos no son válidos.";
  }
  const cerrada = ctx.columnas.findIndex((_, i) => !ctx.abiertas[i] && (nuevos[i] ?? 0) !== (actuales[i] ?? 0));
  if (cerrada >= 0) {
    return `${ctx.columnas[cerrada].texto} ya no admite cambios: solo se cambian el período actual y los siguientes, sin informe enviado y sin subperíodos ya pasados.`;
  }
  if (!nuevos.some((m) => m > 0)) return `Marca al menos un ${ctx.etapa.granularidad === "subperiodo" ? "subperíodo" : "período"} con monto.`;
  return null;
}

const tituloValido = (t: unknown): t is string => typeof t === "string" && t.trim().length > 0 && t.trim().length <= 500;

/**
 * Aplica el pedido al árbol completo y devuelve el nuevo árbol numerado. Al agregar bajo una hoja (un elemento o una
 * actividad sin subactividades), lo planificado en ella pasa a una primera subactividad con su mismo nombre.
 */
export function aplicarPedido(raiz: NodoPlan, pedido: PedidoCambio, etapa: EtapaPlan): NodoPlan {
  const cambiar = (n: NodoPlan, id: string, f: (x: NodoPlan) => NodoPlan): NodoPlan =>
    n.id === id ? f(n) : { ...n, hijos: n.hijos.map((h) => cambiar(h, id, f)) };
  let nuevo: NodoPlan;
  switch (pedido.tipo) {
    case "reprogramar":
      nuevo = cambiar(raiz, pedido.nodoId, (n) => ({ ...n, montos: [...pedido.montos] }));
      break;
    case "modificar":
      nuevo = cambiar(raiz, pedido.nodoId, (n) => ({
        ...n,
        ...(pedido.titulo != null ? { titulo: pedido.titulo.trim() } : {}),
        ...(pedido.montos ? { montos: [...pedido.montos] } : {}),
      }));
      break;
    case "quitar":
      nuevo = cambiar(raiz, pedido.nodoId, (n) => ({ ...n, quitado: true }));
      break;
    case "agregar": {
      const { nuevo: x } = pedido;
      nuevo = cambiar(raiz, pedido.padreId, (padre) => {
        const nivel = (padre.nivel + 1) as NodoPlan["nivel"];
        const hijo: NodoPlan = {
          id: x.id, codigo: "", nivel, titulo: x.titulo.trim(), responsable: x.responsable,
          montos: x.actividad ? [] : [...x.montos], hijos: [], agregado: true,
          ...(x.documento?.trim() ? { documento: x.documento.trim() } : {}),
        };
        if (x.actividad) {
          const a = x.actividad;
          hijo.hijos = [{
            id: a.id, codigo: "", nivel: (nivel + 1) as NodoPlan["nivel"], titulo: a.titulo.trim(), responsable: a.responsable,
            montos: [...a.montos], hijos: [], ...(a.documento?.trim() ? { documento: a.documento.trim() } : {}),
          }];
        }
        const previos = padre.hijos.length === 0 && padre.montos.some((m) => m > 0)
          ? [{ id: `${x.id}-previo`, codigo: "", nivel, titulo: padre.titulo, responsable: null, montos: [...padre.montos], hijos: [] } as NodoPlan]
          : padre.hijos;
        return { ...padre, montos: [], hijos: [...previos, hijo] };
      });
      break;
    }
  }
  return numerar(normalizarArbol(nuevo, etapa));
}

const problemasDe = (raiz: NodoPlan, ctx: ContextoCambio) =>
  validarPlanEquipo(podarQuitados(raiz), ctx.etapa, ctx.equipo, ctx.columnas.length).map((p) => p.mensaje);

/** P2: un período que tenía actividades y con el cambio se quedaría sin ninguna (los que ya estaban vacíos no cuentan). */
function periodoVaciado(antes: NodoPlan, despues: NodoPlan, columnas: { periodo: number }[]): number | null {
  const a = actividadesPorPeriodo(podarQuitados(antes), columnas);
  const d = actividadesPorPeriodo(podarQuitados(despues), columnas);
  const i = a.findIndex((n, j) => n > 0 && (d[j] ?? 0) === 0);
  return i >= 0 ? i + 1 : null;
}

/**
 * Valida el pedido contra el cronograma vigente (§4.3). Devuelve el error o, si procede, el detalle a guardar y el árbol
 * con el cambio aplicado (el que se guarda al aprobar).
 */
export function validarPedido(
  raiz: NodoPlan,
  pedido: PedidoCambio,
  ctx: ContextoCambio,
): { error: string } | { detalle: DetalleCambioPlan; arbol: NodoPlan } {
  const objetivoId = pedido.tipo === "agregar" ? pedido.padreId : pedido.nodoId;
  const lugar = ubicar(raiz, objetivoId);
  if (!lugar || lugar.enQuitado) return { error: "Ese elemento ya no está en el cronograma vigente. Recarga la página." };
  const { nodo, padre } = lugar;
  const ref = `${nodo.codigo} «${nodo.titulo}»`;
  if (ctx.rol === "integrante" && responsables(raiz).get(nodo.id) !== ctx.miId) {
    return { error: `Solo el líder o el responsable de ${ref} pueden pedir este cambio.` };
  }
  if (pedido.tipo !== "agregar" && ctx.pendientes.has(nodo.id)) return { error: `Ya hay una solicitud pendiente sobre ${ref}.` };
  const investigacion = investigacionDe(ctx);

  switch (pedido.tipo) {
    case "reprogramar": {
      if (!puedeReprogramar(nodo)) return { error: `${ref} no es una actividad que se programe por sí sola: reprograma sus ${investigacion ? "subactividades" : "actividades"}.` };
      const e = errorMontos(pedido.montos, nodo.montos, ctx);
      if (e) return { error: e };
      if (plan(pedido.montos, ctx.columnas.length) === plan(nodo.montos, ctx.columnas.length)) {
        return { error: "Sigue en los mismos subperíodos. Para cambiar solo el monto, elige «Modificar»." };
      }
      break;
    }
    case "modificar": {
      if (pedido.titulo == null && !pedido.montos) return { error: "Indica el nuevo nombre o el nuevo monto." };
      if (pedido.titulo != null) {
        if (!puedeRenombrar(nodo, ctx.etapa)) return { error: investigacion ? "Los elementos del proceso no se renombran." : "Los objetivos vienen de la propuesta y no se renombran." };
        if (!tituloValido(pedido.titulo)) return { error: "El nombre debe tener entre 1 y 500 caracteres." };
        if (pedido.titulo.trim() === nodo.titulo.trim()) return { error: "El nombre es el mismo que ya tiene." };
      }
      if (pedido.montos) {
        if (!puedeReprogramar(nodo)) return { error: `${ref} suma lo de sus hijos: cambia el monto de cada uno.` };
        const e = errorMontos(pedido.montos, nodo.montos, ctx);
        if (e) return { error: e };
        if (plan(pedido.montos, ctx.columnas.length) !== plan(nodo.montos, ctx.columnas.length)) {
          return { error: "Cambiaron los subperíodos en que se ejecuta: para eso elige «Reprogramar»." };
        }
        if (pedido.montos.every((m, i) => m === (nodo.montos[i] ?? 0)) && pedido.titulo == null) return { error: "Los montos son los mismos que ya tiene." };
      }
      break;
    }
    case "quitar": {
      if (!puedeQuitar(nodo, ctx.etapa)) {
        return { error: investigacion ? "En investigación solo se quitan subactividades: los elementos del proceso se reprograman." : "Los objetivos vienen de la propuesta y no se quitan." };
      }
      const conTrabajo = aplanar(nodo).find((n) => ctx.informados.has(n.id));
      if (conTrabajo) return { error: `${conTrabajo.codigo} ya tiene trabajo informado en la ejecución; no se puede quitar.` };
      if (padre && padre.hijos.filter((h) => !h.quitado).length <= 1) {
        return { error: `Es lo único que queda en ${padre.codigo} «${padre.titulo}»: no se puede quitar.` };
      }
      break;
    }
    case "agregar": {
      if (!puedeAgregarBajo(nodo, ctx.etapa)) return { error: `No se puede agregar bajo ${ref}.` };
      const x = pedido.nuevo;
      const macro = !investigacion && nodo.nivel === 2;
      if (!tituloValido(x.titulo)) return { error: `Escribe el nombre de la ${nivelNuevo(nodo, ctx.etapa)} (hasta 500 caracteres).` };
      if (macro && (!x.actividad || !tituloValido(x.actividad.titulo))) return { error: "Escribe el nombre de la primera actividad de la macroactividad." };
      for (const r of [x.responsable, x.actividad?.responsable]) {
        if (r == null) continue;
        if (!ctx.equipo.includes(r)) return { error: "El responsable no es parte del equipo." };
        if (ctx.rol === "integrante" && r !== ctx.miId) return { error: "Solo el líder asigna lo nuevo a otro integrante." };
      }
      const ceros = Array<number>(ctx.columnas.length).fill(0);
      const e = errorMontos(macro ? x.actividad!.montos : x.montos, ceros, ctx);
      if (e) return { error: e };
      if (nodo.hijos.length === 0 && ctx.conRegistro.has(nodo.id)) {
        return { error: `${ref} ya tiene registros en la ejecución, así que no se divide en subactividades. Agrega la tarea en otro lugar.` };
      }
      break;
    }
  }

  const arbol = aplicarPedido(raiz, pedido, ctx.etapa);
  const antes = new Set(problemasDe(raiz, ctx));
  const nuevo = problemasDe(arbol, ctx).find((m) => !antes.has(m));
  if (nuevo) return { error: `Con este cambio el plan dejaría de cumplir la ficha: ${nuevo}` };
  const vaciado = periodoVaciado(raiz, arbol, ctx.columnas);
  if (vaciado) return { error: `Con este cambio el período ${vaciado} se quedaría sin actividades: cada período lleva al menos una.` };
  return { detalle: { pedido, antes: { codigo: nodo.codigo, titulo: nodo.titulo, montos: [...nodo.montos] } }, arbol };
}

/** Columnas con monto, como texto (P1·S2, P1·S3). */
export const columnasTexto = (montos: number[], columnas: { texto: string }[]) =>
  columnas.filter((_, i) => (montos[i] ?? 0) > 0).map((c) => c.texto).join(", ") || "ninguna";

const suma = (m: number[]) => m.reduce((a, b) => a + (b || 0), 0);

/** Frase de la solicitud, para la lista, la línea de tiempo y las notificaciones. */
export function describirCambio(d: DetalleCambioPlan, columnas: { texto: string }[]): string {
  const ref = `${d.antes.codigo} «${d.antes.titulo}»`;
  const p = d.pedido;
  switch (p.tipo) {
    case "reprogramar":
      return `Reprogramar ${ref}: de ${columnasTexto(d.antes.montos, columnas)} a ${columnasTexto(p.montos, columnas)}`;
    case "quitar":
      return `Quitar ${ref}`;
    case "modificar": {
      const partes = [
        p.titulo != null ? `nombre «${p.titulo.trim()}»` : null,
        p.montos ? `monto de ${suma(d.antes.montos).toLocaleString("es-SV")} a ${suma(p.montos).toLocaleString("es-SV")}` : null,
      ].filter(Boolean);
      return `Modificar ${ref}: ${partes.join("; ")}`;
    }
    case "agregar": {
      const x = p.nuevo;
      const montos = x.actividad ? x.actividad.montos : x.montos;
      const conActividad = x.actividad ? `, con la actividad «${x.actividad.titulo.trim()}»` : "";
      return `Agregar «${x.titulo.trim()}» en ${ref}${conActividad}, en ${columnasTexto(montos, columnas)}`;
    }
  }
}

/**
 * CC5 (§4.6): tipo de cambio que se sugiere al proponer el cambio desde la bitácora. Los tipos sin sugerencia («Otro
 * acontecimiento») no llevan el enlace: un problema registrado no siempre cambia el plan.
 */
export const CAMBIO_SUGERIDO: Partial<Record<string, TipoCambioPlan>> = {
  tiempo: "reprogramar",
  alcance: "modificar",
  recursos: "modificar",
  metodologia: "modificar",
  hallazgo: "agregar",
};

/** CC5: clave del navegador donde la bitácora deja su texto para precargar la justificación (no va en la dirección). */
export const CLAVE_JUSTIFICACION = "cambio-plan-justificacion";

/** CC5: dirección de la pestaña «Plan de trabajo» del egresado con el formulario de cambio listo. */
export function enlaceProponerCambio(args: { propuestaId: number; investigacion: boolean; tipo: TipoCambioPlan; nodoId: string; registroId?: number | null; entregaId?: number | null }): string {
  const q = new URLSearchParams({ id: String(args.propuestaId) });
  if (args.investigacion) q.set("tab", "plan");
  q.set("cambio", args.tipo);
  q.set("nodo", args.nodoId);
  if (args.registroId) q.set("registro", String(args.registroId));
  if (args.entregaId) q.set("entrega", String(args.entregaId));
  return `/egresado/plan?${q.toString()}#cambios-cronograma`;
}
