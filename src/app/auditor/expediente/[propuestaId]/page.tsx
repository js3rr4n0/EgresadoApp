// AU3 (specs/ROL_AUDITOR.md): expediente de un trabajo concluido. Datos de identificación de cada egresado y los
// documentos del proceso, cada uno con un botón «Descargar». Sin visor: todo se descarga como archivo. Solo lectura.
import { notFound } from "next/navigation";
import Etiqueta from "@/components/ui/Etiqueta";
import { clasesBoton } from "@/components/ui/Boton";
import { datosExpediente, documentosExpediente, puedeVerExpediente, type DocumentoExpediente, type EstadoDocExpediente } from "@/lib/expedienteAuditorServidor";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import { fechaCorta } from "@/lib/seguimientoCoordinacion";
import { fechaCortaSV } from "@/lib/fechasTexto";
import type { Tono } from "@/lib/tonos";

const ESTADO: Record<EstadoDocExpediente, { texto: string; tono: Tono }> = {
  disponible: { texto: "Entregado", tono: "hecho" },
  no_entregado: { texto: "No se entregó", tono: "espera" },
  no_aplica: { texto: "No aplica", tono: "cerrado" },
};

export default async function ExpedientePage({ params }: { params: Promise<{ propuestaId: string }> }) {
  const id = Number((await params).propuestaId);
  if (!Number.isInteger(id) || !(await puedeVerExpediente(id))) notFound();
  const [datos, grupos] = await Promise.all([datosExpediente(id), documentosExpediente(id)]);
  if (!datos) notFound();

  const docs = grupos.flatMap((g) => g.documentos).filter((d) => d.estado !== "no_aplica");
  const descargables = docs.filter((d) => d.estado === "disponible").length;
  const lider = datos.egresados[0];

  return (
    <div className="space-y-6">
      <a href="/auditor" className={clasesBoton("enlace")}>Volver a trabajos concluidos</a>

      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-gray-600">
          Expediente · {NOMBRE_MODALIDAD[lider.modalidad] ?? lider.modalidad} · {datos.cohorte}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">{datos.titulo || "Trabajo sin título"}</h1>
      </div>

      <section aria-labelledby="datos-egresados" className="rounded-xl border border-border bg-white p-5 shadow-sm">
        <h2 id="datos-egresados" className="sr-only">Datos de identificación</h2>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Dato titulo="Asesor">{lider.asesor ?? "—"}</Dato>
          <Dato titulo="Coordinador">{lider.coordinador ?? <span className="text-gray-500">Sin coordinador</span>}</Dato>
          <Dato titulo="Inicio">{lider.inicio ? fechaCorta(lider.inicio) : "—"}</Dato>
          <Dato titulo="Conclusión">{lider.conclusion ? fechaCorta(lider.conclusion) : "—"}</Dato>
        </dl>
        <div className="mt-4 border-t border-border pt-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">{datos.egresados.length > 1 ? `Egresados (${datos.egresados.length})` : "Egresado"}</p>
          <ul className="mt-1 divide-y divide-border">
            {datos.egresados.map((e) => (
              <li key={e.egresadoId} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-2 text-sm">
                <span className="font-semibold text-gray-900">{e.nombre}</span>
                <span className="text-gray-700">{e.carnet ?? "Sin carnet"}</span>
                <span className="text-gray-700">{e.carrera ?? "Sin carrera"}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="space-y-1">
        <h2 className="text-lg font-bold text-gray-900">Documentos</h2>
        <p className="text-sm text-gray-700">
          <span className="font-semibold">{descargables} de {docs.length}</span> se pueden descargar. Cada documento se descarga por separado.
        </p>
      </div>

      {grupos.map((g) => (
        <section key={g.clave} aria-labelledby={`docs-${g.clave}`} className="space-y-2">
          <h3 id={`docs-${g.clave}`} className="text-sm font-bold uppercase tracking-wide text-gray-600">{g.nombre}</h3>
          <ul className="divide-y divide-border rounded-lg border border-border bg-white">
            {g.documentos.map((d) => <FilaDocumento key={d.clave} d={d} propuestaId={id} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-gray-600">{titulo}</dt>
      <dd className="mt-0.5 text-gray-900">{children}</dd>
    </div>
  );
}

function FilaDocumento({ d, propuestaId }: { d: DocumentoExpediente; propuestaId: number }) {
  const e = ESTADO[d.estado];
  const existe = d.estado === "disponible";
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0 space-y-0.5">
        <p className={`text-sm font-semibold ${existe ? "text-gray-900" : "text-gray-500"}`}>{d.nombre}</p>
        <p className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
          <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>
          {d.fecha && <span>{d.queFecha ? `${d.queFecha}: ` : ""}{fechaCortaSV(d.fecha)}</span>}
          {d.estado === "disponible" && d.formato && <span>{d.formato}</span>}
        </p>
        {d.nota && <p className="text-xs text-gray-500">{d.nota}</p>}
      </div>
      {d.estado === "disponible" && (
        <a href={`/api/auditor/expediente/${propuestaId}/${encodeURIComponent(d.clave)}`} download className={`${clasesBoton("secundario")} whitespace-nowrap`}>
          Descargar
        </a>
      )}
    </li>
  );
}
