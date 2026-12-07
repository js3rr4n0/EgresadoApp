// AU2 (specs/ROL_AUDITOR.md): trabajos concluidos (informe final aprobado) de las cohortes cerradas, con filtros
// Cohorte → Facultad → Carrera y una fila por egresado con sus datos de identificación. Solo lectura.
import FiltrosAuditor from "@/components/auditor/FiltrosAuditor";
import { hrefAuditor, type ValoresFiltro } from "@/lib/auditor";
import Paginacion, { paginar } from "@/components/Paginacion";
import { clasesBoton } from "@/components/ui/Boton";
import { carrerasFiltro, cohortesCerradas, egresadosConcluidos, facultadesFiltro, filtrarConcluidos } from "@/lib/expedienteAuditorServidor";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";

const TAMANO_PAGINA = 20;

const numero = (v: string | undefined) => (v && /^\d+$/.test(v) ? Number(v) : null);

export default async function AuditorPage({ searchParams }: { searchParams: Promise<{ cohorte?: string; facultad?: string; carrera?: string; buscar?: string; pagina?: string }> }) {
  const sp = await searchParams;
  const [cohortes, facultades] = await Promise.all([cohortesCerradas(), facultadesFiltro()]);

  const encabezado = (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Trabajos concluidos</h1>
      <p className="mt-1 text-sm text-gray-600">
        Trabajos de graduación con el informe final aprobado, de las cohortes que ya cerraron su período administrativo.
        Elige la cohorte y, si quieres, la facultad y la carrera. Solo lectura.
      </p>
    </div>
  );

  if (!cohortes.length) {
    return (
      <div className="space-y-4">
        {encabezado}
        <p className="rounded-xl border border-dashed border-border bg-white py-10 text-center text-sm text-gray-600">Todavía no hay cohortes cerradas.</p>
      </div>
    );
  }

  // Por defecto, la cohorte cerrada más reciente. La carrera solo vale con su facultad.
  const cohorte = cohortes.find((c) => c.id === numero(sp.cohorte)) ?? cohortes[0];
  const facultad = facultades.some((f) => f.id === numero(sp.facultad)) ? numero(sp.facultad) : null;
  const carreras = facultad ? await carrerasFiltro(facultad) : [];
  const carrera = carreras.some((c) => c.id === numero(sp.carrera)) ? numero(sp.carrera) : null;
  const valores: ValoresFiltro = { cohorte: cohorte.id, facultad, carrera, buscar: sp.buscar ?? "" };

  const filas = filtrarConcluidos(await egresadosConcluidos(cohorte.id), { facultad, carrera, buscar: valores.buscar });
  const { items, paginaActual, totalPaginas } = paginar(filas, Number(sp.pagina) || 1, TAMANO_PAGINA);
  const lugar = [facultades.find((f) => f.id === facultad)?.nombre, carreras.find((c) => c.id === carrera)?.nombre].filter(Boolean).join(" · ");

  return (
    <div className="space-y-4">
      {encabezado}
      <FiltrosAuditor valores={valores} cohortes={cohortes} facultades={facultades} carreras={carreras} />

      <p className="text-sm text-gray-700">
        <span className="font-semibold">{filas.length} {filas.length === 1 ? "egresado" : "egresados"}</span> con trabajo concluido en{" "}
        <span className="font-semibold">{cohorte.nombre}</span>
        {lugar ? ` · ${lugar}` : ""}. La cohorte cerró el {fechaCorta(cohorte.cierre)}.
      </p>

      {filas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-white py-10 text-center text-sm text-gray-600">
          {valores.buscar.trim()
            ? "Ningún egresado coincide con la búsqueda."
            : `No hay trabajos concluidos en esta cohorte${lugar ? " para esa facultad o carrera" : ""}.`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-b border-border bg-gray-50 text-[11px] font-bold uppercase tracking-wide text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-3">Egresado</th>
                <th scope="col" className="px-4 py-3">Carrera</th>
                <th scope="col" className="px-4 py-3">Modalidad</th>
                <th scope="col" className="px-4 py-3">Asesor</th>
                <th scope="col" className="px-4 py-3">Coordinador</th>
                <th scope="col" className="px-4 py-3">Inicio</th>
                <th scope="col" className="px-4 py-3">Conclusión</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Expediente</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((f) => (
                <tr key={`${f.propuestaId}-${f.egresadoId}`} className="align-top">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-900">{f.nombre}</p>
                    <p className="text-xs text-gray-600">{f.carnet ?? "Sin carnet"}</p>
                    {f.companeros.length > 0 && <p className="mt-0.5 text-xs text-gray-500">En equipo con {f.companeros.join(", ")}</p>}
                  </td>
                  <td className="px-4 py-3 text-gray-800">{f.carrera ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-800">{NOMBRE_MODALIDAD[f.modalidad] ?? f.modalidad}</td>
                  <td className="px-4 py-3 text-gray-800">{f.asesor ?? "—"}</td>
                  <td className="px-4 py-3 text-gray-800">{f.coordinador ?? <span className="text-gray-500">Sin coordinador</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-800">{f.inicio ? fechaCorta(f.inicio) : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-800">{f.conclusion ? fechaCorta(f.conclusion) : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <a href={`/auditor/expediente/${f.propuestaId}`} className={`${clasesBoton("secundario")} whitespace-nowrap`}>Ver expediente</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-3">
            <Paginacion paginaActual={paginaActual} totalPaginas={totalPaginas} totalElementos={filas.length} tamanoPagina={TAMANO_PAGINA} construirHref={(p) => hrefAuditor(valores, p)} />
          </div>
        </div>
      )}
    </div>
  );
}
