import { getDetallePropuestaCoordinador, getAsesoresFacultad } from "@/app/actions/coordinador";
import Link from "next/link";
import CoordinadorProgresoClient from "./CoordinadorProgresoClient";
import ValoracionesDelProceso from "@/components/valoraciones/ValoracionesDelProceso";
import FortalezaResumen from "@/components/fortaleza/FortalezaResumen";
import ListaRequisitos from "@/components/revisarPropuesta/ListaRequisitos";
import { requisitosAsignacion } from "@/lib/requisitosAsignacionServidor";
import ConstanciaSinSupervisor from "@/components/revisarPropuesta/ConstanciaSinSupervisor";
import RevisarAsignar from "@/components/coordinador/RevisarAsignar";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { procesoSeguimiento, DIAS_PLAZO_REVISION } from "@/lib/seguimientoCoordinacionServidor";
import TarjetaSeguimiento from "@/components/coordinador/TarjetaSeguimiento";
import { etapaDe } from "@/lib/procesosAsesor";
import PestanasProceso from "@/components/coordinador/proceso/PestanasProceso";
import { leerPestana } from "@/lib/procesoCoordinador";
import { iniciarSiCorresponde } from "@/lib/inicioEjecucionServidor";
import InicioEjecucion from "@/components/inicioEjecucion/InicioEjecucion";
import AvisoCierre from "@/components/cierre/AvisoCierre";
import PresentacionesDelProceso from "@/components/cierre/PresentacionesCierreServidor";
import AutorizacionDelProceso from "@/components/cierre/AutorizacionImpresionServidor";

/** Sección del menú desde la que se abre el proceso: decide qué pestaña se marca y a dónde vuelve «Volver». */
export type SeccionProceso = "propuestas" | "seguimiento" | "asignadas";

const VOLVER: Record<Exclude<SeccionProceso, "propuestas">, { href: string; texto: string }> = {
  seguimiento: { href: "/coordinador/seguimiento", texto: "Volver al seguimiento" },
  asignadas: { href: "/coordinador/asignadas", texto: "Volver a asignadas" },
};

/** SC4: pestaña de «Ver proceso» y, en el Histórico, el filtro y la página. */
export interface VistaProceso {
  pestana?: string;
  ver?: string;
  pagina?: string;
}

export default async function PaginaProceso({ id, seccion, vista = {} }: { id: string; seccion: SeccionProceso; vista?: VistaProceso }) {
  const pId = parseInt(id, 10);
  if (isNaN(pId)) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">ID de Propuesta Inválido</h2>
        <p className="text-xs text-slate-500">La propuesta solicitada no existe o el identificador es incorrecto.</p>
        <Link
          href="/coordinador"
          className="inline-block bg-brand-red text-white text-xs font-bold px-4 py-2.5 rounded-xl"
        >
          Volver a Mis Propuestas
        </Link>
      </div>
    );
  }

  // D4: mientras no tiene asesor, la vista única «Revisar y asignar» (solo el coordinador asignado o la administración)
  const session = await getSession();
  if (!session || !["coordinador", "admin", "decanato"].includes(session.rol)) redirect("/login");
  // F3b: la ejecución inicia sola si ya le corresponde.
  await iniciarSiCorresponde([pId]).catch((e) => console.error("Inicio automático:", e));
  const [base] = await db
    .select({ estado: propuestas.estado, asesorId: propuestas.asesorId, coordinadorId: propuestas.coordinadorId })
    .from(propuestas)
    .where(eq(propuestas.id, pId));
  if (base && !base.asesorId && ["enviada", "coordinador_asignado"].includes(base.estado)) {
    if (session.rol === "coordinador" && base.coordinadorId !== session.userId) redirect("/coordinador");
    return <RevisarAsignar propuestaId={pId} />;
  }
  // Con asesor ya es un proceso: se abre dentro del seguimiento para que el menú marque esa sección
  if (base?.asesorId && seccion === "propuestas") redirect(`/coordinador/seguimiento/${pId}`);
  const volver = seccion === "propuestas" ? null : VOLVER[seccion];
  // La fortaleza ayuda a revisar la propuesta; en ejecución o cerrado ya no aporta
  const conFortaleza = !base || !["ejecucion", "cerrado"].includes(etapaDe(base.estado));

  // SC4: con asesor, la tarjeta del proceso y sus siete pestañas
  if (base?.asesorId && seccion !== "propuestas") {
    const proceso = await procesoSeguimiento({ id: session.userId, rol: session.rol }, pId);
    if (proceso) {
      return (
        <div className="space-y-6">
          <section aria-labelledby="como-va" className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="como-va" className="text-sm font-bold uppercase tracking-wide text-gray-600">Cómo va el proceso</h2>
              {volver && (
                <Link href={volver.href} className="text-xs font-bold text-gray-700 underline hover:text-identidad">
                  {volver.texto}
                </Link>
              )}
            </div>
            <TarjetaSeguimiento p={proceso} diasPlazo={DIAS_PLAZO_REVISION} enDetalle />
          </section>
          {/* F4: retraso técnico o fuera de proceso */}
          <AvisoCierre propuestaId={pId} />
          {/* F3b: cuándo inicia sola la ejecución y qué falta */}
          <InicioEjecucion propuestaId={pId} />
          {/* CF3: agenda de presentaciones, con el informe final aprobado */}
          <PresentacionesDelProceso propuestaId={pId} modo="coordinador" />
          {/* CF5: autorización de impresión y fin del proceso */}
          <AutorizacionDelProceso propuestaId={pId} />
          <PestanasProceso
            proceso={proceso}
            base={`/coordinador/${seccion}/${pId}`}
            pestana={leerPestana(vista.pestana)}
            ver={vista.ver}
            pagina={Number(vista.pagina) || 1}
            conFortaleza={conFortaleza}
          />
        </div>
      );
    }
  }

  const [res, asesoresRes, proceso] = await Promise.all([
    getDetallePropuestaCoordinador(pId),
    getAsesoresFacultad(pId),
    // Con asesor: cómo va el proceso, igual que en el seguimiento (specs/SEGUIMIENTO_COORDINADOR.md)
    base?.asesorId ? procesoSeguimiento({ id: session.userId, rol: session.rol }, pId) : Promise.resolve(null),
  ]);

  if (!res || !res.success || !res.data) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white border border-slate-200 rounded-2xl text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">No se pudo cargar la propuesta #{pId}</h2>
        <p className="text-xs text-slate-500">
          {res?.error || "Es posible que la propuesta no exista o requiera permisos de coordinador."}
        </p>
        <Link
          href="/coordinador"
          className="inline-block bg-brand-red text-white text-xs font-bold px-4 py-2.5 rounded-xl"
        >
          Volver al Panel de Coordinador
        </Link>
      </div>
    );
  }

  const asesores = asesoresRes?.success && Array.isArray(asesoresRes.data) ? asesoresRes.data : [];
  // D1: mientras no tiene asesor, lo que el sistema y la administración verificaron
  const datosProp = (res.data as { propuesta?: { estado?: string; asesorId?: number | null } }).propuesta ?? {};
  const requisitos = !datosProp.asesorId && ["enviada", "coordinador_asignado"].includes(datosProp.estado ?? "")
    ? await requisitosAsignacion(pId).catch(() => null)
    : null;

  return (
    <div className="space-y-6">
      {proceso && (
        <section aria-labelledby="como-va" className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="como-va" className="text-sm font-bold uppercase tracking-wide text-gray-600">Cómo va el proceso</h2>
            {volver && (
              <Link href={volver.href} className="text-xs font-bold text-gray-700 underline hover:text-brand-red">
                {volver.texto}
              </Link>
            )}
          </div>
          <TarjetaSeguimiento p={proceso} diasPlazo={DIAS_PLAZO_REVISION} enDetalle />
        </section>
      )}
      {/* R3: fortaleza de la propuesta */}
      {requisitos && (
        <section className={`rounded-xl border shadow-sm overflow-hidden ${requisitos.listo ? "border-border bg-white" : "border-red-200 bg-white"}`}>
          <header className="px-5 py-3 border-b border-border bg-gray-50">
            <h2 className="font-bold text-card-dark">Verificado antes de asignar</h2>
            <p className="text-xs text-muted">
              {requisitos.listo
                ? "El sistema y la administración ya revisaron estos puntos. Revisa el documento de la propuesta y asigna el asesor."
                : "Falta algo que debía verificarse antes de llegar a coordinación: no se puede asignar asesor. Recházala por requisitos o pide a la administración que lo revise."}
            </p>
          </header>
          <div className="px-5 py-4">
            <ListaRequisitos requisitos={requisitos.requisitos} />
          </div>
        </section>
      )}
      {/* D2: constancia si trabaja sin supervisor empresarial */}
      <ConstanciaSinSupervisor propuestaId={pId} />
      {conFortaleza && <FortalezaResumen propuestaId={pId} paraAsesor />}
      <CoordinadorProgresoClient data={{ ...(res.data as any), asesores, bloqueoRequisitos: !!requisitos && !requisitos.listo, volver }} />
      {/* Valoraciones al cierre del proceso (entrega V5) */}
      <ValoracionesDelProceso propuestaId={pId} />
    </div>
  );
}
