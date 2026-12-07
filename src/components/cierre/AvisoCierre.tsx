// F4 (specs/FECHAS_CRITICAS_COHORTE.md): aviso de retraso técnico o fuera de proceso en el panel del egresado, del
// asesor y del coordinador. No muestra nada mientras el trabajo está en plazo o ya terminó.
import Aviso from "@/components/ui/Aviso";
import { cierreDePropuesta } from "@/lib/reglasCohorteServidor";
import { fechaTexto } from "@/lib/fechasCohorte";
import { diasHasta } from "@/lib/seguimientoCoordinacion";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";

export default async function AvisoCierre({ propuestaId, paraEgresado = false }: { propuestaId: number; paraEgresado?: boolean }) {
  const c = await cierreDePropuesta(propuestaId);
  if (!c || c.situacion === "en_plazo" || c.situacion === "terminado") return null;
  const hoy = hoyISOElSalvador();
  const quien = paraEgresado ? "tu trabajo" : "el trabajo";

  if (c.situacion === "fuera_proceso") {
    const dias = diasHasta(c.finAdministrativo!, hoy);
    if (c.autorizada) {
      return (
        <Aviso tono="atencion" titulo="Después del cierre administrativo" etiqueta="Con autorización">
          El cierre administrativo fue el {fechaTexto(c.finAdministrativo!)}. El superadministrador autorizó que {quien} siga, con el aval de la universidad.
        </Aviso>
      );
    }
    return (
      <Aviso tono="urgente" titulo="Fuera de proceso" etiqueta={`${dias} ${dias === 1 ? "día" : "días"} desde el cierre`}>
        Pasó el cierre administrativo ({fechaTexto(c.finAdministrativo!)}) sin informe final aprobado: {quien} es de solo lectura. Para seguir hace falta el
        aval de la universidad y la autorización del superadministrador.
      </Aviso>
    );
  }

  const dias = diasHasta(c.finTecnico!, hoy);
  const etiqueta = `${dias} ${dias === 1 ? "día" : "días"} de retraso`;
  const cierre = c.finAdministrativo ? ` El cierre administrativo es el ${fechaTexto(c.finAdministrativo)}.` : "";
  if (c.autorizada) {
    return (
      <Aviso tono="atencion" titulo="Retraso técnico autorizado" etiqueta={etiqueta}>
        Pasó el fin del período técnico ({fechaTexto(c.finTecnico!)}). El superadministrador autorizó que {quien} siga.{cierre}
      </Aviso>
    );
  }
  if (c.permiso === "informe_final") {
    return (
      <Aviso tono="urgente" titulo="Retraso técnico: falta aprobar el informe final" etiqueta={etiqueta}>
        Pasó el fin del período técnico ({fechaTexto(c.finTecnico!)}). El informe final se envió a tiempo: solo se puede seguir con él (revisarlo y corregirlo);
        lo demás queda en consulta.{cierre}
      </Aviso>
    );
  }
  return (
    <Aviso tono="urgente" titulo="Retraso técnico" etiqueta={etiqueta}>
      Pasó el fin del período técnico ({fechaTexto(c.finTecnico!)}) sin informe final aprobado. No se pueden enviar registros, informes ni revisiones; todo se
      puede consultar. Para seguir hace falta la autorización del superadministrador.{cierre}
    </Aviso>
  );
}
