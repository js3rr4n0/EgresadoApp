// Rol Auditor (specs/ROL_AUDITOR.md): piezas puras de su panel, para cliente y servidor.

export interface ValoresFiltro {
  cohorte: number | null;
  facultad: number | null;
  carrera: number | null;
  buscar: string;
}

/** AU2: URL de la lista con sus filtros y su página. */
export function hrefAuditor(v: ValoresFiltro, pagina = 1): string {
  const p = new URLSearchParams();
  if (v.cohorte) p.set("cohorte", String(v.cohorte));
  if (v.facultad) p.set("facultad", String(v.facultad));
  if (v.carrera) p.set("carrera", String(v.carrera));
  if (v.buscar.trim()) p.set("buscar", v.buscar.trim());
  if (pagina > 1) p.set("pagina", String(pagina));
  const qs = p.toString();
  return qs ? `/auditor?${qs}` : "/auditor";
}
