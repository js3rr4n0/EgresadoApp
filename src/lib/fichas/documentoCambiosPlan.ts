// Cambios al cronograma en los documentos (CC6, specs/CAMBIOS_CRONOGRAMA.md §4.7). Cuando el plan tuvo cambios
// aprobados, el cronograma del informe final y el cronograma para firmar se dividen en tres partes:
// - el cronograma original (■ desde el plan aprobado),
// - el cronograma final ejecutado (el vigente con ■ planificado y ● ejecutado, y qué cambió en cada fila),
// - las modificaciones autorizadas (fecha, cambio, justificación y quién lo aprobó).
// Sin cambios aprobados, el cronograma sigue siendo el comparado de siempre. Módulo puro.
import type { BloqueDocumento } from "./documentoInformeFinal";
import { bloquesCronogramaComparado } from "./documentoProtocolo";
import { aplanar, cambiosFrenteAlOriginal, totalesNodo, type CambioNodo, type NodoPlan } from "./planTrabajo";

/** Un cambio aprobado, ya descrito con `describirCambio`. */
export interface ModificacionAutorizada {
  /** Fecha de aprobación (AAAA-MM-DD). */
  fecha: string;
  descripcion: string;
  justificacion: string;
  aprobadoPor: string | null;
  /** Respuesta del asesor al aprobar, si la dio. */
  respuesta: string | null;
}

const CAMBIO_FILA: Record<CambioNodo, string> = {
  agregado: "Agregado",
  quitado: "Quitado",
  reprogramado: "Reprogramado",
  modificado: "Modificado",
};

const fechaLarga = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric" });

const titulosColumna = (nodos: NodoPlan[]) => (nodos.some((n) => n.componente) ? "Objetivo, elemento del proceso o subactividad" : "Objetivo, macroactividad o actividad");
const sangria = (n: NodoPlan) => `${n.nivel === 3 ? "  " : n.nivel === 4 ? "    " : ""}${n.titulo || "Sin título"}`;

/** Tabla de las modificaciones autorizadas, en orden de aprobación. */
export function bloquesModificacionesAutorizadas(mods: ModificacionAutorizada[], vacio: string): BloqueDocumento[] {
  if (mods.length === 0) return [{ tipo: "parrafos", parrafos: [vacio] }];
  const orden = [...mods].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return [{
    tipo: "tabla",
    columnas: ["Fecha de aprobación", "Modificación", "Justificación", "Aprobada por"],
    filas: orden.map((m) => [fechaLarga(m.fecha), m.descripcion, m.justificacion, [m.aprobadoPor ?? "Asesor designado", m.respuesta ? `(${m.respuesta})` : ""].filter(Boolean).join(" ")]),
  }];
}

/**
 * Cronograma del documento. «original» es el plan aprobado; «completo», el vigente con lo quitado (CC2). Con cambios
 * aprobados devuelve las tres partes; si no, el cronograma original y ejecutado de siempre (sobre el vigente).
 */
export function bloquesCronogramaConCambios(args: {
  original: NodoPlan | null;
  completo: NodoPlan;
  columnas: { periodo: number }[];
  registros: { nodoId: string; periodo: number; estado: string }[];
  modificaciones: ModificacionAutorizada[];
}): BloqueDocumento[] {
  const { original, completo, columnas, registros, modificaciones } = args;
  const cambios = original ? cambiosFrenteAlOriginal(original, completo, columnas.length) : new Map<string, CambioNodo>();
  if (!original || (cambios.size === 0 && modificaciones.length === 0)) return bloquesCronogramaComparado(completo, columnas, registros);

  const periodos = [...new Set(columnas.map((c) => c.periodo))].sort((a, b) => a - b);
  const planificado = (n: NodoPlan, p: number) => {
    const totales = totalesNodo(n, columnas.length);
    return columnas.some((c, i) => c.periodo === p && (totales[i] ?? 0) > 0);
  };
  const validos = registros.filter((r) => r.estado === "enviado" || r.estado === "aprobado");
  const ids = (n: NodoPlan): string[] => [n.id, ...n.hijos.flatMap(ids)];

  // Cronograma original: lo aprobado en el plan de trabajo, sin lo ejecutado.
  const nodosOriginal = aplanar(original).filter((n) => n.nivel >= 2 && n.nivel <= 4);
  const filasOriginal = nodosOriginal.map((n) => [n.codigo, sangria(n), ...periodos.map((p) => (planificado(n, p) ? "■" : ""))]);

  // Cronograma final ejecutado: el vigente; lo quitado queda con su código, sin ■ y con lo que sí se alcanzó a ejecutar.
  const nodosFinal = aplanar(completo).filter((n) => n.nivel >= 2 && n.nivel <= 4);
  const bajoQuitado = new Set(aplanar(completo).filter((n) => n.quitado).flatMap((n) => ids(n)));
  const filasFinal = nodosFinal.map((n) => {
    const propios = new Set(ids(n));
    const quitado = bajoQuitado.has(n.id);
    return [
      n.codigo,
      sangria(n),
      ...periodos.map((p) => `${!quitado && planificado(n, p) ? "■" : ""}${validos.some((r) => r.periodo === p && propios.has(r.nodoId)) ? "●" : ""}`),
      cambios.has(n.id) ? CAMBIO_FILA[cambios.get(n.id)!] : quitado ? "Quitado" : "",
    ];
  });

  return [
    { tipo: "parrafos", parrafos: ["El cronograma tuvo modificaciones autorizadas por el asesor durante la ejecución. Se presentan el cronograma original, el cronograma final ejecutado y las modificaciones."] },
    { tipo: "parrafos", parrafos: ["Cronograma original (■: período planificado en el plan de trabajo aprobado)."] },
    { tipo: "tabla", columnas: ["Código", titulosColumna(nodosOriginal), ...periodos.map((p) => `P${p}`)], filas: filasOriginal },
    { tipo: "parrafos", parrafos: ["Cronograma final ejecutado (■: período planificado después de las modificaciones; ●: período con actividades registradas; ■●: se ejecutó en el período planificado). Lo quitado conserva su código y queda sin ■."] },
    { tipo: "tabla", columnas: ["Código", titulosColumna(nodosFinal), ...periodos.map((p) => `P${p}`), "Cambio"], filas: filasFinal },
    { tipo: "parrafos", parrafos: ["Modificaciones autorizadas al cronograma original."] },
    ...bloquesModificacionesAutorizadas(modificaciones, "No hay modificaciones autorizadas registradas."),
  ];
}
