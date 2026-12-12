import { redirect } from "next/navigation";
import Link from "next/link";
import PropuestasTable from "./PropuestasTable";
import { alcanceAdmin } from "@/lib/permisos";
import PropuestasEliminadas from "@/components/revisarPropuesta/PropuestasEliminadas";
import FiltrosGestionPropuestas from "@/components/admin/FiltrosGestionPropuestas";
import Paginacion, { paginar } from "@/components/Paginacion";
import { carrerasFiltro, facultadesFiltro } from "@/lib/expedienteAuditorServidor";
import { cohortesGestion, filasGestion } from "@/lib/gestionPropuestasServidor";
import { atraso, contarEtapas, ETAPAS, filtrarEtapa, filtrarSinEtapa, hrefGestion, leerValores, type ValoresGestion } from "@/lib/gestionPropuestas";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { clasesBoton } from "@/components/ui/Boton";
import { CLASES_TONO } from "@/lib/tonos";

export const dynamic = "force-dynamic";

const TAMANO_PAGINA = 20;

export default async function AdminPropuestasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Superadministrador: todas. Administrador de facultad (C3): las de su facultad (facultad del egresado).
  const alcance = await alcanceAdmin();
  if (!alcance) redirect("/login");

  // GP1 (specs/GESTION_PROPUESTAS_ADMIN.md): los filtros vienen de la dirección; por defecto, las cohortes activas.
  const { pagina, ...leidos } = leerValores(await searchParams);
  const [filas, cohortes, facultades] = await Promise.all([
    filasGestion(alcance.superadmin ? null : alcance.facultadId),
    cohortesGestion(),
    alcance.superadmin ? facultadesFiltro() : Promise.resolve(null),
  ]);
  // El de facultad no elige facultad; la carrera solo vale dentro de la facultad (la elegida o la suya).
  const facultad = facultades ? (facultades.some((f) => f.id === leidos.facultad) ? leidos.facultad : null) : null;
  const facultadCarreras = facultades ? facultad : alcance.facultadId;
  const carreras = facultadCarreras ? await carrerasFiltro(facultadCarreras) : [];
  const valores: ValoresGestion = {
    ...leidos,
    cohorte: typeof leidos.cohorte === "number" && !cohortes.some((c) => c.id === leidos.cohorte) ? "activas" : leidos.cohorte,
    facultad,
    carrera: carreras.some((c) => c.id === leidos.carrera) ? leidos.carrera : null,
  };

  const hoy = hoyISOElSalvador();
  const sinEtapa = filtrarSinEtapa(filas, valores, hoy);
  // GP4: atrasadas con los demás filtros (sin el de «solo atrasadas» ni la etapa)
  const atrasadas = filtrarSinEtapa(filas, { ...valores, atrasadas: false }, hoy).filter((f) => atraso(f, hoy) === "atrasada").length;
  const cuenta = contarEtapas(sinEtapa);
  const visibles = filtrarEtapa(sinEtapa, valores.etapa);
  const { items, paginaActual, totalPaginas } = paginar(visibles, pagina, TAMANO_PAGINA);

  const pestanas = [{ clave: "" as const, nombre: "Todas las etapas" }, ...ETAPAS];
  const cohorteElegida = typeof valores.cohorte === "number" ? cohortes.find((c) => c.id === valores.cohorte) : null;
  const deCohorte =
    valores.cohorte === "activas"
      ? `de las ${cohortes.filter((c) => c.activa).length} cohortes activas`
      : valores.cohorte === "todas"
        ? "de todas las cohortes"
        : `de la cohorte ${cohorteElegida?.nombre}${cohorteElegida?.activa ? ` (${cohorteElegida.fase.toLowerCase()})` : ", cerrada"}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-card-dark tracking-tight">
          Gestión de Propuestas
        </h1>
        <p className="text-muted mt-2">
          {alcance.superadmin
            ? "Filtra, revisa, gestiona borradores y asigna las propuestas según la configuración de cada cohorte."
            : `Propuestas de egresados de ${alcance.facultadNombre}.`}
        </p>
      </div>

      <FiltrosGestionPropuestas valores={valores} cohortes={cohortes} facultades={facultades} carreras={carreras} />

      <div className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        {/* Etapas: los borradores quedan fuera de «Todas las etapas» (respuesta 3 del spec) */}
        <nav className="flex overflow-x-auto border-b border-border [scrollbar-width:thin]" aria-label="Etapas">
          {pestanas.map((p) => {
            const activa = valores.etapa === p.clave;
            const n = cuenta[p.clave];
            const tocan = p.clave === "por_asignar" && n > 0;
            return (
              <Link
                key={p.clave || "todas"}
                href={hrefGestion({ ...valores, etapa: p.clave })}
                aria-current={activa ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activa ? "border-identidad text-identidad" : "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
              >
                {p.nombre}
                <span className={`rounded-full border px-2 py-px text-[11px] font-semibold ${tocan ? `${CLASES_TONO.accion.texto} ${CLASES_TONO.accion.fondo} ${CLASES_TONO.accion.borde}` : "border-border bg-gray-50 text-gray-700"}`}>
                  {n}
                </span>
              </Link>
            );
          })}
        </nav>

        <p className="px-4 py-3 text-sm text-gray-700 lg:px-6">
          <span className="font-semibold">{visibles.length} {visibles.length === 1 ? "propuesta" : "propuestas"}</span> {deCohorte}
          {valores.etapa === "" && cuenta.borrador > 0 && !valores.atrasadas && <> · sin contar {cuenta.borrador} en borrador</>}.
          {valores.atrasadas ? (
            <>
              {" "}Solo las atrasadas: enviadas y sin aprobar después de la fecha límite de su cohorte.{" "}
              <Link href={hrefGestion({ ...valores, atrasadas: false })} className={clasesBoton("enlace")}>Ver todas</Link>
            </>
          ) : (
            atrasadas > 0 && (
              <>
                {" "}<span className="font-semibold text-estado-urgente">{atrasadas} {atrasadas === 1 ? "atrasada" : "atrasadas"}</span>{" "}
                <Link href={hrefGestion({ ...valores, etapa: "", atrasadas: true })} className={clasesBoton("enlace")}>Ver solo esas</Link>
              </>
            )
          )}
        </p>

        <PropuestasTable filas={items} hoy={hoy} />

        <div className="px-4 pb-3 lg:px-6">
          <Paginacion paginaActual={paginaActual} totalPaginas={totalPaginas} totalElementos={visibles.length} tamanoPagina={TAMANO_PAGINA} construirHref={(p) => hrefGestion(valores, p)} />
        </div>
      </div>

      {/* A5: registro de eliminadas (solo superadministrador) */}
      {alcance.superadmin && <PropuestasEliminadas />}
    </div>
  );
}
