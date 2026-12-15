// CC8 (specs/CAMBIOS_CRONOGRAMA.md): cronograma original de la pasantía, el que aprobó el asesor. La pasantía no guarda
// una copia: se reconstruye deshaciendo los cambios aprobados, del último al primero, igual que se aplicaron
// (`responderSolicitudCambioActividad`): la renumeración del período queda compacta después de cada paso.
// Lógica pura: la usan el servidor y las pruebas.

export interface ActividadCronogramaPasantia {
  id: number;
  periodo: number;
  semana: number;
  numero: number;
  eliminada: boolean;
  esNueva: boolean;
  titulo: string | null;
}

export interface CambioAprobadoPasantia {
  tipo: string; // agregar, eliminar, posponer, reubicar (modificar ya no se usa)
  actividadId: number | null;
  intercambioId: number | null;
  periodoDestino: number | null;
  semanaDestino: number | null;
  tituloPropuesto: string | null;
  /** Código antes del cambio («1.2.7»); null en solicitudes viejas que no lo guardaron. */
  origen: string | null;
  /** Orden en que se aprobaron (fecha de revisión). */
  revisado: Date | string | null;
}

export interface ResultadoOriginal {
  /** Actividades del original con su posición original. */
  actividades: { id: number; periodo: number; semana: number; numero: number }[];
  /** Cambios que no se pudieron deshacer (sin origen o sin la actividad agregada). */
  sinDeshacer: number;
}

const posicion = (codigo: string | null) => {
  const m = codigo?.match(/^(\d+)\.(\d+)\.(\d+)$/);
  return m ? { periodo: Number(m[1]), semana: Number(m[2]), numero: Number(m[3]) } : null;
};

export function reconstruirOriginal(acts: ActividadCronogramaPasantia[], cambios: CambioAprobadoPasantia[]): ResultadoOriginal {
  const estado = new Map(acts.map((a) => [a.id, { ...a, prioridad: 0 }]));
  let sinDeshacer = 0;

  // Cada período conserva su numeración: seguida en todo el período (la de `renumerarMes`) o desde 1 en cada subperíodo
  // (datos cargados antes). Se decide con el cronograma de hoy: si todos los subperíodos después del primero empiezan en 1.
  const porSubperiodo = new Set<number>();
  for (const p of new Set(acts.map((a) => a.periodo))) {
    const minimo = new Map<number, number>();
    for (const a of acts) if (!a.eliminada && a.periodo === p) minimo.set(a.semana, Math.min(minimo.get(a.semana) ?? Infinity, a.numero));
    const semanas = [...minimo.keys()].sort((x, y) => x - y);
    if (semanas.length > 1 && semanas.slice(1).every((s) => minimo.get(s) === 1)) porSubperiodo.add(p);
  }

  // Renumera el período como `renumerarMes`. Una actividad que vuelve a su lugar va antes de la que hoy tiene su número.
  const renumerar = (periodo: number) => {
    const vigentes = [...estado.values()]
      .filter((a) => !a.eliminada && a.periodo === periodo)
      .sort((a, b) => a.semana - b.semana || a.numero - b.numero || b.prioridad - a.prioridad || a.id - b.id);
    let n = 0;
    vigentes.forEach((a, i) => {
      n = porSubperiodo.has(periodo) && i > 0 && vigentes[i - 1].semana !== a.semana ? 1 : n + 1;
      a.numero = n;
      a.prioridad = 0;
    });
  };

  const tiempo = (c: CambioAprobadoPasantia) => (c.revisado ? new Date(c.revisado).getTime() : 0);
  const orden = [...cambios].sort((a, b) => tiempo(b) - tiempo(a));
  for (const c of orden) {
    const act = c.actividadId ? estado.get(c.actividadId) : undefined;
    const periodos = new Set<number>();
    if (c.tipo === "agregar") {
      const agregada = [...estado.values()]
        .filter((a) => !a.eliminada && a.esNueva && a.periodo === c.periodoDestino && a.semana === c.semanaDestino && (a.titulo ?? "") === (c.tituloPropuesto ?? ""))
        .sort((a, b) => b.id - a.id)[0];
      if (!agregada) { sinDeshacer++; continue; }
      estado.delete(agregada.id);
      periodos.add(agregada.periodo);
    } else if (c.tipo === "eliminar") {
      if (!act) { sinDeshacer++; continue; }
      // La baja es lógica: la actividad conserva la posición que tenía al eliminarse.
      act.eliminada = false;
      act.prioridad = 1;
      periodos.add(act.periodo);
    } else if (c.tipo === "reubicar" && c.intercambioId) {
      const otra = estado.get(c.intercambioId);
      if (!act || !otra) { sinDeshacer++; continue; }
      const p = { periodo: act.periodo, semana: act.semana, numero: act.numero };
      Object.assign(act, { periodo: otra.periodo, semana: otra.semana, numero: otra.numero });
      Object.assign(otra, p);
      periodos.add(act.periodo).add(otra.periodo);
    } else if (c.tipo === "posponer" || c.tipo === "reubicar") {
      const antes = posicion(c.origen);
      if (!act || !antes) { sinDeshacer++; continue; }
      periodos.add(act.periodo);
      Object.assign(act, antes);
      act.prioridad = 1;
      periodos.add(act.periodo);
    }
    for (const p of periodos) renumerar(p);
  }

  return {
    actividades: [...estado.values()]
      .filter((a) => !a.eliminada)
      .sort((a, b) => a.periodo - b.periodo || a.semana - b.semana || a.numero - b.numero)
      .map(({ id, periodo, semana, numero }) => ({ id, periodo, semana, numero })),
    sinDeshacer,
  };
}
