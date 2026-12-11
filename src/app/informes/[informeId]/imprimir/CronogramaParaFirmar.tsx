// CF1 (specs/CIERRE_PROCESO.md): el cronograma real de la pasantía solo, con los espacios de firma, para descargarlo,
// imprimirlo, firmarlo y subirlo escaneado en el informe final. Misma tabla y firmas que el anexo del documento final.
import type { InformeCompilado } from "@/lib/informeWord";
import { TablaCronogramaReal } from "./BloquesActividad";

export default function CronogramaParaFirmar({ d }: { d: InformeCompilado }) {
  const f = d.documentoFinal!;
  const supervisor = d.supervisor ? `${d.supervisor.nombres} ${d.supervisor.apellidos}` : "";
  const firmas = [
    { nombre: d.egresado?.nombreCompleto ?? "", cargo: "Pasante" },
    { nombre: supervisor, cargo: "Supervisor empresarial" },
    { nombre: d.asesor?.nombreCompleto ?? "", cargo: "Asesor designado" },
  ].filter((firma) => !(d.sinSupervisor && firma.cargo === "Supervisor empresarial"));
  return (
    <>
      <div style={{ textAlign: "center", fontWeight: "bold" }}>
        {d.portada.encabezado.map((linea) => <p key={linea}>{linea}</p>)}
        <p style={{ marginTop: "12pt" }}>CRONOGRAMA REAL DE DESARROLLO DE LA PASANTÍA</p>
        <p style={{ fontWeight: "normal" }}>{d.propuesta.titulo}</p>
      </div>
      <table className="doc-tabla" style={{ margin: "12pt 0" }}>
        <tbody>
          {[
            ["Pasante", `${d.egresado?.nombreCompleto ?? "—"}${d.egresado?.carnet ? ` (${d.egresado.carnet})` : ""}`],
            ["Empresa o institución", d.empresa?.nombre ?? "—"],
            ["Asesor designado", d.asesor?.nombreCompleto ?? "—"],
          ].map(([etiqueta, valor]) => (
            <tr key={etiqueta}>
              <td style={{ width: "35%", fontWeight: "bold", background: "#f2f2f2" }}>{etiqueta}</td>
              <td>{valor}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ textAlign: "justify" }}>
        Cronograma de las actividades de la pasantía con el estado final de cada una y los cambios aprobados al cronograma
        original (actividades agregadas, pospuestas, reubicadas y eliminadas).
      </p>
      {f.cronograma.map((p) => <TablaCronogramaReal key={p.numero} periodo={p} />)}
      <div className="doc-firmas" style={{ gridTemplateColumns: `repeat(${firmas.length}, 1fr)` }}>
        {firmas.map((firma) => (
          <div key={firma.cargo}>
            <div className="doc-linea-firma" />
            <p>{firma.nombre}</p>
            <p><strong>{firma.cargo}</strong></p>
          </div>
        ))}
      </div>
    </>
  );
}
