// CF2 (specs/CIERRE_PROCESO.md): marca de agua del documento final mientras la impresión no esté autorizada. La capa fija
// se repite en cada página al imprimir o guardar en PDF; en pantalla, un aviso dice qué falta para la autorización.
import Aviso from "@/components/ui/Aviso";
import { SUBTEXTO_MARCA_AGUA, TEXTO_MARCA_AGUA, type EstadoImpresion } from "@/lib/impresionFinal";

export function AvisoImpresion({ estado }: { estado: EstadoImpresion }) {
  if (estado.autorizada) {
    return (
      <div className="print:hidden">
        <Aviso tono="hecho" titulo="Impresión autorizada">El documento final ya se puede imprimir para el expediente.</Aviso>
      </div>
    );
  }
  return (
    <div className="print:hidden">
      <Aviso tono="espera" titulo="Documento no apto para impresión" etiqueta="lleva marca de agua">
        <p>Puede revisarlo o guardarlo en PDF, pero cada página dirá «{TEXTO_MARCA_AGUA}» hasta que la impresión se autorice.</p>
        <ol className="mt-1 space-y-0.5">
          {estado.pasos.map((p, i) => (
            <li key={p.paso} className={p.hecho ? "text-gray-500" : ""}>{p.hecho ? "✓" : `${i + 1}.`} {p.texto}</li>
          ))}
        </ol>
      </Aviso>
    </div>
  );
}

export function CapaMarcaAgua() {
  return (
    <div aria-hidden="true" className="marca-agua-final"
      style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none", zIndex: 40 }}>
      <div style={{ transform: "rotate(-45deg)", textAlign: "center", color: "rgba(0, 0, 0, 0.13)", fontFamily: "Arial, Helvetica, sans-serif", fontWeight: 700, lineHeight: 1.1, whiteSpace: "nowrap", userSelect: "none" }}>
        <div style={{ fontSize: "54pt" }}>{TEXTO_MARCA_AGUA}</div>
        <div style={{ fontSize: "22pt" }}>{SUBTEXTO_MARCA_AGUA}</div>
      </div>
    </div>
  );
}
