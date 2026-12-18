# Proceso de cierre completo: Decano y Asistencia Académica (17-dic-2026)

Fuente: documento «proceso de cierre.pdf» del usuario (21 páginas, RF-01 a RF-20, RN-01 a RN-14, estados en §8).
Parte de lo ya hecho en `specs/CIERRE_PROCESO.md` (CF1–CF6). El documento pide **no rehacer el módulo**: se revisa lo que
existe y se separan las responsabilidades por etapa.

## 1. Resumen del documento

**Dos flujos:**
- **Completo (proyecto e investigación):** informe final → revisión del asesor → solicitud de presentación de revisión
  → el Decano la programa → convocatoria con confirmación de cada participante → presentación → el asesor sube
  evidencias → el Decano o el Administrador la aprueba o la rechaza (intentos sin límite) → el asesor carga el dictamen
  final → el asesor programa la presentación pública → el egresado la registra → el asesor la aprueba → impresión
  (PDF y Word) → Asistencia Académica recibe el expediente físico → cierre administrativo.
- **Simplificado (pasantía):** informe final → revisión del asesor → revisión institucional del Decano o el
  Administrador (aprueba o rechaza con justificación) → el asesor carga el dictamen final → impresión → entrega física →
  constancia.

**Dos roles nuevos:**
- **Decano:** autoridad de autorización institucional. Tiene una bandeja con 5 categorías: dictámenes de propuesta,
  dictámenes de plan de trabajo, dictámenes finales, presentaciones de revisión y solicitudes de baja. Además preaprueba
  las propuestas cuyo beneficiario es la universidad.
- **Asistencia Académica:** último control administrativo. Tiene una bandeja de procesos con finalización académica,
  dividida en «Pendientes de entrega» y «Entregados». Marca la entrega, genera la constancia, ve indicadores y da
  seguimiento a las fechas límite.

**Dos conceptos de fin:**
- **Finalización académica:** se cumplieron las etapas académicas y se habilita la impresión.
- **Cierre administrativo:** Asistencia Académica confirma la entrega física. Solo entonces el proceso queda
  **«Finalizado exitosamente»**.

**Se omite por ahora:** RF-12, firma electrónica.

## 2. Lo que ya existe y lo que cambia (revisado en el código)

Nota de nombres: en la base, `decanato` es hoy el **Administrador de facultad** (`src/lib/rolesNombres.ts`). El
Decano del documento es otra persona y otro rol. El código nuevo será `decano`, para no confundirlo con `decanato`.

| # | Etapa del documento | Hoy | Clasificación |
|---|---|---|---|
| 1–2 | Informe final y revisión del asesor | CF1, informe por capítulos y documentos firmados | **Hecho** |
| 3 | Solicitud de presentación de revisión al Decano (RF-01) | No hay solicitud: el coordinador fija la fecha cuando quiere | **Nuevo** |
| 4 | El Decano programa y los participantes confirman (RF-02) | El coordinador fija fecha, hora y lugar, sin confirmaciones (CF3) | **Ajuste grande**: cambia quién programa; convocatoria nueva |
| 5–6 | Evidencias del asesor y resolución del Decano o el Administrador, con intentos (RF-03, RF-04) | No existe; `presentaciones` es un solo jsonb en `informes_finales_ficha` | **Nuevo**: tabla de intentos |
| 7 | Dictamen final tras aprobar la revisión (RF-05) | El asesor ya lo sube (CF3), pero se habilita con la revisión solo **fijada** | **Ajuste**: depende de la aprobación |
| 8 | El asesor programa la pública (RF-06) | Existe (CF3) con fecha, hora y lugar | **Ajuste**: agregar «público objetivo» y la restricción RN-06 |
| 9 | El egresado registra la pública (RF-07) | Existe (CF4) con los mismos campos | **Hecho**, salvo a quién se envía |
| 10 | El asesor aprueba o devuelve la pública (RF-08) | Se envía a la coordinación, que autoriza la impresión o la devuelve (CF5) | **Ajuste**: pasa al asesor |
| 11 | Impresión en PDF y Word (RF-09) | Existe, con marca de agua hasta la autorización (CF2) | **Ajuste**: agregar la presentación de revisión al documento y habilitarla con la aprobación del asesor |
| 12–13 | Entrega del expediente, constancia y cierre (RF-14 a RF-18) | No existe; hoy `finalizada` se asigna al autorizar la impresión | **Nuevo** (rol Asistencia Académica) |
| P | Pasantía: revisión institucional (RF-19) | El coordinador o la administración escribe el dictamen «en nombre del decanato» y autoriza (CF5) | **Ajuste**: la revisa el Decano o el Administrador, que puede **rechazar**; después el asesor carga el dictamen |
| P | Pasantía: versión del documento (RF-20) | PDF y Word existen | **Ajuste**: control de versión (definitiva o borrador) |
| D | Preaprobación de propuestas institucionales (RF-10) | No existe; tampoco un dato que diga que el beneficiario es la universidad | **Nuevo** |
| D | Bandeja del Decano (RF-11) | No existe | **Nuevo** |
| D | Solicitudes de baja (RF-13) | El asesor solicita y el **coordinador** resuelve (`solicitarBajaProyectoAsesor`, `responderSolicitudBajaCoordinador`) | **Ajuste**: las resuelve el Decano |

## 3. Entregas propuestas (en este orden)

### CR1. Roles Decano y Asistencia Académica
- Roles `decano` y `asistencia_academica`: en la restricción `rol_check`, en `ROLES`, en `NOMBRE_ROL` y en los que solo
  crea el superadministrador.
- Alcance según las preguntas 2 y 3.
- Menú, inicio y protección de rutas (`/decano`, `/asistencia`), con el sistema de diseño.
- Usuarios de prueba en la base de desarrollo.
- Script para la base principal.

### CR2. Presentación de revisión: solicitud, programación y convocatoria (proyecto e investigación)
- Tabla de **intentos de presentación de revisión**: cada intento con su solicitud, convocatoria, evidencias,
  resultado y justificación (RF-04, RN-12).
- Cuando el asesor aprueba el informe final se crea el intento 1 y llega a la bandeja del Decano. El egresado ve
  «Se está solicitando la programación de su presentación de revisión».
- El Decano programa: fecha, hora, lugar o modalidad, participantes y observaciones.
- Cada participante acepta o rechaza en su pantalla. La convocatoria queda confirmada cuando todos aceptan.
- Si alguien rechaza, el Decano cambia la fecha y la reenvía; las convocatorias anteriores quedan en el historial
  (recomendación del documento, pregunta 11).
- Avisos dentro del sistema. El correo queda guardado para el módulo de correo.
- Reemplaza la fecha que hoy fija el coordinador (CF3).

### CR3. Evidencias y resolución de la revisión
- El asesor sube las fotos o capturas, la fecha de realización y observaciones, y las envía a autorizar.
- El Decano o el Administrador aprueba, o rechaza con justificación.
- **Rechazada:** el asesor y el egresado reciben un aviso; el asesor ve «Solicitar nueva fecha de revisión», que crea
  el intento siguiente. Sin límite de intentos; el proceso sigue activo (RN-03, RN-04).
- **Aprobada:** se habilitan el dictamen final y la programación de la pública.
- Línea de tiempo, expediente y «Ver proceso» muestran todos los intentos.

### CR4. Del dictamen a la impresión (proyecto e investigación)
- Dictamen final: se habilita solo con la revisión aprobada (RN-05). La autorización adicional, según la pregunta 7.
- Presentación pública: agregar «público objetivo» y bloquearla mientras la revisión no esté aprobada (RN-06).
- El registro de la pública se envía al **asesor**, que lo aprueba o lo devuelve con observaciones (RF-08, RN-07).
- Con la aprobación del asesor se llega a la **finalización académica**: se quita la marca de agua y se habilita la
  impresión (pregunta 5).
- El documento final incorpora la presentación de revisión aprobada (fecha y evidencias), además de la pública.

### CR5. Pasantía: revisión institucional
- Con el informe final aprobado por el asesor, el caso llega a la bandeja del Decano o el Administrador.
- **Aprueba:** se habilita al asesor para cargar el dictamen final. Con el dictamen, se llega a la finalización
  académica.
- **Rechaza** con justificación: vuelve al asesor y al egresado para corregir, y después pasa otra vez por la revisión
  (RF-19, reglas 3 a 5). Cada revisión queda en el historial.
- Control de versión del documento generado (RF-20): número de versión y marca «Borrador» o «Definitiva».

### CR6. Asistencia Académica
- Bandeja: «Pendientes de entrega» (vista principal) y «Entregados», con nombre, carnet, carrera, modalidad, trabajo,
  fecha de finalización académica y estado de entrega.
- Búsqueda por carnet o nombre y «Marcar como entregado»: guarda quién, cuándo, el egresado y el proceso (RN-11).
- **Constancia de recepción** con número, para imprimir o descargar en PDF.
- Indicadores (finalizados, entregados, pendientes, porcentaje) con filtros por carrera, modalidad y período.
- Fecha límite (fin del período administrativo de la cohorte), «Próximos a vencer», datos de contacto y recordatorio
  por correo.
- Al marcar la entrega, el proceso pasa a **«Finalizado exitosamente»**.

### CR7. Bandeja del Decano y solicitudes de baja
- Bandeja con las 5 categorías y los datos mínimos de RF-11, con contadores en el menú.
- Las solicitudes de baja pasan del coordinador al Decano (pregunta 10).
- Dictámenes de propuesta, de plan de trabajo y finales, según la pregunta 9.

### CR8. Preaprobación de propuestas institucionales
- Dato que marca que el beneficiario es la universidad (pregunta 8).
- Esas propuestas pasan por el Decano antes del flujo actual del superadministrador: aprueba, rechaza o la remite al
  Consejo Directivo. No reemplaza ninguna etapa existente.

### CR9. Demostración y paso de los procesos ya finalizados
- Llevar 75, 76 y 117 por el flujo nuevo con scripts que se puedan restaurar.
- Los procesos que hoy están `finalizada` (75 y 117) pasan a «Pendiente de entrega física» (pregunta 14).
- Scripts para la base principal.

## 4. Estados

Se sigue la recomendación del documento: no se guarda todo en `propuestas.estado`.
- `propuestas.estado` sigue igual hasta `en_ejecucion`, y `finalizada` pasa a significar **finalización académica**.
- El **cierre administrativo** se guarda en una tabla de entregas de expediente. «Finalizado exitosamente» se lee de
  ahí.
- Cada pieza tiene su propio estado (§8.2 del documento):
  - intento de revisión: pendiente, programada, confirmada, realizada, aprobada, rechazada o cancelada;
  - respuesta de cada participante: pendiente, aceptada o rechazada;
  - dictamen final, presentación pública y revisión institucional de pasantía.
- El estado general que se muestra (§8 del documento) se **calcula** a partir de esas piezas, en un módulo puro.

## 5. Preguntas

Cada pregunta trae lo que se hará mientras tanto si no hay respuesta.

| # | Pregunta | Mientras tanto |
|---|---|---|
| 1 | ¿Quién es el «Administrador» del documento: el Administrador de facultad (`decanato`) o el Superadministrador? | Los dos pueden aprobar o rechazar lo que el documento le da al Administrador. |
| 2 | ¿Hay un Decano por facultad? | Sí: cada Decano ve solo los procesos de su facultad. |
| 3 | ¿Asistencia Académica es por facultad o de toda la universidad? | Por facultad, como el Administrador de facultad. |
| 4 | El coordinador hoy fija la revisión y autoriza la impresión. Con el flujo nuevo, ¿solo participa y consulta? | Sí: solo participa en la revisión y ve todo en «Ver proceso». |
| 5 | En proyecto e investigación, ¿la impresión queda habilitada al aprobar el asesor la pública, sin otra autorización? | Sí, como dice RF-08. |
| 6 | ¿El Auditor ve los expedientes desde la finalización académica o solo después de la entrega física? | Desde la finalización académica, como hoy. |
| 7 | Dictamen final: ¿cuándo necesita la «autorización adicional» del Decano o el Administrador (RF-05, paso 4)? | Nunca, por ahora. El Decano lo consulta en «Dictámenes finales». |
| 8 | ¿Cómo sabe el sistema que el beneficiario es la universidad? ¿Qué es la «solicitud al Consejo Directivo»: un documento que se genera o solo un registro? | La empresa o institución tiene una marca «Es la universidad». La remisión al Consejo Directivo se registra con fecha y nota, sin generar documento. |
| 9 | En la bandeja, ¿qué hace el Decano con los dictámenes de propuesta y de plan de trabajo: los autoriza o los consulta? | Los consulta, hasta que exista la firma electrónica (RF-12). |
| 10 | Bajas: ¿van directo al Decano o primero al coordinador? | Directo al Decano. El coordinador recibe un aviso. |
| 11 | Si alguien rechaza la convocatoria: ¿el Decano reprograma conservando el historial? ¿Y si alguien no responde? | Sí, reprograma. El Decano puede confirmar la convocatoria aunque falten respuestas, y queda anotado. |
| 12 | ¿Las evidencias de la revisión tienen mínimo de fotos o un plazo? | Al menos 1 imagen. Sin plazo nuevo. |
| 13 | Recordatorios de entrega: ¿los envía Asistencia Académica con un botón o salen solos? | Con un botón, por egresado o a todos los pendientes. |
| 14 | 75 y 117 ya están `finalizada` con el flujo anterior: ¿pasan a «Pendiente de entrega»? | Sí. |
| 15 | Pasantía rechazada por el Decano: ¿se reabren todos los elementos o solo los que indique? | Vuelve el informe completo a corrección con la justificación; el asesor decide qué elementos reabre. |

### Respuestas del usuario (17-dic-2026)

- **Preguntas 1, 5–7 y 9–15:** se aceptan las propuestas de la columna «Mientras tanto».
- **2:** hay un Decano por facultad. **3:** Asistencia Académica **no** es por facultad: es una sola para toda la
  universidad y ve todos los procesos.
- **4:** sí, el coordinador solo participa y consulta.
- **8:** se resuelve en la **etapa de la propuesta**. Hoy el egresado elige la empresa donde hará el trabajo. Ahí
  debe poder elegir **la universidad como actor**, en lugar de una empresa. Esa elección es la que marca la propuesta
  como institucional y la envía a la preaprobación del Decano (CR8).

## 6. Estado

| Entrega | Estado |
|---|---|
| CR1 | Hecha (17-dic-2026), sin commit; detalle en §7 |
| CR2 | Hecha (17-dic-2026), sin commit; detalle en §8 |
| CR3 | Hecha (17-dic-2026), sin commit; detalle en §9 |
| CR4 | Hecha (17-dic-2026), sin commit; detalle en §10 |
| CR5 | Hecha (17-dic-2026), sin commit; detalle en §11 |
| CR6 | Hecha (17-dic-2026), sin commit; detalle en §12 |
| CR7 | Hecha (17-dic-2026), sin commit; detalle en §13 |
| CR8 | Hecha (17-dic-2026), sin commit; detalle en §14 |
| CR9 | Hecha (17-dic-2026), sin commit; detalle en §15 |

## 7. CR1 hecha (17-dic-2026)

**Qué se hizo:**
- **Roles nuevos:**
  - `decano` («Decano»): pide la facultad. Solo puede haber **un Decano activo por facultad**. La regla se revisa al
    crear, al editar y al activar al usuario, y el mensaje dice quién es el Decano actual.
  - `asistencia_academica` («Asistencia Académica»): no pide facultad, porque es una sola para toda la universidad.
  - Los dos solo los crea el superadministrador.
- **Dónde quedaron registrados:** `rol_check` en `schema.ts`, `UserRole` y `getDashboardPath` en `session.ts`,
  `NOMBRE_ROL`, `ROLES` y `ROLES_SOLO_SUPERADMIN` en `rolesNombres.ts`, y `CAMPOS_ROL` y `AYUDA_ROL` en
  `usuariosRol.ts`. El formulario de usuarios muestra los dos roles con su ayuda.
- **Rutas:**
  - `/decano` muestra la bandeja con las categorías de RF-11, por ahora vacías;
  - `/asistencia` muestra los indicadores y «Pendientes de entrega», por ahora vacíos.
  - En `proxy.ts`, los prefijos ahora se comparan completos (`bajo`): antes, `/decanato` empezaba igual que `/decano`
    y el proxy los confundía.
- **Lectura:**
  - `getPlanTrabajo` le daba lectura a cualquier rol que no fuera egresado ni asesor. Ahora rechaza a los dos roles
    nuevos hasta que sus entregas definan su alcance.
  - La campana de avisos trataba como administrador a cualquier rol con «decan» en el nombre. Ahora solo a «admin» y
    «decanato».
- **Script:** `scripts/crear_roles_cierre.ts` cambia `rol_check`.
  - Con `--usuarios-prueba`, solo en desarrollo, crea `asistencia@uni.test` y un Decano por cada facultad con
    propuestas, por ejemplo `decano.ingenieria.y.arquitectura@uni.test`. Usan la misma contraseña de prueba que
    `auditor@uni.test`.
  - **Base principal:** correrlo sin `--usuarios-prueba` y con `--confirmo-base-principal` antes de publicar.

**Pruebas:**
- `tsc`: sin errores. Lint: sin errores nuevos; quedan 5 avisos que ya estaban.
- `verificar_fichas`: todo en orden.
- **Navegador:**
  - **Como Decano:** entra a `/decano` y ve su facultad. Las demás rutas (`/admin`, `/coordinador`, `/asesor`,
    `/egresado`, `/auditor`, `/asistencia`, `/decanato`, `/` y `/login`) lo devuelven a `/decano`. Las descargas en
    Word responden 403, y las páginas sueltas de `/informes` dicen «No tiene permisos».
  - **Como Asistencia Académica:** ocurre lo mismo con `/asistencia`.
  - **Como superadministrador:** el formulario muestra los dos roles. El Decano pide la facultad, y un segundo Decano
    para Ingeniería y Arquitectura se rechaza con el mensaje esperado.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr1-bandeja-decano`, `cr1-inicio-asistencia`,
  `cr1-formulario-roles` y `cr1-decano-repetido`.

## 8. CR2 hecha (17-dic-2026)

**Qué se hizo:**
- **Tablas nuevas** (script `scripts/crear_presentaciones_revision.ts`):
  - `presentaciones_revision`: un intento por propuesta (`intento` 1, 2, …), con el estado `solicitada`, `programada`,
    `confirmada`, `realizada`, `aprobada`, `rechazada` o `cancelada`. Ya trae los campos de evidencias y resolución
    que usará CR3.
  - `convocatorias_revision`: cada versión de la convocatoria (fecha, hora, modalidad presencial o virtual, lugar o
    enlace, observaciones). Solo una queda vigente.
  - `respuestas_convocatoria`: la respuesta de cada participante a cada convocatoria (pendiente, aceptada o
    rechazada, con motivo).
  - **Base principal:** correrlo con `--confirmo-base-principal` antes de publicar.
- **Solicitud automática:**
  - Cuando el asesor aprueba el informe final de proyecto o investigación, se crea el intento 1 «solicitada».
  - Avisa al equipo («Se está solicitando la programación de su presentación de revisión…») y al Decano de la
    facultad, y lo anota en el proceso.
  - Los informes que ya estaban aprobados entran solos en cuanto alguien abre la bandeja del Decano o el proceso.
  - No entran los que ya tienen fecha de revisión del flujo anterior ni los ya autorizados, como el 75.
- **Bandeja del Decano** (`/decano`):
  - La tabla «Presentaciones de revisión» muestra el equipo, el trabajo, la fecha de solicitud, el intento y el
    estado.
  - Lo que le toca va primero: «Programar la presentación» o «Reprogramar: alguien rechazó».
- **Programar** (`/decano/revision/[id]`):
  - **Datos:** fecha (desde hoy), hora, modalidad, lugar o enlace, y observaciones.
  - **Participantes:** el Decano, el asesor y los egresados son obligatorios. El administrador de facultad de la
    cohorte va marcado y se puede quitar; si no hay, se ofrecen los superadministradores sin marcar. La coordinación
    va marcada y también se puede quitar.
  - **Al enviar:** el Decano queda aceptado y los demás reciben un aviso.
  - **Reprogramar:** crea una versión nueva de la convocatoria; la anterior queda en el historial y todos vuelven a
    responder.
- **Responder:**
  - Cada participante lo hace desde su vista del proceso, en la tarjeta «Presentación de resultados»: egresado,
    asesor y coordinación (en «Ver proceso»).
  - Los botones son «Asistiré» y «No puedo asistir». Para rechazar se pide un motivo, que el Decano ve.
  - La respuesta se puede cambiar mientras la convocatoria no esté confirmada.
  - Mientras tanto, la etiqueta de la tarjeta dice «Confirme su asistencia», «Esperando respuestas a la convocatoria»
    o «Espera una nueva fecha del Decano».
- **Confirmar:**
  - Cuando todos aceptan, la presentación queda «confirmada» sola.
  - Sin ningún rechazo, el Decano también puede «Confirmar sin todas las respuestas» escribiendo por qué; la nota
    queda en el proceso.
  - Al confirmar, la agenda se copia a `presentaciones.revision` del informe final. Así, el dictamen del asesor, la
    presentación pública y la autorización (CF3–CF5) siguen funcionando sin cambios.
- **Coordinación:** ya no fija la presentación de revisión (se quitó `fijarPresentacionRevision`); solo participa y
  consulta.
- **Proceso:** se anotan la solicitud, la programación, la reprogramación, cada respuesta y la confirmación (con el
  actor «Decano»).

**Pruebas** (propuesta 71, investigación, Ingeniería y Arquitectura; restaurada al terminar):
- `tsc`: sin errores. Lint de los archivos de CR2: sin errores. `verificar_fichas`: todo en orden.
- **Navegador:**
  1. Al abrir la bandeja, la 71 ya estaba como «Programar la presentación», y al Decano le había llegado el aviso.
  2. El Decano programó una reunión presencial para el 18-dic. El líder del equipo vio «Confirme su asistencia» y
     rechazó con un motivo.
  3. La bandeja pasó a «Reprogramar: alguien rechazó». El Decano vio el motivo y reprogramó para el 21-dic
     (convocatoria 2).
  4. La coordinación aceptó desde «Ver proceso». Cuando el líder aceptó, la presentación quedó confirmada sola y le
     llegó el aviso a los seis.
  5. En una segunda prueba, el Decano programó una reunión virtual y confirmó sin todas las respuestas, con una
     nota.
  6. Con la presentación confirmada, el asesor ya ve habilitado «Subir dictamen firmado».
- **Arreglado durante la prueba:**
  - El lugar se leía «en Presencial: Sala…». Ahora dice «en Sala…» o «en reunión virtual (enlace)».
  - «Rechazó» latía en rojo; ahora usa el tono de atención.
  - La lista de la autorización decía «La coordinación fija…»; ahora dice «El Decano confirma la presentación de
    revisión».
  - Faltaba refrescar «Ver proceso» de la coordinación al responder.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr2-01-bandeja-solicitud`, `cr2-02-programar`,
  `cr2-03-convocatoria-enviada`, `cr2-04-egresado-confirmar`, `cr2-05-egresado-rechazo`,
  `cr2-06-bandeja-reprogramar`, `cr2-07-coordinador-acepto`, `cr2-08-confirmada-todos`, `cr2-09-confirmada-manual` y
  `cr2-10-asesor-dictamen-habilitado`.

## 9. CR3 hecha (17-dic-2026)

**Qué se hizo:**
- **Evidencias del asesor:**
  - Con la presentación confirmada, el asesor ve «Registrar evidencias» en la tarjeta «Presentación de resultados».
  - Pide la fecha de realización, que va entre el día de la solicitud y hoy. Pide de 1 a 5 imágenes PNG o JPG de hasta
    5 MB cada una y 14 MB en total, porque las acciones del servidor reciben hasta 15 MB. Las observaciones son
    opcionales.
  - Al enviar, el intento pasa a «realizada» (en pantalla: «Pendiente de autorización») y se avisa al Decano y al
    administrador de facultad de la cohorte.
  - Las evidencias enviadas ya no se cambian.
- **Imágenes:** se guardan en `presentaciones_revision.evidencias` y se sirven en
  `/api/revision/[intentoId]/evidencia/[n]`. Las ven el equipo, el asesor, la coordinación, la administración y el
  Decano de la facultad.
- **Resolución** (respuesta 1):
  - La hacen el Decano de la facultad (en su página de la bandeja), el superadministrador y el administrador de
    facultad que lleva el proceso (en «Presentación de resultados» de su vista del proceso).
  - Para aprobar, el comentario es opcional. Para rechazar, se pide una justificación de al menos 20 caracteres.
  - Se avisa al equipo, al asesor y a la coordinación.
- **Rechazada:**
  - El asesor ve «Solicitar nueva fecha de revisión». Eso crea el intento siguiente («solicitada»), que llega a la
    bandeja del Decano con aviso.
  - No hay límite de intentos y el proceso sigue activo (RN-03 y RN-04).
- **Aprobada:**
  - Recién aquí la agenda (fecha de realización, hora y lugar) se copia a `presentaciones.revision`. En CR2 se
    copiaba al confirmar.
  - Con eso se habilitan el dictamen de finalización y la presentación pública.
  - En la autorización, el paso dice «El Decano o la administración aprueba la presentación de revisión».
  - En «Documentos» de «Ver proceso», la revisión aparece como «Aprobada».
- **Historial:**
  - Cada intento anterior queda plegado en «Intentos anteriores», con su convocatoria, sus evidencias y la
    justificación. Aparece en el proceso de todos y en la página del Decano.
  - La línea de tiempo registra el envío de evidencias, la aprobación, el rechazo y la nueva solicitud.
- **Bandeja del Decano:** «realizada» aparece como «Aprobar o rechazar la revisión», con lo que le toca primero.
- **Etiquetas de la tarjeta:**
  - Asesor: «Envíe las evidencias de la revisión» y «Solicite una nueva fecha de revisión».
  - Quien resuelve: «Apruebe o rechace la revisión».
  - Los demás: «Espera las evidencias del asesor», «Espera la aprobación de la revisión» y «Revisión rechazada».
- **Sin tablas nuevas:** los campos ya estaban en `presentaciones_revision` (CR2).

**Pruebas** (propuesta 71; restaurada al terminar):
- `tsc`: sin errores. Lint de los archivos de CR3: sin errores. `verificar_fichas`: todo en orden.
- **Navegador:**
  1. El Decano programó la presentación para hoy y la confirmó con una nota.
  2. El asesor registró 2 imágenes, la fecha y observaciones, y las envió. Se ven las miniaturas y la etiqueta
     «Pendiente de autorización».
  3. En la bandeja del Decano apareció «Aprobar o rechazar la revisión». El Decano vio las evidencias y la rechazó
     con una justificación.
  4. El asesor vio el rechazo y «Solicitar nueva fecha de revisión». Al pedirla se creó el intento 2, con el intento
     1 en «Intentos anteriores».
  5. El intento 2 se llevó a «realizada» en la base, porque esos pasos ya se habían probado en el navegador.
  6. El superadministrador lo aprobó desde Gestión de Propuestas. El paso 1 quedó con ✓, la etiqueta pasó a
     «Espera al asesor» y la agenda aprobada se copió al informe final.
- **Base de datos:** quedaron los 7 eventos de la línea de tiempo y los avisos al Decano, al asesor, a la coordinación
  y al equipo.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr3-01-asesor-enviar-evidencias`, `cr3-02-formulario-evidencias`,
  `cr3-03-evidencias-enviadas`, `cr3-04-bandeja-aprobar`, `cr3-05-decano-resolver`, `cr3-06-rechazada`,
  `cr3-07-asesor-nueva-fecha`, `cr3-08-intento-2`, `cr3-09-admin-resolver` y `cr3-10-aprobada`.

## 10. CR4 hecha (17-dic-2026)

**Qué se hizo** (proyecto e investigación; la pasantía sigue igual hasta CR5):
- **Dictamen final (RN-05):**
  - Desde CR3 se habilita solo con la revisión aprobada, porque `presentaciones.revision` se llena al aprobar.
  - Sin autorización adicional (respuesta 7).
- **Presentación pública (RF-06 y RN-06):**
  - El asesor la programa con fecha, hora, lugar y **público objetivo** (obligatorio, hasta 300 caracteres). El
    público objetivo se guarda en `presentaciones.publica.publico` y se muestra debajo de la fecha.
  - Sigue bloqueada mientras no haya dictamen, y por lo tanto hasta que la revisión esté aprobada. No se programa antes
    de la fecha en que se realizó la revisión.
- **Registro de la pública (RF-07):** el líder lo envía **al asesor** con «Enviar al asesor». Se avisa al asesor; la
  coordinación recibe un aviso informativo.
- **Aprobación del asesor (RF-08 y RN-07):**
  - En «Presentación pública», el asesor ve «Aprobar la presentación pública», con comentario opcional y una
    confirmación, y «Devolver con observaciones».
  - Al devolverla, vuelve al líder con las «Observaciones del asesor» y se puede editar y reenviar.
  - Al aprobarla, el proceso llega a la **finalización académica** (respuesta 5): se llena `impresion_autorizada_en`,
    la propuesta pasa a `finalizada`, el documento sale sin marca de agua y el trabajo queda de solo lectura.
  - Se avisa al equipo y a la coordinación. En la línea de tiempo: «Aprobó la presentación pública. Finalización
    académica…».
- **Coordinación y administración (respuesta 4):**
  - La tarjeta pasa a llamarse «Finalización académica» y es solo de consulta: muestra los cinco pasos, el último es
    «El asesor aprueba la presentación pública», y la etiqueta «Espera al asesor».
  - `autorizarImpresion` y `devolverPresentacionPublica` ahora rechazan a la coordinación en proyecto e investigación.
- **Documento final (RF-09):**
  - Antes de los anexos de la presentación pública va el anexo «Presentación de revisión»: fecha, hora y lugar en que
    se realizó, quién la aprobó y cuándo, el número de intento, las observaciones del asesor y el comentario de la
    aprobación.
  - Después van las imágenes de evidencia, una por anexo.
  - Lo mismo sale en el PDF y en el Word, porque los dos usan el mismo documento.
- **Sin tablas ni scripts nuevos.**

**Pruebas** (propuesta 71; restaurada al terminar, con estado, presentaciones, línea de tiempo, avisos e historial):
- `tsc`: sin errores. Lint de los archivos de CR4: sin errores. `verificar_fichas`: todo en orden.
- **Preparación en la base:** la revisión aprobada (con 2 evidencias) y el dictamen, porque eso ya se probó en
  CR2 y CR3.
- **Navegador:**
  1. El asesor programó la pública con público objetivo y este quedó visible en la tarjeta.
  2. El registro se llenó en la base y se marcó como enviado. El formulario es el mismo de CF4.
  3. El asesor lo devolvió con observaciones. El líder vio «Observaciones del asesor» y lo reenvió con «Enviar al
     asesor».
  4. La coordinación vio «Finalización académica» solo de consulta, con «Espera al asesor».
  5. El asesor lo aprobó y confirmó. La propuesta quedó `finalizada` y la pública aparece «En el documento final».
  6. La vista para imprimir trae el «Anexo 2. Presentación de revisión» con sus dos evidencias, sin marca de agua.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr4-01-publico-objetivo`, `cr4-02-publica-programada`,
  `cr4-03-asesor-aprobar-devolver`, `cr4-04-lider-enviar-al-asesor`, `cr4-05-coordinacion-consulta`,
  `cr4-06-confirmar-aprobacion`, `cr4-07-finalizacion-academica` y `cr4-08-anexo-revision`.

## 11. CR5 hecha (17-dic-2026)

**Qué se hizo** (pasantía):
- **Tabla nueva `revisiones_pasantia`** (script `scripts/crear_revisiones_pasantia.ts`). Cada intento guarda el
  informe, su estado (pendiente, aprobada o rechazada), quién lo resolvió y cuándo, la justificación y el dictamen final
  del asesor. El número de intento es la versión del documento.
- **Llegada a la revisión:**
  - Cuando el asesor aprueba el informe final, se abre el intento siguiente y se avisa al Decano, a la administración de
    la facultad y al egresado.
  - Los informes aprobados antes de CR5 se abren al entrar a la bandeja o a las pantallas del proceso.
  - Después de un rechazo, el intento siguiente solo se abre cuando el asesor vuelve a aprobar el informe corregido.
- **Resolución (RF-19, respuesta 1):**
  - El Decano lo resuelve desde su bandeja (sección «Revisión del informe final de pasantía», página
    `/decano/pasantia/[id]`). El superadministrador y el administrador de facultad lo resuelven desde «Ver proceso».
  - El Decano y el administrador de facultad pueden abrir el documento: se les dio permiso en `getInformeCompilado`.
  - **Rechazo:** con justificación de al menos 20 caracteres. El informe vuelve al egresado como «observado», con el
    texto «Revisión institucional rechazada: …», y el asesor decide qué reabre (respuesta 15).
  - **Aprobación:** con comentario opcional. Se avisa al asesor que cargue el dictamen final.
- **Dictamen final:**
  - Con la revisión aprobada, el asesor carga el dictamen firmado (PDF, PNG o JPG, hasta 5 MB) en la revisión del informe
    final y confirma.
  - Eso es la **finalización académica** (respuesta 7): `impresion_autorizada_en`, la propuesta `finalizada`, el
    documento sin marca de agua y el trabajo de solo lectura.
  - El archivo se sirve en `/api/revision-pasantia/[id]/dictamen`.
- **La coordinación ya no autoriza:**
  - `autorizarImpresion` rechaza la pasantía.
  - La tarjeta «Finalización académica» es solo de consulta en las tres modalidades, con tres pasos en pasantía:
    informe aprobado, revisión institucional y dictamen final.
  - En el expediente aparecen «Revisión institucional (versión N)» y «Dictamen final (finalización académica)».
- **Versión del documento (RF-20):** «Versión N · Borrador» hasta la finalización académica, «Definitiva» después.
  - Vista para imprimir: en el encabezado y al pie izquierdo de cada página.
  - Word: al pie de página, en las propiedades y en el nombre del archivo (`Informe_Final_v2_definitiva_<carnet>.docx`).
- **Línea de tiempo:** cuatro tipos nuevos de evento: revisión solicitada, aprobada y rechazada, y dictamen final
  cargado.
- **Comprobación:** `verificar_fichas` cambia la de CF2 (la pasantía tiene ahora tres pasos) y agrega una para el texto
  de la versión.

**Pruebas** (propuesta 66, Andrea Martínez; restaurada al terminar):
- `tsc`: sin errores. Lint de los archivos de CR5: sin errores. `verificar_fichas`: todo en orden.
- **Navegador:**
  1. La bandeja del Decano mostró las tres pasantías de su facultad con el informe final aprobado: 66, 112 y 113.
  2. El Decano abrió el documento («Versión 1 · Borrador») y rechazó el informe con justificación.
  3. La egresada vio «El Decano o la administración rechazó el informe final» con la justificación.
  4. **Hecho en la base**, porque la demo no tiene el cronograma firmado que exige la aprobación: el informe se reenvió
     y el asesor lo volvió a aprobar. Al abrir la pantalla se abrió la versión 2, con la anterior en el historial.
  5. El superadministrador la aprobó desde `/admin/propuestas/66`. La tarjeta quedó en «Espera al asesor».
  6. El asesor cargó el dictamen y confirmó. La propuesta quedó `finalizada`, con «Versión 2 · Definitiva».
  7. La vista para imprimir salió sin marca de agua. El Word se llamó `Informe_Final_v2_definitiva_2021ML502.docx`. El
     dictamen se abre.
- **Restauración:**
  - Se borraron las revisiones de 66, 112 y 113, junto con sus 8 eventos y 20 avisos.
  - También se borró la solicitud de revisión de la 71, que se recrea al abrir la bandeja.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr5-01` a `cr5-10`.

**En la base principal:** correr `scripts/crear_revisiones_pasantia.ts --confirmo-base-principal`. Con eso, las
pasantías con informe aprobado y sin finalizar llegan a la bandeja del Decano.

## 12. CR6 hecha (17-dic-2026)

**Qué se hizo:**
- **Tabla nueva `entregas_expediente`** (script `scripts/crear_entregas_expediente.ts`): una entrega por proceso. RN-11:
  guarda el número de constancia, quién recibió, cuándo, quién entregó, observaciones y una copia de los egresados y
  del trabajo.
- **Bandeja `/asistencia`** (respuesta 3: ve los procesos de toda la universidad):
  - Tres vistas: «Pendientes de entrega» (la principal), «Próximos a vencer» (vencen en 15 días o ya vencieron) y
    «Entregados».
  - Búsqueda por carnet o nombre, sin importar tildes. Filtros por carrera, modalidad y cohorte.
  - Indicadores: procesos finalizados, entregados con su porcentaje y pendientes. Respetan los filtros.
  - Cada fila muestra los egresados con su carnet y correo (contacto), el trabajo, la fecha de la finalización
    académica y la fecha límite, que es el fin del período administrativo de la cohorte.
  - Situación de cada expediente: «Pendiente», «Vence en N días» (atención), «Vencido hace N días» (urgente, la única
    que late) o «Finalizado exitosamente».
- **Marcar como entregado** (RF-15, RF-16):
  - En un diálogo se indica quién entrega (se sugieren los egresados) y observaciones opcionales.
  - Se genera la constancia con número correlativo por año, por ejemplo `CR-2026-0001`.
  - Se avisa al equipo, al asesor y a la coordinación, y queda en la línea de tiempo. No se puede deshacer.
- **Constancia de recepción:** se abre en `/asistencia/constancia/[id]` y el egresado la ve en `/egresado/constancia`.
  Se imprime o se guarda en PDF; el encabezado del panel no sale al imprimir (regla `.no-print` en `globals.css`).
- **Recordatorios** (respuesta 13):
  - «Enviar recordatorio» en cada fila y «Recordar a los N de la lista» para los pendientes que se ven.
  - Es un aviso dentro del sistema, con la fecha límite. El correo queda para el módulo de correo.
  - Se registra en `recordatorios_seguimiento` y en la línea de tiempo.
  - No se repite a un proceso el mismo día. La bandeja muestra «Recordado el …».
- **«Finalizado exitosamente» (cierre administrativo)** solo con la entrega:
  - **Egresado:** con la finalización académica ve «Finalización académica: entregue el expediente físico», con la
    fecha límite. Con la entrega ve «Proceso finalizado exitosamente» y el enlace a la constancia.
  - **Coordinación y administración:** la tarjeta «Finalización académica» dice «Pendiente de entrega física» o
    «Finalizado exitosamente» con el número de constancia. El expediente agrega «Entrega del expediente físico».
  - **Textos que decían «finalizado con éxito» para `finalizada`:** ahora dicen «Finalización académica». Están en el
    panel del egresado, en la tarjeta de seguimiento del coordinador y en los mensajes de solo lectura.
- **De paso:** la tarjeta de revisión institucional no se muestra en pasantías cerradas antes de CR5, que no tienen
  revisiones.
- **Respuesta 14:** 75 y 117 ya aparecen como «Pendientes de entrega», sin migración, porque están `finalizada`.

**Pruebas:**
- `tsc`: sin errores. Lint de los archivos de CR6: sin errores. `verificar_fichas`: todo en orden, con una comprobación
  nueva (situación de la entrega, 15 días, número de constancia y porcentaje).
- **Navegador** (usuario `asistencia@uni.test`):
  1. La bandeja mostró 75 y 117 pendientes, con su fecha límite.
  2. La búsqueda por carnet (2023RR630) y el filtro por modalidad funcionaron.
  3. Recordatorio a la 75: se envió y el segundo intento del día dijo «Ya se recordó hoy».
  4. Se registró la entrega de la 117 con observaciones. Se abrió la constancia CR-2026-0001 y la 117 pasó a
     «Entregados»: 1 de 2, 50 %.
  5. La egresada de la 117 vio «Proceso finalizado exitosamente» y su constancia. La de la 75 vio «Finalización
     académica: entregue el expediente físico».
  6. La administración vio en la 117 «Finalizado exitosamente» con la constancia.
- **Restauración:** se borraron la entrega, el recordatorio, 2 eventos y 3 avisos.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr6-01` a `cr6-09`. La `cr6-08` es de antes de corregir la etiqueta
  «Finalizado con éxito».

**En la base principal:** correr `scripts/crear_entregas_expediente.ts --confirmo-base-principal`.

## 13. CR7 hecha (17-dic-2026)

**Qué se hizo:**
- **Bandeja del Decano en pestañas** (`/decano`), con las categorías de RF-11:
  - **Revisiones:** las presentaciones de revisión (CR2) y la revisión del informe final de pasantía (CR5).
  - **Solicitudes de baja:** nueva, ver abajo.
  - **Dictámenes:** finales, de aprobación de propuesta y de plan de trabajo.
  - **Propuestas institucionales:** vacía hasta CR8.
- Cada pestaña muestra cuántas cosas esperan una acción («N por atender») o, en Dictámenes, cuántos hay. El menú
  muestra junto a «Bandeja» el total de revisiones y bajas por atender.
- **Solicitudes de baja** (respuesta 10):
  - El asesor la pide igual que antes. Llega al **Decano de la facultad**; el coordinador recibe un aviso de que la
    resuelve el Decano.
  - Si la facultad no tiene Decano, la resuelve la administración (superadministrador).
  - No se aceptan dos solicitudes pendientes para el mismo proceso.
  - El Decano ve los egresados con carnet y carrera, el trabajo, el motivo y quién la pide.
  - **Aprobar** anula el proceso, con una nota opcional. Se avisa al equipo, al asesor y a la coordinación, y queda en
    el historial de estados.
  - **Rechazar** pide una justificación de al menos 10 caracteres. El asesor y la coordinación la reciben y el proceso
    sigue igual.
  - Todo queda en la línea de tiempo: `baja_solicitada`, `baja_aprobada` y `baja_rechazada`.
- **Coordinación y administración de facultad** solo consultan las bajas. En «Solicitudes» la baja dice «Pendiente: la
  resuelve el Decano», sin botón, y ya no cuenta en el número del menú. Se cambiaron los textos que decían que el
  coordinador las resolvía.
- **Dictámenes** (respuesta 9): solo se consultan, con «Ver dictamen».
  - De propuesta y de plan de trabajo: los que sube el asesor.
  - Finales: el de proyecto e investigación (CR4) y el de pasantía (CR5).
  - Las rutas de los archivos ahora dejan entrar al Decano de la facultad.
- **Código:** `lib/bandejaDecanoServidor.ts` (bajas, dictámenes y números), `actions/bajaDecano.ts`
  (`resolverBajaDecano`) y `components/decano/ResolverBajaDecano.tsx`. `responderSolicitudBajaCoordinador` ahora solo
  la usa el superadministrador y llama a `resolverBajaDecano`.

**Pruebas:**
- `tsc`: sin errores. Lint de los archivos de CR7: sin errores. `verificar_fichas`: todo en orden.
- **Navegador:**
  1. El asesor pidió la baja de 42 y de 41. El mensaje dijo «Solicitud de baja enviada al Decano de la facultad».
  2. El Decano vio las 2 en «Solicitudes de baja». El menú decía 6: 4 revisiones y 2 bajas.
  3. Rechazo de la 42: con «No» pidió la justificación; con una justificación válida quedó «Rechazada» y el número bajó.
  4. Aprobación de la 41: quedó «Aprobada: proceso anulado» y la propuesta pasó a `anulada`.
  5. Avisos: al Decano al pedirla; al coordinador (o a la administración, si la propuesta no tiene coordinador); al
     asesor y a la coordinación con la decisión; al equipo cuando se anula.
  6. Dictámenes: 1 final, 8 de propuesta y 9 de plan de la facultad. Los tres tipos abren el archivo (200).
  7. En «Solicitudes», el coordinador vio una baja pendiente como «Pendiente: la resuelve el Decano», sin botón, y la
     aprobada con quién la atendió.
- **Restauración:** se borraron las 3 bajas y sus avisos y eventos, y la 41 volvió a `primer_contacto_completado`.
  También se borraron las revisiones que se vuelven a crear al entrar el Decano.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr7-01` a `cr7-07`. En `cr7-03` y `cr7-04` el título de la ventana
  sale alineado a la derecha; ya se corrigió.

**En la base principal:** no hay tablas nuevas.

## 14. CR8 hecha (17-dic-2026)

**Qué se hizo:**
- **La universidad como actor** (respuesta 8):
  - Columna nueva `empresas.es_universidad`. El script crea la «empresa» Universidad Católica de El Salvador con esa
    marca, verificada y habilitada.
  - En «Datos empresariales» el egresado elige el beneficiario: «Una empresa o institución» (el buscador de siempre) o
    «La universidad». Con la universidad, un aviso explica que la propuesta será institucional y pasará por el Decano.
  - El resto del flujo no cambia: supervisor, carta y firmantes funcionan igual.
  - El paso existe donde la ficha pide «Datos empresariales»; en investigación, si la ficha no lo pide, no aplica.
- **Preaprobación del Decano** (RF-10), en la tabla nueva `preaprobaciones_institucionales`:
  - Al enviar o reenviar una propuesta institucional se abre un intento, y se avisa al equipo y al Decano. Las
    propuestas enviadas antes de CR8 abren su intento cuando alguien las ve.
  - El Decano lee la propuesta con la misma hoja oficial de la administración (`/decano/propuesta/[id]/imprimir`).
  - Desde `/decano/institucional/[id]`, el Decano puede:
    - **Preaprobar:** la propuesta sigue a la administración, que recibe un aviso.
    - **Rechazar** con una justificación de al menos 20 caracteres: la propuesta vuelve al egresado como «ajustes
      solicitados», con el título «Preaprobación institucional rechazada». Puede ajustarla o elegir una empresa. Si al
      reenviarla sigue siendo institucional, se abre otro intento.
    - **Remitir al Consejo Directivo** con una nota: queda «Remitida al Consejo Directivo» hasta que el Decano registre
      la resolución («El Consejo la aprobó» o «El Consejo la rechazó»), con los mismos efectos.
  - **Sin Decano en la facultad**, la preaprobación la hace el superadministrador.
- **No reemplaza ninguna etapa:** la preaprobación es un requisito más de asignación, «Preaprobación institucional».
  - La administración lo ve en la lista de requisitos y no puede asignar coordinador ni asesor hasta que se cumpla.
    Tampoco puede aprobarla por otra vía; rechazarla sí.
  - Mientras tanto, la propuesta no cuenta en el número de «Gestión de Propuestas».
- **Bandeja del Decano:** la pestaña «Propuestas institucionales» muestra cada propuesta con su estado; las que esperan
  su acción suman en el número del menú.
- **Egresado:**
  - Aviso «Propuesta institucional: en preaprobación del Decano» (o «en el Consejo Directivo», o «preaprobada»).
  - La etiqueta dice «En preaprobación institucional».
  - El seguimiento tiene un paso nuevo, «Preaprobación institucional del Decano», con la remisión y los rechazos.
    Mientras ese paso no se cumpla, los siguientes quedan pendientes.
- Todo queda en la línea de tiempo: `preaprobacion_solicitada`, `_aprobada`, `_rechazada` y `_consejo`.

**Pruebas:**
- `tsc`: sin errores. Lint de los archivos nuevos: sin errores. `verificar_fichas`: todo en orden, con una comprobación
  nueva (textos obligatorios y qué estados bloquean la asignación).
- **Navegador:**
  1. La egresada de la 46 vio la elección del beneficiario, eligió «La universidad», guardó y al volver seguía elegida.
  2. La 67, que ya estaba enviada, se marcó institucional en la base. La administración vio «Preaprobación
     institucional» sin cumplir.
  3. El Decano la vio en su pestaña (1 por atender) y abrió la hoja de la propuesta (200).
  4. La remitió al Consejo con una nota y registró que el Consejo la rechazó.
  5. La egresada vio «Preaprobación institucional rechazada» con la justificación y el botón de reenviar.
  6. El reenvío se simuló en la base, porque el botón usa la confirmación nativa del navegador, que el navegador de
     pruebas no puede responder. Se abrió el intento 2, y la egresada vio el aviso, la etiqueta y el paso con la
     historia.
  7. El Decano preaprobó el intento 2, con el anterior en «Intentos anteriores». La administración vio el requisito
     cumplido.
- **Restauración:** 46 y 67 volvieron a su empresa (19) y 67 a su fecha de envío. Se borraron los 2 intentos y los
  avisos, eventos e historial de la prueba. La «empresa» universidad se queda: es parte de CR8.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr8-01` a `cr8-12`. La `cr8-09` muestra el título viejo del aviso;
  ya se corrigió.

**En la base principal:** correr `scripts/crear_preaprobaciones_institucionales.ts --confirmo-base-principal`. Sin
ese script, la consulta del número de «Gestión de Propuestas» falla, porque usa la tabla nueva.

## 15. CR9 hecha (17-dic-2026)

**Qué se hizo:**
- **75 y 117** (respuesta 14): no necesitan migración. Ya están `finalizada`, que ahora significa finalización
  académica, y aparecen en Asistencia Académica como «Pendientes de entrega» (desde CR6).
- **Demostración con la 76:** `scripts/fichas/demo_cierre_decano.ts`, solo en desarrollo.
  - Parte del cierre de CF6 (capítulos aprobados y ratificados). Sube un cronograma firmado de demostración, una imagen
    generada que dice «Documento de demostración (CR9)», y entrega la versión final como lo haría el líder.
  - Desde ahí, todo el flujo nuevo se recorre en pantalla.
  - `--restaurar` deja la 76 como estaba. También borra lo hecho en la demostración en 75, 76 y 117: presentación de
    revisión, convocatorias, evidencias, entrega del expediente, constancia, recordatorios, línea de tiempo, historial
    y avisos.
  - El restaurar también borra las solicitudes que el Decano abre solo por entrar a su bandeja (71, 66, 112 y 113), con
    sus eventos y avisos. Se vuelven a abrir solas en la siguiente visita.
- **Guía paso a paso** con cuentas y comandos: `specs/fichas/DEMO_CIERRE_DECANO.md`.
- **Base principal:** `scripts/migrar_cierre_decano.ts --confirmo-base-principal` corre en orden los cinco scripts de
  CR1–CR8. No crea usuarios de prueba.
  - En Windows, Node a veces termina con un «Assertion failed» después de que el script ya terminó. Ese caso se acepta
    solo si el script no escribió un error.

**Pruebas:**
- `tsc` y lint de los scripts nuevos: sin errores. `verificar_fichas`: todo en orden.
- `migrar_cierre_decano` en desarrollo: los cinco pasos corrieron sin cambios (ya estaban hechos).
- **Recorrido en el navegador con la 76:**
  1. El asesor vio el cronograma firmado, lo verificó y aprobó el informe final. Llegó la solicitud al Decano.
  2. El Decano programó la revisión para el 21-dic y la confirmó sin todas las respuestas, con una nota.
  3. El asesor registró las evidencias con una imagen. El Decano las vio y aprobó la revisión.
  4. El dictamen, la programación de la pública y su registro se cargaron en la base, porque ya se probaron en CR4 y el
     registro lo llena el líder, cuya contraseña no tengo.
  5. El asesor aprobó la pública: la 76 llegó a la finalización académica.
  6. Asistencia Académica vio 75, 76 y 117 como pendientes, registró la entrega de la 76 y se abrió la constancia
     `CR-2026-0001`.
- **Restauración:** se probó dos veces, la segunda después de entrar como Decano. Al final no quedó ninguna
  presentación, revisión de pasantía, entrega ni aviso de la demostración.
- **De paso:** el botón «Aprobar informe final» usa la confirmación nativa del navegador. En la prueba se aceptó desde
  la consola, porque el navegador de pruebas no puede responderla; en uso normal funciona.
- **Capturas** (`specs/capturas/cierre-decano/`): `cr9-01` a `cr9-08`.

### 15.1 Revisión de diseño de los roles nuevos (18-dic-2026)

- No había clases de color sueltas ni nada que lata: todo usa `Etiqueta`, `Aviso` y `clasesBoton`.
- **Corregido según §7 del sistema de diseño** (un solo botón granate por sección):
  - En la bandeja del Decano, «Atender» de cada fila pasa a secundario. Lo que le toca lo marca la etiqueta de estado.
  - En Asistencia Académica, «Aplicar» del filtro y «Marcar como entregado» de cada fila pasan a secundario.
- **Revisión de pasantía:** «Ver el informe final» salía dos veces. Queda solo el enlace de la línea «Documento».
- **Programar la presentación:** con nombres largos, el papel («Decano») quedaba flotando a la derecha. Ahora va junto al
  nombre.

### 15.2 Barra lateral para el Decano y Asistencia Académica (18-dic-2026)

**Decisión del usuario:** el Decano y Asistencia Académica son oficinas institucionales, así que usan el mismo marco que
la administración: barra lateral y franja superior con la campana. Coordinador, asesor, egresado y auditor siguen con la
barra superior, porque llevan los procesos.

**Qué se hizo:**
- **Componentes compartidos** en `src/components/panel/`:
  - `PanelSidebar`: el diseño de la barra lateral del administrador, ahora para los tres paneles. Cada sección muestra
    su número de pendientes, y sus pantallas de detalle la dejan marcada.
  - `MarcoPanel`: la franja superior con el nombre del panel, la campana y quién inició sesión. Si falta espacio, se
    acorta el nombre de la persona, no el del panel.
  - `iconos`: los íconos de las secciones nuevas.
  - `AdminSidebar` y el layout de `/admin` usan estos componentes y se ven igual que antes.
- **Decano:** las pestañas pasan a ser páginas del menú, cada una con su número de pendientes. El menú tiene:
  - Presentaciones de revisión (`/decano/presentaciones`)
  - Revisión de pasantías (`/decano/pasantias`)
  - Solicitudes de baja (`/decano/bajas`)
  - Propuestas institucionales (`/decano/institucionales`)
  - Dictámenes (`/decano/dictamenes`)

  `/decano` abre la primera sección con algo por atender. Los enlaces viejos (`?vista=…`) llevan a su página, y
  «Volver» en cada detalle regresa a su sección. El contenido de las secciones está en
  `src/components/decano/SeccionesDecano.tsx`.
- **Asistencia Académica:** el menú tiene tres páginas, con el número de pendientes y de próximos a vencer:
  - Pendientes de entrega (`/asistencia`)
  - Próximos a vencer (`/asistencia/proximos`)
  - Entregados (`/asistencia/entregados`)

  El buscador, los filtros y los indicadores siguen en cada página. El contenido está en
  `src/components/asistencia/BandejaExpedientes.tsx`.
- Las acciones del Decano y de Asistencia refrescan todo el panel, incluidos los números del menú
  (`revalidatePath(…, "layout")`).

**Pruebas:**
- `tsc` y lint sin errores.
- **Navegador:**
  - Decano: `/decano` abrió «Presentaciones de revisión» y `?vista=bajas` llevó a «Solicitudes de baja». Los detalles
    de revisión y de pasantía dejaron marcada su sección.
  - Asistencia Académica: las tres vistas funcionan y los filtros se conservan en cada página.
  - Administración: la barra lateral se ve igual que antes.
- **Capturas:** de `menu-01` a `menu-06`.
