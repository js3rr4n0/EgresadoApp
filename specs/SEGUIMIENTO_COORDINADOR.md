# Seguimiento de procesos para el coordinador

Propuesta del 30-nov-2026. No hubo requerimientos exactos para esta parte: el bloque de coordinación
(`COORDINADOR_ASIGNACION.md`) la dejó para después. Este documento revisa lo que hay, propone qué debería responder la
pantalla y la divide en entregas. Diseño de la universidad, sin emojis, con el encabezado rojo de las demás páginas de
coordinación.

## 1. Qué hay hoy

| Pieza | Qué hace | Dónde |
|-------|----------|-------|
| «Seguimiento» del coordinador | Tabla solo de **pasantías** en ejecución: egresado, asesor, período y subperíodo, avance, subperíodos por revisar e informes | `coordinador/seguimiento/page.tsx`, `getSeguimientoCoordinador` |
| Bitácora del proceso y del asesor | Historial de lo que pasó en cada pasantía y en todas las de un asesor | `coordinador/seguimiento/bitacora/[propuestaId]`, `.../asesor/[asesorId]` |
| «Asignadas» | Lista de propuestas con asesor, sin estado de avance | `coordinador/asignadas` |
| Seguimiento de cohortes del administrador | Informes de recepción, pre-ejecución (21 días), cohorte que finaliza y cierre, con descarga | `admin/seguimiento` |
| Panel del asesor (S1–S5) | Etapa de cada proceso, requisitos de los 21 días, entregas que esperan revisión y cuántos días llevan | `procesosAsesorServidor.ts`, `procesosAsesor.ts` |

**Lo que falta:**
- Proyecto e investigación no aparecen en el seguimiento del coordinador.
- La etapa antes de la ejecución (21 días, requisitos, plan) no se ve en ningún lado para el coordinador.
- La tabla filtra por `coordinador_id` de la propuesta, no por las carreras del coordinador en la cohorte, como ya
  hacen «Revisar y asignar», «Cupos» y «Por recibir».
- No dice **de quién es el retraso**: si el egresado no entrega o si el asesor no revisa.
- El coordinador ve el problema pero no puede hacer nada desde ahí (por ejemplo, avisar).
- La página no tiene el encabezado rojo ni filtros ni paginación.

## 2. Qué debería responder la pantalla

El coordinador no revisa entregas; supervisa a egresados y asesores de sus carreras. Al entrar quiere saber, en este
orden:

1. **¿Hay algo en riesgo?** Procesos que pasan de los 21 días sin iniciar, procesos atrasados en su cronograma y
   entregas que el asesor tiene sin revisar fuera del plazo.
2. **¿De quién depende?** «Le toca al egresado» o «le toca al asesor».
3. **¿Cómo va cada asesor?** Cuántos procesos lleva y cuánto tiene esperando.
4. **¿Qué hago?** Abrir el proceso, ver la bitácora o mandar un recordatorio.

## 3. Propuesta

### G1. Una sola página para las tres modalidades, con las dos etapas

- Encabezado rojo «Seguimiento de procesos», con selector de cohorte (el mismo alcance de las otras páginas de
  coordinación: carreras del coordinador en la cohorte; administrador de facultad, su facultad).
- Fila de indicadores arriba, cada uno es un filtro al hacer clic:
  - en pre-ejecución, y cuántos pasan de los 21 días;
  - en ejecución;
  - atrasados;
  - entregas esperando al asesor fuera del plazo de 3 días.
- Dos pestañas como en el panel del asesor: **«Antes de la ejecución»** y **«En ejecución»**.
- Se reutiliza el cálculo del panel del asesor (`procesosAsesor`), generalizado para recibir una lista de propuestas
  en lugar de un asesor. Así ambos ven los mismos días, requisitos y pendientes.

### G2. Lista de procesos con semáforo y «a quién le toca»

- Una fila por proceso: egresado o equipo, modalidad, carrera, asesor, empresa, etapa, avance.
- **Semáforo:** «A tiempo», «En riesgo» o «Atrasado».
  - Antes de la ejecución: en riesgo desde el día 15 con requisitos pendientes; atrasado después del día 21.
  - En ejecución: el estatus que ya calcula la pasantía; en proyecto e investigación, ver la pregunta 1.
- **«Le toca a»:** egresado (falta entregar algo) o asesor (tiene algo esperando revisión, con los días).
- Filtros por modalidad, carrera, asesor, semáforo y búsqueda, con paginación (`FiltrosListado`, `Paginacion`).
- Orden: atrasados primero, luego en riesgo, y dentro de cada uno el que más espera.
- Botones: «Ver proceso» (la página de la propuesta del coordinador) y «Bitácora».

### G3. Vista por asesor

- Una tercera pestaña o sección **«Asesores»**: una fila por asesor con procesos a cargo (por etapa), entregas
  esperando revisión, la más antigua y cuántas pasan del plazo.
- Enlace a la bitácora del asesor y a su lista de procesos filtrada.
- Sirve para ver de un vistazo si un asesor está saturado antes de darle otro cupo.

### G4. Bitácora para las tres modalidades

- Hoy la bitácora del proceso y la del asesor solo cubren pasantía. Se amplían a proyecto e investigación (registros
  de actividades, productos por objetivo, informe final, cambios de estado).

### G5. Recordatorios desde el seguimiento

- Botón «Enviar recordatorio» en un proceso en riesgo o atrasado: elige al egresado o al asesor, con un texto ya
  escrito que se puede editar. Llega como notificación en el sistema.
- Cada recordatorio se guarda (tabla nueva `recordatorios_seguimiento`: propuesta, a quién, quién lo envió, fecha,
  motivo). Así:
  - el proceso muestra «último recordatorio hace N días» para no mandar dos seguidos;
  - el informe de pre-ejecución del administrador deja de mostrar los avisos de retraso «como ejemplo» y cuenta los
    reales.

### Orden sugerido

G1 y G2 juntas son la base (la página nueva). Luego G3, G4 y G5, que son independientes entre sí. La tabla actual de
pasantías se reemplaza al terminar G2.

## 4. Preguntas

1. **Atraso en proyecto e investigación.** Propuesta: un proceso está «atrasado» si tiene actividades del cronograma
   con fecha de fin vencida sin registro aprobado, y «en riesgo» si alguna vence en los próximos 7 días sin registro.
   ¿Te parece?
2. **Alcance.** Propuesta: el coordinador ve todos los procesos de sus carreras en la cohorte (como «Revisar y
   asignar»), no solo los que tienen su nombre en `coordinador_id`. ¿De acuerdo?
3. **Recordatorios (G5).** ¿Solo notificación dentro del sistema, o también correo? Propuesta: solo en el sistema por
   ahora, y que cuenten como «avisos de retraso» en el informe del administrador.
4. **Procesos terminados.** Propuesta: no se muestran aquí (ya están en el resumen de cierre del administrador). ¿O
   prefieres una pestaña «Finalizados» para el coordinador?

**Respuestas (30-nov-2026).** El usuario aceptó las cuatro propuestas: atraso por actividades vencidas sin registro
aprobado (en riesgo si vencen en 7 días), alcance por carreras del coordinador en la cohorte, recordatorios solo dentro
del sistema y procesos terminados fuera de esta pantalla.

## 5. Entregas hechas

### G1 y G2. **Hechas (30-nov-2026).**
- `/coordinador/seguimiento` reemplaza la tabla de pasantías. Encabezado rojo, cuatro indicadores que llevan a la lista
  filtrada (antes de la ejecución y cuántos pasan de los 21 días, en ejecución, atrasados en ejecución, revisiones
  fuera de plazo), dos pestañas por etapa con el número de procesos y de atrasados, filtros (búsqueda, cohorte,
  modalidad, carrera, asesor, semáforo, «le toca a») y paginación de 10.
- Cada proceso: semáforo con su motivo, modalidad, cohorte, egresados, título, carrera, empresa y asesor; en la etapa
  antes de la ejecución, la etapa y la barra de los 21 días; en ejecución, el período actual, la barra de avance y, en
  pasantía, los informes y el informe de visita. Recuadros «Le toca: Egresado o equipo / Asesor / Coordinación» con lo
  que falta; el del asesor dice cuántas entregas y la más antigua, con «Ver entregas». Botones «Ver proceso» y, en
  pasantía, «Bitácora». Orden: atrasados, en riesgo, a tiempo; dentro, el que más espera.
- Reglas (`src/lib/seguimientoCoordinacion.ts`):
  - Antes de la ejecución: en riesgo desde el día 15, atrasado después del 21. En revisión le toca al asesor; en
    ajustes, al equipo; en pre-ejecución, cada requisito a su responsable y, con todo completo, a coordinación (dar
    inicio a la ejecución).
  - Proyecto e investigación en ejecución (respuesta 1): vencida = actividad cuyo último período planificado ya cerró
    sin terminar; por vencer = la del período actual cuando faltan 7 días o menos para su cierre. Un registro enviado
    al 100 % ya no es atraso del equipo: queda como pendiente del asesor.
  - Pasantía: atrasado si hay informes sin enviar después de su fecha; en riesgo si un informe vence en 7 días o menos.
  - En las tres: entregas esperando al asesor más de 3 días = en riesgo.
- Alcance (respuesta 2): las carreras de la persona en la configuración de cada cohorte, en todas las cohortes. Para
  cohortes o facultades sin configuración (las de prueba anteriores): el superadministrador ve todos, el administrador
  de facultad los de su facultad y el coordinador los que tienen su nombre.
- Código compartido con el panel del asesor, sin cambiar lo que muestra:
  - `procesosDePropuestas(ids)` en `procesosAsesorServidor.ts`.
  - `lib/bandejaFichasServidor.ts` (`entradasBandejaFichas(ids)`), que usa también la acción del asesor.
  - `resumenPasantia(prop)` en `registrosActividad.ts`; `getSeguimientoCoordinador(ids)` ahora recibe la lista.
  - `columnasPlan` pasó de `actions/planTrabajo.ts` a `lib/fichas/planTrabajo.ts`.
  - `alcancePorCohorte` en `alcanceCoordinacionServidor.ts`.
- 9 comprobaciones G2 en `verificar_fichas`; todas en orden. Probado con `admin@uni.test`: 7 procesos antes de la
  ejecución (4 pasan de los 21 días) y 11 en ejecución (8 atrasados, 9 revisiones fuera de plazo en 5 procesos);
  filtros, pestañas y paginación funcionan. No se cambiaron datos. Las cifras del asesor 39 coinciden con su panel.
- **Observación:** «Ver proceso» abre la página de revisión de la propuesta del coordinador, que no muestra el avance de
  la ejecución y todavía tiene emojis. Se puede ajustar junto con G4.

### G3. **Hecha (30-nov-2026).**
- Tercera pestaña **«Asesores»** en `/coordinador/seguimiento`, con el número de asesores y, en rojo, cuántos tienen
  revisiones fuera de plazo.
- Una fila por asesor: modalidades que atiende; procesos (total, antes de la ejecución y en ejecución, cada uno enlaza
  a la lista filtrada por ese asesor); semáforo (atrasados, en riesgo o «Todos a tiempo»); entregas por revisar (cuántas,
  la más antigua y cuántas pasan del plazo de 3 días); pendientes suyos antes de la ejecución (revisar propuestas,
  dictámenes, primer contacto o plan enviado).
- Acciones: «Ver sus procesos», «Ficha del asesor» (`/coordinador/asesores/[id]`) y, si tiene pasantías en ejecución,
  «Bitácora de pasantías».
- Orden: primero quien tiene revisiones fuera de plazo, luego la espera más larga y los pendientes antes de la ejecución.
- Filtros: la búsqueda va por nombre del asesor; cohorte, modalidad, carrera y asesor se aplican a sus procesos. El
  semáforo y «le toca a» no se muestran en esta pestaña. Paginación de 10.
- Probado con `admin@uni.test`: 3 asesores; Marco Antony Solís primero con 9 por revisar (la más antigua de 63 días, 9
  fuera de plazo) y 8 pendientes antes de la ejecución; filtro por modalidad y búsqueda, enlaces a sus procesos y a la
  ficha. No se cambiaron datos.

### G4. **Hecha (30-nov-2026).**
- **Eventos nuevos** en la bitácora de proyecto e investigación (`bitacoraEventos.ts`), registrados desde las acciones:
  - plan de trabajo: enviado, aprobado, con observaciones (`planTrabajo.ts`);
  - registro de actividad: enviado (con su avance), aprobado, con observaciones; informes del período: individual y
    general enviados, aprobado, con observaciones (`ejecucionProyecto.ts`);
  - productos por objetivo: enviados, aprobados, con observaciones (`entregasObjetivo.ts`);
  - informe final: capítulo o documento completo enviado, capítulo aprobado u observado, versión final entregada,
    aprobada o devuelta (`informeFinalFicha.ts`).
  - Las observaciones y dictámenes del asesor quedan como detalle del evento.
- **Historial anterior:** `scripts/llenar_bitacora_fichas.ts` agrega lo que ya existía con sus fechas guardadas. De cada
  entrega solo se conoce su último envío y su última revisión. No repite eventos. En desarrollo agregó 137 eventos de 8
  procesos (la segunda vez, 0). **Falta correrlo en la base principal** con `--confirmo-base-principal`.
- **Bitácora del proceso** (`/coordinador/seguimiento/bitacora/[id]`) y **del asesor** (`.../asesor/[id]`): encabezado
  rojo, las tres modalidades. La del asesor lista sus procesos con modalidad y número. El coordinador ve las de los
  procesos de su seguimiento (sus carreras), no solo las que tienen su nombre (`idsEnSeguimiento`).
- En el seguimiento, «Bitácora» aparece en todos los procesos y, en la pestaña «Asesores», en cada asesor.
- Probado con `admin@uni.test`: bitácora del proyecto 70 (registros, informes individuales y general, aprobaciones) y
  del asesor 39 con sus 12 procesos. No probé en el navegador que una acción nueva escriba su evento (necesita la
  cuenta del asesor o del egresado del proceso); el código compila y usa `registrarEvento`, que no interrumpe la acción
  si falla.
- No incluye los cambios de estado de la propuesta (están en el histórico de cada propuesta).

### G5. **Hecha (30-nov-2026).**
- Tabla `recordatorios_seguimiento` (`scripts/crear_recordatorios_seguimiento.ts`, corrido en desarrollo; **falta en la
  base principal** con `--confirmo-base-principal`): proceso, destinatario (egresado o asesor), quién lo envió y su rol,
  motivo, mensaje y fecha.
- En el seguimiento, los procesos atrasados o en riesgo tienen **«Enviar recordatorio»**: ventana con «Para» (egresado o
  equipo, o el asesor por nombre) y el mensaje ya escrito con lo que le toca a cada uno, que se puede editar. Sugiere a
  quien corresponde el motivo del semáforo. Debajo de los botones: «Último recordatorio hace N días, al equipo».
- Acción `enviarRecordatorio` (`actions/recordatorios.ts`): solo coordinación, administración o decanato, y solo procesos
  de su seguimiento. Llega como notificación a todo el equipo o al asesor (respuesta 3: solo dentro del sistema), queda
  en la tabla y en la bitácora del proceso («Recordatorio de coordinación», con el mensaje como detalle). Uno por día a
  cada destinatario del mismo proceso.
- Informes del administrador (`/admin/seguimiento`): «Avisos de retraso» en pre-ejecución, seguimiento de la cohorte que
  finaliza y procesos terminados ya no son ejemplo; muestran los recordatorios reales («Sin avisos» o «1 aviso (1 al
  egresado), último el 2026-11-30»), también en el CSV.
- Probado con `admin@uni.test` en el proyecto 70: texto sugerido para el equipo y para el asesor, envío al equipo (3
  notificaciones, evento en la bitácora, «Último recordatorio hoy, al equipo», texto del informe del administrador) y el
  límite de uno por día. Datos de prueba borrados (recordatorio, 3 notificaciones y el evento).

### Ajuste de «Ver proceso». **Hecho (30-nov-2026).**
- La página de la propuesta del coordinador (`/coordinador/propuestas/[id]`), cuando ya tiene asesor, empieza con
  **«Cómo va el proceso»**: la misma tarjeta del seguimiento (semáforo, etapa con los 21 días o avance del cronograma,
  informes de pasantía, «Le toca», entregas que esperan al asesor, «Bitácora» y «Enviar recordatorio»), sin el botón
  «Ver proceso». La tarjeta pasó a `components/coordinador/TarjetaSeguimiento.tsx` y la usan las dos páginas;
  `procesoSeguimiento(usuario, id)` calcula un solo proceso con el mismo alcance.
- Título «Proceso N.º X» con asesor («Revisión de la propuesta N.º X» sin él). «Volver» lleva al seguimiento cuando hay
  asesor.
- Sin emojis en esa página ni en `DocumentosPropuestaSection` (que también usa la página del asesor): textos e íconos de
  línea.
- Probado con `admin@uni.test` en el proyecto 70, la investigación 51 (antes de la ejecución) y la pasantía 65.
- **Queda:** el menú marca «Por revisar y asignar» en esta página aunque se llegue desde el seguimiento. La «Fortaleza
  de la propuesta» sigue apareciendo también en procesos en ejecución.

### Menú y fortaleza en la página del proceso. **Hecho (1-dic-2026).**
- El proceso con asesor se abre dentro de la sección de la que viene: `/coordinador/seguimiento/[id]` (desde el
  seguimiento) y `/coordinador/asignadas/[id]` (desde Asignadas), así el menú marca esa pestaña y «Volver» regresa ahí.
  El cuerpo de la página pasó a `propuestas/[id]/PaginaProceso.tsx`; las tres rutas lo usan con su sección.
- `/coordinador/propuestas/[id]` queda para «Por revisar y asignar» (sin asesor). Con asesor redirige al seguimiento, así
  los enlaces de notificaciones y de Solicitudes también marcan «Seguimiento».
- La «Fortaleza de la propuesta» ya no aparece en procesos en ejecución ni cerrados.
- Probado con `admin@uni.test`: 41 (redirige al seguimiento), 51 (antes de la ejecución, con fortaleza), 74 desde
  Asignadas (sin fortaleza, «Volver a asignadas») y 67 sin asesor (sigue en «Por revisar y asignar»).
