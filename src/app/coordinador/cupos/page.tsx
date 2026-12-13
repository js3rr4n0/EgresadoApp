import { redirect } from "next/navigation";

/**
 * VA6 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): «Cupos» ahora es una subpestaña de «Asesores y Cupos». Esta dirección se
 * conserva para enlaces viejos y lleva allá con los mismos filtros (cohorte, búsqueda y estado del cupo).
 */
export default async function CuposPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = new URLSearchParams({ vista: "cupos" });
  for (const clave of ["cohorte", "q", "estado"]) {
    const v = sp[clave];
    const valor = Array.isArray(v) ? v[0] : v;
    if (valor) q.set(clave, valor);
  }
  redirect(`/coordinador/asesores?${q.toString()}`);
}
