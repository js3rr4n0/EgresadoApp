// CF1 (specs/CIERRE_PROCESO.md): cronograma final del proyecto o la investigación, con los espacios de firma, para
// imprimirlo, firmarlo y subirlo escaneado en el informe final.
import Link from "next/link";
import { getCronogramaParaFirmar } from "@/app/actions/informeFinalFicha";
import BotonImprimir from "@/components/proyecto/BotonImprimir";

export default async function CronogramaParaFirmarPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const res = await getCronogramaParaFirmar(Number(id));
  if (!res.success) return <p className="p-8 text-center text-sm text-muted">{res.error}</p>;
  const d = res.datos;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/egresado/informe-final?id=${id}`} className="text-sm text-gray-500 hover:text-identidad">← Volver al informe final</Link>
        <BotonImprimir />
      </div>
      <article className="bg-white border border-border rounded-xl shadow-xs px-10 py-10 text-[12pt] leading-[1.5] text-black print:border-0 print:shadow-none print:p-0"
        style={{ fontFamily: "'Times New Roman', Times, serif" }}>
        <div className="text-center font-bold">
          <p>UNIVERSIDAD CATÓLICA DE EL SALVADOR</p>
          <p className="mt-3">CRONOGRAMA FINAL EJECUTADO</p>
          <p className="font-normal">{d.titulo}</p>
        </div>
        <table className="w-full border border-black text-[11pt] border-collapse my-4">
          <tbody>
            <tr><td className="border border-black px-2 py-1 font-bold bg-gray-100 w-1/3">{d.integrantes.length === 1 ? "Egresado" : "Integrantes"}</td>
              <td className="border border-black px-2 py-1">{d.integrantes.map((i) => `${i.nombre}${i.carnet ? ` (${i.carnet})` : ""}`).join(", ")}</td></tr>
            <tr><td className="border border-black px-2 py-1 font-bold bg-gray-100">Asesor designado</td><td className="border border-black px-2 py-1">{d.asesor ?? "—"}</td></tr>
          </tbody>
        </table>
        {d.bloques.map((b, i) => {
          if (b.tipo === "parrafos") return b.parrafos.map((p, k) => <p key={`${i}-${k}`} className="text-justify my-2">{p}</p>);
          if (b.tipo === "pendiente") return <p key={i} className="italic text-gray-500">{b.texto}</p>;
          if (b.tipo === "subtitulo") return <h3 key={i} className="font-bold mt-4">{b.texto}</h3>;
          if (b.tipo === "tabla") {
            return (
              <table key={i} className="w-full border border-black text-[10pt] border-collapse my-3">
                <thead><tr>{b.columnas.map((c) => <th key={c} className="border border-black px-1.5 py-1 bg-gray-200 text-left">{c}</th>)}</tr></thead>
                <tbody>{b.filas.map((f, k) => <tr key={k} style={{ breakInside: "avoid" }}>{b.columnas.map((c, j) => <td key={c} className="border border-black px-1.5 py-0.5 align-top whitespace-pre-wrap">{f[j]}</td>)}</tr>)}</tbody>
              </table>
            );
          }
          return null;
        })}
        <div className="grid gap-x-6 gap-y-14 mt-16 text-center leading-tight" style={{ gridTemplateColumns: `repeat(${Math.min(d.firmas.length, 3)}, 1fr)`, breakInside: "avoid" }}>
          {d.firmas.map((f, k) => (
            <div key={k}>
              <div className="border-t border-black mb-1" />
              <p>{f.nombre}</p>
              <p className="font-bold">{f.cargo}</p>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}
