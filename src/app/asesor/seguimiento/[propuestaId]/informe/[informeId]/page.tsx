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
import DocumentosCierre from "@/components/cierre/DocumentosCierre";
import { vistaDocumentosCierre } from "@/lib/documentosCierreServidor";
import { NOMBRE_DOCUMENTO_CIERRE, sinVerificarCierre } from "@/lib/documentosCierre";
import RevisionPasantia from "@/components/cierre/RevisionPasantia";
import { asegurarRevisionPasantia, vistaRevisionPasantia } from "@/lib/revisionPasantiaServidor";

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
  // CF1 (specs/CIERRE_PROCESO.md): cronograma final firmado que el asesor verifica.
  const cierre = esInformeFinal(res.informe.numero, reglas.periodos) ? await vistaDocumentosCierre(res.informe.propuestaId) : null;
  // CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): revisión institucional del Decano y dictamen final.
  let institucional: React.ReactNode = null;
  if (cierre) {
    await asegurarRevisionPasantia(res.informe.propuestaId);
    const vista = await vistaRevisionPasantia(res.informe.propuestaId);
    institucional = <RevisionPasantia vista={vista} propuestaId={res.informe.propuestaId} />;
  }
  return (
    <RevisionInformeClient
      institucional={institucional}
      cierre={cierre && cierre.documentos.length > 0 ? {
        nodo: (
          <section className="bg-white border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <div>
              <h2 className="text-sm font-bold text-card-dark">Documentos firmados</h2>
              <p className="text-xs text-muted mt-0.5">Verifique que estén completos y con todas las firmas. Son requisito para aprobar el informe final.</p>
            </div>
            <DocumentosCierre propuestaId={res.informe.propuestaId} documentos={cierre.documentos} modo="asesor" editable={false} puedeVerificar={res.informe.estado === "enviado"} />
          </section>
        ),
        sinVerificar: sinVerificarCierre(cierre.requeridos, cierre.docs).map((c) => NOMBRE_DOCUMENTO_CIERRE[c]),
      } : null}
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
