// Qué datos pide cada rol al crear o editar un usuario (specs/SUPERADMIN_AJUSTES.md, U3). Módulo puro: lo usan el
// formulario (para mostrar los campos) y las acciones del servidor (para validarlos).
//   - Superadministrador, Auditor y Asistencia Académica: solo los datos personales (Asistencia Académica es una
//     sola para toda la universidad).
//   - Decano: la facultad; hay uno activo por facultad (specs/CIERRE_DECANO_ASISTENCIA.md, CR1).
//   - Administrador de facultad y Coordinador: la facultad. Sus carreras y cohortes se definen en «Configuración de
//     cohortes»; en su estado base el coordinador coordina todas las carreras de su facultad.
//   - Asesor: una o varias facultades y las carreras que atiende en ellas.
//   - Egresado: facultad o sede, carrera, carnet y cohorte.

import { seOfreceEn, type CarreraConSedes } from "@/lib/carrerasSedes";

export type CamposRol = "ninguno" | "facultad" | "asesor" | "egresado";

export const CAMPOS_ROL: Record<string, CamposRol> = {
  admin: "ninguno",
  auditor: "ninguno",
  asistencia_academica: "ninguno",
  decanato: "facultad",
  decano: "facultad",
  coordinador: "facultad",
  asesor: "asesor",
  egresado: "egresado",
};

/** Una línea por rol, para el selector del formulario. */
export const AYUDA_ROL: Record<string, string> = {
  admin: "Administra todo el sistema.",
  decanato: "Administra una facultad. Su cohorte se configura en «Configuración de cohortes».",
  coordinador: "Coordina una facultad; en su estado base, todas sus carreras.",
  asesor: "Asesora trabajos en una o varias facultades.",
  egresado: "Hace su trabajo de graduación.",
  auditor: "Consulta, en solo lectura, los expedientes concluidos.",
  decano: "Autoriza las etapas institucionales de su facultad: presentaciones de revisión, dictámenes y bajas.",
  asistencia_academica: "Recibe los expedientes físicos de toda la universidad y emite la constancia de recepción.",
};

export interface DatosRol {
  facultadId: number | null;
  carreraId: number | null;
  carrerasAsignadas: number[] | null;
  carnet: string | null;
  cohorte: string | null;
}

interface Entrada {
  rol: string;
  facultadId: number | null;
  carreraId: number | null;
  carrerasAsignadas: number[];
  carnet: string;
  cohorte: string;
}

type Carrera = CarreraConSedes & { id: number };

/**
 * Valida los datos del rol y devuelve lo que se guarda (lo que el rol no usa queda en null) o el primer error.
 * `facultadesValidas` y `carreras` son las que existen; `ciclos`, los nombres de las cohortes.
 */
export function validarDatosRol(
  e: Entrada,
  ctx: { facultadesValidas: number[]; carreras: Carrera[]; ciclos: string[] },
): { ok: true; datos: DatosRol } | { ok: false; error: string } {
  const campos = CAMPOS_ROL[e.rol];
  if (!campos) return { ok: false, error: "Rol no válido." };
  const vacio: DatosRol = { facultadId: null, carreraId: null, carrerasAsignadas: null, carnet: null, cohorte: null };
  const facultadOk = e.facultadId !== null && ctx.facultadesValidas.includes(e.facultadId);

  if (campos === "ninguno") return { ok: true, datos: vacio };

  if (campos === "facultad") {
    if (!facultadOk) return { ok: false, error: "Elige la facultad." };
    return { ok: true, datos: { ...vacio, facultadId: e.facultadId } };
  }

  if (campos === "asesor") {
    const ids = [...new Set(e.carrerasAsignadas)];
    if (!facultadOk) return { ok: false, error: "Elige al menos una facultad." };
    if (ids.length === 0) return { ok: false, error: "Marca al menos una carrera que atiende el asesor." };
    if (ids.some((id) => !ctx.carreras.some((c) => c.id === id))) return { ok: false, error: "Una de las carreras no existe." };
    return { ok: true, datos: { ...vacio, facultadId: e.facultadId, carrerasAsignadas: ids } };
  }

  // Egresado
  if (!facultadOk) return { ok: false, error: "Elige la facultad o sede donde estudia." };
  const carrera = ctx.carreras.find((c) => c.id === e.carreraId);
  if (!carrera) return { ok: false, error: "Elige la carrera." };
  if (!seOfreceEn(carrera, e.facultadId)) return { ok: false, error: "Esa carrera no se ofrece en la facultad elegida." };
  if (!e.carnet.trim()) return { ok: false, error: "Escribe el carnet." };
  if (!ctx.ciclos.includes(e.cohorte)) return { ok: false, error: "Elige la cohorte." };
  return { ok: true, datos: { ...vacio, facultadId: e.facultadId, carreraId: carrera.id, carnet: e.carnet.trim(), cohorte: e.cohorte } };
}

/**
 * Facultades de un asesor (U3/U4): su facultad principal y la facultad propia de cada carrera que atiende, sin
 * repetir y en ese orden. Las sedes no cuentan solas: una carrera de Ingeniería que también se ofrece en Ilobasco no
 * hace que el asesor sea de Ilobasco; para eso Ilobasco debe ser su facultad principal o tener una carrera propia de allí.
 */
export function facultadesDelAsesor(facultadId: number | null, ids: number[], carreras: Carrera[]): number[] {
  const salida: number[] = typeof facultadId === "number" ? [facultadId] : [];
  for (const id of ids) {
    const f = carreras.find((x) => x.id === id)?.facultadId;
    if (typeof f === "number" && !salida.includes(f)) salida.push(f);
  }
  return salida;
}
