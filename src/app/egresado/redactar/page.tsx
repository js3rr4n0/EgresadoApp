import Link from "next/link";
import { estadoFila } from "@/lib/filaPropuestaEgresado";
import { getActivePropuesta } from "@/app/actions/propuestas";
import { getCartaAceptacion } from "@/app/actions/carta";
import { getActividades } from "@/app/actions/actividades";
import { getEquipoProyecto, getDetallesProyecto } from "@/app/actions/proyecto";
import ReenviarPropuestaAjustadaButton from "@/components/ReenviarPropuestaAjustadaButton";

import PortadaElemento from "@/components/redaccion/PortadaElemento";
import CartaElemento from "@/components/redaccion/CartaElemento";
import Aviso from "@/components/ui/Aviso";
import Etiqueta from "@/components/ui/Etiqueta";
import TarjetaPaso from "@/components/redaccion/TarjetaPaso";
import { cohorteDeCarta, reglasCartaDePropuesta } from "@/lib/reglasCartaServidor";
import type { FechasCohorteCarta, ReglasCarta } from "@/lib/reglasCarta";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import ActividadesForm from "@/components/ActividadesForm";
import JustificacionForm from "@/components/JustificacionForm";
import DocumentosEstudianteForm from "@/components/DocumentosEstudianteForm";
import DatosEmpresarialesForm from "@/components/DatosEmpresarialesForm";
import DatosSupervisorForm from "@/components/DatosSupervisorForm";

import EquipoTrabajoForm from "@/components/proyecto/EquipoTrabajoForm";
import PartesElementoForm from "@/components/proyecto/PartesElementoForm";
import FortalezaResumen from "@/components/fortaleza/FortalezaResumen";
import { UMBRAL_FORTALEZA, fortalezaElemento, leerPartes, type ElementoConPartes } from "@/lib/fortaleza";
import ActoresIntervinientesForm from "@/components/proyecto/ActoresIntervinientesForm";
import RevisionEnvio from "@/components/proyecto/RevisionEnvio";
import { ultimoRechazo } from "@/lib/expedientePropuesta";
import { fechaCortaSV, fechaLargaSV } from "@/lib/fechasTexto";
import { documentosPorIntegrante, estadoRevision, type DocumentosIntegrante, type EstadoRevision } from "@/lib/revisionPropuestaServidor";
import { verificarCapacidadEnvio } from "@/app/actions/proyecto";
import { datosPersonasCarta, empresaNuevaPendiente, estadoPersonasCartaDe, type DatosPersonasCarta } from "@/lib/personasCartaServidor";
import type { EstadoPersonasCarta } from "@/lib/personasCarta";
import ObjetivosProyectoForm from "@/components/proyecto/ObjetivosProyectoForm";
import TextoEspacioForm from "@/components/proyecto/TextoEspacioForm";
import { espaciosPropuesta, fichaDePropuesta } from "@/lib/fichas/fichaDePropuesta";
import type { Espacio } from "@/lib/fichas/tipos";
import { reglaObjetivosDe, rangoObjetivos, textoRangoObjetivos } from "@/lib/fichas/objetivos";
import { fortalezaObjetivos } from "@/lib/smart";
import { getSession } from "@/lib/session";
import PropioEspacioForm from "@/components/proyecto/PropioEspacioForm";
import CamposExtraForm from "@/components/proyecto/CamposExtraForm";
import { claveCamposExtra, defCamposExtra } from "@/lib/fichas/elementosPropios";
import { leerRespuestaPropia, problemasRespuestaPropia, problemasValores, valoresDe } from "@/lib/fichas/respuestasPropias";
import { getRespuestasEspacios } from "@/app/actions/respuestasEspacios";
import { esRecurso, recursoCompleto } from "@/lib/fichas/elementosRecurso";
import RecursoEspacioForm from "@/components/proyecto/RecursoEspacioForm";
import { reglasDeDefinicion } from "@/lib/reglasPasantia";
import { leerRevisionPropuesta } from "@/lib/revision/revisionPropuesta";
import { comentariosPorActividad, leerRevisionCronograma } from "@/lib/revision/revisionCronograma";

/** Formulario de la fase 1 que atiende cada espacio de la ficha de proyecto (entrega P2). */
type TipoPasoProyecto = "equipo" | "revision" | "portada" | "empresa" | "supervisor" | "actores" | "carta" | "cronograma" | "justificacion_pasantia" | "problema" | "justificacion" | "alcance" | "objetivos" | "documentos" | "texto" | "recurso" | "propio" | "no_disponible";
function tipoPasoProyecto(e: Espacio): TipoPasoProyecto {
  switch (e.elemento) {
    case "portada":
    case "empresa":
    case "supervisor":
    case "actores":
    case "carta":
    case "objetivos":
    case "documentos":
    case "cronograma":
      return e.elemento;
    case "texto":
      if (e.origenFase1 === "propuestas.justificacion_proceso") return "justificacion_pasantia";
      if (e.origenFase1 === "detalles_proyecto.descripcion_problema") return "problema";
      if (e.origenFase1 === "detalles_proyecto.justificacion") return "justificacion";
      if (e.origenFase1 === "detalles_proyecto.alcance") return "alcance";
      return "texto";
    case "imagen":
    case "archivo":
    case "enlace":
    case "lista":
      return "recurso";
    // Catálogo editable (C3): elemento propio con su copia en la ficha.
    case "propio":
      return e.propio ? "propio" : "no_disponible";
    default:
      return "no_disponible";
  }
}

import { db } from "@/lib/db";
import { empresas, usuarios } from "@/lib/schema";
import { eq, asc, desc } from "drizzle-orm";

export default async function EgresadoPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; id?: string }>;
}) {
  const params = await searchParams;
  const targetPropId = params.id ? parseInt(params.id, 10) : undefined;
  const data = await getActivePropuesta(targetPropId);

  if (!data) {
    return <div className="p-8 text-center text-muted">Error cargando sesión.</div>;
  }

  if ("error" in data) {
    return (
      <div className="p-12 text-center border border-amber-200 bg-amber-50 rounded-xl mt-8">
        <svg className="w-12 h-12 text-amber-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        <h2 className="text-xl font-bold text-amber-800 mb-2">No hay periodo activo</h2>
        <p className="text-amber-700">{data.error} Contacte a administración.</p>
      </div>
    );
  }

  const {
    propuesta,
    userDetails,
    mesEnvio,
    isLeader,
    memberInfo,
    isAnySubmitted,
    isCurrentSubmitted,
    submittedPropNumber,
  } = data;

  const hasAdvisorObservations = !!propuesta?.observaciones;
  const isProyecto = propuesta?.tipo === "proyecto";
  const isInvestigacion = propuesta?.tipo === "investigacion";
  const isMultiUserFlow = isProyecto || isInvestigacion;
  // Pasantía (entrega W1): sus pasos salen de su ficha; sin versión de ficha (las propuestas anteriores), de la ficha base,
  // que reproduce la fase 1 (specs/EMPRESA_SUPERVISOR_FIRMANTE.md, E2: ya no hay asistente aparte de pasos fijos).
  const isPasantiaFicha = propuesta?.tipo === "pasantia";
  const usaFicha = isMultiUserFlow || isPasantiaFicha;

  // Proyecto e investigación: los pasos salen de la ficha ligada a la propuesta (o de la ficha base, que es la fase 1 tal cual).
  const fichaProyecto = usaFicha ? await fichaDePropuesta(propuesta.id) : null;
  // R1 (specs/REDACTAR_PROPUESTA_AJUSTES.md): en proyecto e investigación, antes de la portada va el paso «Equipo de
  // trabajo» (individual o en grupo). No es un elemento de la ficha: se agrega aquí y corre la numeración de los demás.
  const pasoEquipo = { id: "__equipo", elemento: "equipo", titulo: "Equipo de trabajo", descripcion: "Individual o en grupo", obligatorio: true, parametros: {} } as unknown as Espacio;
  // R6: al final, «Revisión y envío» (documento completo, documentos por integrante y confirmación del líder).
  const pasoRevision = { id: "__revision", elemento: "revision", titulo: "Revisión y envío", descripcion: "Revisar el documento y enviar", obligatorio: true, parametros: {} } as unknown as Espacio;
  const pasosProyecto = fichaProyecto
    ? [
        ...(isMultiUserFlow ? [{ espacio: pasoEquipo, tipo: "equipo" as TipoPasoProyecto }] : []),
        ...espaciosPropuesta(fichaProyecto.definicion).map((espacio) => ({ espacio, tipo: tipoPasoProyecto(espacio) })),
        ...(isMultiUserFlow ? [{ espacio: pasoRevision, tipo: "revision" as TipoPasoProyecto }] : []),
      ].map((p, i) => ({ ...p, num: i + 1 }))
    : [];
  // Entrega W2: duración, períodos y semanas de la ejecución de la ficha de pasantía.
  const reglasPasantia = reglasDeDefinicion(isPasantiaFicha ? fichaProyecto?.definicion : null);
  const numPasoProyecto = (tipo: TipoPasoProyecto, porDefecto: number) => pasosProyecto.find((p) => p.tipo === tipo)?.num ?? porDefecto;

  const defaultStepForAdjustments = isMultiUserFlow ? numPasoProyecto("objetivos", isInvestigacion ? 6 : 7) : isPasantiaFicha ? numPasoProyecto("cronograma", 1) : 5;
  // R7 (specs/fichas/REVISION_ASESOR.md): en proyecto e investigación el asesor comenta cada paso; con ajustes, el equipo
  // puede abrir los pasos comentados además del de objetivos, y cada uno muestra su comentario.
  const revisionAsesor = isMultiUserFlow && hasAdvisorObservations ? leerRevisionPropuesta(propuesta.comentariosRevision) : null;
  // Pasantía (notas del 3-dic-2026, llevadas a pasantía): correcciones del asesor por actividad del cronograma.
  const revisionCronograma = isPasantiaFicha && hasAdvisorObservations ? leerRevisionCronograma(propuesta.comentariosRevision) : null;
  const porActividadCronograma = comentariosPorActividad(revisionCronograma);
  const comentarioDePaso = (num: number) => {
    const id = pasosProyecto.find((p) => p.num === num)?.espacio.id;
    return id && id !== "general" ? revisionAsesor?.secciones[id] ?? null : null;
  };
  const pasosConComentario = pasosProyecto.filter((p) => comentarioDePaso(p.num)).map((p) => p.num);
  const pasoPermitido = (num: number) => num === defaultStepForAdjustments || pasosConComentario.includes(num);
  const pasoPedido = parseInt(params.step || "", 10);
  const currentStep = hasAdvisorObservations
    ? (pasoPermitido(pasoPedido) ? pasoPedido : pasosConComentario[0] ?? defaultStepForAdjustments)
    : parseInt(params.step || "1", 10);

  let cartaData: any = null;
  // R6: documentos por integrante, lo que falta para enviar y la confirmación de la revisión
  let documentosEquipo: DocumentosIntegrante[] = [];
  let pendientesEnvio: string[] = [];
  let revisionDoc: EstadoRevision = { confirmada: false, cambioDespues: false, confirmadaEn: null };
  let personasCarta: DatosPersonasCarta | null = null;
  // Empresa nueva en revisión (EMPRESA_SUPERVISOR_FIRMANTE, pregunta 2): no detiene la redacción
  let empresaNueva: { solicitudId: number; nombre: string } | null = null;
  let estadoPersonas: EstadoPersonasCarta | null = null;
  let empresasList: any[] = [];
  let sucursalesList: any[] = [];
  let supervisoresList: any[] = [];
  let empresaInfo: any = null;
  let reglasCarta: ReglasCarta | null = null;
  let cohorteCarta: FechasCohorteCarta | null = null;
  let actividadesList: any[] = [];
  let documentosSubidos: any[] = [];
  let teamMembers: any[] = [];
  let detallesProj: any = null;
  let respuestasProyecto: Record<string, string> = {};
  // R4: individual de 4 a 5 y en grupo 4 por integrante (líder más los que aceptaron), o lo que diga la ficha.
  const reglaObjetivos = reglaObjetivosDe(fichaProyecto?.version ? fichaProyecto.definicion : null);
  let integrantesTrabajo = 1;

  if (usaFicha) {
    teamMembers = await getEquipoProyecto(propuesta.id);
    integrantesTrabajo = 1 + teamMembers.filter((m: { estado?: string }) => m.estado === "aceptado").length;
    detallesProj = await getDetallesProyecto(propuesta.id);
    respuestasProyecto = await getRespuestasEspacios(propuesta.id);
    cartaData = await getCartaAceptacion(propuesta.id);
    // R5: firmantes y supervisor de la carta, en las tres modalidades (EMPRESA_SUPERVISOR_FIRMANTE, E2). Si la base
    // todavía no tiene las columnas, el paso se comporta como antes.
    try {
      if (!propuesta.empresaId) empresaNueva = await empresaNuevaPendiente(propuesta.id);
      estadoPersonas = await estadoPersonasCartaDe(propuesta.id);
      if (currentStep === numPasoProyecto("carta", -1)) personasCarta = await datosPersonasCarta(propuesta.id);
    } catch {
      estadoPersonas = null;
    }

    // Datos empresariales y supervisor (recorrido del 23-nov-2026): los mismos formularios y datos que en pasantía.
    const pasoEmpresa = pasosProyecto.find((p) => p.tipo === "empresa")?.num;
    const pasoSupervisor = pasosProyecto.find((p) => p.tipo === "supervisor")?.num;
    if (currentStep === pasoEmpresa) {
      const { sucursales, organigramasEmpresa } = await import("@/lib/schema");
      empresasList = await db.select().from(empresas).orderBy(asc(empresas.nombre));
      sucursalesList = await db.select().from(sucursales).orderBy(asc(sucursales.nombre));
      const orgs = await db.select().from(organigramasEmpresa).orderBy(desc(organigramasEmpresa.subidoEn));
      empresasList = empresasList.map((emp) => {
        const latestOrg = orgs.find((o) => o.empresaId === emp.id);
        return latestOrg ? { ...emp, organigramaUrl: latestOrg.url } : emp;
      });
    }
    if (currentStep === pasoSupervisor && propuesta.empresaId) {
      const { supervisores, sucursales } = await import("@/lib/schema");
      supervisoresList = await db.select().from(supervisores).where(eq(supervisores.empresaId, propuesta.empresaId)).orderBy(asc(supervisores.nombres));
      sucursalesList = await db.select().from(sucursales).where(eq(sucursales.empresaId, propuesta.empresaId)).orderBy(asc(sucursales.nombre));
    }

    // Pasantía: el cronograma, como en la fase 1.
    if (isPasantiaFicha) actividadesList = await getActividades(propuesta.id);
    // FE3: el cronograma avisa si su inicio (el de la carta) es anterior al inicio de la ejecución de la cohorte
    if (isPasantiaFicha && currentStep === numPasoProyecto("cronograma", -1)) cohorteCarta = await cohorteDeCarta(propuesta.id);
    // EL2: la carta (una sola para las tres modalidades) con la empresa, las reglas de la ficha y las fechas de la cohorte
    if (currentStep === numPasoProyecto("carta", -1)) {
      if (propuesta.empresaId) {
        const [emp] = await db.select().from(empresas).where(eq(empresas.id, propuesta.empresaId));
        if (emp) empresaInfo = { nombre: emp.nombre };
      } else if (empresaNueva) {
        empresaInfo = { nombre: `${empresaNueva.nombre} (en revisión)` };
      }
      reglasCarta = await reglasCartaDePropuesta(propuesta.id);
      cohorteCarta = await cohorteDeCarta(propuesta.id);
    }

    const docStepNumber = numPasoProyecto("documentos", isInvestigacion ? 7 : 8);
    if (currentStep === docStepNumber) {
      const { documentosEgresado } = await import("@/lib/schema");
      documentosSubidos = await db.select().from(documentosEgresado).where(eq(documentosEgresado.egresadoId, propuesta.egresadoId));
      if (isMultiUserFlow) documentosEquipo = await documentosPorIntegrante(propuesta.id);
    }
    if (isMultiUserFlow && currentStep === numPasoProyecto("revision", -1)) {
      documentosEquipo = await documentosPorIntegrante(propuesta.id);
      pendientesEnvio = (await verificarCapacidadEnvio(propuesta.id, { incluirRevision: false, ratificaAlEnviar: true })).errores;
      try {
        revisionDoc = await estadoRevision(propuesta.id);
      } catch {
        pendientesEnvio = [...pendientesEnvio, "Falta preparar la base de datos para la revisión (script crear_revision_propuesta.ts)."];
      }
    }
  }

  // Elementos propios (C3): quién ve el paso y quiénes responden (el líder y los integrantes que aceptaron).
  const miId = (await getSession())?.userId ?? 0;
  const integrantesPropios = [
    { id: propuesta.egresadoId, nombre: isLeader ? userDetails?.nombreCompleto ?? "Líder" : (await db.select({ n: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, propuesta.egresadoId)))[0]?.n ?? "Líder" },
    ...teamMembers.filter((m: { estado?: string }) => m.estado === "aceptado").map((m: { egresadoId: number; nombreCompleto: string }) => ({ id: m.egresadoId, nombre: m.nombreCompleto })),
  ];
  const rangoObjetivosPropuesta = rangoObjetivos(reglaObjetivos, integrantesTrabajo);
  const textoRangoObjetivosPropuesta = textoRangoObjetivos(reglaObjetivos, integrantesTrabajo);

  // R3: partes de problema, justificación y alcance (las propuestas anteriores tienen un solo texto: va a la primera parte)
  const partesDe = (el: ElementoConPartes) =>
    el === "problema"
      ? leerPartes(el, detallesProj?.problemaPartes, detallesProj?.descripcionProblema)
      : el === "justificacion"
        ? leerPartes(el, detallesProj?.justificacionPartes, detallesProj?.justificacion)
        : leerPartes(el, detallesProj?.alcancePartes, detallesProj?.alcance);

  // Calculate max allowed step
  let maxAllowedStep = 1;

  if (usaFicha) {
    // Cada paso se desbloquea al completar el anterior, en el orden de la ficha. Mismas condiciones que la fase 1.
    const completo = (p: (typeof pasosProyecto)[number]): boolean => {
      switch (p.tipo) {
        case "portada":
          return true;
        // Como en pasantía: empresa elegida y sin una solicitud de empresa pendiente o rechazada.
        case "empresa":
          if (empresaNueva && propuesta.estado === "redactando") return true;
          return propuesta.empresaId !== null && !["pend_empresa_nueva", "pend_revision_datos", "empresa_rechazada"].includes(propuesta.estado);
        case "supervisor":
          return propuesta.supervisorId !== null && !["pend_empresa_nueva", "pend_revision_datos"].includes(propuesta.estado);
        case "actores": {
          // Solo los actores que pide la ficha (investigación no pide el ejecutor).
          const pedidos = Array.isArray(p.espacio.parametros.actores) ? p.espacio.parametros.actores : ["patrocinador", "beneficiario", "ejecutor", "financista"];
          const campo: Record<string, string | null | undefined> = {
            patrocinador: detallesProj?.actorPatrocinador, beneficiario: detallesProj?.actorBeneficiario,
            ejecutor: detallesProj?.actorEjecutor, financista: detallesProj?.actorFinancista,
          };
          return pedidos.every((a) => !!campo[a]);
        }
        // Pasantía (fase 1): el cronograma con actividades, la justificación escrita y la carta registrada.
        case "cronograma":
          return actividadesList.length > 0;
        case "justificacion_pasantia":
          return !!propuesta.justificacionProceso;
        case "carta":
          // Pasantía: además, firmantes y supervisor elegidos o enviados a la administración (E2)
          if (isPasantiaFicha) return cartaData !== null && (estadoPersonas ? estadoPersonas.completo : true);
          // R5: firmantes y supervisor elegidos o enviados a la administración (con la solicitud pendiente se puede avanzar)
          return !!(cartaData?.archivoUrl && cartaData?.fechaEmision && cartaData?.fechaInicio && cartaData?.fechaFin &&
            (estadoPersonas ? estadoPersonas.completo : cartaData?.supNombres));
        // R3: se avanza con al menos 75 % de fortaleza en el apartado
        case "problema":
        case "justificacion":
        case "alcance":
          return fortalezaElemento(p.tipo, partesDe(p.tipo), Number(p.espacio.parametros.minPalabras) || 0).porcentaje >= UMBRAL_FORTALEZA;
        case "objetivos":
          return !!(detallesProj?.objetivoGeneral && Array.isArray(detallesProj?.objetivosEspecificos) &&
            detallesProj.objetivosEspecificos.length >= rangoObjetivosPropuesta.min && detallesProj.objetivosEspecificos.length <= rangoObjetivosPropuesta.max &&
            fortalezaObjetivos(detallesProj.objetivosEspecificos, rangoObjetivosPropuesta.min) >= UMBRAL_FORTALEZA);
        case "texto":
          return !p.espacio.obligatorio || !!respuestasProyecto[p.espacio.id]?.trim();
        case "recurso":
          return esRecurso(p.espacio.elemento) && recursoCompleto({ ...p.espacio, elemento: p.espacio.elemento }, respuestasProyecto[p.espacio.id]);
        case "propio": {
          // Para avanzar basta la parte de quien redacta; al enviar se revisan las de todos los integrantes.
          const def = p.espacio.propio!.definicion;
          if (def.alcance !== "integrante") return problemasRespuestaPropia(def, respuestasProyecto[p.espacio.id], [], p.espacio.obligatorio).length === 0;
          return !p.espacio.obligatorio || problemasValores(def, valoresDe(leerRespuestaPropia(respuestasProyecto[p.espacio.id]), def, miId)).length === 0;
        }
        default:
          return true;
      }
    };
    maxAllowedStep = 1;
    // Campos adicionales del paso (C4): también cuentan para avanzar.
    const extrasCompletos = (p: (typeof pasosProyecto)[number]) =>
      !p.espacio.camposExtra?.length || problemasValores(defCamposExtra(p.espacio), valoresDe(leerRespuestaPropia(respuestasProyecto[claveCamposExtra(p.espacio.id)]), defCamposExtra(p.espacio))).length === 0;
    for (const p of pasosProyecto) {
      if (p.num === pasosProyecto.length || !completo(p) || !extrasCompletos(p)) break;
      maxAllowedStep = p.num + 1;
    }
  }

  const estadosLabel: Record<string, string> = {
    redactando: "Redactando Propuesta",
    enviada: "Enviada a Revisión",
    rechazada: "Propuesta Rechazada",
    aprobada: "Propuesta Aprobada",
    pend_revision_datos: "En Revisión Administrativa",
    pend_empresa_nueva: "Revisando Nueva Empresa",
    empresa_rechazada: "Empresa Rechazada",
    datos_rechazados: "Datos Rechazados",
  };

  const steps = pasosProyecto.map((p) => ({ num: p.num, title: p.espacio.titulo, desc: p.espacio.descripcion }));

  const isLockedOther = isAnySubmitted && !isCurrentSubmitted;
  const isFormLocked = propuesta.bloqueada || propuesta.estado !== "redactando" || isLockedOther;

  // A3: reabierta después de un rechazo por requisitos y todavía sin reenviar: se muestra el motivo
  const rechazoVigente = propuesta.estado === "redactando" && !propuesta.enviadaEn ? await ultimoRechazo(propuesta.id).catch(() => null) : null;

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/egresado"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:border-brand-red hover:text-brand-red text-slate-700 font-bold text-xs rounded-xl shadow-xs transition-all group"
        >
          <svg className="w-4 h-4 text-slate-500 group-hover:text-brand-red transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Volver al Panel Principal
        </Link>
      </div>

      {isLockedOther && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <h3 className="font-bold text-amber-900 text-sm">Propuesta #{propuesta.id} (Bloqueada)</h3>
            <p className="text-xs text-amber-800 mt-1">
              Has enviado la <strong>Propuesta #{submittedPropNumber}</strong> a revisión administrativa. Mientras se encuentre en evaluación, tus demás propuestas están en modo solo lectura. Si es rechazada, se desbloquearán automáticamente con todos sus datos conservados.
            </p>
          </div>
        </div>
      )}

      {rechazoVigente && (
        <div className="mb-6 rounded-xl border border-brand-red/30 bg-red-50/60 p-5 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-red">Corrige lo que motivó el rechazo</p>
          <p className="text-sm text-gray-700">
            {rechazoVigente.funcion === "coordinador" ? "El coordinador" : "La administración"} rechazó esta propuesta el {fechaCortaSV(rechazoVigente.fecha)}:
          </p>
          <ul className="list-disc pl-5 text-sm text-gray-800 space-y-0.5">
            {rechazoVigente.motivos.map((m, i) => <li key={i}>{m}</li>)}
          </ul>
          <p className="text-sm text-gray-700">{rechazoVigente.mensaje}</p>
          <p className="text-xs text-gray-600">
            Los documentos de soporte se cambian desde el panel principal de cada integrante. Al terminar, revisa el documento y envíala de nuevo.
          </p>
        </div>
      )}

      {propuesta.observaciones && (
        <div className="mb-8 p-6 bg-amber-50 border-2 border-amber-400 rounded-2xl shadow-md space-y-4 animate-in fade-in duration-200">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-900 flex items-center justify-center font-extrabold text-xl shrink-0 border border-amber-300">
                📝
              </div>
              <div>
                <h3 className="font-extrabold text-amber-950 text-base flex items-center gap-2">
                  {/* CR8: el rechazo de la preaprobación institucional usa estas mismas observaciones */}
                  <span>{propuesta.observaciones.startsWith("Preaprobación institucional rechazada") ? "Preaprobación institucional rechazada" : isMultiUserFlow ? "Observaciones del Docente Asesor sobre la propuesta" : "Observaciones del Docente Asesor sobre el Plan de Trabajo"}</span>
                </h3>
                <p className="text-xs text-amber-900 font-medium mt-0.5">
                  {propuesta.observaciones.startsWith("Preaprobación institucional rechazada")
                    ? <>Ajuste la propuesta (o elija una empresa como beneficiaria) y haga clic en <strong>Reenviar Propuesta Ajustada</strong>. Si sigue siendo institucional, vuelve a la preaprobación del Decano.</>
                    : revisionAsesor
                    ? <>El docente asesor comentó los pasos marcados con 💬 en el menú: ábrelos, ajústalos y haz clic en <strong>Reenviar Propuesta Ajustada</strong> al terminar.</>
                    : <>El docente asesor solicitó las correcciones detalladas abajo. Modifica el plan en esta pantalla y haz clic en <strong>Reenviar Propuesta Ajustada</strong> al terminar.</>}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href={`/egresado/redactar/imprimir?id=${propuesta.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold text-xs hover:bg-amber-100/60 transition-all shadow-xs"
              >
                📄 Ver PDF Original Enviado ↗
              </Link>
              <ReenviarPropuestaAjustadaButton propuestaId={propuesta.id} />
            </div>
          </div>

          {revisionCronograma ? (
            <p className="p-4 bg-white/90 rounded-xl border border-amber-200 text-sm text-amber-950 font-semibold shadow-xs">
              {Object.keys(porActividadCronograma).length > 0
                ? `El asesor marcó ${Object.keys(porActividadCronograma).length} actividad(es) del cronograma: abajo aparecen resaltadas, cada una con su corrección.`
                : "El asesor dejó un comentario general: lo encuentras arriba del cronograma."}
            </p>
          ) : (
          <div className="p-4 bg-white/90 rounded-xl border border-amber-200 text-xs text-amber-950 leading-relaxed font-semibold shadow-xs">
            <strong className="block text-amber-950 uppercase text-[10px] font-extrabold mb-1 tracking-wider">
              📍 Indicaciones y Actividades a Corregir:
            </strong>
            <p className="whitespace-pre-wrap">{propuesta.observaciones}</p>
          </div>
          )}
        </div>
      )}

      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Mi Trabajo de Graduación</h1>
          <p className="text-muted mt-1 text-sm">
            Completa todos los campos de tu propuesta de <strong className="uppercase">{propuesta.tipo}</strong>.
          </p>
        </div>
        <div className="bg-card-dark text-white px-4 py-2 rounded-lg text-sm font-bold shadow-sm">
          Propuesta #{propuesta.id} ({propuesta.tipo.toUpperCase()})
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Left Column - Stepper */}
        <div className="w-full lg:w-72 shrink-0 bg-white border border-border rounded-xl p-5 shadow-xs">
          {/* Estado Actual Badge */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-5 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider">Estado Actual</p>
              <p className="text-xs font-bold text-amber-900">{estadosLabel[propuesta.estado] || estadoFila({ id: propuesta.id, estado: propuesta.estado, observaciones: null }, false).texto}</p>
            </div>
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${propuesta.estado === "redactando" ? "bg-amber-500 animate-pulse" : "bg-brand-red"}`}></span>
          </div>

          {/* R3: fortaleza total de la propuesta (proyecto e investigación) */}
          {isMultiUserFlow && (
            <div className="mb-5">
              <FortalezaResumen propuestaId={propuesta.id} lateral />
            </div>
          )}

          <h2 className="font-bold text-foreground mb-6">Progreso de la Propuesta #{propuesta.id}</h2>

          <div className="space-y-0 relative before:absolute before:inset-y-0 before:left-4 before:-ml-px before:w-0.5 before:bg-border">
            {steps.map((step) => {
              const active = step.num === currentStep;
              const completed = step.num < currentStep;
              const locked = hasAdvisorObservations
                ? !pasoPermitido(step.num)
                : step.num > maxAllowedStep;

              const innerContent = (
                <>
                  <div
                    className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold shadow-sm transition-colors ${
                      active
                        ? "bg-brand-red text-white"
                        : completed
                        ? "bg-emerald-500 text-white"
                        : locked
                        ? "bg-slate-100 text-slate-400 border border-border"
                        : "bg-muted-bg text-muted border border-border"
                    }`}
                  >
                    {completed && !locked ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : locked ? (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    ) : (
                      step.num
                    )}
                  </div>
                  <div>
                    <h3
                      className={`text-sm font-bold ${
                        active
                          ? "text-brand-red"
                          : completed
                          ? "text-emerald-700"
                          : locked
                          ? "text-slate-400"
                          : "text-foreground"
                      }`}
                    >
                      {step.title}
                      {pasosConComentario.includes(step.num) && <span className="ml-1 text-[11px]" title="Tiene comentario del asesor" aria-label="Tiene comentario del asesor">💬</span>}
                    </h3>
                    <p className="text-xs text-muted mt-0.5">{step.desc}</p>
                  </div>
                </>
              );

              const className = `relative flex items-start gap-4 p-3 rounded-lg transition-colors ${
                active ? "bg-red-50 hover:bg-red-50" : locked ? "opacity-50 cursor-not-allowed" : "hover:bg-slate-50 cursor-pointer"
              }`;

              if (locked) {
                return (
                  <div key={step.num} className={className}>
                    {innerContent}
                  </div>
                );
              }

              return (
                <Link href={`?id=${propuesta.id}&step=${step.num}`} key={step.num} className={className}>
                  {innerContent}
                </Link>
              );
            })}
          </div>

          <Link
            href={`/egresado/redactar/imprimir?id=${propuesta.id}`}
            target="_blank"
            className="mt-8 w-full flex items-center justify-center gap-2 bg-white border border-border hover:bg-muted-bg text-foreground font-semibold py-2.5 px-4 rounded-lg text-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Vista Previa
          </Link>

          {/* Criterios de Aprobación */}
          <div className="mt-6 bg-card-dark text-white rounded-xl p-5 relative overflow-hidden shadow-sm">
            <svg className="absolute -right-4 -top-4 w-20 h-20 text-white/5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
            <h3 className="font-bold mb-3 relative z-10 text-xs sm:text-sm uppercase tracking-wider text-slate-200">
              Criterios de Aprobación
            </h3>
            <ul className="space-y-2 text-xs text-slate-300 relative z-10">
              <li className="flex gap-2"><span className="text-brand-red font-bold">•</span> Completar todos los campos obligatorios.</li>
              <li className="flex gap-2"><span className="text-brand-red font-bold">•</span> Adjuntar todos los documentos requeridos.</li>
              <li className="flex gap-2"><span className="text-brand-red font-bold">•</span> Información clara, coherente y verificable.</li>
            </ul>
          </div>
        </div>

        {/* Right Column - Step Form Content */}
        <div className="flex-1 w-full min-w-0">
          {propuesta.estado === "enviada" ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm text-center py-16 space-y-6">
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto text-blue-600 shadow-inner">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold text-slate-800">Tu propuesta está en revisión</h2>
                <p className="text-slate-600 max-w-md mx-auto text-sm leading-relaxed">
                  Has enviado oficialmente tu propuesta de Trabajo de Graduación. En este momento está siendo evaluada por las autoridades académicas. Ya no es posible modificar los datos de la propuesta.
                </p>
              </div>
              <div className="pt-4 flex justify-center">
                <Link
                  href={`/egresado/redactar/imprimir?id=${propuesta.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-2 bg-brand-red hover:bg-brand-red-hover text-white font-bold px-6 py-3 rounded-xl text-sm shadow-md transition-all active:scale-95"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Ver PDF / Vista Previa
                </Link>
              </div>
            </div>
          ) : propuesta.bloqueada ? (
            <div className="bg-white border border-border rounded-xl p-8 shadow-sm text-center py-12 space-y-4">
              <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto text-amber-600">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-card-dark">En espera de aprobación administrativa</h2>
              <p className="text-muted max-w-md mx-auto">
                Has enviado una solicitud para registrar o actualizar datos empresariales o de supervisor. No puedes avanzar en la redacción de tu propuesta hasta que la administración apruebe los datos.
              </p>
            </div>
          ) : (
            /* Las tres modalidades, en el orden de la ficha (P2, I2, W1). Sin ficha, la base reproduce los pasos de la fase 1. */
            (() => {
              const paso = pasosProyecto[currentStep - 1];
              if (!paso) return null;
              const nav = { pasoSiguiente: currentStep + 1, pasoAnterior: Math.max(1, currentStep - 1) };
              const e = paso.espacio;
              return (
                <div className="space-y-4">
                  {fichaProyecto?.version && (
                    <p className="text-[11px] text-muted">
                      Ficha <span className="font-mono font-bold">{fichaProyecto.version.codigo}</span> · versión {fichaProyecto.version.numero}
                    </p>
                  )}
                  {comentarioDePaso(currentStep) && (
                    <Aviso tono="atencion" titulo="Comentario del asesor sobre este paso">
                      <span className="whitespace-pre-wrap">{comentarioDePaso(currentStep)}</span>
                    </Aviso>
                  )}
                  {e.ayuda?.trim() && (
                    <Aviso tono="espera" titulo="Indicaciones de la ficha">
                      <span className="whitespace-pre-wrap">{e.ayuda}</span>
                    </Aviso>
                  )}
                  {/* EL1: un solo elemento «Portada» para las tres modalidades; con equipo muestra a los integrantes */}
                  {paso.tipo === "portada" && (
                    <PortadaElemento propuestaId={propuesta.id} tituloPaso={e.titulo} descripcionPaso={e.descripcion}
                      pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} isLocked={isFormLocked}
                      esLider={isLeader} integrantes={isPasantiaFicha ? [] : teamMembers}
                      initialData={{ nombreCompleto: userDetails.nombreCompleto, carnet: userDetails.carnet, carrera: userDetails.carrera, tituloCarrera: userDetails.tituloCarrera, mesEnvio, titulo: propuesta.titulo }} />
                  )}
                  {paso.tipo === "equipo" && (
                    <EquipoTrabajoForm propuestaId={propuesta.id} pasoSiguiente={currentStep + 1} userDetails={userDetails} isLocked={isFormLocked}
                      isLeader={isLeader} teamMembers={teamMembers} memberInfo={memberInfo} isInvestigacion={isInvestigacion} />
                  )}
                  {paso.tipo === "actores" && (
                    <ActoresIntervinientesForm {...nav} propuestaId={propuesta.id} isInvestigacion={isInvestigacion} initialData={detallesProj} isLocked={isFormLocked} isReadOnly={!isLeader}
                      titulo={fichaProyecto?.version ? e.titulo : undefined} descripcion={fichaProyecto?.version ? e.descripcion : undefined} />
                  )}
                  {/* EL2: un solo elemento «Carta de aceptación» para las tres modalidades */}
                  {paso.tipo === "carta" && reglasCarta && (
                    <CartaElemento propuestaId={propuesta.id} modalidad={isPasantiaFicha ? "pasantia" : isInvestigacion ? "investigacion" : "proyecto"}
                      tituloPaso={e.titulo} descripcionPaso={e.descripcion} initialData={cartaData} empresaNombre={empresaInfo?.nombre ?? null}
                      personas={personasCarta} reglas={reglasCarta} cohorte={cohorteCarta} hoy={hoyISOElSalvador()}
                      isLocked={isFormLocked} esLider={isLeader} pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} />
                  )}
                  {paso.tipo === "cronograma" && (
                    <TarjetaPaso titulo={e.titulo} descripcion={e.descripcion || "Registra las actividades del plan por períodos."}>
                      {cohorteCarta?.inicioMinimo && cartaData?.fechaInicio && String(cartaData.fechaInicio) < cohorteCarta.inicioMinimo && (
                        <div className="mb-6">
                          <Aviso tono="atencion" titulo="El inicio de la carta es anterior al inicio de la ejecución de la cohorte">
                            El cronograma se arma desde el inicio de la carta ({fechaLargaSV(String(cartaData.fechaInicio))}), pero la ejecución no puede empezar antes del {fechaLargaSV(cohorteCarta.inicioMinimo)}.
                          </Aviso>
                        </div>
                      )}
                      <ActividadesForm propuestaId={propuesta.id} initialFechas={{ fechaInicio: cartaData?.fechaInicio || "", fechaFin: cartaData?.fechaFin || "" }}
                        initialActividades={actividadesList} observaciones={propuesta.observaciones} reglas={reglasPasantia}
                        revision={revisionCronograma ? { general: revisionCronograma.secciones.general ?? null, porActividad: porActividadCronograma } : null}
                        pasoSiguiente={currentStep + 1} pasoAnterior={Math.max(1, currentStep - 1)} isLocked={isFormLocked} />
                    </TarjetaPaso>
                  )}
                  {paso.tipo === "justificacion_pasantia" && (
                    <TarjetaPaso titulo={e.titulo} descripcion={e.descripcion}>
                      <JustificacionForm propuestaId={propuesta.id} initialData={propuesta.justificacionProceso} isLocked={isFormLocked}
                        pasoSiguiente={currentStep + 1} pasoAnterior={Math.max(1, currentStep - 1)} />
                    </TarjetaPaso>
                  )}
                  {/* R3: problema, justificación y alcance en 4 partes con indicador de fortaleza */}
                  {(paso.tipo === "problema" || paso.tipo === "justificacion" || paso.tipo === "alcance") && (
                    <PartesElementoForm key={paso.tipo} propuestaId={propuesta.id} elemento={paso.tipo} titulo={e.titulo} descripcion={e.descripcion}
                      initialPartes={partesDe(paso.tipo)} minPalabras={Number(e.parametros.minPalabras) || 0} maxPalabras={Number(e.parametros.maxPalabras) || 0}
                      pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} isLocked={isFormLocked} isReadOnly={!isLeader} />
                  )}
                  {paso.tipo === "objetivos" && (
                    <ObjetivosProyectoForm {...nav} propuestaId={propuesta.id} isInvestigacion={isInvestigacion} initialObjetivoGeneral={detallesProj?.objetivoGeneral}
                      initialObjetivosEspecificos={detallesProj?.objetivosEspecificos} isLocked={isFormLocked} isReadOnly={!isLeader}
                      observaciones={propuesta.observaciones}
                      minEspecificos={rangoObjetivosPropuesta.min} maxEspecificos={rangoObjetivosPropuesta.max} textoRango={textoRangoObjetivosPropuesta}
                      titulo={e.titulo} descripcion={e.descripcion} />
                  )}
                  {paso.tipo === "texto" && (
                    <TextoEspacioForm key={e.id} propuestaId={propuesta.id} espacioId={e.id} titulo={e.titulo} descripcion={e.descripcion}
                      obligatorio={e.obligatorio} minPalabras={Number(e.parametros.minPalabras) || 0} maxPalabras={Number(e.parametros.maxPalabras) || 0}
                      initialData={respuestasProyecto[e.id]} isLocked={isFormLocked} isReadOnly={!isLeader}
                      pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} />
                  )}
                  {paso.tipo === "recurso" && esRecurso(e.elemento) && (
                    <RecursoEspacioForm key={e.id} propuestaId={propuesta.id} espacio={{ ...e, elemento: e.elemento }} initialData={respuestasProyecto[e.id]}
                      isLocked={isFormLocked} isReadOnly={!isLeader} pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} />
                  )}
                  {paso.tipo === "propio" && (
                    <PropioEspacioForm key={e.id} propuestaId={propuesta.id} espacio={e} initialData={respuestasProyecto[e.id]} miId={miId}
                      integrantes={integrantesPropios} esLider={isLeader} isLocked={isFormLocked}
                      pasoSiguiente={currentStep + 1} pasoAnterior={currentStep > 1 ? currentStep - 1 : null} />
                  )}
                  {(paso.tipo === "empresa" || paso.tipo === "supervisor") && !isLeader && (
                    <TarjetaPaso titulo={e.titulo} descripcion="Este paso lo completa el líder del equipo."
                      etiqueta={<Etiqueta tono="espera">Integrante del equipo: lo edita el líder</Etiqueta>} />
                  )}
                  {paso.tipo === "empresa" && isLeader && (
                    <TarjetaPaso titulo={e.titulo} descripcion={e.descripcion || "Selecciona la empresa o institución donde se realizará el trabajo. Si no existe, solicita su registro."}>
                      {empresaNueva && (
                        <div className="mb-6">
                          <Aviso tono="espera" titulo={`Empresa nueva en revisión: ${empresaNueva.nombre}`}>
                            Puedes seguir redactando. En la carta de aceptación agrega a los firmantes y al supervisor: se aprueban junto con la
                            empresa. No podrás enviar la propuesta hasta que la administración la apruebe.
                          </Aviso>
                        </div>
                      )}
                      <DatosEmpresarialesForm propuestaId={propuesta.id} initialEmpresaId={propuesta.empresaId} initialSucursalId={propuesta.sucursalId}
                        empresas={empresasList} sucursales={sucursalesList} pasoSiguiente={currentStep + 1}
                        pasoAnterior={currentStep > 1 ? currentStep - 1 : null} isLocked={isFormLocked} />
                    </TarjetaPaso>
                  )}
                  {paso.tipo === "supervisor" && isLeader && (
                    <TarjetaPaso titulo={e.titulo} descripcion={e.descripcion || "Selecciona tu supervisor dentro de la empresa elegida."}>
                      <DatosSupervisorForm propuestaId={propuesta.id} empresaId={propuesta.empresaId} initialSupervisorId={propuesta.supervisorId}
                        supervisores={supervisoresList} sucursales={sucursalesList}
                        pasoEmpresa={pasosProyecto.find((p) => p.tipo === "empresa")?.num ?? 1} pasoSiguiente={currentStep + 1} />
                    </TarjetaPaso>
                  )}
                  {paso.tipo === "documentos" && (
                    <DocumentosEstudianteForm propuestaId={propuesta.id} isLocked={isFormLocked || !isLeader} documentosSubidos={documentosSubidos} prevStep={currentStep - 1}
                      titulo={e.titulo} descripcion={e.descripcion}
                      {...(isMultiUserFlow ? { equipo: documentosEquipo, pasoSiguiente: currentStep + 1 } : {})} />
                  )}
                  {paso.tipo === "revision" && (
                    <RevisionEnvio propuestaId={propuesta.id} pendientes={pendientesEnvio} equipo={documentosEquipo} revision={revisionDoc}
                      esLider={isLeader} bloqueada={isFormLocked} pasoAnterior={currentStep - 1} />
                  )}
                  {paso.tipo === "no_disponible" && (
                    <TarjetaPaso titulo={e.titulo} descripcion="Este paso de la ficha todavía no tiene formulario en el asistente. Puedes continuar con el siguiente." />
                  )}
                  {(e.camposExtra?.length ?? 0) > 0 && paso.tipo !== "documentos" && (
                    <CamposExtraForm key={`${e.id}-extra`} propuestaId={propuesta.id} espacio={e} initialData={respuestasProyecto[claveCamposExtra(e.id)]}
                      puedeEditar={isLeader && !isFormLocked} />
                  )}
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
