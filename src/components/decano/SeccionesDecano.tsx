// Secciones de la bandeja del Decano (specs/CIERRE_DECANO_ASISTENCIA.md). Desde el 18-dic-2026 cada categoría de RF-11
// es una página del menú lateral (ver src/app/decano/layout.tsx):
// - Presentaciones de revisión (CR2) y revisión del informe final de pasantía (CR5);
// - Solicitudes de baja: el Decano aprueba o rechaza la baja que pide el asesor (CR7, respuesta 10);
// - Propuestas institucionales: preaprobación de las propuestas cuyo beneficiario es la universidad (CR8, RF-10);
// - Dictámenes: de propuesta, de plan de trabajo y finales, solo para consultar (CR7, respuesta 9).
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { facultades } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { bandejaRevisionDecano, facultadDelDecano } from "@/lib/presentacionRevisionServidor";
import { bandejaRevisionPasantiaDecano } from "@/lib/revisionPasantiaServidor";
import { bajasDecano, dictamenesDecano, type FilaDictamen, type Integrante, type TipoDictamen } from "@/lib/bandejaDecanoServidor";
import { TEXTO_ESTADO_REVISION_PASANTIA } from "@/lib/revisionPasantia";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import ResolverBajaDecano from "@/components/decano/ResolverBajaDecano";
import { bandejaInstitucionalDecano } from "@/lib/preaprobacionServidor";

const GRUPOS_DICTAMEN: { tipo: TipoDictamen; titulo: string; vacio: string }[] = [
  { tipo: "final", titulo: "Dictámenes finales", vacio: "Ningún asesor ha cargado un dictamen final." },
  { tipo: "propuesta", titulo: "Dictámenes de aprobación de propuesta", vacio: "No hay dictámenes de propuesta." },
  { tipo: "plan", titulo: "Dictámenes de plan de trabajo", vacio: "No hay dictámenes de plan de trabajo." },
];

const ESTADO_BAJA = { pendiente: "Por resolver", aprobada: "Aprobada: proceso anulado", rechazada: "Rechazada" } as const;

function Egresados({ integrantes, carrera }: { integrantes: Integrante[]; carrera: string | null }) {
  return (
    <>
      {integrantes.map((i) => (
        <p key={`${i.nombre}${i.carnet}`} className="text-gray-900">{i.nombre} <span className="text-xs text-gray-500">{i.carnet ?? ""}</span></p>
      ))}
      <p className="text-xs text-gray-600">{carrera ?? "—"}</p>
    </>
  );
}

function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">{children}</p>;
}

function TablaDictamenes({ filas }: { filas: FilaDictamen[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-white">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
          <tr>
            <th className="px-3 py-2 font-semibold">Egresados</th>
            <th className="px-3 py-2 font-semibold">Trabajo</th>
            <th className="px-3 py-2 font-semibold">Cargado</th>
            <th className="px-3 py-2 font-semibold"><span className="sr-only">Abrir</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filas.map((d) => (
            <tr key={d.abrir} className="align-top">
              <td className="px-3 py-2"><Egresados integrantes={d.integrantes} carrera={d.carrera} /></td>
              <td className="max-w-md px-3 py-2">
                <p className="text-gray-900">{d.titulo}</p>
                <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[d.modalidad] ?? d.modalidad} · Propuesta {d.propuestaId}</p>
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-700">{fechaCortaSV(d.subidoEn)}</td>
              <td className="px-3 py-2 text-right">
                <a href={d.abrir} target="_blank" rel="noreferrer" className={`${clasesBoton("secundario")} whitespace-nowrap`}>Ver dictamen</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Facultad del Decano que inició sesión (el layout ya comprobó el rol). */
async function facultad() {
  const session = await getSession();
  if (!session) redirect("/login");
  const id = await facultadDelDecano(session.userId);
  const [fac] = id ? await db.select({ nombre: facultades.nombre }).from(facultades).where(eq(facultades.id, id)) : [];
  return { id, nombre: fac?.nombre ?? "Sin facultad asignada" };
}

function Encabezado({ titulo, facultad, children, resumen }: { titulo: string; facultad: string; children: React.ReactNode; resumen?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{titulo}</h1>
        <p className="mt-1 text-sm text-gray-600">{facultad}. {children}</p>
      </div>
      {resumen && <span className="text-xs text-gray-600">{resumen}</span>}
    </div>
  );
}

const porAtenderTexto = (n: number) => (n ? `${n} por atender` : "Nada por atender");

export async function SeccionPresentaciones() {
  const fac = await facultad();
  const revisiones = fac.id ? await bandejaRevisionDecano(fac.id) : [];
  const porAtender = revisiones.filter((r) => r.accion).length;
  return (
    <div className="space-y-4">
      <Encabezado titulo="Presentaciones de revisión" facultad={fac.nombre} resumen={porAtenderTexto(porAtender)}>
        Cuando el asesor aprueba el informe final de un proyecto o una investigación, usted programa la presentación y después aprueba o rechaza las evidencias.
      </Encabezado>
          {revisiones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">
              No hay solicitudes de presentación de revisión.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Egresados</th>
                    <th className="px-3 py-2 font-semibold">Trabajo</th>
                    <th className="px-3 py-2 font-semibold">Solicitud</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                    <th className="px-3 py-2 font-semibold"><span className="sr-only">Acción</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {revisiones.map((r) => (
                    <tr key={r.propuestaId} className="align-top">
                      <td className="px-3 py-2">
                        {r.integrantes.map((i) => (
                          <p key={`${i.nombre}${i.carnet}`} className="text-gray-900">{i.nombre} <span className="text-xs text-gray-500">{i.carnet ?? ""}</span></p>
                        ))}
                        <p className="text-xs text-gray-600">{r.carrera ?? "—"}</p>
                      </td>
                      <td className="max-w-xs px-3 py-2">
                        <p className="text-gray-900">{r.titulo}</p>
                        <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[r.modalidad] ?? r.modalidad} · Propuesta {r.propuestaId}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-700">
                        {fechaCortaSV(r.solicitadaEn)}
                        {r.intento > 1 && <p className="text-gray-500">Intento {r.intento}</p>}
                      </td>
                      <td className="px-3 py-2">
                        <Etiqueta tono={r.accion ? "accion" : r.estado === "confirmada" ? "hecho" : "espera"}>{r.accion ?? r.estadoTexto}</Etiqueta>
                        {r.fechaConvocatoria && <p className="mt-1 text-xs text-gray-600">Para el {fechaCorta(r.fechaConvocatoria)}</p>}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link href={`/decano/revision/${r.propuestaId}`} className={clasesBoton("secundario")}>
                          {r.accion ? "Atender" : "Ver"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </div>
  );
}

export async function SeccionPasantias() {
  const fac = await facultad();
  const pasantias = fac.id ? await bandejaRevisionPasantiaDecano(fac.id) : [];
  const pasantiasPorAtender = pasantias.filter((r) => r.accion).length;
  return (
    <div className="space-y-4">
      <Encabezado titulo="Revisión de pasantías" facultad={fac.nombre} resumen={porAtenderTexto(pasantiasPorAtender)}>
        Informes finales de pasantía aprobados por el asesor: usted los aprueba o los devuelve con su justificación.
      </Encabezado>
          {pasantias.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-white py-8 text-center text-sm text-gray-600">
              No hay informes finales de pasantía por revisar.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Egresado</th>
                    <th className="px-3 py-2 font-semibold">Trabajo</th>
                    <th className="px-3 py-2 font-semibold">Llegó</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                    <th className="px-3 py-2 font-semibold"><span className="sr-only">Acción</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {pasantias.map((r) => (
                    <tr key={r.propuestaId} className="align-top">
                      <td className="px-3 py-2">
                        <p className="text-gray-900">{r.egresado} <span className="text-xs text-gray-500">{r.carnet ?? ""}</span></p>
                        <p className="text-xs text-gray-600">{r.carrera ?? "—"}</p>
                      </td>
                      <td className="max-w-xs px-3 py-2">
                        <p className="text-gray-900">{r.titulo}</p>
                        <p className="text-xs text-gray-600">Pasantía · Propuesta {r.propuestaId}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-700">
                        {fechaCortaSV(r.solicitadaEn)}
                        <p className="text-gray-500">Versión {r.intento}</p>
                      </td>
                      <td className="px-3 py-2">
                        <Etiqueta tono={r.accion ? "accion" : r.estado === "aprobada" ? "hecho" : r.estado === "rechazada" ? "atencion" : "espera"}>
                          {r.accion ?? (r.estado === "aprobada" ? (r.dictamenCargado ? "Dictamen final cargado" : "Aprobada: falta el dictamen") : r.estado === "rechazada" ? "Rechazada: en corrección" : TEXTO_ESTADO_REVISION_PASANTIA[r.estado])}
                        </Etiqueta>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link href={`/decano/pasantia/${r.propuestaId}`} className={clasesBoton("secundario")}>
                          {r.accion ? "Atender" : "Ver"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </div>
  );
}

export async function SeccionBajas() {
  const fac = await facultad();
  const bajas = fac.id ? await bajasDecano(fac.id) : [];
  const pendientes = bajas.filter((b) => b.estado === "pendiente").length;
  return (
    <div className="space-y-4">
      <Encabezado titulo="Solicitudes de baja" facultad={fac.nombre} resumen={porAtenderTexto(pendientes)}>
        El asesor pide la baja del proceso. Al aprobarla, el proceso queda anulado; al rechazarla, sigue igual. La coordinación recibe un aviso de su decisión.
      </Encabezado>
          {bajas.length === 0 ? (
            <Vacio>No hay solicitudes de baja.</Vacio>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Egresados</th>
                    <th className="px-3 py-2 font-semibold">Trabajo</th>
                    <th className="px-3 py-2 font-semibold">Motivo</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                    <th className="px-3 py-2 font-semibold"><span className="sr-only">Acción</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bajas.map((b) => (
                    <tr key={b.id} className="align-top">
                      <td className="px-3 py-2"><Egresados integrantes={b.integrantes} carrera={b.carrera} /></td>
                      <td className="max-w-xs px-3 py-2">
                        <p className="text-gray-900">{b.titulo}</p>
                        <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[b.modalidad] ?? b.modalidad} · Propuesta {b.propuestaId}</p>
                      </td>
                      <td className="max-w-sm px-3 py-2 text-xs text-gray-800">
                        <p className="whitespace-pre-wrap">{b.motivo}</p>
                        <p className="mt-1 text-gray-500">Pide: {b.asesor} (asesor) · {fechaCortaSV(b.creadaEn)}</p>
                        {b.respuesta && <p className="mt-1 text-gray-600">Respuesta: {b.respuesta}</p>}
                      </td>
                      <td className="px-3 py-2">
                        <Etiqueta tono={b.estado === "pendiente" ? "accion" : b.estado === "aprobada" ? "hecho" : "espera"}>{ESTADO_BAJA[b.estado]}</Etiqueta>
                        {b.respondidoEn && <p className="mt-1 text-xs text-gray-600">{fechaCortaSV(b.respondidoEn)}</p>}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {b.estado === "pendiente" && <ResolverBajaDecano id={b.id} titulo={b.titulo} asesor={b.asesor} motivo={b.motivo} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </div>
  );
}

export async function SeccionInstitucionales() {
  const fac = await facultad();
  const institucionales = fac.id ? await bandejaInstitucionalDecano(fac.id) : [];
  const porAtender = institucionales.filter((i) => i.accion).length;
  return (
    <div className="space-y-4">
      <Encabezado titulo="Propuestas institucionales" facultad={fac.nombre} resumen={porAtenderTexto(porAtender)}>
        Propuestas cuyo beneficiario es la universidad. Antes de la revisión de la administración, usted las preaprueba, las rechaza o las remite al Consejo Directivo.
      </Encabezado>
          {institucionales.length === 0 ? (
            <Vacio>No hay propuestas institucionales.</Vacio>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border bg-gray-50 text-xs text-gray-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Egresados</th>
                    <th className="px-3 py-2 font-semibold">Propuesta</th>
                    <th className="px-3 py-2 font-semibold">Llegó</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                    <th className="px-3 py-2 font-semibold"><span className="sr-only">Acción</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {institucionales.map((i) => (
                    <tr key={i.propuestaId} className="align-top">
                      <td className="px-3 py-2"><Egresados integrantes={i.integrantes} carrera={i.carrera} /></td>
                      <td className="max-w-md px-3 py-2">
                        <p className="text-gray-900">{i.titulo}</p>
                        <p className="text-xs text-gray-600">{NOMBRE_MODALIDAD[i.modalidad] ?? i.modalidad} · Propuesta {i.propuestaId}</p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-gray-700">
                        {fechaCortaSV(i.intento.solicitadaEn)}
                        {i.intento.intento > 1 && <p className="text-gray-500">Intento {i.intento.intento}</p>}
                      </td>
                      <td className="px-3 py-2">
                        <Etiqueta tono={i.intento.estado === "pendiente" ? "accion" : i.intento.estado === "aprobada" ? "hecho" : i.intento.estado === "rechazada" ? "atencion" : "espera"}>
                          {i.accion ?? i.intento.estadoTexto}
                        </Etiqueta>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link href={`/decano/institucional/${i.propuestaId}`} className={clasesBoton("secundario")}>{i.accion ? "Atender" : "Ver"}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
    </div>
  );
}

export async function SeccionDictamenes() {
  const fac = await facultad();
  const dictamenes = fac.id ? await dictamenesDecano(fac.id) : [];
  return (
    <div className="space-y-6">
      <Encabezado titulo="Dictámenes" facultad={fac.nombre}>
        Dictámenes de propuesta, de plan de trabajo y finales, para consultar. Cuando exista la firma electrónica, se firmarán desde aquí.
      </Encabezado>
          {GRUPOS_DICTAMEN.map((g) => {
            const filas = dictamenes.filter((d) => d.tipo === g.tipo);
            return (
              <section key={g.tipo} aria-labelledby={`dict-${g.tipo}`} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id={`dict-${g.tipo}`} className="text-base font-bold text-gray-900">{g.titulo}</h2>
                  <span className="text-xs text-gray-600">{filas.length}</span>
                </div>
                {filas.length === 0 ? <Vacio>{g.vacio}</Vacio> : <TablaDictamenes filas={filas} />}
              </section>
            );
          })}
    </div>
  );
}
