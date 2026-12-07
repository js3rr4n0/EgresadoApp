// F3 (specs/FECHAS_CRITICAS_COHORTE.md): casos especiales de una propuesta sobre las fechas de la cohorte. Todos los
// ven; solo el superadministrador los autoriza o revoca (D6).
import { autorizacionesDePropuesta, cohorteDePropuesta } from "@/lib/reglasCohorteServidor";
import { NOMBRE_AUTORIZACION, fechaTexto } from "@/lib/fechasCohorte";
import { fechaCortaSV } from "@/lib/fechasTexto";
import Etiqueta from "@/components/ui/Etiqueta";
import { AutorizarCaso, RevocarCaso } from "./FormulariosCasos";

export default async function CasosEspeciales({ propuestaId, superadmin }: { propuestaId: number; superadmin: boolean }) {
  const [cohorte, casos] = await Promise.all([cohorteDePropuesta(propuestaId), autorizacionesDePropuesta(propuestaId)]);
  if (!cohorte) return null;
  return (
    <section id="casos-especiales" className="scroll-mt-4 bg-white rounded-xl border border-border shadow-sm overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-border">
        <div>
          <h2 className="font-bold text-card-dark">Casos especiales de la cohorte</h2>
          <p className="text-xs text-muted mt-0.5">
            Cohorte {cohorte.nombre}: aprobación hasta el {fechaTexto(cohorte.maxAprobacionPropuesta)}, fin técnico el{" "}
            {fechaTexto(cohorte.maxAprobacionFinal)} y cierre administrativo el {fechaTexto(cohorte.finPeriodoAdministrativo)}.
          </p>
        </div>
      </header>
      <div className="p-5 space-y-4">
        {casos.length === 0 ? (
          <p className="text-sm text-gray-600">La propuesta no tiene casos especiales autorizados.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {casos.map((c) => (
              <li key={c.id} className="px-3 py-2.5 text-sm space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-gray-900">{NOMBRE_AUTORIZACION[c.tipo] ?? c.tipo}</span>
                  <Etiqueta tono={c.vigente ? "accion" : "cerrado"}>{c.vigente ? "Vigente" : "Revocada"}</Etiqueta>
                </div>
                <p className="text-gray-800">{c.motivo}</p>
                {c.referenciaAval && <p className="text-xs text-gray-700">Aval de la universidad: {c.referenciaAval}</p>}
                <p className="text-xs text-muted">
                  Autorizada el {fechaCortaSV(c.otorgadaEn)}{c.otorgadaPor ? ` por ${c.otorgadaPor}` : ""}
                  {c.revocadaEn && ` · revocada el ${fechaCortaSV(c.revocadaEn)}${c.revocadaPor ? ` por ${c.revocadaPor}` : ""}`}
                </p>
                {c.motivoRevocacion && <p className="text-xs text-gray-700">Motivo de la revocación: {c.motivoRevocacion}</p>}
                {superadmin && c.vigente && <RevocarCaso autorizacionId={c.id} />}
              </li>
            ))}
          </ul>
        )}
        {superadmin ? (
          <AutorizarCaso propuestaId={propuestaId} vigentes={casos.filter((c) => c.vigente).map((c) => c.tipo)} />
        ) : (
          <p className="text-xs text-muted">Solo el superadministrador autoriza casos especiales.</p>
        )}
      </div>
    </section>
  );
}
