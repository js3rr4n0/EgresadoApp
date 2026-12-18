// CF5 (specs/CIERRE_PROCESO.md): tarjeta del fin del proceso en «Ver proceso» de la coordinación y la administración.
// CR4 y CR5 (specs/CIERRE_DECANO_ASISTENCIA.md): la tarjeta es solo de consulta (respuesta 4). En proyecto e
// investigación la finalización académica la da el asesor al aprobar la presentación pública; en pasantía, el asesor
// al cargar el dictamen final, después de la revisión institucional del Decano. Sistema de diseño §7.
import { listaParaAutorizar, type EstadoImpresion } from "@/lib/impresionFinal";
import Etiqueta from "@/components/ui/Etiqueta";
import Aviso from "@/components/ui/Aviso";
import { clasesBoton } from "@/components/ui/Boton";

export interface DatosAutorizacion {
  propuestaId: number;
  pasantia: boolean;
  estado: EstadoImpresion;
  /** Enlace a la vista del documento final. */
  documento: string | null;
  autorizadaPor: string | null;
  /** Comentario del asesor al aprobar la pública o, en pasantías cerradas antes de CR5, el dictamen escrito. */
  dictamen: string | null;
  /** CR6: entrega del expediente físico a Asistencia Académica. */
  entrega: { numero: string; recibidoEn: string } | null;
}

const fecha = (iso: string) => new Date(iso).toLocaleDateString("es-SV", { day: "numeric", month: "long", year: "numeric", timeZone: "America/El_Salvador" });

export default function AutorizacionImpresion({ datos }: { datos: DatosAutorizacion }) {
  const { estado, pasantia } = datos;

  if (estado.autorizada) {
    return (
      <section aria-labelledby="autorizacion" className="rounded-xl border border-border bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="autorizacion" className="text-base font-bold text-gray-900">Finalización académica</h2>
          <Etiqueta tono={datos.entrega ? "hecho" : "espera"}>{datos.entrega ? "Finalizado exitosamente" : "Pendiente de entrega física"}</Etiqueta>
        </div>
        <div className="mt-3">
          <Aviso tono="hecho" titulo={pasantia ? "El proceso llegó a la finalización académica" : "El asesor aprobó la presentación pública"} etiqueta={estado.autorizadaEn ? fecha(estado.autorizadaEn) : undefined}
            accion={datos.documento ? <a href={datos.documento} className={clasesBoton("secundario")}>Ver documento final</a> : undefined}>
            {datos.autorizadaPor ? `${pasantia ? "La registró" : "La aprobó"} ${datos.autorizadaPor}. ` : ""}El documento final se imprime sin marca de agua y el trabajo quedó de solo lectura.
          </Aviso>
        </div>
        <p className="mt-3 text-sm text-gray-700">
          {datos.entrega
            ? `Asistencia Académica recibió el expediente físico el ${fecha(datos.entrega.recibidoEn)} (constancia ${datos.entrega.numero}). El proceso finalizó exitosamente.`
            : "Falta que el egresado entregue el expediente físico en Asistencia Académica (cierre administrativo)."}
        </p>
        {datos.dictamen && (
          <div className="mt-3">
            <h3 className="text-xs font-bold text-gray-700">{pasantia ? "Dictamen final" : "Comentario del asesor"}</h3>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-800">{datos.dictamen}</p>
          </div>
        )}
      </section>
    );
  }

  const lista = listaParaAutorizar(estado);
  return (
    <section aria-labelledby="autorizacion" className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="autorizacion" className="text-base font-bold text-gray-900">Finalización académica</h2>
        <Etiqueta tono="espera">{lista ? "Espera al asesor" : "Faltan pasos"}</Etiqueta>
      </div>
      <p className="mt-1 text-xs text-gray-600">
        {pasantia
          ? "El Decano o la administración revisa el informe final aprobado por el asesor; si lo aprueba, el asesor carga el dictamen final. Con el dictamen, el documento final sale sin marca de agua y el proceso llega a la finalización académica."
          : "El asesor revisa el registro de la presentación pública y lo aprueba o lo devuelve. Al aprobarlo, el documento final sale sin marca de agua y el proceso llega a la finalización académica."}
      </p>
      <ol className="mt-3 space-y-1 text-sm">
        {estado.pasos.map((p, i) => (
          <li key={p.paso} className={p.hecho ? "text-gray-600" : "text-gray-900"}>
            <span className="inline-block w-5 font-bold">{p.hecho ? "✓" : `${i + 1}.`}</span>{p.texto}
          </li>
        ))}
      </ol>
      {datos.documento && (
        <p className="mt-2"><a href={datos.documento} className={clasesBoton("enlace")}>Ver el documento final (con marca de agua)</a></p>
      )}
    </section>
  );
}
