import Link from "next/link";
import { clasesBoton } from "@/components/ui/Boton";
import Aviso from "@/components/ui/Aviso";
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
import { avisoPropuestaSinProceso, leerPestana } from "@/lib/procesoCoordinador";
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
      <div className="max-w-md mx-auto my-20 p-8 bg-white border border-border rounded-2xl text-center space-y-4 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900">ID de Propuesta Inválido</h2>
        <p className="text-sm text-gray-600">La propuesta solicitada no existe o el identificador es incorrecto.</p>
        <Link
          href="/coordinador"
          className={clasesBoton("principal")}
        >
          Volver a Por revisar y asignar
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

  // VA8 (specs/VER_PROCESO_COORDINADOR_AJUSTES.md §7): sin proceso que mostrar (en redacción, rechazada, anulada o sin
  // acceso) ya no se abre la vista vieja de la propuesta: un aviso según el estado y el botón para volver.
  const aviso = avisoPropuestaSinProceso(base?.estado ?? null, !!base?.asesorId);
  const destino = volver ?? { href: "/coordinador", texto: "Volver a Por revisar y asignar" };
  return (
    <div className="mx-auto my-12 max-w-xl space-y-4 rounded-2xl border border-border bg-white p-6 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-600">Propuesta N.º {pId}</p>
      <Aviso tono={aviso.tono} titulo={aviso.titulo}>{aviso.texto}</Aviso>
      <Link href={destino.href} className={clasesBoton("principal")}>{destino.texto}</Link>
    </div>
  );
}
