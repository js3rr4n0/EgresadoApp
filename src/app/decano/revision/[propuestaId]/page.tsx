// CR2 (specs/CIERRE_DECANO_ASISTENCIA.md): el Decano programa la presentación de revisión de un proceso de su
// facultad, ve las respuestas de los participantes, la reprograma si alguien rechaza y consulta el historial.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import {
  asegurarSolicitudRevision,
  encabezadoProceso,
  esDecanoDe,
  intentosRevision,
  participantesPosibles,
} from "@/lib/presentacionRevisionServidor";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { NOMBRE_ESTADO_INTENTO, textoConvocatoria, textoEstado } from "@/lib/presentacionRevision";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import RespuestasConvocatoria from "@/components/cierre/RespuestasConvocatoria";
import ProgramarRevision from "@/components/decano/ProgramarRevision";
import { EvidenciasEnviadas, ResolucionRevision } from "@/components/cierre/DetalleRevision";
import { ResolverRevision } from "@/components/cierre/AccionesRevision";

export default async function RevisionDecanoPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const { propuestaId: crudo } = await params;
  const propuestaId = Number(crudo);
  const session = await getSession();
  if (!session || !Number.isInteger(propuestaId) || !(await esDecanoDe(session.userId, propuestaId))) redirect("/decano");

  await asegurarSolicitudRevision(propuestaId);
  const [enc, intentos, posibles] = await Promise.all([encabezadoProceso(propuestaId), intentosRevision(propuestaId), participantesPosibles(propuestaId)]);
  if (!enc) redirect("/decano");
  const actual = intentos[0] ?? null;
  const vigente = actual?.convocatorias.find((c) => c.vigente) ?? null;
  const puedeProgramar = !!actual && ["solicitada", "programada", "confirmada"].includes(actual.estado);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/decano/presentaciones" className={clasesBoton("enlace")}>← Volver a las presentaciones de revisión</Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Presentación de revisión</h1>
        <p className="mt-1 text-sm text-gray-700">{enc.titulo}</p>
        <p className="text-xs text-gray-600">
          {NOMBRE_MODALIDAD[enc.modalidad] ?? enc.modalidad} · Propuesta {propuestaId} · {enc.carrera ?? "—"} · Asesor: {enc.asesor ?? "sin asignar"}
        </p>
        <p className="text-xs text-gray-600">Egresados: {enc.integrantes.map((i) => `${i.nombre}${i.carnet ? ` (${i.carnet})` : ""}`).join(", ")}</p>
      </div>

      {!actual ? (
        <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">
          Este proceso no tiene una solicitud de presentación de revisión.
        </p>
      ) : (
        <section className="space-y-4 rounded-xl border border-border bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-gray-900">
              {actual.intento > 1 ? `Intento ${actual.intento}` : "Solicitud"} del {fechaCortaSV(actual.solicitadaEn)}
            </h2>
            <Etiqueta tono={
              actual.estado === "aprobada" || actual.estado === "confirmada" ? "hecho"
                : actual.estado === "rechazada" ? "atencion"
                : actual.estado === "solicitada" || actual.estado === "realizada" || (vigente?.resumen.rechazadas ?? 0) > 0 ? "accion" : "espera"
            }>
              {textoEstado(actual.estado, vigente?.resumen ?? null)}
            </Etiqueta>
          </div>

          {vigente && (
            <div className="space-y-2">
              <p className="text-sm text-gray-800">Convocatoria {vigente.version}: {textoConvocatoria(vigente)}.</p>
              {vigente.observaciones && <p className="text-xs text-gray-700">Observaciones: {vigente.observaciones}</p>}
              {actual.confirmadaManual && actual.notaConfirmacion && <p className="text-xs text-gray-700">Confirmada sin todas las respuestas: {actual.notaConfirmacion}</p>}
              <RespuestasConvocatoria respuestas={vigente.respuestas} />
            </div>
          )}

          {actual.estado === "confirmada" && <p className="text-xs text-gray-600">Después de la presentación, el asesor envía las evidencias y usted la aprueba o la rechaza aquí.</p>}
          <EvidenciasEnviadas intento={actual} />
          {actual.estado === "realizada" && <ResolverRevision propuestaId={propuestaId} />}
          <ResolucionRevision intento={actual} />
          {actual.estado === "rechazada" && <p className="text-xs text-gray-600">El asesor debe solicitar una nueva fecha; la solicitud llegará a su bandeja.</p>}

          {puedeProgramar && (
            <ProgramarRevision
              propuestaId={propuestaId}
              hoy={hoyISOElSalvador()}
              participantes={posibles}
              vigente={vigente ? { fecha: vigente.fecha, hora: vigente.hora, modalidad: vigente.modalidad, lugar: vigente.lugar, observaciones: vigente.observaciones ?? "", convocados: vigente.respuestas.map((r) => r.usuarioId) } : null}
              puedeConfirmar={actual.estado === "programada" && !!vigente && vigente.resumen.rechazadas === 0 && vigente.resumen.pendientes > 0}
              hayRechazos={(vigente?.resumen.rechazadas ?? 0) > 0}
            />
          )}

          {actual.convocatorias.filter((c) => !c.vigente).length > 0 && (
            <details className="text-xs">
              <summary className="cursor-pointer font-bold text-gray-700">Convocatorias anteriores de este intento</summary>
              <ul className="mt-2 space-y-3">
                {actual.convocatorias.filter((c) => !c.vigente).map((c) => (
                  <li key={c.id} className="space-y-1">
                    <p className="text-gray-800">Convocatoria {c.version}: {textoConvocatoria(c)}. Enviada el {fechaCortaSV(c.creadaEn)}.</p>
                    <RespuestasConvocatoria respuestas={c.respuestas} />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      {intentos.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-base font-bold text-gray-900">Intentos anteriores</h2>
          <ul className="space-y-2">
            {intentos.slice(1).map((i) => (
              <li key={i.id} className="rounded-xl border border-border bg-white p-3 text-sm">
                <p className="font-semibold text-gray-900">Intento {i.intento}: {NOMBRE_ESTADO_INTENTO[i.estado]}</p>
                {i.convocatorias[0] && <p className="text-xs text-gray-700">{textoConvocatoria(i.convocatorias[0])}.</p>}
                <div className="mt-2 space-y-2">
                  <EvidenciasEnviadas intento={i} />
                  <ResolucionRevision intento={i} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
