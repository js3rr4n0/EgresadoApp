// CR6 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-15): constancia de recepción del expediente físico, con número, para
// imprimir o guardar en PDF. La ven Asistencia Académica y los egresados del proceso.
import { fechaLargaSV } from "@/lib/fechasTexto";
import { NOMBRE_MODALIDAD } from "@/lib/filtrosListado";
import type { DatosEntrega } from "@/lib/entregaExpediente";

export interface EntregaConstancia {
  numero: string;
  recibidoEn: string;
  recibidoPor: string;
  entregadoPor: string;
  observaciones: string | null;
  datos: DatosEntrega | null;
}

export default function ConstanciaRecepcion({ e }: { e: EntregaConstancia }) {
  const d = e.datos;
  const filas: [string, string][] = [
    ["Trabajo de graduación", d?.titulo ?? "—"],
    ["Modalidad", d ? NOMBRE_MODALIDAD[d.modalidad] ?? d.modalidad : "—"],
    ["Carrera", d?.carrera ?? "—"],
    ["Facultad", d?.facultad ?? "—"],
    ["Cohorte", d?.cohorte ?? "—"],
    ["Finalización académica", d?.finalizacionAcademica ? fechaLargaSV(d.finalizacionAcademica) : "—"],
    ["Fecha de recepción", fechaLargaSV(e.recibidoEn)],
    ["Entregó", e.entregadoPor],
    ["Recibió", `${e.recibidoPor}, Asistencia Académica`],
  ];
  return (
    <article className="mx-auto max-w-2xl rounded-xl border border-border bg-white p-8 text-gray-900 shadow-sm print:border-0 print:p-0 print:shadow-none" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
      <header className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/unicaes-logo.png" alt="Universidad Católica de El Salvador" className="mx-auto h-20 w-auto" />
        <p className="mt-2 text-sm font-bold uppercase">Universidad Católica de El Salvador</p>
        <p className="text-sm">Asistencia Académica</p>
        <h1 className="mt-4 text-xl font-bold uppercase">Constancia de recepción de expediente</h1>
        <p className="mt-1 text-sm">N.º {e.numero}</p>
      </header>
      <p className="mt-6 text-justify text-[15px] leading-relaxed">
        Asistencia Académica hace constar que recibió el expediente físico del trabajo de graduación de{" "}
        {d?.egresados.length ? d.egresados.map((x) => `${x.nombre}${x.carnet ? ` (carnet ${x.carnet})` : ""}`).join(", ") : "—"}, con lo que el
        proceso de graduación queda <strong>finalizado exitosamente</strong>.
      </p>
      <table className="mt-5 w-full text-[14px]">
        <tbody>
          {filas.map(([k, v]) => (
            <tr key={k} className="border-b border-gray-200 align-top">
              <th className="w-1/3 py-1.5 pr-3 text-left font-bold">{k}</th>
              <td className="py-1.5">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {e.observaciones && <p className="mt-4 text-[14px]"><strong>Observaciones:</strong> {e.observaciones}</p>}
      <div className="mt-16 grid grid-cols-2 gap-10 text-center text-[13px]">
        <div><div className="border-t border-gray-800 pt-1">Recibió: {e.recibidoPor}</div><p>Asistencia Académica</p></div>
        <div><div className="border-t border-gray-800 pt-1">Entregó: {e.entregadoPor}</div></div>
      </div>
      <p className="mt-8 text-center text-[11px] text-gray-500">Constancia generada por el Sistema de Procesos de Graduación el {fechaLargaSV(e.recibidoEn)}.</p>
    </article>
  );
}
