"use server";

import { trabajoHabilitadoPrimerContacto } from "@/lib/reglasCohorteServidor";
import { db } from "@/lib/db";
import {
  informesPrimerContacto,
  evidenciasInformePrimerContacto,
  propuestas,
  usuarios,
  supervisores,
  actividades,
  empresas,
  carreras,
  notificaciones,
} from "@/lib/schema";
import { getSession } from "@/lib/session";
import { eq, and, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { leerAcuerdos, errorAcuerdos, TEMAS, type ClaveFechaAcordada } from "@/lib/acuerdosPrimerContacto";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { errorMedioContacto } from "@/lib/medioContactoPrevio";

export async function getOrCreateInformePrimerContacto(propuestaId: number) {
  try {
    const session = await getSession();
    if (!session || !session.userId) {
      return { success: false, error: "No autenticado" };
    }

    // Fetch Proposal with linked details
    const [prop] = await db
      .select()
      .from(propuestas)
      .where(eq(propuestas.id, propuestaId))
      .limit(1);

    if (!prop) {
      return { success: false, error: "Propuesta no encontrada" };
    }

    // Check if an report already exists
    let [informe] = await db
      .select()
      .from(informesPrimerContacto)
      .where(eq(informesPrimerContacto.propuestaId, propuestaId))
      .limit(1);

    // If not existing, generate draft report automatically
    if (!informe) {
      const asesorId = prop.asesorId || session.userId;
      let supervisorId = prop.supervisorId;

      // Sin supervisor validado por la administración: el primer contacto no aplica
      if (!supervisorId) {
        const { trabajaSinSupervisor } = await import("@/lib/constanciaSinSupervisorServidor");
        if (await trabajaSinSupervisor(prop.id)) {
          return { success: false, error: "No aplica: la propuesta trabaja sin supervisor empresarial, validado por la administración." };
        }
      }

      // Fallback: If supervisorId not on proposal, query supervisor of corporate proposal
      if (!supervisorId && prop.empresaId) {
        const [sup] = await db
          .select()
          .from(supervisores)
          .where(eq(supervisores.empresaId, prop.empresaId))
          .limit(1);
        if (sup) supervisorId = sup.id;
      }

      if (!supervisorId) {
        return {
          success: false,
          error: "La propuesta no tiene un supervisor empresarial asignado.",
        };
      }

      // Deadline: 7 calendar days from now
      const fechaLimite = new Date();
      fechaLimite.setDate(fechaLimite.getDate() + 7);

      const [newInforme] = await db
        .insert(informesPrimerContacto)
        .values({
          propuestaId: prop.id,
          asesorId: asesorId,
          supervisorId: supervisorId,
          estado: "borrador",
          fechaLimite: fechaLimite,
        })
        .returning();

      informe = newInforme;
    }

    // Fetch Egresado user details
    const [egresado] = await db
      .select()
      .from(usuarios)
      .where(eq(usuarios.id, prop.egresadoId))
      .limit(1);

    // Fetch Supervisor details
    const [supervisor] = await db
      .select()
      .from(supervisores)
      .where(eq(supervisores.id, informe.supervisorId))
      .limit(1);

    // Fetch Empresa details
    let empresa = null;
    if (prop.empresaId) {
      const [emp] = await db
        .select()
        .from(empresas)
        .where(eq(empresas.id, prop.empresaId))
        .limit(1);
      empresa = emp || null;
    }

    // Fetch Carrera details if available
    let carrera = null;
    if (egresado && egresado.carreraId) {
      const [car] = await db
        .select()
        .from(carreras)
        .where(eq(carreras.id, egresado.carreraId))
        .limit(1);
      carrera = car || null;
    }

    // Fetch proposal activities
    const acts = await db
      .select()
      .from(actividades)
      .where(eq(actividades.propuestaId, propuestaId))
      .orderBy(actividades.periodo, actividades.semana, actividades.numero);

    // Fetch evidence files table records
    const evidencias = await db
      .select()
      .from(evidenciasInformePrimerContacto)
      .where(eq(evidenciasInformePrimerContacto.informeId, informe.id))
      .orderBy(evidenciasInformePrimerContacto.id);

    return {
      success: true,
      informe,
      propuesta: prop,
      egresado,
      supervisor,
      empresa,
      carrera,
      actividades: acts,
      evidencias,
    };
  } catch (err: any) {
    console.error("Error en getOrCreateInformePrimerContacto:", err);
    return { success: false, error: err.message || "Error al obtener informe" };
  }
}

export async function guardarBorradorInforme(
  informeId: number,
  datos: {
    contactoPrevio?: boolean | null;
    medioContacto?: string | null;
    fechaCita?: string | null;
    modalidadCita?: string | null;
    evidenciaUrls?: string[] | null;
    objetivosEntrevista?: string[] | null;
    mecanismosComunicacion?: string[] | null;
    aceptaInformesMensuales?: boolean | null;
    resultadoValidacion?: string | null;
    justificacionResultado?: string | null;
    /** PC2: lo acordado en cada tema del guion (se guarda tal cual lo lee leerAcuerdos). */
    acuerdos?: unknown;
  }
) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoPrimerContacto(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId) {
      return { success: false, error: "No autenticado" };
    }

    const [informe] = await db
      .select()
      .from(informesPrimerContacto)
      .where(eq(informesPrimerContacto.id, informeId))
      .limit(1);

    if (!informe) {
      return { success: false, error: "Informe no encontrado" };
    }

    if (informe.estado !== "borrador") {
      return { success: false, error: "Este informe ya fue enviado o anulado." };
    }

    await db
      .update(informesPrimerContacto)
      .set({
        contactoPrevio: datos.contactoPrevio ?? informe.contactoPrevio,
        medioContacto: datos.medioContacto ?? informe.medioContacto,
        // Sin cita (hubo contacto previo) el formulario manda "", que no es una fecha válida para la columna.
        fechaCita: datos.fechaCita === undefined ? informe.fechaCita : datos.fechaCita || null,
        modalidadCita: datos.modalidadCita ?? informe.modalidadCita,
        evidenciaUrls: datos.evidenciaUrls ?? informe.evidenciaUrls,
        objetivosEntrevista: datos.objetivosEntrevista ?? informe.objetivosEntrevista,
        mecanismosComunicacion: datos.mecanismosComunicacion ?? informe.mecanismosComunicacion,
        aceptaInformesMensuales: datos.aceptaInformesMensuales ?? informe.aceptaInformesMensuales,
        resultadoValidacion: datos.resultadoValidacion ?? informe.resultadoValidacion,
        justificacionResultado: datos.justificacionResultado ?? informe.justificacionResultado,
        acuerdos: datos.acuerdos === undefined ? informe.acuerdos : leerAcuerdos(datos.acuerdos),
        actualizadoEn: new Date(),
      })
      .where(eq(informesPrimerContacto.id, informeId));

    return { success: true };
  } catch (err: any) {
    console.error("Error al guardar borrador:", err);
    return { success: false, error: err.message || "Error al guardar borrador" };
  }
}

export async function enviarInformePrimerContacto(
  informeId: number,
  datos: {
    contactoPrevio: boolean;
    medioContacto?: string;
    fechaCita?: string;
    modalidadCita?: string;
    evidenciaUrls?: string[];
    objetivosEntrevista: string[];
    mecanismosComunicacion: string[];
    aceptaInformesMensuales: boolean | null;
    resultadoValidacion: "aprobada" | "con_modificaciones" | "rechazada" | null;
    justificacionResultado?: string;
    /** PC2: lo acordado en cada tema del guion. */
    acuerdos?: unknown;
  }
) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoPrimerContacto(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId) {
      return { success: false, error: "No autenticado" };
    }

    const [informe] = await db
      .select()
      .from(informesPrimerContacto)
      .where(eq(informesPrimerContacto.id, informeId))
      .limit(1);

    if (!informe) {
      return { success: false, error: "Informe no encontrado" };
    }

    if (informe.estado !== "borrador") {
      return { success: false, error: "Este informe ya fue enviado y no admite cambios." };
    }

    // Regla R1 y R2 / R3 / R4 / R5 Validation
    if (datos.contactoPrevio === null || datos.contactoPrevio === undefined) {
      return { success: false, error: "Debe responder si ha tenido comunicación previa con el supervisor." };
    }

    if (datos.contactoPrevio) {
      // PC1 (specs/PRIMER_CONTACTO_AJUSTES.md): llamada, videollamada, visita presencial u «Otro» con cuál.
      const errorMedio = errorMedioContacto(datos.medioContacto);
      if (errorMedio) return { success: false, error: errorMedio };
    } else {
      if (!datos.fechaCita || !datos.modalidadCita) {
        return { success: false, error: "Debe agendar la fecha y modalidad de la cita." };
      }
      if (!datos.evidenciaUrls || datos.evidenciaUrls.length === 0) {
        return { success: false, error: "Debe adjuntar al menos un archivo de evidencia de la reunión." };
      }
    }

    // PC2 (specs/PRIMER_CONTACTO_AJUSTES.md): los siete temas del guion, cada uno con su decisión. Reemplaza las reglas
    // R6 a R10 (objetivos, medios, informes y validación del plan), que ahora son parte de los temas 1, 2 y 5.
    const acuerdos = leerAcuerdos(datos.acuerdos);
    const errorTemas = errorAcuerdos(acuerdos, {
      mecanismosComunicacion: datos.mecanismosComunicacion ?? [],
      resultadoValidacion: datos.resultadoValidacion ?? null,
      justificacionResultado: datos.justificacionResultado ?? "",
      aceptaInformesMensuales: typeof datos.aceptaInformesMensuales === "boolean" ? datos.aceptaInformesMensuales : null,
    });
    if (errorTemas) return { success: false, error: errorTemas };
    // PC3: las actividades marcadas «No está de acuerdo» tienen que ser del cronograma de esta propuesta.
    if (acuerdos.plan.noAceptadas.length) {
      const delCronograma = await db.select({ id: actividades.id }).from(actividades).where(eq(actividades.propuestaId, informe.propuestaId));
      const ids = new Set(delCronograma.map((a) => a.id));
      if (acuerdos.plan.noAceptadas.some((x) => !ids.has(x.actividadId))) {
        return { success: false, error: "Hay actividades marcadas que ya no están en el cronograma. Quítalas antes de enviar." };
      }
    }
    if (!["aprobada", "con_modificaciones", "rechazada"].includes(datos.resultadoValidacion ?? "")) {
      return { success: false, error: "La postura del supervisor sobre el plan no es válida." };
    }
    const resultadoValidacion = datos.resultadoValidacion as "aprobada" | "con_modificaciones" | "rechazada";
    // Los títulos de los temas quedan como objetivos de la entrevista, para lo que todavía lee esa columna.
    const objetivosEntrevista = TEMAS.map((t) => t.titulo);

    // Calculate metadata & freeze compliance
    const enviadoEn = new Date();
    const fechaLimite = new Date(informe.fechaLimite);

    const esATiempo = enviadoEn <= fechaLimite;
    const diffMs = enviadoEn.getTime() - fechaLimite.getTime();
    const desviacionDias = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    // Update Informe state to 'enviado'
    await db
      .update(informesPrimerContacto)
      .set({
        contactoPrevio: datos.contactoPrevio,
        medioContacto: datos.contactoPrevio ? datos.medioContacto : null,
        fechaCita: !datos.contactoPrevio ? datos.fechaCita : null,
        modalidadCita: !datos.contactoPrevio ? datos.modalidadCita : null,
        evidenciaUrls: datos.evidenciaUrls || [],
        objetivosEntrevista,
        mecanismosComunicacion: datos.mecanismosComunicacion,
        aceptaInformesMensuales: datos.aceptaInformesMensuales,
        resultadoValidacion,
        acuerdos,
        justificacionResultado: datos.justificacionResultado || null,
        estado: "enviado",
        enviadoEn: enviadoEn,
        cumplimiento: esATiempo ? "a_tiempo" : "fuera_de_tiempo",
        desviacionDias: desviacionDias,
        actualizadoEn: enviadoEn,
      })
      .where(eq(informesPrimerContacto.id, informeId));

    // Execute business effects on Proposal / TG
    const [prop] = await db
      .select()
      .from(propuestas)
      .where(eq(propuestas.id, informe.propuestaId))
      .limit(1);

    if (prop) {
      if (resultadoValidacion === "aprobada") {
        const estadoAnterior = prop.estado;
        await db
          .update(propuestas)
          .set({
            estado: "primer_contacto_completado",
            observaciones: null,
          })
          .where(eq(propuestas.id, prop.id));

        // Insert state history log
        const { historialEstados } = await import("@/lib/schema");
        await db.insert(historialEstados).values({
          propuestaId: prop.id,
          de: estadoAnterior,
          a: "primer_contacto_completado",
          usuarioId: session.userId,
        });

        // Notify Egresado
        await db.insert(notificaciones).values({
          usuarioId: prop.egresadoId,
          tipo: "informe_primer_contacto_aprobado",
          mensaje: `¡Felicidades! El Informe de Primer Contacto para la propuesta #${prop.numero} fue completado y el plan de trabajo ha sido validado por la empresa. Estado actualizado: Primer Contacto Completado.`,
        });
      } else if (resultadoValidacion === "con_modificaciones") {
        await db
          .update(propuestas)
          .set({
            observaciones: `📌 OBSERVACIONES DEL SUPERVISOR EMPRESARIAL (Primer Contacto):\n${datos.justificacionResultado}`,
          })
          .where(eq(propuestas.id, prop.id));

        // Notify Egresado
        await db.insert(notificaciones).values({
          usuarioId: prop.egresadoId,
          tipo: "informe_primer_contacto_modificaciones",
          mensaje: `El supervisor empresarial solicitó ajustes en el plan de trabajo de tu propuesta #${prop.numero}. Revisa el apartado de observaciones.`,
        });
      } else if (resultadoValidacion === "rechazada") {
        await db
          .update(propuestas)
          .set({
            estado: "rechazada",
            observaciones: `🔴 PROPUESTA RECHAZADA POR EL SUPERVISOR EMPRESARIAL:\n${datos.justificacionResultado}`,
          })
          .where(eq(propuestas.id, prop.id));

        // Notify Egresado
        await db.insert(notificaciones).values({
          usuarioId: prop.egresadoId,
          tipo: "informe_primer_contacto_rechazado",
          mensaje: `Tu propuesta #${prop.numero} ha sido rechazada por el supervisor empresarial. El Trabajo de Graduación entra en estado suspendido.`,
        });
      }
    }

    // F3b: si era lo último que faltaba (y ya pasaron los 21 días), la ejecución inicia sola.
    const { iniciarSiCorresponde } = await import("@/lib/inicioEjecucionServidor");
    await iniciarSiCorresponde([informe.propuestaId]).catch((e) => console.error("Inicio automático:", e));

    revalidatePath(`/asesor/propuestas/${informe.propuestaId}`);
    return { success: true };
  } catch (err: any) {
    console.error("Error al enviar informe primer contacto:", err);
    return { success: false, error: err.message || "Error al enviar el informe" };
  }
}

export async function anularInformePrimerContacto(
  informeId: number,
  motivoAnulacion: string
) {
  try {
    const session = await getSession();
    if (!session || !session.userId || (session.rol !== "coordinador" && session.rol !== "admin" && session.rol !== "decanato")) {
      return { success: false, error: "No tiene permisos para anular este informe." };
    }

    if (!motivoAnulacion || motivoAnulacion.trim().length < 5) {
      return { success: false, error: "Debe ingresar una justificación válida para la anulación." };
    }

    await db
      .update(informesPrimerContacto)
      .set({
        estado: "anulado",
        anuladoPor: session.userId,
        anuladoEn: new Date(),
        motivoAnulacion: motivoAnulacion,
        actualizadoEn: new Date(),
      })
      .where(eq(informesPrimerContacto.id, informeId));

    revalidatePath(`/coordinador`);
    return { success: true };
  } catch (err: any) {
    console.error("Error al anular informe:", err);
    return { success: false, error: err.message || "Error al anular informe" };
  }
}

export async function uploadEvidenciaInformePrimerContacto(
  informeId: number,
  formData: FormData
) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoPrimerContacto(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId) {
      return { success: false, error: "No autenticado" };
    }

    const rawFile = formData.get("archivo") || formData.get("file");
    if (!rawFile || typeof rawFile === "string") {
      return { success: false, error: "Debe seleccionar un archivo válido." };
    }

    const archivo = rawFile as File;

    if (archivo.size > 12 * 1024 * 1024) {
      return { success: false, error: "El archivo excede el tamaño máximo permitido de 12MB." };
    }

    const arrayBuffer = await archivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");
    const mimeType = archivo.type || "application/octet-stream";
    const archivoUrl = `data:${mimeType};base64,${base64}`;

    const [newEvidencia] = await db
      .insert(evidenciasInformePrimerContacto)
      .values({
        informeId,
        nombreArchivo: archivo.name,
        archivoUrl,
        subidoEn: new Date(),
      })
      .returning();

    // Actualizar también campo legacy evidenciaUrls en informesPrimerContacto para retrocompatibilidad
    const [informe] = await db
      .select()
      .from(informesPrimerContacto)
      .where(eq(informesPrimerContacto.id, informeId))
      .limit(1);

    if (informe) {
      const currentUrls = Array.isArray(informe.evidenciaUrls)
        ? (informe.evidenciaUrls as string[])
        : [];
      await db
        .update(informesPrimerContacto)
        .set({
          evidenciaUrls: [...currentUrls, archivoUrl],
          actualizadoEn: new Date(),
        })
        .where(eq(informesPrimerContacto.id, informeId));
    }

    return { success: true, evidencia: newEvidencia };
  } catch (err: any) {
    console.error("Error al subir evidencia:", err);
    return { success: false, error: err.message || "Error al subir evidencia" };
  }
}

export async function deleteEvidenciaInformePrimerContacto(
  evidenciaId: number,
  informeId: number
) {
  try {
    // F4 (FECHAS_CRITICAS_COHORTE.md): retraso técnico o fuera de proceso sin autorización.
    const bloqueoF4 = await trabajoHabilitadoPrimerContacto(informeId);
    if (bloqueoF4) return { success: false as const, error: bloqueoF4 };
    const session = await getSession();
    if (!session || !session.userId) {
      return { success: false, error: "No autenticado" };
    }

    const [evidencia] = await db
      .select()
      .from(evidenciasInformePrimerContacto)
      .where(eq(evidenciasInformePrimerContacto.id, evidenciaId))
      .limit(1);

    if (!evidencia) {
      return { success: false, error: "Evidencia no encontrada." };
    }

    await db
      .delete(evidenciasInformePrimerContacto)
      .where(eq(evidenciasInformePrimerContacto.id, evidenciaId));

    // Sincronizar campo legacy
    const [informe] = await db
      .select()
      .from(informesPrimerContacto)
      .where(eq(informesPrimerContacto.id, informeId))
      .limit(1);

    if (informe && Array.isArray(informe.evidenciaUrls)) {
      const currentUrls = informe.evidenciaUrls as string[];
      const updatedUrls = currentUrls.filter((url) => url !== evidencia.archivoUrl);
      await db
        .update(informesPrimerContacto)
        .set({ evidenciaUrls: updatedUrls, actualizadoEn: new Date() })
        .where(eq(informesPrimerContacto.id, informeId));
    }

    return { success: true };
  } catch (err: any) {
    console.error("Error al eliminar evidencia:", err);
    return { success: false, error: err.message || "Error al eliminar evidencia" };
  }
}

/**
 * PC4 (specs/PRIMER_CONTACTO_AJUSTES.md): el asesor marca una fecha acordada (visita o carta) como hecha, o lo deshace.
 * Solo el asesor de la propuesta y solo en un informe enviado; cambia `hechaEn` dentro de `acuerdos`.
 */
export async function marcarFechaAcordada(informeId: number, clave: ClaveFechaAcordada, hecha: boolean) {
  const session = await getSession();
  if (!session || session.rol !== "asesor") return { success: false as const, error: "Solo el asesor puede marcar sus fechas acordadas." };
  if (clave !== "visita" && clave !== "carta") return { success: false as const, error: "Fecha no válida." };
  const [fila] = await db
    .select({ estado: informesPrimerContacto.estado, acuerdos: informesPrimerContacto.acuerdos, asesorId: propuestas.asesorId })
    .from(informesPrimerContacto)
    .innerJoin(propuestas, eq(propuestas.id, informesPrimerContacto.propuestaId))
    .where(eq(informesPrimerContacto.id, informeId))
    .limit(1);
  if (!fila || fila.asesorId !== session.userId) return { success: false as const, error: "Este proceso no es tuyo." };
  if (fila.estado !== "enviado" || !fila.acuerdos) return { success: false as const, error: "El informe no tiene fechas acordadas." };
  const acuerdos = leerAcuerdos(fila.acuerdos);
  if (!acuerdos[clave].fecha) return { success: false as const, error: "Esa fecha no se acordó." };
  acuerdos[clave].hechaEn = hecha ? hoyISOElSalvador() : "";
  await db.update(informesPrimerContacto).set({ acuerdos, actualizadoEn: new Date() }).where(eq(informesPrimerContacto.id, informeId));
  revalidatePath("/asesor");
  return { success: true as const };
}
