import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { getBitacoraAsesor } from "@/app/actions/bitacora";
import { leerFiltroBitacora, type FiltroBitacora } from "@/lib/bitacoraEventos";
import BitacoraLista from "@/components/BitacoraLista";
import EncabezadoCoordinacion from "@/components/coordinador/EncabezadoCoordinacion";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";

export default async function BitacoraAsesorCoordinadorPage({
  params,
  searchParams,
}: {
  params: Promise<{ asesorId: string }>;
  searchParams: Promise<{ filtro?: string; pagina?: string }>;
}) {
  const session = await getSession();
  if (!session || (session.rol !== "coordinador" && session.rol !== "admin" && session.rol !== "decanato")) redirect("/login");

  const { asesorId } = await params;
  const id = Number(asesorId);
  if (!Number.isFinite(id)) notFound();

  const sp = await searchParams;
  const filtro = leerFiltroBitacora(sp.filtro);
  const res = await getBitacoraAsesor(id, filtro, Number(sp.pagina) || 1);
  const href = (f: FiltroBitacora, p?: number) => `/coordinador/seguimiento/asesor/${id}?filtro=${f}${p && p > 1 ? `&pagina=${p}` : ""}`;
  const egresadoPorPropuesta = res.success ? Object.fromEntries(res.egresados.map((e) => [e.propuestaId, e.nombreCompleto])) : {};

  return (
    <div className="space-y-6">
      <EncabezadoCoordinacion
        titulo={`Bitácora del asesor${res.success && res.asesor ? `: ${res.asesor.nombreCompleto}` : ""}`}
        extra={
          <Link href="/coordinador/seguimiento?etapa=asesores" className="inline-block rounded-lg border border-white/30 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20">
            Volver al seguimiento
          </Link>
        }
      >
        Lo registrado en todos los procesos que atiende el asesor, de pasantía, proyecto e investigación.
      </EncabezadoCoordinacion>

      {!res.success || !res.eventos ? (
        <div className="rounded-xl border border-estado-urgente-borde bg-estado-urgente-fondo p-5 text-sm font-bold text-estado-urgente">{res.error}</div>
      ) : (
        <>
          {res.egresados && res.egresados.length > 0 && (
            <div className="bg-white border border-border rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold uppercase text-slate-400">Procesos:</span>
              {res.egresados.map((e) => (
                <Link
                  key={e.propuestaId}
                  href={`/coordinador/seguimiento/${e.propuestaId}?pestana=historico`}
                  className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-slate-700 hover:bg-slate-100"
                >
                  {e.nombreCompleto} · {NOMBRE_MODALIDAD[e.tipo] ?? e.tipo} N.º {e.numero}
                </Link>
              ))}
            </div>
          )}
          <BitacoraLista
            eventos={res.eventos}
            filtro={filtro}
            pagina={res.pagina!}
            totalPaginas={res.totalPaginas!}
            total={res.total!}
            construirHref={href}
            egresadoPorPropuesta={egresadoPorPropuesta}
          />
        </>
      )}
    </div>
  );
}
