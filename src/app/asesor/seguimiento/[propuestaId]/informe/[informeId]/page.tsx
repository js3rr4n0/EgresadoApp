import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { redirect, notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { formatearFechaHoraElSalvador, esInformeFinal } from "@/lib/periodosPasantia";
import { leerCartaFinalizacion } from "@/lib/informeFinal";
import { getEnvioInformeMensual } from "@/app/actions/informesMensuales";
import { getNotasSeguimiento } from "@/app/actions/comentariosAsesor";
import { getInformeVisita } from "@/app/actions/informeVisita";
import { leerComentarios, validarComentariosCompletos, leerNotaSemanal } from "@/lib/comentariosAsesor";
import RevisionInformeClient from "./RevisionInformeClient";

export default async function RevisionInformePage({
  params,
}: {
  params: Promise<{ propuestaId: string; informeId: string }>;
}) {
  const session = await getSession();
  if (!session || session.rol !== "asesor") {
    redirect("/login");
  }

  const { propuestaId, informeId } = await params;
  const id = Number(informeId);
  if (!Number.isFinite(id)) notFound();

  const res = await getEnvioInformeMensual(id);
  if (!res.success || !res.informe || !res.actividadesMes) {
    return (
      <div className="p-5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm font-bold">
        {res.error || "No se pudo cargar el informe."}
      </div>
    );
  }

  const [notasRes, visitaRes] = await Promise.all([
    getNotasSeguimiento(Number(propuestaId)),
    res.informe.numero === 3 ? getInformeVisita(Number(propuestaId)) : Promise.resolve(null),
  ]);
  const notasSemanales =
    notasRes.success && notasRes.notas
      ? notasRes.notas.filter((n) => n.periodo === res.informe!.numero).map((n) => leerNotaSemanal(n.semana, n.respuestas, n.nota))
      : [];
  const comentarios = leerComentarios(res.informe.comentariosDecanato);
  const visita =
    res.informe.numero === 3
      ? { requerida: true, completada: !!(visitaRes && visitaRes.success && visitaRes.visita?.estado === "completado") }
      : { requerida: false, completada: true };

  // Entrega W2: informes y páginas mínimas de la ficha de la pasantía (fase 1: 5 y 20).
  const reglas = await reglasPasantiaDePropuesta(res.informe.propuestaId);
  const carta = leerCartaFinalizacion(res.informe.cartaFinalizacion);
  return (
    <RevisionInformeClient
      cartaFinal={
        esInformeFinal(res.informe.numero, reglas.periodos) && reglas.documentoFinal.anexos.some((a) => a.clave === "carta" && a.activo)
          ? { carta: carta ? { nombre: carta.nombre, url: carta.url } : null, verificada: !!res.informe.cartaFinalizacionVerificadaEn }
          : null
      }
      propuestaId={Number(propuestaId)}
      informe={{
        id: res.informe.id,
        numero: res.informe.numero,
        estado: res.informe.estado,
        fechaLimite: res.informe.fechaLimite,
        enviadoEn: formatearFechaHoraElSalvador(res.informe.enviadoEn),
        cumplimiento: res.informe.cumplimiento,
        comentarioAsesor: res.informe.comentarioAsesor,
        totalInformes: reglas.periodos,
      }}
      periodo={res.periodo ? { inicio: res.periodo.inicio, fin: res.periodo.fin } : null}
      actividades={res.actividadesMes}
      comentarios={comentarios}
      comentariosCompletos={validarComentariosCompletos(comentarios).length === 0}
      notasSemanales={notasSemanales}
      visita={visita}
      rubrica={res.rubrica ?? []}
      casillasFinal={
        esInformeFinal(res.informe.numero, reglas.periodos)
          ? {
              opciones: reglas.revision.observacionesFinal,
              marcadas: Array.isArray(res.informe.casillasAsesor) ? (res.informe.casillasAsesor as unknown[]).filter((x): x is string => typeof x === "string") : [],
            }
          : null
      }
    />
  );
}
