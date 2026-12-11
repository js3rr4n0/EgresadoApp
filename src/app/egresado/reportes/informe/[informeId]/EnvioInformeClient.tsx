"use client";

import Link from "next/link";
import type { RequisitoInforme } from "@/app/actions/informesMensuales";
import RequisitosEnvio from "./RequisitosEnvio";
import { nombreInforme } from "@/lib/periodosPasantia";
import ElementosInformeFinal from "./ElementosInformeFinal";
import IntroduccionInformeFinal from "./IntroduccionInformeFinal";
import GlosarioInformeFinal from "./GlosarioInformeFinal";
import type { CapituloExtraEgresado } from "./ElementosInformeFinal";
import type { TerminoGlosario } from "@/lib/informeFinal";
import EncabezadoInforme from "@/components/EncabezadoInforme";
import { PAGINAS_MINIMAS_INFORME } from "@/lib/metricaPaginas";

interface InformeResumen {
  id: number;
  numero: number;
  estado: string;
  fechaLimite: string;
  enviadoEn: string | null;
  cumplimiento: string | null;
  comentarioAsesor: string | null;
  /** Entrega W2: informes de la pasantía y páginas mínimas (con ficha, los suyos). */
  totalInformes?: number;
  paginasMinimas?: number;
}

function formatFechaHora(texto: string | null) {
  return texto || "—";
}

export default function EnvioInformeClient({
  informe,
  periodo,
  requisitos: requisitosIniciales,
  advertencias,
  paginasEstimadas,
  puedeEnviar,
  final,
  cierre,
}: {
  /** CF1: documentos firmados del cierre (cronograma final firmado), solo en el informe final. */
  cierre?: React.ReactNode;
  informe: InformeResumen;
  /** Solo en el informe final: elementos que aporta el egresado. */
  final: {
    agradecimientos: string; introduccion: string[]; glosario: TerminoGlosario[]; carta: { nombre: string; url: string } | null; cartaVerificada: boolean;
    /** Entrega W3: lo que pide la ficha (fase 1: todo) y los capítulos de texto que agrega. */
    conIntroduccion?: boolean; conAgradecimientos?: boolean; conGlosario?: boolean; conCarta?: boolean;
    extras?: CapituloExtraEgresado[];
  } | null;
  periodo: { inicio: string | null; fin: string | null } | null;
  requisitos: RequisitoInforme[];
  advertencias: string[];
  paginasEstimadas: number;
  puedeEnviar: boolean;
}) {
  const estadoPermiteEnvio = informe.estado === "redactando" || informe.estado === "observado";

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{nombreInforme(informe.numero, informe.totalInformes)}</h1>
          <p className="text-xs text-slate-500 font-medium mt-1">Pasantía como Trabajo de Graduación</p>
        </div>
        <Link
          href="/egresado/reportes"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-unicaes hover:bg-unicaes-hover text-white font-extrabold text-xs transition-colors shadow-2xs w-fit"
        >
          Volver al seguimiento
        </Link>
      </div>

      {informe.estado === "enviado" && (
        <div className="p-4 rounded-xl border bg-blue-50 border-blue-200 text-blue-900 text-xs font-semibold">
          El informe fue enviado el {formatFechaHora(informe.enviadoEn)} y se encuentra en revisión por su asesor designado.
        </div>
      )}
      {informe.estado === "observado" && (
        <div className="p-4 rounded-xl border bg-amber-50 border-amber-300 text-amber-900 text-xs font-semibold space-y-1">
          <p className="font-extrabold">Su asesor designado solicitó correcciones.</p>
          {informe.comentarioAsesor && <p className="whitespace-pre-wrap font-medium">{informe.comentarioAsesor}</p>}
          <p className="font-medium">Corrija lo indicado y vuelva a enviar el informe.</p>
        </div>
      )}
      {informe.estado === "aprobado" && (
        <div className="p-4 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 text-xs font-semibold space-y-1">
          <p className="font-extrabold">El informe fue aprobado por su asesor designado.</p>
          {informe.comentarioAsesor && <p className="whitespace-pre-wrap font-medium">{informe.comentarioAsesor}</p>}
        </div>
      )}


      <EncabezadoInforme
        informe={informe}
        periodo={periodo}
        paginasEstimadas={paginasEstimadas}
        paginasMinimas={informe.paginasMinimas ?? PAGINAS_MINIMAS_INFORME}
      />

      {advertencias.length > 0 && (
        <div className="p-4 rounded-xl border bg-amber-50 border-amber-300 text-amber-900 text-xs font-semibold space-y-1">
          <p className="font-extrabold">Advertencia de extensión del informe</p>
          {advertencias.map((a, i) => (
            <p key={i} className="font-medium">
              {a}
            </p>
          ))}
          <p className="font-medium">Esta advertencia no impide el envío.</p>
        </div>
      )}

      {final && final.conIntroduccion !== false && <IntroduccionInformeFinal informeId={informe.id} editable={estadoPermiteEnvio} parrafos={final.introduccion} />}

      {final && (
        <ElementosInformeFinal
          informeId={informe.id}
          editable={estadoPermiteEnvio}
          agradecimientos={final.agradecimientos}
          conAgradecimientos={final.conAgradecimientos !== false}
          conCarta={final.conCarta !== false}
          extras={final.extras ?? []}
          carta={final.carta}
          cartaVerificada={final.cartaVerificada}
          documentosFirmados={cierre}
        />
      )}

      {final && final.conGlosario !== false && <GlosarioInformeFinal informeId={informe.id} editable={estadoPermiteEnvio} terminos={final.glosario} />}

      <RequisitosEnvio informe={informe} requisitos={requisitosIniciales} puedeEnviar={puedeEnviar} />
    </div>
  );
}
