import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { getBitacoraPropuesta } from "@/app/actions/bitacora";
import { DESCRIPCION_BITACORA, leerFiltroBitacora, type FiltroBitacora } from "@/lib/bitacoraEventos";
import BitacoraLista from "@/components/BitacoraLista";
import EncabezadoCoordinacion from "@/components/coordinador/EncabezadoCoordinacion";

export default async function BitacoraEgresadoCoordinadorPage({
  params,
  searchParams,
}: {
  params: Promise<{ propuestaId: string }>;
  searchParams: Promise<{ filtro?: string; pagina?: string }>;
}) {
  const session = await getSession();
  if (!session || (session.rol !== "coordinador" && session.rol !== "admin" && session.rol !== "decanato")) redirect("/login");

  const { propuestaId } = await params;
  const id = Number(propuestaId);
  if (!Number.isFinite(id)) notFound();

  const sp = await searchParams;
  const filtro = leerFiltroBitacora(sp.filtro);
  const res = await getBitacoraPropuesta(id, filtro, Number(sp.pagina) || 1);
  const href = (f: FiltroBitacora, p?: number) =>
    `/coordinador/seguimiento/bitacora/${id}?filtro=${f}${p && p > 1 ? `&pagina=${p}` : ""}`;

  return (
    <div className="space-y-6">
      <EncabezadoCoordinacion
        titulo="Bitácora del proceso"
        extra={
          <Link href="/coordinador/seguimiento" className="inline-block rounded-lg border border-rose-300/60 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20">
            Volver al seguimiento
          </Link>
        }
      >
        {res.success && res.egresado ? `${res.egresado.nombreCompleto} (${res.egresado.carnet})` : ""}
        {res.success && res.asesor ? (
          <>
            {" · Asesor: "}
            <Link href={`/coordinador/seguimiento/asesor/${res.asesor.id}`} className="font-semibold text-white underline">
              {res.asesor.nombreCompleto}
            </Link>
          </>
        ) : null}
        . {DESCRIPCION_BITACORA}
      </EncabezadoCoordinacion>

      {!res.success || !res.eventos ? (
        <div className="p-5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm font-bold">{res.error}</div>
      ) : (
        <BitacoraLista
          eventos={res.eventos}
          filtro={filtro}
          pagina={res.pagina!}
          totalPaginas={res.totalPaginas!}
          total={res.total!}
          construirHref={href}
        />
      )}
    </div>
  );
}
