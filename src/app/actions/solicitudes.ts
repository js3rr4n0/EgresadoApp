"use server";

import { db } from "@/lib/db";
import { solicitudesEmpresa, empresas, supervisores, historialEmpresas, propuestas, usuarios, notificaciones } from "@/lib/schema";
import { and, eq, isNull } from "drizzle-orm";
import { getSession } from "@/lib/session";
import { revalidatePath } from "next/cache";

/** D2: `mensaje` es obligatorio al aprobar una carta «sin supervisor empresarial» (queda como constancia). */
export async function aprobarSolicitudEmpresa(solicitudId: number, mensaje?: string) {
  const session = await getSession();
  // D8: también el coordinador, solo para las de sus propuestas y no las de la carta (las valida la administración)
  if (!session || (session.rol !== "admin" && session.rol !== "decanato" && session.rol !== "coordinador")) {
    return { success: false, error: "No autorizado" };
  }

  try {
    const solicitud = await db.query.solicitudesEmpresa.findFirst({
      where: eq(solicitudesEmpresa.id, solicitudId)
    });
    
    if (!solicitud) return { success: false, error: "Solicitud no encontrada" };
    if (solicitud.estado !== "pendiente") return { success: false, error: "La solicitud ya fue procesada" };
    if (session.rol === "coordinador") {
      const { puedeAtenderPropuesta } = await import("@/lib/cambioAsesorServidor");
      if (solicitud.tipo === "carta" || solicitud.tipo === "datos_alumno" || !(await puedeAtenderPropuesta(session, solicitud.propuestaId))) {
        return { success: false, error: "No autorizado" };
      }
    }

    const data = solicitud.datos as any;

    // R5: firmantes o supervisor nuevos de la carta, o «sin supervisor empresarial». No cambia el estado de la propuesta.
    if (solicitud.tipo === "carta") {
      if (!solicitud.empresaId && data?.solicitudEmpresaId) {
        return { success: false, error: "Estas personas se aprueban junto con la empresa nueva: aprueba primero la solicitud de la empresa." };
      }
      const { MIN_MOTIVO } = await import("@/lib/personasCarta");
      if (data?.sinSupervisor && (mensaje ?? "").trim().length < MIN_MOTIVO) {
        return { success: false, error: `Escribe el mensaje de aprobación sin supervisor (al menos ${MIN_MOTIVO} caracteres): lo verán el coordinador y el asesor.` };
      }
      const { aprobarSolicitudCarta } = await import("@/lib/solicitudCartaServidor");
      await aprobarSolicitudCarta(solicitud, session.userId, mensaje);
      revalidatePath("/admin/empresas");
      revalidatePath("/admin", "layout");
      revalidatePath("/egresado/redactar");
      return { success: true };
    }

    if (solicitud.tipo === "datos_alumno") {
      let egresadoId = data?.egresadoId;
      if (!egresadoId && solicitud.propuestaId) {
        const prop = await db.query.propuestas.findFirst({ where: eq(propuestas.id, solicitud.propuestaId) });
        if (prop) egresadoId = prop.egresadoId;
      }

      const nuevosNombre = data?.nuevos?.nombreCompleto || data?.nombrePropuesto;
      const nuevosCarnet = data?.nuevos?.carnet || data?.carnetPropuesto;

      if (egresadoId && (nuevosNombre || nuevosCarnet)) {
        const updateObj: any = {};
        if (nuevosNombre && nuevosNombre.trim()) updateObj.nombreCompleto = nuevosNombre.trim();
        if (nuevosCarnet && nuevosCarnet.trim()) updateObj.carnet = nuevosCarnet.trim();

        if (Object.keys(updateObj).length > 0) {
          // Update the central usuarios table so the change reflects everywhere across the entire database
          await db.update(usuarios).set(updateObj).where(eq(usuarios.id, egresadoId));
        }

        // Create notification for student
        await db.insert(notificaciones).values({
          usuarioId: egresadoId,
          tipo: "solicitud_aprobada",
          mensaje: `¡Buenas noticias! Tu solicitud de corrección de datos personales (${nuevosNombre || ""}, ${nuevosCarnet || ""}) fue APROBADA por el Decanato/Administración. Tus nuevos datos ya fueron aplicados en todo el sistema.`,
        });
      }

      await db.update(solicitudesEmpresa)
        .set({ estado: "aprobada", revisadoPor: session.userId, revisadoEn: new Date() })
        .where(eq(solicitudesEmpresa.id, solicitudId));

      if (solicitud.propuestaId) {
        await db.update(propuestas).set({
          bloqueada: false,
          estado: "redactando"
        }).where(eq(propuestas.id, solicitud.propuestaId));
      }

      revalidatePath("/admin/solicitudes");
    revalidatePath("/admin", "layout");
      revalidatePath("/egresado");
      revalidatePath("/egresado/redactar");
      revalidatePath("/coordinador");
      revalidatePath("/decanato");
      revalidatePath("/asesor");
      return { success: true };
    }

    let targetEmpresaId = solicitud.empresaId || data?.empresa?.targetEmpresaId;
    let targetSupervisorId = null;

    const isUpdate = solicitud.tipo === "actualizacion" || !!targetEmpresaId;

    if (!isUpdate) {
      // 1. Create company
      const newEmpresas = await db.insert(empresas).values({
        nombre: (data.empresa.nombre || "").replace(/(\s*\((Matriz|Sucursal[^)]*)\))+$/gi, "").trim(),
        area: data.empresa.area,
        descripcion: data.empresa.descripcion,
        antecedentes: data.empresa.antecedentes,
        direccion: data.empresa.direccion,
        mapaUrl: data.empresa.mapaUrl || null,
        organigramaUrl: data.empresa.organigramaUrl || null,
        habilitada: true,
        verificada: true,
      }).returning({ id: empresas.id });
      targetEmpresaId = newEmpresas[0].id;

      if (data.empresa.organigramaUrl) {
        const { organigramasEmpresa } = await import("@/lib/schema");
        await db.insert(organigramasEmpresa).values({
          empresaId: targetEmpresaId,
          url: data.empresa.organigramaUrl,
        });
      }

      // 2. Insert Supervisor (recorrido integral, H29): solo si la solicitud lo trae; antes se creaba uno vacío.
      if (data.supervisor?.nombres?.trim()) {
      const newSupervisores = await db.insert(supervisores).values({
        empresaId: targetEmpresaId,
        nombres: data.supervisor.nombres,
        apellidos: data.supervisor.apellidos,
        cargo: data.supervisor.cargo,
        especialidad: data.supervisor.especialidad,
        telefono: data.supervisor.telefono,
        correo: data.supervisor.correo,
        titulo: data.supervisor.titulo || null,
      }).returning({ id: supervisores.id });
      targetSupervisorId = newSupervisores[0].id;
      }

      // 3. Create historial
      const cambiosPayload = JSON.parse(JSON.stringify({ type: "create", data }));
      await db.insert(historialEmpresas).values({
        empresaId: targetEmpresaId,
        adminId: session.userId,
        cambios: cambiosPayload
      });
    } else {
      // It's an update
      if (!targetEmpresaId) return { success: false, error: "Falta ID de empresa a actualizar" };
      
      const existingEmpresa = await db.query.empresas.findFirst({ where: eq(empresas.id, targetEmpresaId) });
      
      const targetSucursalId = data.empresa?.targetSucursalId;
      
      // Update company fields if company data is provided in request
      if (data.empresa && (data.empresa.nombre || data.empresa.area || data.empresa.direccion || data.empresa.descripcion || data.empresa.mapaUrl || data.empresa.organigramaUrl || data.empresa.antecedentes)) {
        const updateData: any = {
          verificada: true,
          habilitada: true,
          actualizadaEn: new Date()
        };
        if (data.empresa.nombre) {
          const cleanNombre = data.empresa.nombre.replace(/(\s*\((Matriz|Sucursal[^)]*)\))+$/gi, "").trim();
          if (cleanNombre) updateData.nombre = cleanNombre;
        }
        if (data.empresa.area && data.empresa.area.trim() !== "") updateData.area = data.empresa.area;
        if (data.empresa.organigramaUrl && data.empresa.organigramaUrl.trim() !== "") {
          updateData.organigramaUrl = data.empresa.organigramaUrl;
          const { organigramasEmpresa } = await import("@/lib/schema");
          await db.insert(organigramasEmpresa).values({
            empresaId: targetEmpresaId,
            url: data.empresa.organigramaUrl,
          });
        }
        
        if (!targetSucursalId) {
          if (data.empresa.descripcion && data.empresa.descripcion.trim() !== "") updateData.descripcion = data.empresa.descripcion;
          if (data.empresa.antecedentes && data.empresa.antecedentes.trim() !== "") updateData.antecedentes = data.empresa.antecedentes;
          if (data.empresa.direccion && data.empresa.direccion.trim() !== "") updateData.direccion = data.empresa.direccion;
          if (data.empresa.mapaUrl && data.empresa.mapaUrl.trim() !== "") updateData.mapaUrl = data.empresa.mapaUrl;
        }
        
        await db.update(empresas).set(updateData).where(eq(empresas.id, targetEmpresaId));

        if (targetSucursalId) {
          const { sucursales } = await import("@/lib/schema");
          const sucursalUpdate: any = {};
          if (data.empresa.direccion && data.empresa.direccion.trim() !== "") sucursalUpdate.direccion = data.empresa.direccion;
          if (data.empresa.mapaUrl && data.empresa.mapaUrl.trim() !== "") sucursalUpdate.mapaUrl = data.empresa.mapaUrl;
          if (data.empresa.descripcion && data.empresa.descripcion.trim() !== "") sucursalUpdate.descripcion = data.empresa.descripcion;
          if (data.empresa.antecedentes && data.empresa.antecedentes.trim() !== "") sucursalUpdate.antecedentes = data.empresa.antecedentes;
          
          if (Object.keys(sucursalUpdate).length > 0) {
            await db.update(sucursales).set(sucursalUpdate).where(eq(sucursales.id, targetSucursalId));
          }
        }
      }

      // Supervisor handling (update existing vs create new vs keep untouched)
      const existingSupId = data.supervisor?.targetSupervisorId;

      if (existingSupId) {
        // Update existing supervisor in-place
        const updateSupObj: any = {
          actualizadoEn: new Date(),
        };
        if (data.supervisor.nombres !== undefined && data.supervisor.nombres.trim() !== "") updateSupObj.nombres = data.supervisor.nombres.trim();
        if (data.supervisor.apellidos !== undefined && data.supervisor.apellidos.trim() !== "") updateSupObj.apellidos = data.supervisor.apellidos.trim();
        if (data.supervisor.cargo !== undefined) updateSupObj.cargo = data.supervisor.cargo || null;
        if (data.supervisor.especialidad !== undefined) updateSupObj.especialidad = data.supervisor.especialidad || null;
        if (data.supervisor.telefono !== undefined) updateSupObj.telefono = data.supervisor.telefono || null;
        if (data.supervisor.correo !== undefined) updateSupObj.correo = data.supervisor.correo || null;
        if (data.supervisor.titulo !== undefined) updateSupObj.titulo = data.supervisor.titulo || null;
        if (targetSucursalId || data.supervisor.targetSucursalId) {
          updateSupObj.sucursalId = targetSucursalId || data.supervisor.targetSucursalId || null;
        }

        await db.update(supervisores).set(updateSupObj).where(eq(supervisores.id, existingSupId));
        targetSupervisorId = existingSupId;
      } else if (data.supervisor && data.supervisor.nombres && data.supervisor.nombres.trim() !== "") {
        if (!data.supervisor.apellidos || data.supervisor.apellidos.trim() === "") {
          return { success: false, error: "El supervisor a registrar requiere apellidos válidos (no pueden quedar vacíos)." };
        }
        // Insert new supervisor
        const newSupervisores = await db.insert(supervisores).values({
          empresaId: targetEmpresaId,
          sucursalId: targetSucursalId || data.supervisor.targetSucursalId || null,
          nombres: data.supervisor.nombres.trim(),
          apellidos: data.supervisor.apellidos.trim(),
          cargo: data.supervisor.cargo || null,
          especialidad: data.supervisor.especialidad || null,
          telefono: data.supervisor.telefono || null,
          correo: data.supervisor.correo || null,
          titulo: data.supervisor.titulo || null,
        }).returning({ id: supervisores.id });
        targetSupervisorId = newSupervisores[0].id;
      }

      const cambiosPayload = JSON.parse(JSON.stringify({ type: "update", before: existingEmpresa, after: data, targetSucursalId }));
      await db.insert(historialEmpresas).values({
        empresaId: targetEmpresaId,
        adminId: session.userId,
        cambios: cambiosPayload
      });
    }

    // Update solicitud
    await db.update(solicitudesEmpresa)
      .set({ estado: "aprobada", revisadoPor: session.userId, revisadoEn: new Date() })
      .where(eq(solicitudesEmpresa.id, solicitudId));

    // Empresa nueva (EMPRESA_SUPERVISOR_FIRMANTE, pregunta 2): los firmantes y el supervisor que el egresado agregó en la
    // carta quedan en la empresa. La administración los aprueba con ella; «sin supervisor» (necesita su mensaje) y lo que
    // apruebe un coordinador quedan pendientes, ya con la empresa.
    if (!isUpdate && solicitud.propuestaId) {
      const { aprobarSolicitudCarta } = await import("@/lib/solicitudCartaServidor");
      const cartas = await db.select().from(solicitudesEmpresa)
        .where(and(eq(solicitudesEmpresa.propuestaId, solicitud.propuestaId), eq(solicitudesEmpresa.tipo, "carta"), eq(solicitudesEmpresa.estado, "pendiente"), isNull(solicitudesEmpresa.empresaId)));
      for (const c of cartas) {
        const datos = { ...(c.datos as any), empresaId: targetEmpresaId };
        await db.update(solicitudesEmpresa).set({ empresaId: targetEmpresaId, datos }).where(eq(solicitudesEmpresa.id, c.id));
        if (!datos.sinSupervisor && session.rol !== "coordinador") {
          // La propuesta ya tiene la empresa antes de registrar a las personas
          await db.update(propuestas).set({ empresaId: targetEmpresaId }).where(eq(propuestas.id, solicitud.propuestaId));
          await aprobarSolicitudCarta({ ...c, empresaId: targetEmpresaId, datos }, session.userId);
        }
      }
    }

    // Update propuesta to unlock it
    if (solicitud.propuestaId) {
      if (solicitud.tipo === "datos_alumno") {
        await db.update(propuestas).set({
          bloqueada: false,
          estado: "redactando"
        }).where(eq(propuestas.id, solicitud.propuestaId));
      } else {
        const targetSucursalId = data.empresa?.targetSucursalId;
        const updatePropObj: any = {
          empresaId: targetEmpresaId,
          sucursalId: targetSucursalId || null,
          bloqueada: false,
          estado: "redactando"
        };
        if (targetSupervisorId) {
          updatePropObj.supervisorId = targetSupervisorId;
        }

        await db.update(propuestas).set(updatePropObj).where(eq(propuestas.id, solicitud.propuestaId));
      }

      // Notify egresado
      const prop = await db.query.propuestas.findFirst({ where: eq(propuestas.id, solicitud.propuestaId) });
      if (prop) {
        const mensajeNotif = solicitud.tipo === "datos_alumno"
          ? "Tu solicitud de corrección de datos personales ha sido APROBADA. Tu propuesta está desbloqueada."
          : "Tu solicitud de empresa/supervisor ha sido APROBADA por el Administrador. Tu propuesta está desbloqueada.";

        await db.insert(notificaciones).values({
          usuarioId: prop.egresadoId,
          tipo: "solicitud_aprobada",
          mensaje: mensajeNotif,
        });
      }
    }

    revalidatePath("/admin/empresas");
    revalidatePath("/admin/solicitudes");
    revalidatePath("/admin", "layout");
    revalidatePath("/egresado");
    revalidatePath("/egresado/redactar");
    revalidatePath("/coordinador");
    revalidatePath("/decanato");
    revalidatePath("/asesor");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function rechazarSolicitudEmpresa(solicitudId: number, justificacion: string) {
  const session = await getSession();
  // D8: también el coordinador, solo para las de sus propuestas y no las de la carta (las valida la administración)
  if (!session || (session.rol !== "admin" && session.rol !== "decanato" && session.rol !== "coordinador")) {
    return { success: false, error: "No autorizado" };
  }

  try {
    const solicitud = await db.query.solicitudesEmpresa.findFirst({
      where: eq(solicitudesEmpresa.id, solicitudId)
    });
    
    if (!solicitud) return { success: false, error: "Solicitud no encontrada" };
    if (solicitud.estado !== "pendiente") return { success: false, error: "La solicitud ya fue procesada" };
    if (session.rol === "coordinador") {
      const { puedeAtenderPropuesta } = await import("@/lib/cambioAsesorServidor");
      if (solicitud.tipo === "carta" || solicitud.tipo === "datos_alumno" || !(await puedeAtenderPropuesta(session, solicitud.propuestaId))) {
        return { success: false, error: "No autorizado" };
      }
    }

    const data = solicitud.datos as any;

    // R5: solicitud de la carta. No cambia el estado de la propuesta; el egresado corrige en el paso de la carta.
    if (solicitud.tipo === "carta") {
      const { rechazarSolicitudCarta } = await import("@/lib/solicitudCartaServidor");
      await rechazarSolicitudCarta(solicitud, justificacion, session.userId);
      revalidatePath("/admin/empresas");
      revalidatePath("/admin", "layout");
      revalidatePath("/egresado/redactar");
      return { success: true };
    }

    // Empresa nueva rechazada: las personas de la carta que esperaban por ella también (EMPRESA_SUPERVISOR_FIRMANTE)
    if (solicitud.tipo === "nueva" && solicitud.propuestaId) {
      await db.update(solicitudesEmpresa)
        .set({ estado: "rechazada", justificacionRechazo: `Se rechazó la empresa nueva: ${justificacion}`, revisadoPor: session.userId, revisadoEn: new Date() })
        .where(and(eq(solicitudesEmpresa.propuestaId, solicitud.propuestaId), eq(solicitudesEmpresa.tipo, "carta"), eq(solicitudesEmpresa.estado, "pendiente"), isNull(solicitudesEmpresa.empresaId)));
    }

    // Update solicitud to rejected
    await db.update(solicitudesEmpresa)
      .set({ 
        estado: "rechazada", 
        justificacionRechazo: justificacion,
        revisadoPor: session.userId, 
        revisadoEn: new Date() 
      })
      .where(eq(solicitudesEmpresa.id, solicitudId));

    // Notify student
    let egresadoId = data?.egresadoId;
    if (!egresadoId && solicitud.propuestaId) {
      const prop = await db.query.propuestas.findFirst({ where: eq(propuestas.id, solicitud.propuestaId) });
      if (prop) egresadoId = prop.egresadoId;
    }

    if (egresadoId) {
      const isDatos = solicitud.tipo === "datos_alumno";
      const tipoTexto = isDatos ? "corrección de datos personales" : "empresa / supervisor";
      const detalleTexto = isDatos ? " No se realizó ningún cambio a tus datos personales." : "";
      await db.insert(notificaciones).values({
        usuarioId: egresadoId,
        tipo: "solicitud_rechazada",
        mensaje: `Tu solicitud de ${tipoTexto} fue RECHAZADA.${detalleTexto} Motivo: "${justificacion}".`,
      });
    }

    // Unlock propuesta so user can fix and try again
    if (solicitud.propuestaId) {
      await db.update(propuestas).set({
        bloqueada: false,
        estado: "redactando"
      }).where(eq(propuestas.id, solicitud.propuestaId));
    }

    revalidatePath("/admin/empresas");
    revalidatePath("/admin/solicitudes");
    revalidatePath("/admin", "layout");
    revalidatePath("/egresado");
    revalidatePath("/egresado/redactar");
    revalidatePath("/coordinador");
    revalidatePath("/decanato");
    revalidatePath("/asesor");
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

