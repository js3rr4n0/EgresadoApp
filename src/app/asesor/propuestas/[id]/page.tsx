import { getDetallePropuestaAsesor } from "@/app/actions/asesor";
import { getOrCreateInformePrimerContacto } from "@/app/actions/informes";
import Link from "next/link";
import PropuestaProgresoClient from "./PropuestaProgresoClient";
import FortalezaResumen from "@/components/fortaleza/FortalezaResumen";
import { ultimoCambio } from "@/lib/cambioAsesorServidor";
import { ESTADOS_CAMBIO_PERMITIDO } from "@/lib/cambioAsesor";
import { getSession } from "@/lib/session";
import ConstanciaSinSupervisor from "@/components/revisarPropuesta/ConstanciaSinSupervisor";
import { estadoPlanDePropuesta } from "@/app/actions/planTrabajo";
import { getRevisionPropuestaFicha } from "@/app/actions/revisionPropuestaFicha";
import RevisionPropuestaPasos from "@/components/revision/RevisionPropuestaPasos";
import { getRevisionCronograma } from "@/app/actions/revisionCronograma";
import { procesosDePropuestas } from "@/lib/procesosAsesorServidor";
import { etapaDe } from "@/lib/procesosAsesor";
import { conFichaDe, estadoProgreso, leerVistaProgreso, pendientesProgreso, vistaInicial } from "@/lib/progresoAsesor";
import { clasesBoton } from "@/components/ui/Boton";
import EncabezadoProgreso from "./EncabezadoProgreso";
import { getPlanTrabajo } from "@/app/actions/planTrabajo";
import ProtocoloYPlan from "@/components/proyecto/ProtocoloYPlan";
import { PestanasProgreso, SubpestanasDatos } from "./PestanasProgreso";
import { iniciarSiCorresponde } from "@/lib/inicioEjecucionServidor";
import InicioEjecucion from "@/components/inicioEjecucion/InicioEjecucion";
import AvisoCierre from "@/components/cierre/AvisoCierre";
import { fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import { esEtapaEjecucion } from "@/lib/fichas/tipos";
import { FORMA_COMUN, formaDeEjecucion } from "@/lib/fechasCohorte";
import { inicioPeriodo, periodoCarta } from "@/lib/acuerdosPrimerContacto";
import { detalleInicio } from "@/lib/inicioEjecucionServidor";
import type { SugerenciasFechas } from "@/app/asesor/informes/primer-contacto/[id]/GuionPorTemas";

function NoDisponible({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="mx-auto my-20 max-w-md space-y-4 rounded-xl border border-border bg-white p-8 text-center shadow-sm">
      <h2 className="text-lg font-bold text-card-dark">{titulo}</h2>
      <p className="text-sm text-muted">{texto}</p>
      <Link href="/asesor" className={clasesBoton("principal")}>
        Volver a mis procesos
      </Link>
    </div>
  );
}

/**
 * «Ver progreso» del asesor. VP1 (specs/VER_PROGRESO_ASESOR.md): encabezado con el estado y las acciones, y pestañas
 * enlazables al mismo nivel (datos de la propuesta, plan de trabajo, informe de primer contacto y documentación final).
 */
export default async function AsesorPropuestaProgresoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pestana?: string; sub?: string; tab?: string; paso?: string }>;
}) {
  const p = await params;
  const consulta = await searchParams;
  const pId = parseInt(p.id, 10);
  if (isNaN(pId)) return <NoDisponible titulo="Propuesta no válida" texto="La propuesta no existe o el enlace es incorrecto." />;
  // F3b: la ejecución inicia sola si ya le corresponde.
  await iniciarSiCorresponde([pId]).catch((e) => console.error("Inicio automático:", e));

  const res = await getDetallePropuestaAsesor(pId);
  if (!res || !res.success || !res.data) {
    return <NoDisponible titulo={`No se pudo abrir la propuesta #${pId}`} texto={res?.error || "Es posible que la propuesta no exista o no tenga asesor asignado."} />;
  }
  const datos = res.data as { propuesta: { id: number; numero: number; tipo: string; estado: string; titulo: string | null; asesorId: number | null }; estudiante: { nombreCompleto: string; carnet: string; carrera: string }; empresa: { nombre: string } | null };
  const prop = datos.propuesta;
  const conFicha = conFichaDe(prop.tipo);

  // Primer contacto (VP4: en las tres modalidades). Sin informe, el motivo (sin supervisor, validado o no).
  let informeData = null;
  let evidenciasInforme: unknown[] = [];
  let primerContactoMotivo: string | null = null;
  let supervisorInforme: unknown = null;
  let sugerencias: SugerenciasFechas | null = null;
  // VP6: getOrCreate crea el informe (con fecha límite a 7 días) la primera vez que se abre. Antes de aprobar la
  // propuesta no se llama, para no crear un informe ni un plazo mientras está en revisión o en ajustes.
  const antesDeAprobar = ["revision", "ajustes"].includes(etapaDe(prop.estado));
  if (antesDeAprobar) primerContactoMotivo = "El informe de primer contacto se hace después de que apruebes la propuesta.";
  else try {
    const informeRes = await getOrCreateInformePrimerContacto(pId);
    if (informeRes.success) {
      informeData = informeRes.informe;
      evidenciasInforme = informeRes.evidencias ?? [];
      supervisorInforme = informeRes.supervisor ?? null;
      // PC2: la visita se sugiere al inicio del tercer período y la carta al del quinto (respuestas 4 y 5), contados
      // desde el inicio de la ejecución con los períodos de la ficha; en pasantía, la forma común. En proyecto e
      // investigación, mientras no inicia, se cuenta desde lo más pronto que puede iniciar (el contador «Inicio de la
      // ejecución»); en pasantía, desde el inicio que da la carta de aceptación.
      const ficha = conFicha ? await fichaDePropuesta(pId).catch(() => null) : null;
      const ejec = ficha?.definicion.etapas.find(esEtapaEjecucion);
      const forma = ejec ? formaDeEjecucion(ejec) : FORMA_COMUN;
      const fi = (res.data as { carta?: { fechaInicio?: string | Date | null } | null }).carta?.fechaInicio;
      const previsto = conFicha ? (await detalleInicio(pId).catch(() => null))?.previsto.fechaMinima ?? null : null;
      const inicio = previsto ?? (fi ? new Date(fi).toISOString().slice(0, 10) : null);
      const pc = periodoCarta(forma.periodos);
      sugerencias = {
        inicio,
        inicioPrevisto: !!previsto,
        periodos: forma.periodos,
        periodoCarta: pc,
        fechaCarta: inicio ? inicioPeriodo(inicio, pc, forma.diasPorPeriodo) : null,
        fechaVisita: inicio ? inicioPeriodo(inicio, Math.min(3, forma.periodos), forma.diasPorPeriodo) : null,
      };
    } else primerContactoMotivo = `${informeRes.error ?? "No se pudo cargar el informe."} El informe se hace con el supervisor de la empresa; sin supervisor no aplica.`;
  } catch (err) {
    console.error("Error al obtener informe de primer contacto:", err);
    primerContactoMotivo = "No se pudo cargar el informe de primer contacto.";
  }

  const sesion = await getSession();
  // D8: cambio de asesor, solo si la propuesta es suya y está en un estado que lo permite
  const cambioPosible = !!sesion && prop.asesorId === sesion.userId && ESTADOS_CAMBIO_PERMITIDO.includes(prop.estado);

  const [estadoPlan, proceso, ultimo, revFicha, revCronograma] = await Promise.all([
    estadoPlanDePropuesta(pId),
    procesosDePropuestas([pId]).then((l) => l[0] ?? null),
    cambioPosible ? ultimoCambio(pId) : Promise.resolve(null),
    // R7: revisión por paso de la propuesta con fichas (proyecto e investigación; solo el asesor asignado).
    conFicha ? getRevisionPropuestaFicha(pId) : Promise.resolve(null),
    // Pasantía: correcciones por actividad del cronograma (solo el asesor asignado).
    !conFicha ? getRevisionCronograma(pId) : Promise.resolve(null),
  ]);

  const pendientes = pendientesProgreso({
    tipo: prop.tipo,
    estado: prop.estado,
    estadoPlan,
    informeEnviado: (informeData as { estado?: string } | null)?.estado === "enviado",
    primerContactoAplica: !!informeData,
  });
  const vista = leerVistaProgreso(prop.tipo, consulta.pestana, consulta.sub, vistaInicial(prop.tipo, pendientes));
  const planAprobado = estadoPlan === "aprobado";

  const fortaleza = <FortalezaResumen propuestaId={pId} paraAsesor />;

  return (
    <div className="space-y-6">
      <EncabezadoProgreso
        propuestaId={pId}
        numero={prop.numero}
        tipo={prop.tipo}
        titulo={proceso?.titulo ?? (prop.titulo || `Propuesta #${prop.numero}`)}
        egresados={proceso?.egresados ?? [datos.estudiante.nombreCompleto]}
        carnet={proceso?.carnet ?? datos.estudiante.carnet}
        carrera={proceso?.carrera ?? datos.estudiante.carrera}
        empresa={proceso?.empresa ?? datos.empresa?.nombre ?? null}
        cohorte={proceso?.cohorte || null}
        estado={estadoProgreso({ tipo: prop.tipo, estado: prop.estado, estadoPlan }, pendientes)}
        ejecucionHref={(conFicha ? planAprobado : prop.estado === "en_ejecucion") ? `/asesor/ejecucion/${pId}` : null}
        ganttHref={conFicha ? null : `/asesor/propuestas/${pId}/imprimir?ganttOnly=true`}
        enEjecucion={prop.estado === "en_ejecucion"}
        cambio={cambioPosible && sesion ? { asesorActual: sesion.nombreCompleto, ultimo } : null}
      />

      {/* F4: retraso técnico o fuera de proceso */}
      <AvisoCierre propuestaId={pId} />
      {/* F3b: cuándo inicia sola la ejecución y qué falta */}
      <InicioEjecucion propuestaId={pId} />

      <section aria-label="Detalle del proceso" className="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <PestanasProgreso propuestaId={pId} tipo={prop.tipo} vista={vista} pendientes={pendientes} />
        {conFicha && vista.pestana === "datos" && <SubpestanasDatos propuestaId={pId} vista={vista} revisionPendiente={pendientes.revision} />}
        <div className="bg-gray-50/60 p-4 md:p-5">
          {conFicha && vista.pestana === "plan" ? (
            <PlanDeTrabajo propuestaId={pId} tipo={prop.tipo} estado={prop.estado} estadoPlan={estadoPlan} tab={consulta.tab} paso={consulta.paso} />
          ) : (
            <PropuestaProgresoClient
              vista={vista}
              revisionPendiente={pendientes.revision}
              asesorNombre={sesion?.nombreCompleto ?? null}
              sugerencias={sugerencias}
              data={res.data as never}
              informeData={informeData}
              evidenciasInforme={evidenciasInforme}
              primerContactoMotivo={primerContactoMotivo}
              supervisorInforme={supervisorInforme}
              fortaleza={fortaleza}
              constancia={<ConstanciaSinSupervisor propuestaId={pId} />}
              integrantes={proceso?.egresados}
              revisionCronograma={revCronograma?.success ? revCronograma.revision : null}
              revisionFicha={revFicha?.success ? <RevisionPropuestaPasos key="revision-por-paso" propuestaId={pId} revision={revFicha.revision} /> : null}
            />
          )}
        </div>
      </section>
    </div>
  );
}

function MensajePlan({ tipo, texto }: { tipo: string; texto: string }) {
  return (
    <div className="rounded-xl border border-border bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-card-dark">{tipo === "investigacion" ? "Protocolo y plan de trabajo" : "Plan de trabajo"}</h2>
      <p className="mt-1 text-sm text-gray-700">{texto}</p>
    </div>
  );
}

/**
 * Pestaña «Plan de trabajo» de proyecto e investigación (VP3): el protocolo y el plan del equipo dentro de la pestaña,
 * con sus subpestañas (?pestana=plan&tab=protocolo|plan&paso=n). Antes de aprobar la propuesta solo dice qué sigue.
 */
async function PlanDeTrabajo({ propuestaId, tipo, estado, estadoPlan, tab, paso }: { propuestaId: number; tipo: string; estado: string; estadoPlan: string | null; tab?: string; paso?: string }) {
  const queEs = tipo === "investigacion" ? "el protocolo y el plan de trabajo" : "el plan de trabajo";
  // El plan se elabora después de aprobada la propuesta (H17).
  const aprobada = ["aprobada", "primer_contacto_completado", "en_ejecucion", "completada", "finalizada"].includes(estado);
  if (!aprobada) return <MensajePlan tipo={tipo} texto={`El equipo elabora ${queEs} después de que apruebes la propuesta.`} />;
  if (!estadoPlan || estadoPlan === "sin_plan") return <MensajePlan tipo={tipo} texto={`El equipo todavía no ha empezado ${queEs}.`} />;
  const res = await getPlanTrabajo(propuestaId);
  if (!res.success) return <MensajePlan tipo={tipo} texto={res.error} />;
  return <ProtocoloYPlan datos={res.datos} tab={tab} paso={paso} consulta="?pestana=plan" />;
}
