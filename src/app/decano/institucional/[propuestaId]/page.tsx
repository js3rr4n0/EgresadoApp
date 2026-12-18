// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): el Decano lee la propuesta institucional (beneficiario: la
// universidad) y la preaprueba, la rechaza o la remite al Consejo Directivo. Ve también los intentos anteriores.
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { encabezadoProceso, esDecanoDe } from "@/lib/presentacionRevisionServidor";
import { asegurarPreaprobacion, esInstitucional, intentosPreaprobacion } from "@/lib/preaprobacionServidor";
import { accionPreaprobacion } from "@/lib/preaprobacion";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";
import AccionesPreaprobacion from "@/components/preaprobacion/AccionesPreaprobacion";

const TONO = { pendiente: "accion", consejo: "espera", aprobada: "hecho", rechazada: "atencion" } as const;

export default async function PreaprobacionDecanoPage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const { propuestaId: crudo } = await params;
  const propuestaId = Number(crudo);
  const session = await getSession();
  if (!session || !Number.isInteger(propuestaId) || !(await esDecanoDe(session.userId, propuestaId))) redirect("/decano");
  if (!(await esInstitucional(propuestaId))) redirect("/decano/institucionales");

  await asegurarPreaprobacion(propuestaId);
  const [enc, intentos] = await Promise.all([encabezadoProceso(propuestaId), intentosPreaprobacion(propuestaId)]);
  if (!enc) redirect("/decano");
  const [actual, ...anteriores] = intentos;
  const accion = actual ? accionPreaprobacion(actual.estado) : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/decano/institucionales" className={clasesBoton("enlace")}>← Volver a las propuestas institucionales</Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Preaprobación de propuesta institucional</h1>
        <p className="mt-1 text-sm text-gray-700">{enc.titulo}</p>
        <p className="text-xs text-gray-600">
          {NOMBRE_MODALIDAD[enc.modalidad] ?? enc.modalidad} · Propuesta {propuestaId} · {enc.carrera ?? "—"} · Beneficiario: la universidad
        </p>
        <p className="text-xs text-gray-600">Egresados: {enc.integrantes.map((i) => `${i.nombre}${i.carnet ? ` (${i.carnet})` : ""}`).join(", ")}</p>
      </div>

      {!actual ? (
        <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">La propuesta todavía no se ha enviado.</p>
      ) : (
        <section className="space-y-3 rounded-xl border border-border bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Etiqueta tono={TONO[actual.estado]}>{actual.estadoTexto}</Etiqueta>
              <span className="text-xs text-gray-600">Llegó el {fechaCortaSV(actual.solicitadaEn)}{actual.intento > 1 ? ` · intento ${actual.intento}` : ""}</span>
            </div>
            <a href={`/decano/propuesta/${propuestaId}/imprimir`} target="_blank" rel="noreferrer" className={clasesBoton("secundario")}>Leer la propuesta</a>
          </div>
          {actual.estado === "consejo" && (
            <Aviso tono="espera" titulo={`Remitida al Consejo Directivo${actual.remitidaConsejoEn ? ` el ${fechaCortaSV(actual.remitidaConsejoEn)}` : ""}`}>
              {actual.notaConsejo}
            </Aviso>
          )}
          {(actual.estado === "aprobada" || actual.estado === "rechazada") && (
            <p className="text-sm text-gray-700">
              {actual.estado === "aprobada" ? "Aprobada" : "Rechazada"} por {actual.resolvio === "consejo" ? "el Consejo Directivo" : actual.resueltaPor ?? "el Decano"}
              {actual.resueltaEn ? ` el ${fechaCortaSV(actual.resueltaEn)}` : ""}.{actual.justificacion ? ` ${actual.justificacion}` : ""}
            </p>
          )}
          {accion && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-sm font-semibold text-gray-900">{accion}</p>
              <AccionesPreaprobacion intentoId={actual.id} estado={actual.estado} titulo={enc.titulo} />
            </div>
          )}
        </section>
      )}

      {anteriores.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-bold text-gray-900">Intentos anteriores</h2>
          <ul className="space-y-2">
            {anteriores.map((a) => (
              <li key={a.id} className="rounded-xl border border-border bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Etiqueta tono={TONO[a.estado]}>{a.estadoTexto}</Etiqueta>
                  <span className="text-xs text-gray-600">Intento {a.intento} · llegó el {fechaCortaSV(a.solicitadaEn)}{a.resueltaEn ? ` · resuelto el ${fechaCortaSV(a.resueltaEn)}` : ""}</span>
                </div>
                {a.notaConsejo && <p className="mt-1 text-xs text-gray-700">Remitida al Consejo: {a.notaConsejo}</p>}
                {a.justificacion && <p className="mt-1 text-xs text-gray-700">{a.resolvio === "consejo" ? "Consejo Directivo" : "Decano"}: {a.justificacion}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
