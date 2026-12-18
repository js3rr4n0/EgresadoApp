// CR5 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-19 y RF-20): la revisión institucional del informe final de pasantía, para
// el egresado, el asesor, el Decano, la administración y la coordinación. Componente de servidor: las acciones van en
// AccionesRevisionPasantia. Sistema de diseño §7.
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import { fechaCortaSV } from "@/lib/fechasTexto";
import { textoVersion } from "@/lib/revisionPasantia";
import type { Tono } from "@/lib/tonos";
import type { IntentoPasantiaVista, VistaRevisionPasantia } from "@/lib/revisionPasantiaServidor";
import { CargarDictamenPasantia, ResolverRevisionPasantia } from "./AccionesRevisionPasantia";

function etiqueta(v: VistaRevisionPasantia): { texto: string; tono: Tono } {
  const a = v.actual;
  if (v.finalizada) return { texto: "Finalización académica", tono: "hecho" };
  if (!a) return { texto: "Sin revisión", tono: "espera" };
  if (a.estado === "pendiente") return v.puedeResolver ? { texto: "Por resolver", tono: "accion" } : { texto: "En revisión del Decano", tono: "espera" };
  if (a.estado === "aprobada") return v.esAsesor ? { texto: "Cargue el dictamen final", tono: "accion" } : { texto: "Falta el dictamen final", tono: "espera" };
  return { texto: "Rechazada: en corrección", tono: "atencion" };
}

function Resolucion({ i }: { i: IntentoPasantiaVista }) {
  if (i.estado === "pendiente") return <p className="text-xs text-gray-600">Llegó a revisión el {fechaCortaSV(i.solicitadaEn)}.</p>;
  return (
    <div className="space-y-1 text-xs text-gray-700">
      <p>
        <Etiqueta tono={i.estado === "aprobada" ? "hecho" : "atencion"}>{i.estado === "aprobada" ? "Aprobado" : "Rechazado"}</Etiqueta>{" "}
        {i.resueltaPor ? `por ${i.resueltaPor}` : ""}{i.resueltaEn ? ` el ${fechaCortaSV(i.resueltaEn)}` : ""}
      </p>
      {i.justificacion && <p className="whitespace-pre-line">{i.estado === "aprobada" ? "Comentario" : "Justificación"}: {i.justificacion}</p>}
    </div>
  );
}

export default function RevisionPasantia({ vista, propuestaId, conDocumento = true }: { vista: VistaRevisionPasantia; propuestaId: number; conDocumento?: boolean }) {
  const a = vista.actual;
  // Sin intentos (por ejemplo, pasantías cerradas antes de CR5 con la autorización de la coordinación) no hay nada que mostrar.
  if (!a) return null;
  const e = etiqueta(vista);
  const anteriores = vista.intentos.slice(1);
  return (
    <section aria-labelledby="revision-pasantia" className="space-y-3 rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="revision-pasantia" className="text-base font-bold text-gray-900">Revisión institucional del informe final</h2>
          <p className="text-xs text-gray-600">El Decano o la administración aprueba el informe final aprobado por el asesor; después, el asesor carga el dictamen final.</p>
        </div>
        <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
      </div>
      <p className="text-xs text-gray-600">
        Documento: <strong className="text-gray-800">{textoVersion(vista.version)}</strong>
        {conDocumento && vista.documento && <> · <a href={vista.documento} className={clasesBoton("enlace")}>Ver el informe final</a></>}
      </p>

      {a && (
        <div className="space-y-2 rounded-lg border border-border bg-gray-50 p-3">
          <p className="text-xs font-bold text-gray-700">Versión {a.intento}</p>
          <Resolucion i={a} />
          {a.dictamen && (
            <p className="text-xs text-gray-700">
              Dictamen final: <a href={`/api/revision-pasantia/${a.id}/dictamen`} target="_blank" rel="noreferrer" className={clasesBoton("enlace")}>{a.dictamen.nombre}</a>
              {" "}· cargado el {fechaCortaSV(a.dictamen.subidoEn)}
            </p>
          )}
        </div>
      )}

      {a?.estado === "pendiente" && vista.puedeResolver && <ResolverRevisionPasantia propuestaId={propuestaId} documento={vista.documento} />}
      {a?.estado === "aprobada" && !vista.finalizada && vista.esAsesor && <CargarDictamenPasantia propuestaId={propuestaId} />}
      {a?.estado === "rechazada" && (
        <Aviso tono="atencion" titulo="El informe final volvió al egresado para corregirlo">
          {vista.esAsesor
            ? "Decida qué elementos se reabren. Cuando el egresado lo reenvíe y usted lo apruebe, pasará otra vez por la revisión institucional (versión siguiente)."
            : "Cuando el asesor apruebe el informe corregido, pasará otra vez por la revisión institucional."}
        </Aviso>
      )}

      {anteriores.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-semibold text-gray-700">Revisiones anteriores ({anteriores.length})</summary>
          <ul className="mt-2 space-y-2">
            {anteriores.map((i) => (
              <li key={i.id} className="rounded-lg border border-border p-2">
                <p className="font-bold text-gray-700">Versión {i.intento}</p>
                <Resolucion i={i} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
