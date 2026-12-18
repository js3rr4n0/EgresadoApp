"use server";
// CR8 (specs/CIERRE_DECANO_ASISTENCIA.md, RF-10): el Decano preaprueba, rechaza o remite al Consejo Directivo una
// propuesta institucional, y registra la resolución del Consejo. Rechazar devuelve la propuesta al egresado con la
// justificación (como unos ajustes); al reenviarla se abre otro intento.
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { historialEstados, preaprobacionesInstitucionales, propuestas } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { esDecanoDe, avisarUsuarios, decanoDePropuesta } from "@/lib/presentacionRevisionServidor";
import { notificarEquipo } from "@/lib/notificarEquipo";
import { registrarEvento } from "@/lib/bitacora";
import { administracionDePropuesta } from "@/lib/preaprobacionServidor";
import { validarTextoPreaprobacion, type DecisionPreaprobacion } from "@/lib/preaprobacion";

type Resultado = { success: true } | { success: false; error: string };

async function puedeResolver(propuestaId: number) {
  const session = await getSession();
  if (!session) return null;
  if (session.rol === "decano" && (await esDecanoDe(session.userId, propuestaId))) return { session, decano: true };
  // Sin Decano en la facultad, la preaprobación la hace el superadministrador
  if (session.rol === "admin" && !(await decanoDePropuesta(propuestaId))) return { session, decano: false };
  return null;
}

/**
 * Decide sobre el intento abierto. `consejo` solo desde «pendiente»; aprobar o rechazar, desde «pendiente» (el Decano)
 * o desde «consejo» (registra la resolución del Consejo Directivo).
 */
export async function resolverPreaprobacion(intentoId: number, decision: DecisionPreaprobacion, texto: string): Promise<Resultado> {
  const [i] = await db.select().from(preaprobacionesInstitucionales).where(eq(preaprobacionesInstitucionales.id, intentoId));
  if (!i) return { success: false, error: "La preaprobación no existe." };
  const quien = await puedeResolver(i.propuestaId);
  if (!quien) return { success: false, error: "La preaprobación la hace el Decano de la facultad." };
  if (!["aprobada", "rechazada", "consejo"].includes(decision)) return { success: false, error: "Decisión no válida." };
  if (i.estado !== "pendiente" && i.estado !== "consejo") return { success: false, error: "Esta preaprobación ya se resolvió." };
  if (decision === "consejo" && i.estado !== "pendiente") return { success: false, error: "La propuesta ya está en el Consejo Directivo." };
  const error = validarTextoPreaprobacion(decision, texto);
  if (error) return { success: false, error };
  const nota = texto.trim() || null;
  const ahora = new Date();
  const delConsejo = i.estado === "consejo";

  const [prop] = await db.select({ titulo: propuestas.titulo, estado: propuestas.estado }).from(propuestas).where(eq(propuestas.id, i.propuestaId));
  const titulo = prop?.titulo ?? `Propuesta ${i.propuestaId}`;

  const valores =
    decision === "consejo"
      ? { estado: "consejo", remitidaConsejoEn: ahora, notaConsejo: nota }
      : { estado: decision, resolvio: delConsejo ? "consejo" : "decano", resueltaPor: quien.session.userId, resueltaEn: ahora, justificacion: nota };
  const [hecho] = await db
    .update(preaprobacionesInstitucionales)
    .set(valores)
    .where(and(eq(preaprobacionesInstitucionales.id, intentoId), eq(preaprobacionesInstitucionales.estado, i.estado)))
    .returning({ id: preaprobacionesInstitucionales.id });
  if (!hecho) return { success: false, error: "Otra persona resolvió esta preaprobación. Recargue la página." };

  const origen = delConsejo ? "El Consejo Directivo" : quien.decano ? "El Decano" : "La administración";
  if (decision === "consejo") {
    await notificarEquipo(i.propuestaId, "preaprobacion", `El Decano remitió su propuesta «${titulo}» al Consejo Directivo. Se le avisará la resolución.`);
    await registrarEvento({ propuestaId: i.propuestaId, actorId: quien.session.userId, actorRol: quien.session.rol, tipo: "preaprobacion_consejo", descripcion: "Remitió la propuesta institucional al Consejo Directivo.", detalle: nota, referencia: `preaprobacion:${intentoId}` });
  } else if (decision === "aprobada") {
    await notificarEquipo(i.propuestaId, "preaprobacion", `${origen} preaprobó su propuesta institucional «${titulo}». Ahora sigue la revisión de la administración.`);
    await avisarUsuarios(await administracionDePropuesta(i.propuestaId), `Propuesta institucional preaprobada: «${titulo}». Ya se puede asignar.`);
    await registrarEvento({ propuestaId: i.propuestaId, actorId: quien.session.userId, actorRol: quien.session.rol, tipo: "preaprobacion_aprobada", descripcion: delConsejo ? "Registró la aprobación del Consejo Directivo." : "Preaprobó la propuesta institucional.", detalle: nota, referencia: `preaprobacion:${intentoId}` });
  } else {
    // Vuelve al egresado con la justificación, como unos ajustes; al reenviarla se abre otro intento.
    await db.update(propuestas).set({ estado: "redactando", observaciones: `Preaprobación institucional rechazada (${origen.toLowerCase()}): ${nota}` }).where(eq(propuestas.id, i.propuestaId));
    if (prop) await db.insert(historialEstados).values({ propuestaId: i.propuestaId, de: prop.estado, a: "redactando", usuarioId: quien.session.userId });
    await notificarEquipo(i.propuestaId, "preaprobacion", `${origen} rechazó su propuesta institucional «${titulo}»: ${nota} Puede ajustarla (o elegir otra empresa) y volver a enviarla.`);
    await registrarEvento({ propuestaId: i.propuestaId, actorId: quien.session.userId, actorRol: quien.session.rol, tipo: "preaprobacion_rechazada", descripcion: delConsejo ? "Registró el rechazo del Consejo Directivo: la propuesta volvió al egresado." : "Rechazó la propuesta institucional: volvió al egresado.", detalle: nota, referencia: `preaprobacion:${intentoId}` });
  }

  revalidatePath("/decano", "layout");
  revalidatePath("/admin", "layout");
  revalidatePath("/egresado", "layout");
  return { success: true };
}
