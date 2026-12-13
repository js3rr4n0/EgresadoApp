// VA4 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md): pestaña «Visita del asesor» de «Ver proceso» del coordinador, en las
// tres modalidades (respuesta 3 del 13-dic-2026). Solo lee.
//   - Pasantía: el informe de visita, solo cuando el asesor lo completó (respuesta 4); antes, un mensaje con la ventana.
//   - Proyecto e investigación: no hay informe de visita; la visita se acuerda en el primer contacto (tema 6) y el asesor
//     la marca como hecha. Se muestra cuando está hecha; antes, un mensaje.
// Sistema de diseño: neutros, avisos y etiquetas con sus tonos.

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { informesPrimerContacto, propuestas } from "@/lib/schema";
import { getInformeVisita } from "@/app/actions/informeVisita";
import { leerAcuerdos } from "@/lib/acuerdosPrimerContacto";
import { SECCIONES_VISITA, esVisitaVirtual, preguntaVisible, respuestaTexto, seccionVisible, visitaRealizada } from "@/lib/formularioVisita";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { fechaLargaSV } from "@/lib/fechasTexto";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";

export default async function PestanaVisita({ propuestaId }: { propuestaId: number }) {
  const [prop] = await db.select({ tipo: propuestas.tipo, supervisorId: propuestas.supervisorId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return null;
  return prop.tipo === "pasantia" ? <VisitaPasantia propuestaId={propuestaId} /> : <VisitaAcordada propuestaId={propuestaId} conSupervisor={!!prop.supervisorId} />;
}

// ───────────── Pasantía: el informe de visita ─────────────

async function VisitaPasantia({ propuestaId }: { propuestaId: number }) {
  const res = await getInformeVisita(propuestaId);
  if (!res.success || !res.visita || !res.datos) return <Aviso tono="espera" titulo="No se pudo mostrar la visita">{res.error ?? "Intenta de nuevo más tarde."}</Aviso>;
  const { visita, ventanaVisita: v } = res;

  if (visita.estado !== "completado") {
    const hoy = hoyISOElSalvador();
    const rango = v ? `del ${fechaLargaSV(v.inicio)} al ${fechaLargaSV(v.fin)} (días ${v.dias.desde} a ${v.dias.hasta} de la pasantía)` : null;
    if (!v) {
      return (
        <Aviso tono="espera" titulo="Todavía no es el momento de la visita">
          La visita del asesor a la empresa se hace en una ventana de días contada desde el inicio de la pasantía. Las fechas se sabrán cuando la pasantía tenga su fecha de inicio (la de la carta de aceptación).
        </Aviso>
      );
    }
    if (hoy < v.inicio) return <Aviso tono="espera" titulo="Todavía no es el momento de la visita">La visita del asesor corresponde {rango}. Aquí se verá su informe cuando lo complete.</Aviso>;
    if (hoy <= v.fin) return <Aviso tono="espera" titulo="La visita está en curso">La visita del asesor corresponde {rango}. Aquí se verá su informe cuando lo complete.</Aviso>;
    return <Aviso tono="atencion" titulo="El asesor no ha completado el informe de visita">La visita correspondía {rango}. Aquí se verá su informe cuando lo complete.</Aviso>;
  }

  const r = visita.respuestas;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm text-gray-700">
          <Etiqueta tono="hecho">Completado</Etiqueta>
          {visita.completadoEn && <span>el {fechaLargaSV(visita.completadoEn.slice(0, 10))}</span>}
        </p>
        <a href={`/informes/visita/${propuestaId}`} target="_blank" rel="noopener noreferrer" className={clasesBoton("secundario")}>
          Abrir para imprimir
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      </div>
      {SECCIONES_VISITA.filter((s) => seccionVisible(s, r)).map((s) => (
        <section key={s.titulo} className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-gray-600">{s.titulo}</h3>
          <dl className="divide-y divide-border rounded-lg border border-border">
            {s.preguntas
              .filter((p) => preguntaVisible(p, r))
              .map((p) => (
                <div key={p.id} className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[55%_1fr] sm:gap-4">
                  <dt className="text-sm text-gray-700">{p.texto}</dt>
                  <dd className="whitespace-pre-line text-sm font-semibold text-gray-900">
                    {(p.tipo === "fecha" && typeof r[p.id] === "string" ? fechaLargaSV(r[p.id] as string) : respuestaTexto(p, r)) || <span className="font-normal text-gray-500">Sin respuesta</span>}
                  </dd>
                </div>
              ))}
            {s.preguntas.some((p) => p.id === "modalidad") && esVisitaVirtual(r) && (
              <div className="grid grid-cols-1 gap-1 px-4 py-2.5 sm:grid-cols-[55%_1fr] sm:gap-4">
                <dt className="text-sm text-gray-700">Correo de autorización del decanato para la visita virtual</dt>
                <dd className="text-sm font-semibold text-gray-900">
                  {res.autorizacion ? (
                    <a href={res.autorizacion.url} target="_blank" rel="noopener noreferrer" className="text-identidad underline">
                      {res.autorizacion.nombre}
                    </a>
                  ) : (
                    "No adjunto"
                  )}
                </dd>
              </div>
            )}
          </dl>
        </section>
      ))}
      {visitaRealizada(r) && visita.fotos.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-gray-600">Fotografías de la visita</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visita.fotos.map((f, i) => (
              <li key={i} className="overflow-hidden rounded-lg border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.leyenda} className="h-48 w-full bg-gray-50 object-contain" />
                <p className="border-t border-border px-3 py-2 text-xs text-gray-700">Fotografía {i + 1}. {f.leyenda}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// ───────────── Proyecto e investigación: la visita acordada en el primer contacto ─────────────

async function VisitaAcordada({ propuestaId, conSupervisor }: { propuestaId: number; conSupervisor: boolean }) {
  const [informe] = await db
    .select({ estado: informesPrimerContacto.estado, acuerdos: informesPrimerContacto.acuerdos })
    .from(informesPrimerContacto)
    .where(eq(informesPrimerContacto.propuestaId, propuestaId));
  if (!informe && !conSupervisor) {
    return <Aviso tono="espera" titulo="No aplica">Trabaja sin supervisor empresarial: la visita del asesor se acuerda con el supervisor en el primer contacto.</Aviso>;
  }
  if (!informe || informe.estado !== "enviado") {
    return <Aviso tono="espera" titulo="Todavía no hay visita acordada">La visita del asesor se acuerda con el supervisor en el informe de primer contacto, que el asesor todavía no ha enviado.</Aviso>;
  }
  if (!informe.acuerdos) {
    return <Aviso tono="espera" titulo="Sin visita registrada">El informe de primer contacto se envió con el formato anterior, que no registra la fecha de la visita.</Aviso>;
  }
  const v = leerAcuerdos(informe.acuerdos).visita;
  if (!v.fecha) return <Aviso tono="espera" titulo="Sin visita registrada">El informe de primer contacto no tiene fecha para la visita.</Aviso>;
  if (!v.hechaEn) {
    const paso = v.fecha < hoyISOElSalvador();
    return (
      <Aviso tono={paso ? "atencion" : "espera"} titulo={paso ? "La visita no se ha marcado como hecha" : "Todavía no es el momento de la visita"}>
        Se acordó con el supervisor para el {fechaLargaSV(v.fecha)}. {paso ? "La fecha ya pasó y el asesor todavía no la marca como hecha." : "Aquí se verá cuando el asesor la marque como hecha."}
      </Aviso>
    );
  }
  return (
    <dl className="grid grid-cols-1 gap-4 rounded-lg border border-border px-4 py-3 sm:grid-cols-2">
      <div>
        <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Estado</dt>
        <dd className="mt-1">
          <Etiqueta tono="hecho">Hecha el {fechaLargaSV(v.hechaEn)}</Etiqueta>
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Fecha acordada con el supervisor</dt>
        <dd className="mt-1 text-sm text-gray-900">{fechaLargaSV(v.fecha)}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">Lo que se decidió en el primer contacto</dt>
        <dd className="mt-1 whitespace-pre-line text-sm text-gray-800">{v.decision || <span className="text-gray-500">Sin registrar.</span>}</dd>
      </div>
    </dl>
  );
}
