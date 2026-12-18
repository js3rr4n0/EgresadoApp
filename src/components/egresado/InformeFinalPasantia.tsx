// PS3 (specs/PASANTIA_PESTANAS.md): pestaña «Informe final» de la pasantía, con la misma forma que el informe final de
// proyecto e investigación: la lista de elementos del documento a la izquierda, en su orden, y el elemento abierto a la
// derecha. Debajo, los requisitos y el envío. El informe final sigue siendo el último informe de período (sus
// actividades se registran en «Ejecución del trabajo»). Solo servidor; sistema de diseño §7.
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { empresas, informesMensuales, propuestas, solicitudesCambioActividad } from "@/lib/schema";
import { getEnvioInformeMensual, type RequisitoInforme } from "@/app/actions/informesMensuales";
import { reglasPasantiaDePropuesta } from "@/lib/reglasPasantiaPropuesta";
import { vistaDocumentosCierre } from "@/lib/documentosCierreServidor";
import { planPasantiaDe } from "@/lib/planPasantiaServidor";
import { esCapituloExtra, leerApartadosExtra } from "@/lib/fichas/documentoFinalPasantia";
import { glosarioOrdenado, leerCartaFinalizacion, leerGlosario, leerIntroduccion } from "@/lib/informeFinal";
import { formatearFechaHoraElSalvador, nombreCortoInforme } from "@/lib/periodosPasantia";
import { TEXTO_ESTADO_DOCUMENTO } from "@/lib/documentosCierre";
import type { Tono } from "@/lib/tonos";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import EncabezadoInforme from "@/components/EncabezadoInforme";
import DocumentosCierre from "@/components/cierre/DocumentosCierre";
import ElementosInformeFinal from "@/app/egresado/reportes/informe/[informeId]/ElementosInformeFinal";
import IntroduccionInformeFinal from "@/app/egresado/reportes/informe/[informeId]/IntroduccionInformeFinal";
import GlosarioInformeFinal from "@/app/egresado/reportes/informe/[informeId]/GlosarioInformeFinal";
import RevisionPasantia from "@/components/cierre/RevisionPasantia";
import { vistaRevisionPasantia } from "@/lib/revisionPasantiaServidor";
import RequisitosEnvio from "@/app/egresado/reportes/informe/[informeId]/RequisitosEnvio";

interface Elemento {
  clave: string;
  titulo: string;
  /** Lo redacta o lo sube el egresado; si no, lo genera el sistema. */
  delEgresado: boolean;
  opcional?: boolean;
  estado: { texto: string; tono: Tono };
}

/** «DESCRIPCIÓN DE LA EMPRESA» → «Descripción de la empresa»; los títulos que no están en mayúsculas quedan igual. */
const oracion = (t: string) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);

const GENERADO: { texto: string; tono: Tono } = { texto: "Se genera solo", tono: "cerrado" };

const ESTADO_INFORME: Record<string, { texto: string; tono: Tono }> = {
  redactando: { texto: "En redacción", tono: "espera" },
  enviado: { texto: "En revisión", tono: "espera" },
  observado: { texto: "Con correcciones", tono: "accion" },
  aprobado: { texto: "Aprobado", tono: "hecho" },
};

/** Explicación de lo que genera el sistema, por elemento. */
const EXPLICACION: Record<string, string> = {
  portada:
    "La portada, la hoja de autoridades académicas y los índices se generan con los datos de la propuesta: el título, el egresado, la carrera, la empresa, el supervisor y el asesor.",
  empresa: "Sale del catálogo de empresas: la descripción que registró la empresa o la administración. No se redacta aquí.",
  actividades:
    "Es el recopilado de todos los informes de período: cada actividad del cronograma con su marco teórico, su descripción, sus imágenes y su conclusión técnica, en el orden del cronograma.",
  conclusiones: "Se forma con la conclusión técnica de cada actividad, en el orden del cronograma.",
  modificaciones: "Se arma con los cambios al cronograma que aprobó el asesor durante la ejecución.",
  cronogramaFinal: "Muestra el cronograma con lo que se ejecutó en cada período.",
  cronogramaReal: "Muestra el cronograma real de desarrollo, con los espacios de firma.",
  adicional: "Reúne las imágenes de anexo que se agregaron en las actividades.",
  bibliografia: "Reúne las referencias de los marcos teóricos de las actividades, en APA 7 y en orden alfabético.",
};

/** Estado de un elemento de texto: el requisito del envío dice si está bien; el texto, si ya se empezó. */
function estadoRequisito(r: RequisitoInforme | undefined, opcional: boolean, conTexto: boolean): { texto: string; tono: Tono } {
  if (!conTexto) return opcional ? { texto: "Sin redactar", tono: "espera" } : { texto: "Pendiente", tono: "accion" };
  if (r && !r.cumplido) return { texto: "Por corregir", tono: "accion" };
  return { texto: "Completo", tono: "hecho" };
}

export default async function InformeFinalPasantia({ propuestaId, informeId, el }: { propuestaId: number; informeId: number; el?: string }) {
  const res = await getEnvioInformeMensual(informeId);
  if (!res.success || !res.informe || !res.requisitos) {
    return <Aviso tono="atencion" titulo="No se pudo cargar el informe final">{res.error ?? "Intente de nuevo."}</Aviso>;
  }
  const informe = res.informe;
  const [reglas, cierre, plan, informes, [prop], cambiosAprobados] = await Promise.all([
    reglasPasantiaDePropuesta(propuestaId),
    vistaDocumentosCierre(propuestaId),
    planPasantiaDe(propuestaId),
    db.select({ id: informesMensuales.id, numero: informesMensuales.numero, estado: informesMensuales.estado })
      .from(informesMensuales).where(eq(informesMensuales.propuestaId, propuestaId)).orderBy(asc(informesMensuales.numero)),
    db.select({ empresa: empresas.nombre, estado: propuestas.estado }).from(propuestas).leftJoin(empresas, eq(empresas.id, propuestas.empresaId)).where(eq(propuestas.id, propuestaId)),
    db.select({ id: solicitudesCambioActividad.id }).from(solicitudesCambioActividad)
      .where(and(eq(solicitudesCambioActividad.propuestaId, propuestaId), eq(solicitudesCambioActividad.estado, "aprobada"))),
  ]);
  const doc = reglas.documentoFinal;
  // CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): revisión institucional del Decano.
  const institucional = await vistaRevisionPasantia(propuestaId);
  const editable = informe.estado === "redactando" || informe.estado === "observado";
  const requisito = (id: string) => res.requisitos.find((r) => r.id === id);
  const introduccion = leerIntroduccion(informe.introduccion);
  const glosario = glosarioOrdenado(leerGlosario(informe.glosario));
  const carta = leerCartaFinalizacion(informe.cartaFinalizacion);
  const extrasTexto = leerApartadosExtra(informe.apartadosExtra);
  const cronogramaFirmado = cierre.documentos.find((d) => d.clave === "cronograma");

  // Lista de elementos en el orden del documento.
  const elementos: Elemento[] = [{ clave: "portada", titulo: "Portada, autoridades e índices", delEgresado: false, estado: GENERADO }];
  if (doc.agradecimientos) {
    elementos.push({ clave: "agradecimientos", titulo: "Agradecimientos", delEgresado: true, opcional: true,
      estado: estadoRequisito(requisito("agradecimientos"), true, !!(informe.agradecimientos ?? "").trim()) });
  }
  for (const c of doc.capitulos.filter((x) => x.activo)) {
    if (c.clave === "introduccion") {
      elementos.push({ clave: "introduccion", titulo: oracion(c.titulo), delEgresado: true,
        estado: estadoRequisito(requisito("introduccion"), false, introduccion.some((p) => p.trim())) });
    } else if (esCapituloExtra(c.clave)) {
      elementos.push({ clave: c.clave, titulo: c.titulo, delEgresado: true,
        estado: estadoRequisito(requisito(`capitulo-${c.clave}`), false, !!(extrasTexto[c.clave] ?? "").trim()) });
    } else {
      elementos.push({ clave: c.clave, titulo: oracion(c.titulo), delEgresado: false, estado: GENERADO });
    }
  }
  for (const a of doc.anexos.filter((x) => x.activo)) {
    if (a.clave === "cronogramaReal" && cronogramaFirmado) {
      elementos.push({ clave: "cronograma", titulo: cronogramaFirmado.nombre, delEgresado: true, estado: {
        texto: TEXTO_ESTADO_DOCUMENTO[cronogramaFirmado.estado],
        tono: cronogramaFirmado.estado === "verificado" ? "hecho" : cronogramaFirmado.estado === "falta" ? "accion" : "espera",
      } });
    } else if (a.clave === "glosario") {
      elementos.push({ clave: "glosario", titulo: a.titulo, delEgresado: true, opcional: true,
        estado: glosario.length > 0 ? { texto: `${glosario.length} término${glosario.length === 1 ? "" : "s"}`, tono: "hecho" } : { texto: "Sin términos", tono: "espera" } });
    } else if (a.clave === "carta") {
      elementos.push({ clave: "carta", titulo: a.titulo, delEgresado: true, estado: !carta
        ? { texto: "Falta subir", tono: "accion" }
        : informe.cartaFinalizacionVerificadaEn ? { texto: "Verificada por el asesor", tono: "hecho" } : { texto: "Por verificar", tono: "espera" } });
    } else {
      elementos.push({ clave: a.clave, titulo: a.titulo, delEgresado: false, estado: GENERADO });
    }
  }

  const pendiente = elementos.find((e) => e.delEgresado && !e.opcional && e.estado.tono === "accion");
  const actual = elementos.find((e) => e.clave === el) ?? pendiente ?? elementos.find((e) => e.delEgresado) ?? elementos[0];
  const indice = elementos.indexOf(actual);
  const siguiente = elementos[indice + 1];
  const enlace = (clave: string) => `/egresado/informe-final?el=${encodeURIComponent(clave)}`;
  const totalInformes = reglas.periodos;

  const deEgresado = elementos.filter((e) => e.delEgresado && !e.opcional);
  const listos = deEgresado.filter((e) => e.estado.tono !== "accion").length;

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-card-dark">Informe final</h1>
          <p className="text-sm text-muted mt-1">
            Pasantía como Trabajo de Graduación · {deEgresado.length > 0 ? `${listos} de ${deEgresado.length} elementos obligatorios listos` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/informes/${informe.id}/word`} className={clasesBoton("secundario")}>Descargar Word</a>
        </div>
      </div>

      {informe.estado === "enviado" && (
        <Aviso tono="espera" titulo="Informe final en revisión">
          Lo envió el {formatearFechaHoraElSalvador(informe.enviadoEn)}. Su asesor designado lo está revisando; mientras tanto no se puede modificar.
        </Aviso>
      )}
      {informe.estado === "observado" && (
        <Aviso tono="accion" titulo={institucional.actual?.estado === "rechazada" ? "El Decano o la administración rechazó el informe final" : "Su asesor designado pidió correcciones"}>
          <span className="whitespace-pre-wrap">{informe.comentarioAsesor || "Revise los elementos marcados."}</span> Corrija lo indicado y vuelva a enviar el informe final.
        </Aviso>
      )}
      {informe.estado === "aprobado" && (
        <Aviso tono="hecho" titulo={prop?.estado === "finalizada" ? "Finalización académica: la impresión está habilitada" : "Informe final aprobado por su asesor designado"}>
          {informe.comentarioAsesor && <span className="whitespace-pre-wrap">{informe.comentarioAsesor} </span>}
          {prop?.estado === "finalizada"
            ? "El documento final ya se imprime sin marca de agua, desde «Ver documento del informe»."
            : "Sigue la revisión institucional del Decano y, después, el dictamen final de su asesor."}
        </Aviso>
      )}
      {informe.estado === "aprobado" && <RevisionPasantia vista={institucional} propuestaId={propuestaId} />}

      <EncabezadoInforme
        informe={{ id: informe.id, numero: informe.numero, estado: informe.estado, fechaLimite: informe.fechaLimite, enviadoEn: formatearFechaHoraElSalvador(informe.enviadoEn), cumplimiento: informe.cumplimiento, totalInformes }}
        periodo={res.periodo ? { inicio: res.periodo.inicio, fin: res.periodo.fin } : null}
        paginasEstimadas={res.paginasEstimadas ?? 0}
        paginasMinimas={reglas.paginasMinimas}
      />

      <div className="grid lg:grid-cols-[18rem_minmax(0,1fr)] gap-4 items-start">
        <nav aria-label="Elementos del informe final" className="bg-white border border-border rounded-xl p-2 shadow-xs">
          <ol className="space-y-0.5">
            {elementos.map((e, i) => {
              const activo = e === actual;
              return (
                <li key={e.clave}>
                  <Link href={enlace(e.clave)} aria-current={activo ? "step" : undefined}
                    className={`flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm ${activo ? "bg-gray-100 font-bold text-gray-900" : "text-gray-700 hover:bg-gray-50"}`}>
                    <span className="w-5 shrink-0 text-[11px] text-gray-400 mt-0.5 text-right">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      {e.titulo}
                      <span className="flex flex-wrap items-center gap-1 mt-0.5">
                        <Etiqueta tono={e.estado.tono}>{e.estado.texto}</Etiqueta>
                        {e.opcional && <span className="text-[10px] text-muted">opcional</span>}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 space-y-3">
          {actual.clave === "introduccion" ? (
            <IntroduccionInformeFinal informeId={informe.id} editable={editable} parrafos={introduccion} />
          ) : actual.clave === "glosario" ? (
            <GlosarioInformeFinal informeId={informe.id} editable={editable} terminos={glosario} />
          ) : actual.clave === "cronograma" && cronogramaFirmado ? (
            <section className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
              <p className="text-xs text-muted">Elemento obligatorio del informe final: sin él no se puede enviar. Va en los anexos del documento, en lugar del cronograma real sin firmas.</p>
              <DocumentosCierre propuestaId={propuestaId} documentos={[cronogramaFirmado]} modo="egresado" editable={editable} puedeVerificar={false} />
            </section>
          ) : actual.delEgresado ? (
            <ElementosInformeFinal
              informeId={informe.id}
              editable={editable}
              agradecimientos={informe.agradecimientos ?? ""}
              carta={carta ? { nombre: carta.nombre, url: carta.url } : null}
              cartaVerificada={!!informe.cartaFinalizacionVerificadaEn}
              conAgradecimientos={doc.agradecimientos}
              conCarta
              extras={doc.capitulos.filter((c) => c.activo && esCapituloExtra(c.clave)).map((c) => ({
                clave: c.clave, titulo: c.titulo, ayuda: c.ayuda ?? "", minPalabras: c.minPalabras ?? 0, maxPalabras: c.maxPalabras ?? 0,
                texto: extrasTexto[c.clave] ?? "",
              }))}
              solo={actual.clave}
            />
          ) : (
            <section className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
              <h2 className="font-bold text-card-dark">{actual.titulo}</h2>
              <p className="text-xs text-gray-700 bg-gray-50 border border-border rounded-lg px-3 py-2">
                {EXPLICACION[actual.clave] ?? "Lo genera el sistema con la información del proceso."} Se ve completo en «Ver documento del informe».
              </p>
              {actual.clave === "portada" && requisito("portada") && !requisito("portada")!.cumplido && (
                <Aviso tono="atencion" titulo="Faltan datos de la portada">{requisito("portada")!.detalles.join(" ")}</Aviso>
              )}
              {actual.clave === "empresa" && prop?.empresa && <p className="text-sm text-gray-800">Empresa: <span className="font-semibold">{prop.empresa}</span></p>}
              {actual.clave === "modificaciones" && <p className="text-sm text-gray-800">{cambiosAprobados.length} cambio{cambiosAprobados.length === 1 ? "" : "s"} aprobado{cambiosAprobados.length === 1 ? "" : "s"}. El detalle está en «Plan de trabajo».</p>}
              {actual.clave === "actividades" && plan && (
                <ul className="divide-y divide-border border border-border rounded-lg">
                  {plan.periodos.map((p) => {
                    const acts = p.semanas.flatMap((s) => s.actividades);
                    const inf = informes.find((x) => x.numero === p.numero);
                    const est = ESTADO_INFORME[inf?.estado ?? "redactando"] ?? ESTADO_INFORME.redactando;
                    const esFinal = p.numero === totalInformes;
                    return (
                      <li key={p.numero} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                        <span className="text-gray-900">
                          <span className="font-semibold">{nombreCortoInforme(p.numero, totalInformes)}</span>
                          <span className="text-xs text-muted"> · {acts.filter((a) => a.estado === "aprobado").length} de {acts.length} actividades aprobadas</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <Etiqueta tono={est.tono}>{est.texto}</Etiqueta>
                          {inf && (esFinal
                            ? <Link href="/egresado/reportes" className={clasesBoton("enlace")}>Ver actividades</Link>
                            : <Link href={`/egresado/reportes/informe/${inf.id}`} className={clasesBoton("enlace")}>Ver informe</Link>)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
          {siguiente && (
            <div className="flex justify-end">
              <Link href={enlace(siguiente.clave)} className={clasesBoton("enlace")}>Siguiente: {siguiente.titulo}</Link>
            </div>
          )}
        </div>
      </div>

      <section aria-labelledby="envio" className="bg-white border border-border rounded-xl p-5 shadow-xs space-y-3">
        <div>
          <h2 id="envio" className="font-bold text-card-dark">Envío del informe final</h2>
          <p className="text-xs text-muted mt-0.5">
            Se envía con las actividades del último período aprobadas y los elementos obligatorios completos. El asesor lo revisa
            con su rúbrica; después sigue la autorización de impresión.
          </p>
        </div>
        <RequisitosEnvio informe={{ id: informe.id, numero: informe.numero, estado: informe.estado, totalInformes }} requisitos={res.requisitos}
          puedeEnviar={!!res.puedeEnviar} conDocumento={false} textoBoton="Enviar informe final al asesor" />
      </section>
    </div>
  );
}
