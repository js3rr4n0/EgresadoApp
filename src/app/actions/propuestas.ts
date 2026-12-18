"use server";

import { db } from "@/lib/db";
import { propuestas, usuarios, carreras, facultades } from "@/lib/schema";
import { eq, asc, desc, and, inArray } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { periodoDelEgresado, primerPeriodoActivo } from "@/lib/cohortes";
import { versionParaNuevaPropuesta } from "@/lib/fichas/fichaDePropuesta";
import { reglaRecepcion } from "@/lib/fechasCohorte";
import { hoyISOElSalvador } from "@/lib/periodosPasantia";
import { reglaEnvioPropuesta } from "@/lib/reglasCohorteServidor";
import type { Modalidad } from "@/lib/fichas/tipos";
import { revalidatePath } from "next/cache";
import { motivoNoEditable } from "@/lib/propuestaEditable";

export async function getActivePropuesta(targetPropuestaId?: number) {
  const session = await getSession();
  if (!session) return null;

  // 1. Período de la cohorte del egresado (o el activo más reciente para otros roles). Ver lib/cohortes.ts (O4).
  const periodo = session.rol === "egresado" ? await periodoDelEgresado(session.userId) : await primerPeriodoActivo();

  let propuesta = null;
  let targetEgresadoId = session.userId;

  // If a targetPropuestaId is explicitly provided, fetch that proposal directly regardless of role
  if (targetPropuestaId) {
    const [targetProp] = await db
      .select()
      .from(propuestas)
      .where(eq(propuestas.id, targetPropuestaId))
      .limit(1);
    if (targetProp) {
      propuesta = targetProp;
      targetEgresadoId = targetProp.egresadoId;
    }
  }

  // 2. Check for existing proposals owned by egresado user if target not specified
  if (!propuesta && session.rol === "egresado" && periodo) {
    const props = await db
      .select()
      .from(propuestas)
      .where(
        and(
          eq(propuestas.egresadoId, session.userId),
          eq(propuestas.periodoId, periodo.id)
        )
      )
      .orderBy(asc(propuestas.id));

    if (props.length > 0) {
      propuesta = props[0];
    }
  }

  // 3. Check team membership if user doesn't own a proposal directly
  if (!propuesta && session.rol === "egresado") {
    const { integrantesProyecto, usuarios } = await import("@/lib/schema");
    const teamMemberRows = await db
      .select({
        integranteId: integrantesProyecto.id,
        propuesta: propuestas,
        liderNombre: usuarios.nombreCompleto,
        liderCarnet: usuarios.carnet,
      })
      .from(integrantesProyecto)
      .innerJoin(propuestas, eq(integrantesProyecto.propuestaId, propuestas.id))
      .innerJoin(usuarios, eq(propuestas.egresadoId, usuarios.id))
      .where(
        and(
          eq(integrantesProyecto.egresadoId, session.userId),
          eq(integrantesProyecto.estado, "aceptado")
        )
      )
      .limit(1);

    if (teamMemberRows.length > 0) {
      propuesta = teamMemberRows[0].propuesta;
      targetEgresadoId = propuesta.egresadoId;
    }
  }

  // 4. Return error if no proposal exists or specified
  if (!propuesta) {
    return { error: "No se encontró ninguna propuesta activa o vinculada." };
  }

  // Calculate user proposals and index
  const userProps = await db
    .select()
    .from(propuestas)
    .where(eq(propuestas.egresadoId, targetEgresadoId))
    .orderBy(asc(propuestas.id));

  const currentPropIndex = userProps.findIndex((p) => p.id === propuesta!.id);
  const displayNumero = currentPropIndex !== -1 ? currentPropIndex + 1 : (propuesta.numero || 1);
  const propuestaConNumero = { ...propuesta, numero: displayNumero };

  const submittedIndex = userProps.findIndex((p) => p.estado === "enviada" || p.estado === "aprobada");
  const isAnySubmitted = submittedIndex !== -1;
  const isCurrentSubmitted = propuesta.estado === "enviada" || propuesta.estado === "aprobada";

  // 5. Fetch Student User details for Portada
  const userRows = await db
    .select({
      nombreCompleto: usuarios.nombreCompleto,
      carnet: usuarios.carnet,
      carrera: carreras.nombre,
      tituloCarrera: carreras.titulo,
      facultad: facultades.nombre,
    })
    .from(usuarios)
    .leftJoin(carreras, eq(usuarios.carreraId, carreras.id))
    .leftJoin(facultades, eq(usuarios.facultadId, facultades.id))
    .where(eq(usuarios.id, targetEgresadoId))
    .limit(1);

  const userDetails = userRows[0];
  const mesEnvio = new Intl.DateTimeFormat('es-SV', { month: 'long' }).format(new Date());

  return {
    propuesta: propuestaConNumero,
    userDetails,
    mesEnvio,
    periodo,
    isLeader: targetEgresadoId === session.userId,
    memberInfo: null,
    allPropuestas: userProps,
    isAnySubmitted,
    isCurrentSubmitted,
    submittedPropNumber: submittedIndex !== -1 ? submittedIndex + 1 : null,
  };
}

export async function updatePortada(formData: FormData) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  const nombreCompleto = formData.get("nombreCompleto") as string;
  const carnet = formData.get("carnet") as string;
  
  if (nombreCompleto || carnet) {
    const updateData: any = {};
    if (nombreCompleto) updateData.nombreCompleto = nombreCompleto;
    if (carnet) updateData.carnet = carnet;
    
    await db.update(usuarios).set(updateData).where(eq(usuarios.id, session.userId));
  }

  revalidatePath("/egresado");
  return { success: true };
}

export async function initPropuesta(tipo: string) {
  try {
    const session = await getSession();
    if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

    const periodo = await periodoDelEgresado(session.userId);
    if (!periodo) return { success: false, error: "No hay periodo activo actualmente." };

    // F3 (FECHAS_CRITICAS_COHORTE.md): solo entre la fecha 1 y la 2 de la cohorte, en la hora de El Salvador.
    const fueraDeRecepcion = reglaRecepcion(periodo, hoyISOElSalvador(), "iniciar");
    if (fueraDeRecepcion) return { success: false, error: fueraDeRecepcion };

    const props = await db
      .select()
      .from(propuestas)
      .where(
        and(
          eq(propuestas.egresadoId, session.userId),
          eq(propuestas.periodoId, periodo.id)
        )
      )
      .orderBy(asc(propuestas.id));

    const submittedStates = [
      "enviada",
      "coordinador_asignado",
      "aprobada",
      "primer_contacto_completado",
      "en_ejecucion"
    ];

    // If user has any proposal currently submitted to academic evaluation, block creating a new one
    const activeSubmitted = props.find(
      (p) =>
        submittedStates.includes(p.estado) ||
        (p.coordinadorId !== null && !["rechazada", "anulada", "redactando", "pend_revision_datos", "pend_empresa_nueva"].includes(p.estado)) ||
        (p.asesorId !== null && !["rechazada", "anulada", "redactando", "pend_revision_datos", "pend_empresa_nueva"].includes(p.estado))
    );
    if (activeSubmitted) {
      return {
        success: false,
        error: `Ya tienes la Propuesta #${activeSubmitted.id} en proceso de evaluación, con coordinador/asesor asignado o enviada. No puedes crear nuevas propuestas mientras una esté activa.`,
      };
    }

    if (props.length >= 3) {
      return { success: false, error: "Has alcanzado el límite máximo de 3 propuestas permitidas." };
    }

    const nextNumero = props.length + 1;
    const defaultTitulo = `Propuesta de ${tipo === 'pasantia' ? 'Pasantía' : tipo === 'proyecto' ? 'Proyecto Específico' : 'Investigación'} #${nextNumero}`;

    // Entrega P2: la propuesta queda ligada a la versión de ficha que le corresponde (null si no hay).
    const fichaVersionId = await versionParaNuevaPropuesta(tipo as Modalidad, session.userId);

    const [newProp] = await db
      .insert(propuestas)
      .values({
        egresadoId: session.userId,
        periodoId: periodo.id,
        tipo,
        numero: nextNumero,
        titulo: defaultTitulo,
        estado: "redactando",
        fichaVersionId,
      })
      .returning();

    revalidatePath("/egresado");
    revalidatePath("/egresado/redactar");
    return { success: true, propuestaId: newProp.id, numero: nextNumero };
  } catch (error: any) {
    console.error("Error initPropuesta:", error);
    return { success: false, error: "Error interno del servidor al crear la propuesta: " + error.message };
  }
}

export async function updateTituloPropuesta(propuestaId: number, titulo: string) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  if (!titulo || !titulo.trim()) {
    return { success: false, error: "El título de la propuesta no puede estar vacío." };
  }

  await db
    .update(propuestas)
    .set({ titulo: titulo.trim() })
    .where(eq(propuestas.id, propuestaId));

  revalidatePath("/egresado");
  revalidatePath("/egresado/redactar");
  return { success: true };
}

export async function updateEmpresa(propuestaId: number, empresaId: number | null, sucursalId: number | null = null) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };
  // EL3: como la carta (FE1), solo el líder con la propuesta en redacción y editable
  const motivo = await motivoNoEditable(propuestaId, session.userId);
  if (motivo) return { success: false, error: motivo };

  // Una empresa deshabilitada no se puede elegir (el formulario ya la muestra tachada); entrega V2.
  if (empresaId) {
    const { empresas } = await import("@/lib/schema");
    const [emp] = await db.select({ habilitada: empresas.habilitada }).from(empresas).where(eq(empresas.id, empresaId));
    if (!emp) return { success: false, error: "La empresa no existe." };
    if (!emp.habilitada) {
      const [actual] = await db.select({ empresaId: propuestas.empresaId }).from(propuestas).where(eq(propuestas.id, propuestaId));
      if (actual?.empresaId !== empresaId) return { success: false, error: "Esta empresa está deshabilitada y no se puede elegir." };
    }
  }

  await db.update(propuestas)
    .set({ empresaId, sucursalId })
    .where(and(eq(propuestas.id, propuestaId), eq(propuestas.egresadoId, session.userId)));
    
  revalidatePath("/egresado/redactar");
  return { success: true };
}

export async function solicitarRevisionEmpresa(propuestaId: number, data: any, mode: "edit_existing" | "create_new") {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  try {
    const { solicitudesEmpresa, notificaciones, usuarios } = await import("@/lib/schema");

    // Force mode to "edit_existing" if targetEmpresaId is present
    const effectiveMode = (data?.empresa?.targetEmpresaId || mode === "edit_existing") ? "edit_existing" : "create_new";

    // 1. Insert request into solicitudes_empresa
    await db.insert(solicitudesEmpresa).values({
      propuestaId,
      empresaId: data.empresa?.targetEmpresaId || null,
      tipo: effectiveMode === "edit_existing" ? "actualizacion" : "nueva",
      datos: data,
      estado: "pendiente"
    });

    // 2. Corrección de una empresa existente: la propuesta espera bloqueada. Empresa nueva (EMPRESA_SUPERVISOR_FIRMANTE,
    //    pregunta 2): se sigue redactando; la carta junta a los firmantes y al supervisor, que se aprueban con la empresa.
    //    Lo elegido de la empresa anterior deja de valer.
    if (effectiveMode === "edit_existing") {
      await db.update(propuestas)
        .set({ estado: "pend_revision_datos", bloqueada: true })
        .where(and(eq(propuestas.id, propuestaId), eq(propuestas.egresadoId, session.userId)));
    } else {
      const { cartasAceptacion } = await import("@/lib/schema");
      await db.update(propuestas)
        .set({ empresaId: null, sucursalId: null, supervisorId: null })
        .where(and(eq(propuestas.id, propuestaId), eq(propuestas.egresadoId, session.userId)));
      await db.update(cartasAceptacion)
        .set({ firmanteIds: [], supervisorId: null, supTitulo: null, supNombres: null, supApellidos: null, supCargo: null, supTelefono: null, supCorreo: null })
        .where(eq(cartasAceptacion.propuestaId, propuestaId));
    }

    // 3. Create notification for admin & decanato users
    const adminOrDecanatoUsers = await db
      .select()
      .from(usuarios)
      .where(inArray(usuarios.rol, ["decanato", "admin"]));

    const currentUser = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, session.userId)
    });

    const tipoNombre = effectiveMode === "edit_existing" ? "corrección de datos de empresa/supervisor" : "registro de nueva empresa/supervisor";
    const empresaNombre = data.empresa?.nombre ? ` (${data.empresa.nombre})` : "";

    for (const u of adminOrDecanatoUsers) {
      await db.insert(notificaciones).values({
        usuarioId: u.id,
        tipo: effectiveMode === "edit_existing" ? "solicitud_empresa_actualizacion" : "solicitud_empresa_nueva",
        mensaje: `El egresado ${currentUser?.nombreCompleto || "Egresado"} (Carnet: ${currentUser?.carnet || "N/A"}) ha enviado una solicitud de ${tipoNombre}${empresaNombre}.`,
      });
    }

    revalidatePath("/egresado/redactar");
    revalidatePath("/admin/solicitudes");
    revalidatePath("/admin", "layout");
    return { success: true };
  } catch (error: any) {
    console.error("Error soliciting revision:", error);
    return { success: false, error: error.message || "Error interno del servidor" };
  }
}

export async function enviarPropuesta(id: number) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  const [prop] = await db.select().from(propuestas).where(and(eq(propuestas.id, id), eq(propuestas.egresadoId, session.userId))).limit(1);
  if (!prop) return { success: false, error: "Propuesta no encontrada o no eres el coordinador." };

  // Mismas condiciones con las que el asistente permite editar (egresado/redactar/page.tsx: isFormLocked)
  if (prop.estado !== "redactando" || prop.bloqueada) {
    return { success: false, error: "Esta propuesta no se puede enviar en su estado actual." };
  }
  const otrasEnCurso = await db
    .select({ id: propuestas.id })
    .from(propuestas)
    .where(
      and(
        eq(propuestas.egresadoId, session.userId),
        inArray(propuestas.estado, ["enviada", "coordinador_asignado", "aprobada", "primer_contacto_completado", "en_ejecucion"])
      )
    );
  if (otrasEnCurso.some((p) => p.id !== id)) {
    return { success: false, error: "Ya tienes otra propuesta enviada o en curso; las demás quedan bloqueadas." };
  }
  // F3 / D2: el primer envío, dentro de la recepción; un reenvío (después de un rechazo), hasta la fecha 3.
  const fueraDeFecha = await reglaEnvioPropuesta(id);
  if (fueraDeFecha) return { success: false, error: fueraDeFecha };

  // Pasos nuevos de la ficha (texto, imagen, archivo, enlace, lista): el asistente no deja avanzar sin ellos, pero el
  // envío lo valida otra vez por si la ficha o la respuesta cambiaron.
  const faltaEspacio = await espacioFichaIncompleto(id);
  if (faltaEspacio) return { success: false, error: faltaEspacio };

  // Empresa nueva o corrección de empresa todavía sin revisar (EMPRESA_SUPERVISOR_FIRMANTE, pregunta 2)
  {
    const { solicitudesEmpresa } = await import("@/lib/schema");
    const [pend] = await db.select({ id: solicitudesEmpresa.id }).from(solicitudesEmpresa)
      .where(and(eq(solicitudesEmpresa.propuestaId, id), eq(solicitudesEmpresa.estado, "pendiente"), inArray(solicitudesEmpresa.tipo, ["nueva", "actualizacion", "modificacion"])));
    if (pend) return { success: false, error: "La administración todavía no aprueba la empresa de la propuesta." };
  }

  // For team collaboration proposals (proyecto / investigacion), run pre-flight checks & ratification verification (§10 & §8)
  if (prop.tipo === "proyecto" || prop.tipo === "investigacion") {
    const { verificarCapacidadEnvio, ratificarPropuesta } = await import("@/app/actions/proyecto");
    // H15: en trabajo individual enviar la propuesta es la ratificación; no hace falta un paso aparte.
    const { integrantesDePropuesta } = await import("@/lib/fichas/fichaDePropuesta");
    if ((await integrantesDePropuesta(id)) === 1) await ratificarPropuesta(id);
    const checkRes = await verificarCapacidadEnvio(id);
    if (!checkRes.puedeEnviar) {
      return {
        success: false,
        error: checkRes.errores[0] || "No se cumplen las condiciones para enviar la propuesta.",
      };
    }
  } else {
    // Individual verification
    const { documentosEgresado } = await import("@/lib/schema");
    const docs = await db.select().from(documentosEgresado).where(eq(documentosEgresado.egresadoId, session.userId));
    
    const hasServicio = docs.some(d => d.tipo === "servicio_social");
    const hasNotas = docs.some(d => d.tipo === "certificacion_notas");
    const hasPago = docs.some(d => d.tipo === "pago_tg");

    if (!hasServicio || !hasNotas || !hasPago) {
      return { success: false, error: "Para enviar la propuesta debes subir los tres documentos obligatorios: comprobante de inscripción del trabajo de graduación, constancia de servicio social y certificación global de notas." };
    }
    // Firmantes y supervisor de la carta elegidos y validados, como en proyecto e investigación (EMPRESA_SUPERVISOR_FIRMANTE, E2)
    const { estadoPersonasCartaDe } = await import("@/lib/personasCartaServidor");
    const estado = await estadoPersonasCartaDe(id).catch(() => null);
    if (estado?.pendiente) return { success: false, error: "Carta de aceptación: la administración todavía no valida los firmantes o el supervisor nuevos (o la falta de supervisor)." };
    if (estado && !estado.listo) return { success: false, error: "Carta de aceptación: elige los firmantes y el supervisor empresarial (o «Sin supervisor empresarial»)." };
  }

  const now = new Date();

  // Update proposal status
  await db.update(propuestas)
    .set({ estado: "enviada", enviadaEn: now })
    .where(and(eq(propuestas.id, id), eq(propuestas.egresadoId, session.userId)));

  // El envío queda en el historial de la propuesta, como los demás cambios de estado.
  const { historialEstados } = await import("@/lib/schema");
  await db.insert(historialEstados).values({ propuestaId: id, de: prop.estado, a: "enviada", usuarioId: session.userId });

  // AU4 (specs/ROL_AUDITOR.md): copia congelada de la propuesta en su primer envío, para el expediente del auditor.
  const { guardarPropuestaOriginal } = await import("@/lib/expedienteWord");
  await guardarPropuestaOriginal(id);

  // Save official PDF snapshot record in database
  const { documentosPropuesta } = await import("@/lib/schema");
  try {
    await db.insert(documentosPropuesta).values({
      propuestaId: id,
      tipo: "pdf_oficial_enviado",
      archivoUrl: `/egresado/redactar/imprimir?id=${id}`,
      nombreArchivo: `Propuesta_Oficial_${id}.pdf`,
      subidoEn: now,
    });
  } catch (err) {
    console.log("PDF snapshot record creation handled:", err);
  }

  // CR8: si el beneficiario es la universidad, pasa primero por la preaprobación del Decano
  const { asegurarPreaprobacion } = await import("@/lib/preaprobacionServidor");
  await asegurarPreaprobacion(id);

  revalidatePath("/egresado");
  revalidatePath("/egresado/redactar");
  return { success: true };
}

export async function reenviarPropuestaAjustada(id: number) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  const [prop] = await db.select().from(propuestas).where(and(eq(propuestas.id, id), eq(propuestas.egresadoId, session.userId))).limit(1);
  if (!prop) return { success: false, error: "Propuesta no encontrada." };

  // F3 / D2: los reenvíos con ajustes siguen hasta la fecha 3 (o con una aprobación fuera de fecha autorizada).
  const fueraDeFecha = await reglaEnvioPropuesta(id, true);
  if (fueraDeFecha) return { success: false, error: fueraDeFecha };

  // R3/R4: también al reenviar con ajustes, cada apartado y el total necesitan al menos 75 % de fortaleza
  const { fortalezaDePropuesta } = await import("@/lib/fortalezaServidor");
  const { UMBRAL_FORTALEZA } = await import("@/lib/fortaleza");
  const fortaleza = await fortalezaDePropuesta(id).catch(() => null);
  const debiles = fortaleza?.elementos.filter((e) => e.porcentaje < UMBRAL_FORTALEZA) ?? [];
  if (debiles.length) {
    return { success: false, error: `Fortaleza insuficiente: ${debiles.map((e) => `${e.titulo} (${e.porcentaje} %)`).join(", ")}. Cada apartado necesita al menos ${UMBRAL_FORTALEZA} %.` };
  }
  if (fortaleza?.porcentaje != null && fortaleza.porcentaje < UMBRAL_FORTALEZA) {
    return { success: false, error: `La fortaleza total de la propuesta es ${fortaleza.porcentaje} %; necesita al menos ${UMBRAL_FORTALEZA} %.` };
  }

  const now = new Date();
  const nuevoEstado = prop.coordinadorId ? "coordinador_asignado" : "enviada";

  await db.update(propuestas)
    .set({
      estado: nuevoEstado,
      observaciones: null,
      enviadaEn: now,
    })
    .where(eq(propuestas.id, id));

  const { historialEstados, documentosPropuesta } = await import("@/lib/schema");
  await db.insert(historialEstados).values({
    propuestaId: id,
    de: "redactando",
    a: "ajustes_completados",
    usuarioId: session.userId,
  });

  try {
    await db.insert(documentosPropuesta).values({
      propuestaId: id,
      tipo: `pdf_revisado_${now.getTime()}`,
      archivoUrl: `/egresado/redactar/imprimir?id=${id}`,
      nombreArchivo: `Propuesta_Revisada_${id}.pdf`,
      subidoEn: now,
    });

    if (prop.asesorId) {
      const { notificaciones } = await import("@/lib/schema");
      await db.insert(notificaciones).values({
        usuarioId: prop.asesorId,
        tipo: "propuesta_ajustada",
        mensaje: `El estudiante ha enviado su propuesta ajustada con las correcciones realizadas (Propuesta #${prop.id}).`,
        leida: false,
        creadoEn: now,
      });
    }
  } catch (err) {
    console.log("Adjusted PDF snapshot record creation handled:", err);
  }

  // CR8: una propuesta institucional rechazada en la preaprobación vuelve a pasar por el Decano
  const { asegurarPreaprobacion } = await import("@/lib/preaprobacionServidor");
  await asegurarPreaprobacion(id);

  revalidatePath("/egresado");
  revalidatePath("/egresado/redactar");
  revalidatePath(`/asesor/propuestas/${id}`);
  revalidatePath("/asesor");
  return { success: true, message: "¡Propuesta ajustada reenviada exitosamente a revisión!" };
}

export async function solicitarCorreccionDatosDecanato(formData: FormData) {
  const session = await getSession();
  if (!session || session.rol !== "egresado") return { success: false, error: "No autorizado" };

  const pIdStr = formData.get("propuestaId") as string;
  const propuestaId = pIdStr ? parseInt(pIdStr) : null;
  const nombrePropuesto = formData.get("nombrePropuesto") as string;
  const carnetPropuesto = formData.get("carnetPropuesto") as string;
  const justificacion = formData.get("justificacion") as string;

  if (!nombrePropuesto || !carnetPropuesto) {
    return { success: false, error: "Debes especificar el Nombre y Carnet solicitados." };
  }

  try {
    const { solicitudesEmpresa, notificaciones, usuarios } = await import("@/lib/schema");

    // Fetch current user info for comparisons
    const currentUser = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, session.userId)
    });

    const datosPayload = {
      tipo: "datos_alumno",
      egresadoId: session.userId,
      nombrePropuesto,
      carnetPropuesto,
      justificacion: justificacion || "Sin justificación especificada",
      anteriores: {
        nombreCompleto: currentUser?.nombreCompleto || "N/A",
        carnet: currentUser?.carnet || "N/A"
      },
      nuevos: {
        nombreCompleto: nombrePropuesto,
        carnet: carnetPropuesto
      }
    };

    if (!propuestaId) {
      return { success: false, error: "Debes tener una propuesta iniciada para enviar esta solicitud." };
    }

    await db.insert(solicitudesEmpresa).values({
      propuestaId: propuestaId,
      empresaId: null,
      tipo: "datos_alumno",
      datos: datosPayload,
      estado: "pendiente",
    });

    // Lock proposal waiting for approval
    await db
      .update(propuestas)
      .set({ bloqueada: true, estado: "pend_revision_datos" })
      .where(eq(propuestas.id, propuestaId));

    // Notify Decanato and Admin users
    const adminOrDecanatoUsers = await db
      .select()
      .from(usuarios)
      .where(inArray(usuarios.rol, ["decanato", "admin"]));

    for (const u of adminOrDecanatoUsers) {
      await db.insert(notificaciones).values({
        usuarioId: u.id,
        tipo: "solicitud_correccion_datos",
        mensaje: `El egresado ${currentUser?.nombreCompleto} (Carnet: ${currentUser?.carnet}) ha enviado una solicitud de corrección de datos personales/carnet (${nombrePropuesto}, ${carnetPropuesto}).`,
      });
    }

    revalidatePath("/egresado/redactar");
    revalidatePath("/admin/solicitudes");
    revalidatePath("/admin", "layout");
    return { success: true, message: "Solicitud enviada exitosamente para su revisión por las autoridades." };
  } catch (error: any) {
    console.error("Error al solicitar corrección de datos:", error);
    return { success: false, error: error.message || "Error al procesar la solicitud." };
  }
}

/** Primer paso nuevo de la ficha que no cumple sus reglas (null si todos cumplen o la propuesta no tiene ficha). */
/** El líder y los integrantes que aceptaron, con su nombre (para los elementos propios por integrante). */
async function integrantesConNombre(propuestaId: number): Promise<{ id: number; nombre: string }[]> {
  const { integrantesProyecto } = await import("@/lib/schema");
  const [prop] = await db.select({ egresadoId: propuestas.egresadoId }).from(propuestas).where(eq(propuestas.id, propuestaId));
  if (!prop) return [];
  const [lider] = await db.select({ id: usuarios.id, nombre: usuarios.nombreCompleto }).from(usuarios).where(eq(usuarios.id, prop.egresadoId));
  const otros = await db
    .select({ id: usuarios.id, nombre: usuarios.nombreCompleto })
    .from(integrantesProyecto)
    .innerJoin(usuarios, eq(integrantesProyecto.egresadoId, usuarios.id))
    .where(and(eq(integrantesProyecto.propuestaId, propuestaId), eq(integrantesProyecto.estado, "aceptado")));
  return [...(lider ? [lider] : []), ...otros];
}

async function espacioFichaIncompleto(propuestaId: number): Promise<string | null> {
  const { fichaDePropuesta, espaciosPropuesta } = await import("@/lib/fichas/fichaDePropuesta");
  const { esRecurso, leerItems, problemasRecurso } = await import("@/lib/fichas/elementosRecurso");
  const { respuestasEspacios } = await import("@/lib/schema");
  const ficha = await fichaDePropuesta(propuestaId);
  if (!ficha) return null;
  const filas = await db.select().from(respuestasEspacios).where(eq(respuestasEspacios.propuestaId, propuestaId));
  const respuesta = (id: string) => filas.find((f) => f.espacioId === id)?.contenido ?? "";
  for (const e of espaciosPropuesta(ficha.definicion)) {
    // Campos adicionales del paso (C4), también en los pasos de la fase 1.
    if (e.camposExtra?.length) {
      const { defCamposExtra, claveCamposExtra } = await import("@/lib/fichas/elementosPropios");
      const { problemasRespuestaPropia } = await import("@/lib/fichas/respuestasPropias");
      const problemas = problemasRespuestaPropia(defCamposExtra(e), respuesta(claveCamposExtra(e.id)), []);
      if (problemas.length > 0) return `"${e.titulo}", datos adicionales: ${problemas[0]}`;
    }
    if (e.origenFase1) continue;
    if (e.elemento === "texto") {
      const t = respuesta(e.id).trim();
      const n = t ? t.split(/\s+/).length : 0;
      const min = Number(e.parametros.minPalabras) || 0;
      const max = Number(e.parametros.maxPalabras) || 0;
      if (e.obligatorio && !t) return `Falta el paso "${e.titulo}".`;
      if (t && min > 0 && n < min) return `"${e.titulo}" necesita al menos ${min} palabras.`;
      if (max > 0 && n > max) return `"${e.titulo}" admite hasta ${max} palabras.`;
    } else if (esRecurso(e.elemento)) {
      const r = { ...e, elemento: e.elemento };
      const items = leerItems(r.elemento, respuesta(e.id));
      if (!e.obligatorio && items.length === 0) continue;
      const problemas = problemasRecurso(r, items);
      if (problemas.length > 0) return problemas[0];
    } else if (e.elemento === "propio" && e.propio) {
      // Catálogo editable (C3): por integrante, la parte de cada uno.
      const { problemasRespuestaPropia } = await import("@/lib/fichas/respuestasPropias");
      const integrantes = await integrantesConNombre(propuestaId);
      const problemas = problemasRespuestaPropia(e.propio.definicion, respuesta(e.id), integrantes, e.obligatorio);
      if (problemas.length > 0) return `"${e.titulo}": ${problemas[0]}`;
    }
  }
  return null;
}
