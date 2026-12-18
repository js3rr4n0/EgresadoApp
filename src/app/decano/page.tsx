// Bandeja del Decano (specs/CIERRE_DECANO_ASISTENCIA.md). Las categorías son las de RF-11, en pestañas:
// - Revisiones: presentaciones de revisión (CR2) y revisión del informe final de pasantía (CR5);
// - Bajas: el Decano aprueba o rechaza la baja que pide el asesor (CR7, respuesta 10);
// - Dictámenes: de propuesta, de plan de trabajo y finales, solo para consultar (CR7, respuesta 9);
// - Propuestas institucionales: preaprobación de las propuestas cuyo beneficiario es la universidad (CR8, RF-10).
import Link from "next/link";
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

type Vista = "revisiones" | "bajas" | "dictamenes" | "institucionales";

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

export default async function DecanoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const vista: Vista = (["revisiones", "bajas", "dictamenes", "institucionales"] as const).find((v) => v === sp.vista) ?? "revisiones";
  const session = await getSession();
  const facultadId = session ? await facultadDelDecano(session.userId) : null;
  const [fac] = facultadId ? await db.select({ nombre: facultades.nombre }).from(facultades).where(eq(facultades.id, facultadId)) : [];
  const [revisiones, pasantias, bajas, dictamenes, institucionales] = facultadId
    ? await Promise.all([bandejaRevisionDecano(facultadId), bandejaRevisionPasantiaDecano(facultadId), bajasDecano(facultadId), dictamenesDecano(facultadId), bandejaInstitucionalDecano(facultadId)])
    : [[], [], [], [], []];
  const institucionalesPorAtender = institucionales.filter((i) => i.accion).length;
  const porAtender = revisiones.filter((r) => r.accion).length;
  const pasantiasPorAtender = pasantias.filter((r) => r.accion).length;
  const bajasPendientes = bajas.filter((b) => b.estado === "pendiente").length;

  const pestanas: { id: Vista; nombre: string; numero: number; porAtender: boolean }[] = [
    { id: "revisiones", nombre: "Revisiones", numero: porAtender + pasantiasPorAtender, porAtender: true },
    { id: "bajas", nombre: "Solicitudes de baja", numero: bajasPendientes, porAtender: true },
    { id: "dictamenes", nombre: "Dictámenes", numero: dictamenes.length, porAtender: false },
    { id: "institucionales", nombre: "Propuestas institucionales", numero: institucionalesPorAtender, porAtender: true },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Bandeja del Decano</h1>
        <p className="mt-1 text-sm text-gray-600">
          {fac?.nombre ?? "Sin facultad asignada"}. Aquí llegan las solicitudes de su facultad que requieren su autorización y los dictámenes para consultar.
        </p>
      </div>

      <nav aria-label="Categorías" className="flex flex-wrap gap-1 border-b border-border">
        {pestanas.map((p) => {
          const activa = p.id === vista;
          return (
            <Link key={p.id} href={p.id === "revisiones" ? "/decano" : `/decano?vista=${p.id}`} aria-current={activa ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${activa ? "border-unicaes text-gray-900" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {p.nombre}{" "}
              {p.porAtender && p.numero > 0
                ? <span className="ml-1 rounded-full bg-estado-accion-fondo px-1.5 py-0.5 text-[11px] font-bold text-estado-accion">{p.numero} por atender</span>
                : <span className="text-xs font-normal text-gray-500">({p.numero})</span>}
            </Link>
          );
        })}
      </nav>

      {vista === "revisiones" && (
        <div className="space-y-6">
        <section aria-labelledby="revisiones" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="revisiones" className="text-base font-bold text-gray-900">Presentaciones de revisión</h2>
            <span className="text-xs text-gray-600">{porAtender ? `${porAtender} por atender` : "Nada por atender"}</span>
          </div>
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
                        <Link href={`/decano/revision/${r.propuestaId}`} className={clasesBoton(r.accion ? "principal" : "secundario")}>
                          {r.accion ? "Atender" : "Ver"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="pasantias" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pasantias" className="text-base font-bold text-gray-900">Revisión del informe final de pasantía</h2>
            <span className="text-xs text-gray-600">{pasantiasPorAtender ? `${pasantiasPorAtender} por atender` : "Nada por atender"}</span>
          </div>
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
                        <Link href={`/decano/pasantia/${r.propuestaId}`} className={clasesBoton(r.accion ? "principal" : "secundario")}>
                          {r.accion ? "Atender" : "Ver"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        </div>
      )}

      {vista === "bajas" && (
        <section aria-labelledby="bajas" className="space-y-3">
          <div>
            <h2 id="bajas" className="text-base font-bold text-gray-900">Solicitudes de baja</h2>
            <p className="text-xs text-gray-600">El asesor pide la baja del proceso. Al aprobarla, el proceso queda anulado; al rechazarla, sigue igual. La coordinación recibe un aviso de su decisión.</p>
          </div>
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
        </section>
      )}

      {vista === "dictamenes" && (
        <div className="space-y-6">
          <p className="text-xs text-gray-600">Los dictámenes se consultan aquí. Cuando exista la firma electrónica, se firmarán desde esta bandeja.</p>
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
      )}

      {vista === "institucionales" && (
        <section aria-labelledby="institucionales" className="space-y-3">
          <div>
            <h2 id="institucionales" className="text-base font-bold text-gray-900">Propuestas institucionales</h2>
            <p className="text-xs text-gray-600">Propuestas cuyo beneficiario es la universidad. Antes de la revisión de la administración, usted las preaprueba, las rechaza o las remite al Consejo Directivo.</p>
          </div>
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
                        <Link href={`/decano/institucional/${i.propuestaId}`} className={clasesBoton(i.accion ? "principal" : "secundario")}>{i.accion ? "Atender" : "Ver"}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
