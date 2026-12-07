// F3b (specs/FECHAS_CRITICAS_COHORTE.md): contador de los 21 días y lo que falta para que la ejecución inicie sola.
// Lo ven el egresado, el asesor y el coordinador mientras la propuesta espera el inicio.
import { detalleInicio } from "@/lib/inicioEjecucionServidor";
import { DIAS_PREEJECUCION } from "@/lib/seguimientoCohortes";
import { fechaTexto } from "@/lib/fechasCohorte";
import { CLASES_TONO, type Tono } from "@/lib/tonos";
import Etiqueta from "@/components/ui/Etiqueta";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

const QUIEN: Record<string, string> = { asesor: "Le toca al asesor", equipo: "Le toca al equipo" };
const QUIEN_EGRESADO: Record<string, string> = { asesor: "Le toca a tu asesor", equipo: "Te toca" };

export default async function InicioEjecucion({ propuestaId, paraEgresado = false }: { propuestaId: number; paraEgresado?: boolean }) {
  const d = await detalleInicio(propuestaId);
  if (!d) return null;
  const { previsto: p, requisitos } = d;
  const faltan = p.pendientes.length;
  const retraso = faltan ? Math.max(0, p.diaActual - DIAS_PREEJECUCION) : 0;
  const restantes = DIAS_PREEJECUCION - p.diaActual;
  const tono: Tono = retraso > 0 ? "urgente" : faltan && restantes <= 7 ? "atencion" : faltan ? "espera" : "hecho";
  const etiqueta = retraso > 0 ? `${retraso} ${retraso === 1 ? "día" : "días"} de retraso` : faltan ? `${faltan === 1 ? "Falta 1 requisito" : `Faltan ${faltan} requisitos`}` : "Requisitos completos";
  const avance = Math.min(100, Math.round((p.diaActual / DIAS_PREEJECUCION) * 100));
  const quien = paraEgresado ? QUIEN_EGRESADO : QUIEN;

  return (
    <section aria-labelledby={`inicio-${propuestaId}`} className={`overflow-hidden rounded-xl border border-border border-l-4 bg-white shadow-sm ${CLASES_TONO[tono].franja}`}>
      <header className="flex flex-wrap items-start justify-between gap-2 px-5 py-4 border-b border-border">
        <div>
          <h2 id={`inicio-${propuestaId}`} className="font-bold text-card-dark">Inicio de la ejecución</h2>
          <p className="mt-0.5 text-sm font-semibold text-gray-900">
            {p.fecha
              ? `La ejecución inicia sola el ${fechaTexto(p.fecha)}.`
              : p.fechaMinima <= hoyISOElSalvador()
                ? "La ejecución inicia sola el día en que se complete lo que falta."
                : `La ejecución inicia sola cuando estén todos los requisitos: lo más pronto, el ${fechaTexto(p.fechaMinima)}.`}
          </p>
        </div>
        <Etiqueta tono={tono}>{etiqueta}</Etiqueta>
      </header>
      <div className="space-y-4 px-5 py-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuenow={Math.min(p.diaActual, DIAS_PREEJECUCION)} aria-valuemin={0} aria-valuemax={DIAS_PREEJECUCION} aria-label="Días desde la presentación de la propuesta">
              <div className={`h-full rounded-full ${CLASES_TONO[tono === "hecho" ? "hecho" : tono === "espera" ? "accion" : tono].solido}`} style={{ width: `${avance}%` }} />
            </div>
            <span className="shrink-0 text-xs font-bold text-gray-800">Día {p.diaActual} de {DIAS_PREEJECUCION}</span>
          </div>
          <p className="text-xs text-gray-600">
            {restantes > 0
              ? `Los 21 días desde la presentación se cumplen el ${fechaTexto(p.dia21)} (faltan ${restantes} ${restantes === 1 ? "día" : "días"}).`
              : `Los 21 días desde la presentación se cumplieron el ${fechaTexto(p.dia21)}.`}
            {p.mandaCohorte && p.fechaCohorte && ` La cohorte inicia la ejecución el ${fechaTexto(p.fechaCohorte)}: antes de esa fecha no inicia.`}
          </p>
        </div>
        <ul className="divide-y divide-border rounded-lg border border-border">
          {requisitos.map((r) => (
            <li key={r.clave} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className={r.estado === null ? "font-semibold text-gray-900" : "text-gray-700"}>{r.nombre}</span>
                {r.estado === null && <span className="block text-xs text-gray-600">{quien[r.responsable]}</span>}
              </span>
              {r.estado === "no_aplica" ? (
                <Etiqueta tono="espera">No aplica</Etiqueta>
              ) : r.estado ? (
                <Etiqueta tono="hecho">Listo el {r.estado.split("-").reverse().join("/")}</Etiqueta>
              ) : (
                <Etiqueta tono={retraso > 0 ? "urgente" : paraEgresado ? (r.responsable === "equipo" ? "accion" : "espera") : "accion"}>Pendiente</Etiqueta>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
