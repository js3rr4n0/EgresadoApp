# Ajustes al seguimiento del coordinador y diseño de sus pestañas (4-dic-2026)

Origen: notas del usuario «Seguimientos de procesos coordinador», del 4-dic-2026. Piden lo siguiente:

- recordatorios: cambiar el texto del botón y mostrar cuáles se enviaron;
- dejar claro quién está atrasado;
- un semáforo que mida si el trabajo va a terminar, no los atrasos de las actividades;
- «Ver proceso» con siete pestañas;
- aplicar el sistema de diseño aprobado (`specs/SISTEMA_DISENO.md`) a **todas** las pestañas del coordinador, no solo al
  seguimiento.

Este documento sigue a `SEGUIMIENTO_COORDINADOR.md` (G1–G5). Las reglas del seguimiento están en
`src/lib/seguimientoCoordinacion.ts` y los datos en `src/lib/seguimientoCoordinacionServidor.ts`.

## 1. Cómo funciona hoy

| Punto de las notas | Hoy | Archivo |
|---|---|---|
| Botón de recordatorio | Dice «Enviar recordatorio». Solo sale si el proceso está atrasado o en riesgo. Debajo dice «Último recordatorio hace N días», sin la lista completa. | `components/coordinador/EnviarRecordatorio.tsx`, `TarjetaSeguimiento.tsx` |
| Recordatorios guardados | Los que envía el coordinador quedan en `recordatorios_seguimiento`: fecha, a quién, quién lo envió, motivo y mensaje. Los automáticos todavía no existen. | `lib/schema.ts` |
| Quién está atrasado | Hay cajas «Le toca: Egresado o equipo / Asesor / Coordinación» con lo pendiente. No dicen el nombre de la persona ni separan lo vencido de lo que solo está pendiente. | `TarjetaSeguimiento.tsx` |
| Semáforo | Se calcula con las actividades. Antes de la ejecución, con los 21 días: riesgo desde el día 15, atrasado al pasar el 21. En ejecución: actividades del cronograma o informes vencidos dan «atrasado»; los que vencen en 7 días o las revisiones del asesor fuera de plazo dan «en riesgo». Es un filtro de la lista y tiene un indicador. | `seguimientoCoordinacion.ts` |
| Fechas de la cohorte | `periodos` guarda: recepción, aprobación de propuestas, inicio de ejecución, informes 1 a 4, visita del asesor, informe final (`max_informe_final`) y `max_aprobacion_final`. Ese último campo dice «Finalización del periodo técnico» en la configuración de la cohorte, pero el seguimiento de cohortes lo llama «cierre administrativo». **No hay un campo propio del período administrativo.** | `lib/schema.ts`, `components/PeriodosManager.tsx`, `lib/seguimientoCohortes.ts` |
| «Ver proceso» | Arriba, la tarjeta «Cómo va el proceso». Abajo, seis pestañas: «Documentos obligatorios», «Documento PDF (hoja oficial)», «Egresado, empresa y actores», «Detalles y objetivos», «Plan de trabajo» e «Histórico». Las pestañas vienen de la vista de la propuesta y casi no muestran la ejecución: no salen informes de período, visita, comentarios del asesor ni cambios al plan. La bitácora es una página aparte. | `coordinador/propuestas/[id]/PaginaProceso.tsx`, `CoordinadorProgresoClient.tsx` |
| Diseño | Solo el panel del asesor usa el sistema de diseño. El coordinador usa rojo para la identidad, para los botones principales, para «atrasado» y para los contadores. Los archivos con más rojo son `DocumentosPropuestaSection` (63 usos), `CoordinadorProgresoClient` (52), `TarjetaSeguimiento` (31), la página de seguimiento (28) y `PanelAsignacion` (23). | `app/coordinador/**`, `components/coordinador/**` |

## 2. Propuesta del semáforo de finalización

El semáforo responde a una sola pregunta: **¿este trabajo va a terminar en su cohorte?** Se calcula con las fechas de la
cohorte y con el avance total, no con cada actividad. Los atrasos de actividades (una actividad del cronograma vencida,
una revisión del asesor fuera de plazo) se ven en la tarjeta, con el nombre de quien debe moverlos, pero **no cambian el
semáforo ni sirven de filtro**.

### Etapas obligatorias con fecha límite

| Etapa | Fecha límite | Se cumple cuando |
|---|---|---|
| Pre-ejecución | 21 días desde la aprobación de la propuesta | Están los requisitos: plan, dictámenes y primer contacto |
| Inicio de la ejecución | `max_inicio_proceso` de la cohorte | La coordinación dio el inicio |
| Informes de período 1 a 4 | `max_primer_informe` … `max_cuarto_informe` | El informe se envió (aprobarlo es tarea del asesor) |
| Visita del asesor (pasantía) | `visita_asesor_fin` | El informe de visita está completo |
| Informe final | `max_informe_final` | El informe final se envió |
| Fin del período técnico | Ver pregunta 1 | El informe final está aprobado |

En proyecto e investigación, los informes de período son los cortes del plan de trabajo. En la entrega se revisa con
qué registros se cumple cada corte.

### Los cuatro estados

| Estado | Tono del sistema de diseño | Regla propuesta |
|---|---|---|
| **A tiempo** | `hecho` (verde) | Ninguna etapa obligatoria vencida, ninguna por vencer y el avance acompaña al tiempo. |
| **En riesgo** | `atencion` (ámbar) | Sigue dentro de los plazos, pero cumple al menos una de estas condiciones: (a) una etapa obligatoria vence en 7 días o menos y no está cumplida; (b) en la pre-ejecución, desde el día 15 le faltan requisitos; (c) el avance del cronograma está **15 puntos o más** por debajo del avance esperado a la fecha (la referencia por subperíodos del 3-dic). |
| **Atrasado** | `urgente` (rojo, late) | Cumple al menos una de estas condiciones: (a) una etapa obligatoria venció y no está cumplida; (b) está en el último mes del período técnico y no envió el informe final. |
| **Fuera de proceso** | Nuevo: oscuro neutro, sin latido | Ya no alcanza a terminar en esta cohorte: (a) el fin estimado se corre más allá del fin del período técnico (lo mismo que `riesgoBaja` en el seguimiento de cohortes); (b) pasó el fin del período técnico y el informe final no está aprobado; (c) tiene una baja aprobada. |

- «Fuera de proceso» **no late**. Ya no es algo que se resuelve con prisa: la coordinación tiene que decidir, por
  ejemplo dar de baja o pasar a otra cohorte. Por eso lleva un tono propio, gris oscuro con texto blanco, que se agrega
  a `lib/tonos.ts` como sexto tono, `cerrado`.
- La lista se ordena así: fuera de proceso, atrasado, en riesgo, a tiempo.
- Los indicadores de arriba pasan a ser los cuatro estados. Cada uno filtra la lista. Se quita «Revisiones fuera de
  plazo» como indicador, porque es un atraso de actividad y ya se ve en la pestaña «Asesores».

## 3. Entregas

- **SC1. Recordatorios.**
  - El botón dice **«Enviar recordatorio adicional»** y sale en todos los procesos, no solo en los atrasados (ver
    pregunta 3).
  - Al lado, un enlace **«Recordatorios (N)»** abre una ventana con dos partes:
    - **Automáticos:** queda estática, porque el módulo todavía no existe. Lista los recordatorios que el sistema
      enviará según las fechas de la cohorte (por ejemplo, «3 días antes del primer informe: 12-ene-2027»), marcados
      «Próximamente», con una nota de que el módulo aún no está activo.
    - **Adicionales:** los reales de `recordatorios_seguimiento`, del más reciente al más antiguo, con fecha y hora, a
      quién (con nombre), quién lo envió, el motivo y el mensaje, que se puede desplegar.
  - Si no hubo ninguno, la ventana lo dice.
- **SC2. Semáforo de finalización.**
  - Reglas nuevas en `seguimientoCoordinacion.ts`, con funciones puras y la tabla de la sección 2.
  - Los datos de las etapas y del avance esperado se arman en el servidor.
  - El filtro «Semáforo» pasa a llamarse **«Estado del trabajo»** y tiene los cuatro estados.
  - Indicadores nuevos y nuevo orden de la lista.
  - Pruebas de las reglas en `scripts/` con casos de cada estado.
- **SC3. Tarjeta: quién está atrasado.** La tarjeta se rehace con el sistema de diseño:
  - Arriba, la etiqueta del estado del trabajo y su motivo, por ejemplo «Atrasado: no envió el segundo informe (venció
    el 3-dic)».
  - Un bloque **«Atrasos»** por persona, con su rol y su nombre:
    - «Asesor · Marco Solís: 3 entregas sin revisar, la más antigua hace 9 días»;
    - «Egresado · Ana Pérez: actividad 1.2.1 vencida en el período 2».
  - Cada atraso lleva su etiqueta de tono: rojo y con latido si está vencido, ámbar si está por vencer.
  - Lo que solo está pendiente, sin vencer, va aparte como «Le toca», más discreto.
  - En equipos se nombra al integrante cuando el registro es suyo.
  - El filtro «Le toca a» se queda, porque dice de quién es el turno y no si va atrasado (ver pregunta 4).
- **SC4. «Ver proceso», parte 1: estructura y cuatro pestañas.**
  - La página de un proceso con asesor queda así: arriba, la tarjeta del proceso; abajo, **siete pestañas** en el orden
    de las notas. El orden se puede cambiar en la pregunta 5.
  - Las pestañas se pueden enlazar (`?pestana=documentos`), así la tarjeta puede llevar a una pestaña directamente.
  - En esta entrega se hacen cuatro pestañas:
    - **Documentos:** todos los documentos, por etapa.
      - Propuesta: documento de la propuesta, hoja oficial, carta de aceptación, dictamen de la propuesta, plan de
        trabajo y su dictamen.
      - Ejecución: primer contacto, informes de período o mensuales, informe de visita, informe final y su dictamen.
      - Cada documento con su estado y su fecha, y con «Abrir» o «Descargar».
      - Lo que aún no existe sale en gris, como «Pendiente».
    - **Detalles y objetivos:** lo que hoy tiene esa pestaña, con el sistema de diseño.
    - **Actores:** egresado o integrantes (carné, carrera y contacto), asesor, coordinador, empresa, sucursal,
      supervisor (o «Sin supervisor empresarial» con su constancia) y firmantes. Las valoraciones del cierre pasan aquí.
    - **Histórico:** une el historial de estados, la bitácora de eventos (G4) y los recordatorios, en una sola línea de
      tiempo que se puede filtrar por tipo. La página «Bitácora» aparte se retira y su botón lleva a esta pestaña (ver
      pregunta 6).
- **SC5. «Ver proceso», parte 2: las otras tres pestañas.**
  - **Comentarios del asesor:**
    - en la propuesta: revisiones, comentarios por paso y observaciones;
    - en la ejecución: comentarios de las revisiones de registros y entregas, comentarios de los informes y notas de
      seguimiento de pasantía.
    - Agrupados por etapa y fecha. Solo se leen; el coordinador no comenta aquí.
  - **Cronograma o plan de trabajo:**
    - el cronograma con lo planificado y lo registrado por período;
    - debajo, **«Modificaciones al plan»**: cambios de actividad pedidos y aprobados, correcciones del plan y versiones,
      con fecha, quién lo pidió, quién lo aprobó y el motivo. Si no hubo cambios, lo dice.
  - **Avance:** cómo va el llenado de cada uno.
    - Egresado: elementos de la ficha completos, registros por período y entregas por objetivo.
    - Asesor: entregas revisadas y pendientes, dictámenes y visita.
    - Con barras en gris (verdes al completar), según el sistema de diseño.
- **SC6. Sistema de diseño en las listas del coordinador.** Se aplica a:
  - el menú y el encabezado (`EncabezadoCoordinacion`);
  - «Por revisar y asignar», «Asignadas», «Cupos», «Por recibir», «Empresas», «Solicitudes» y «Asesores»;
  - el seguimiento completo: indicadores, pestañas, filtros, tabla de asesores y bitácora del asesor.

  Las reglas que se siguen son las del sistema de diseño:
  - el granate solo para la identidad y el botón principal;
  - los contadores del menú en el tono «te toca»;
  - un solo botón principal por tarjeta;
  - lo vencido con latido.

  Se toman capturas de antes y después en `specs/capturas/coordinador/`.
- **SC7. Sistema de diseño en revisar y asignar, y en los documentos.**
  - Se aplica a `RevisarAsignar`, `PanelAsignacion`, `AsignarAsesor`, `ResolverBaja`, `TablaSolicitudesCoordinacion` y
    `DocumentosPropuestaSection`.
  - `DocumentosPropuestaSection` también la usa el asesor en su vista de propuesta, y `TablaSolicitudesCoordinacion`
    también la usa la administración. El cambio se verá igual en esas pantallas.
  - Capturas de antes y después.
- **SC8. Pruebas.**
  - Un recorrido en el navegador con el coordinador: semáforo con procesos de cada estado (los datos de prueba se
    preparan y luego se restauran), recordatorios, tarjeta, las siete pestañas en las tres modalidades y las pantallas
    de SC6 y SC7.
  - `tsc` y lint sin errores.

Orden sugerido: SC2 → SC3 → SC1 → SC4 → SC5 → SC6 → SC7 → SC8. El semáforo va primero porque cambia la tarjeta y los
indicadores.

## 4. Preguntas

1. **Períodos técnico y administrativo.** La cohorte no tiene una fecha propia para el período administrativo. Propongo
   tomar las fechas así:
   - **período técnico:** desde el inicio de la ejecución hasta el informe final (`max_informe_final`);
   - **período administrativo:** desde ahí hasta `max_aprobacion_final` (aprobación del informe final, dictamen y
     cierre).

   La etiqueta de la configuración de la cohorte cambiaría de «Finalización del periodo técnico» a «Cierre del período
   administrativo». La otra opción es agregar una fecha nueva a la cohorte. ¿Cuál prefieres?
2. **Reglas del semáforo.** ¿Aceptas las de la sección 2, en particular estas tres?
   - «En riesgo» con 7 días antes de una etapa y 15 puntos de avance por debajo de lo esperado.
   - «Atrasado» durante el último mes del período técnico sin informe final.
   - «Fuera de proceso» con un tono oscuro propio y sin latido.
3. **Recordatorio adicional.** ¿El botón sale en todos los procesos, también en los «a tiempo», o solo en los que no
   están a tiempo, como hoy?
4. **Filtro «Le toca a».** ¿Se queda? Dice de quién es el turno, no quién va atrasado.
5. **Pestañas de «Ver proceso».** ¿El orden de las notas está bien (Documentos, Detalles y objetivos, Comentarios del
   asesor, Cronograma, Avance, Actores, Histórico)? ¿Y «Documento PDF (hoja oficial)» pasa a ser un documento más dentro
   de «Documentos»?
6. **Bitácora.** ¿La página aparte se une a la pestaña «Histórico»? La bitácora de cada asesor, en la pestaña
   «Asesores», se queda como está.
7. **Fuera de proceso: acciones.** ¿La tarjeta de un proceso fuera de proceso debe ofrecer alguna acción, por ejemplo
   «Iniciar baja», o solo mostrarlo por ahora?

## 5. Respuestas (4-dic-2026)

El usuario aceptó todas las propuestas.

- **Pregunta 1:** se hace según la propuesta: el período técnico termina en el informe final (`max_informe_final`) y el
  administrativo en `max_aprobacion_final`. El usuario confirmará después cómo funcionan esas fechas, así que el cálculo
  las toma de un solo lugar (`fechasPeriodos` en `seguimientoCoordinacion.ts`) para poder cambiarlas fácil. La
  etiqueta de la configuración de la cohorte se cambia cuando se confirme.
- **Preguntas 2 a 7:** como se propuso.
  - Reglas del semáforo de la sección 2.
  - El botón de recordatorio adicional sale en todos los procesos.
  - «Le toca a» se queda.
  - Orden de pestañas de las notas, con la hoja oficial dentro de «Documentos».
  - La bitácora se une a «Histórico».
  - «Fuera de proceso» solo se muestra por ahora.

## 6. Hechas

### SC2. Semáforo de finalización. **Hecha (4-dic-2026).**

- **Reglas** en `lib/seguimientoCoordinacion.ts`.
  - `estadoTrabajo` aplica la tabla de la sección 2. Constantes: `DIAS_RIESGO_ETAPA = 7`, `PUNTOS_RIESGO_AVANCE = 15` y
    `DIAS_ULTIMO_MES = 30`.
  - `fechasPeriodos` decide en un solo lugar dónde termina cada período (pregunta 1, por confirmar).
  - Avance esperado a la fecha:
    - `avanceEsperadoPlan` (proyecto e investigación): la parte de las columnas planificadas que ya pasó, agregada como
      el avance real;
    - `avanceEsperadoPasantia`: las actividades cuya semana ya terminó.
  - `semaforoAntes` y `semaforoEjecucion` pasan a ser `turnosAntes` y `turnosEjecucion`: solo dicen a quién le toca. Ya
    no deciden el semáforo.
- **Etapas que se usan** (`lib/seguimientoCoordinacionServidor.ts`):
  - **Antes de la ejecución:**
    - aprobación de la propuesta (`max_aprobacion_propuesta`), mientras no esté aprobada;
    - requisitos de la pre-ejecución, a los 21 días de la aprobación.
    - El fin estimado es el fin del período técnico corrido por los días de retraso. Si pasa del cierre
      administrativo, el trabajo queda «fuera de proceso».
    - El inicio de la ejecución no se cuenta aparte, porque ya lo cubren los 21 días de cada proceso.
  - **Pasantía:** cada informe con su fecha límite (el último es el informe final) y la visita del asesor
    (`visita_asesor_fin`). `resumenPasantia` devuelve ahora `entregasInformes`, `totalInformes` y `avanceEsperado`.
  - **Proyecto e investigación:**
    - un informe por período, con las fechas de la cohorte, igual que el seguimiento de cohortes del administrador;
    - el informe final, si la ficha lo pide; si no, el informe del último período.
  - El trabajo está terminado cuando el informe final está aprobado.
- **Tono nuevo `cerrado`** (Fuera de proceso) en `lib/tonos.ts` y `globals.css`: gris oscuro, sin latido y el más fuerte
  en `tonoMasFuerte`.
- **Página del seguimiento:**
  - Los indicadores son los cuatro estados de la pestaña. Están dentro del panel, filtran al hacer clic y otro clic
    quita el filtro. La franja roja late solo si hay atrasados.
  - Se quitaron los indicadores anteriores.
  - El filtro se llama «Estado del trabajo».
  - El número rojo de cada pestaña cuenta los atrasados y los fuera de proceso.
  - La tabla de asesores dice «Estado de sus trabajos» y cuenta los fuera de proceso.
  - El formulario se rehace al cambiar los filtros, para que los desplegables muestren el filtro elegido.
- **Tarjeta (solo lo necesario; SC3 la rehace):** etiqueta y franja con el tono del estado, y avance «90% de N%
  esperado», en gris (verde al completar).
- **Pruebas:**
  - 13 comprobaciones nuevas en `scripts/fichas/verificar_fichas.ts`; las de G2 se ajustaron a los turnos. Todo en
    orden.
  - `tsc` y lint sin errores.
  - En el navegador, con el coordinador de prueba:
    - «Antes de la ejecución»: 2 a tiempo, 1 atrasado y 3 fuera de proceso;
    - «En ejecución»: 2 a tiempo y 6 atrasados;
    - el filtro funciona y «Ver proceso» muestra el estado.
  - No se cambiaron datos.
- **Pendiente:** el servidor de desarrollo siguió entregando el CSS anterior. El tono «cerrado» se probó inyectando sus
  reglas en la página; hay que reiniciar `npm run dev` para verlo.

### SC3. Tarjeta: quién está atrasado. **Hecha (4-dic-2026).**

- **Reglas** (`lib/seguimientoCoordinacion.ts`):
  - **`atrasosDelProceso`** arma lo vencido (`urgente`) y lo por vencer (`atencion`) de cada persona, con su rol y su
    nombre: Asesor, Egresado, Equipo (con los nombres) o Integrante. Toma de:
    - las etapas del estado del trabajo (SC2): informes, visita y aprobación de la propuesta;
    - cada requisito que falta en la pre-ejecución, a nombre de quien debe cumplirlo. Pasados los 21 días está
      vencido; desde el día 15 o a 7 días, por vencer;
    - las actividades del cronograma vencidas o por cerrar, a nombre del integrante responsable si el plan lo dice; si
      no, del equipo;
    - las entregas sin revisar del asesor: fuera de plazo están vencidas; en el día del plazo, por vencer.
  - **«Le toca»** (`turnosAntes` y `turnosEjecucion`) solo lleva lo que sigue a tiempo:
    - las entregas dentro del plazo de revisión;
    - la próxima etapa, si vence en más de 7 días;
    - en la pre-ejecución, los requisitos que no salen como atraso.
    - Con `clave` se evita repetir lo que ya está en «Atrasos».
    - Los textos están en la voz de la coordinación, por ejemplo «Dictamen de propuesta: pendiente».
  - El recordatorio incluye primero los atrasos del destinatario y luego lo que le toca.
- **Tarjeta** (`components/coordinador/TarjetaSeguimiento.tsx`), rehecha con el sistema de diseño:
  - Etiqueta del estado y su motivo en el color del tono.
  - Bloque «Atrasos» por persona («Asesor · Marco Antony Solis»), con una etiqueta «Vencido» (late) o «Por vencer» en
    cada punto, y «Ver entregas por revisar» en el asesor.
  - Bloque «Le toca», más discreto.
  - Barra de días y de avance en gris (roja si pasó de los 21 días; verde al completar).
  - Informes con los tonos de su estado.
  - «Ver proceso» como único botón principal, «Bitácora» como secundario.
  - Al recordatorio se le sugiere la persona con el primer atraso.
- **Filtro «Le toca a»:** considera los atrasos y los turnos. La pestaña «Asesores» cuenta los dos como pendientes del
  asesor.
- **Pruebas:**
  - 8 comprobaciones nuevas (SC3) en `verificar_fichas.ts`. Todo en orden.
  - `tsc` y lint sin errores.
  - En el navegador, con el coordinador de prueba:
    - pasantía: «Asesor · Marco Antony Solis: 2 entregas sin revisar fuera de plazo, la más antigua hace 67 días» y
      «Egresado · …: Informe final: venció el 28 oct 2026»;
    - proyecto: «Equipo · …: 5 actividades vencidas»;
    - pre-ejecución: los dictámenes a nombre del asesor y el plan a nombre del equipo;
    - el filtro «Le toca a: Asesor» funciona.
  - No se cambiaron datos.
- **Pendiente:**
  - El botón y la ventana de recordatorios son de SC1.
  - El rojo del encabezado y de las pestañas es de SC6.

### SC1. Recordatorios. **Hecha (4-dic-2026).**

- **Botón «Enviar recordatorio adicional»** (`components/coordinador/EnviarRecordatorio.tsx`):
  - Sale en todos los procesos, también en los que van a tiempo (pregunta 3).
  - La ventana tiene el mismo título y aclara que se suma a los recordatorios automáticos.
  - Sistema de diseño: el botón de la tarjeta es secundario; «Enviar» es el principal granate; la opción elegida va en
    granate suave; el aviso de éxito va en el tono «hecho» y el de error en el tono «urgente».
- **Enlace «Recordatorios (N)»**, con «Último hoy, al asesor» debajo, que abre la ventana nueva
  `components/coordinador/RecordatoriosProceso.tsx`:
  - **Recordatorios adicionales:** los de `recordatorios_seguimiento`, del más reciente al más antiguo. Cada uno con:
    - a quién, con rol y nombre;
    - fecha y hora de El Salvador;
    - quién lo envió y con qué rol;
    - el motivo;
    - «Ver el mensaje», que se despliega.
    - Si no hay, la ventana lo dice.
  - **Recordatorios automáticos**, con la etiqueta «Próximamente»: una nota de que el módulo aún no está activo y la
    lista estática de los que enviaría según las etapas pendientes. Son un aviso 3 días antes y otro el día que vence,
    solo de hoy en adelante y con su destinatario (`recordatoriosAutomaticos` en `seguimientoCoordinacion.ts`).
- **Datos:**
  - `recordatoriosPorPropuesta` (en `lib/recordatoriosServidor.ts`) da la lista completa, con el remitente y los días.
  - El proceso del seguimiento lleva ahora `recordatorios` (la lista) y `etapas` (las de SC2).
  - `avisosPorPropuesta` se queda para los informes del administrador.
- **Pruebas:**
  - 1 comprobación nueva en `verificar_fichas.ts`. Todo en orden.
  - `tsc` y lint de los archivos tocados sin errores. Los errores de lint de `DocumentosPropuestaSection` son
    anteriores y se ven en SC7.
  - En el navegador, con el coordinador de prueba:
    - todos los procesos muestran el botón y «Recordatorios (0)»;
    - en la propuesta 73 la ventana sugirió al asesor, con su atraso en el mensaje;
    - se envió un recordatorio, y la ventana lo mostró con todos sus datos y los automáticos previstos (informes de
      los períodos 3 a 5 y el final).
  - Luego se borraron el recordatorio de prueba, su notificación y su evento de bitácora.

### SC4. «Ver proceso», parte 1: estructura y cuatro pestañas. **Hecha (4-dic-2026).**

- **Página:** un proceso con asesor, abierto desde «Seguimiento» o «Asignadas», muestra arriba la tarjeta del proceso y
  abajo las siete pestañas en el orden de las notas (`components/coordinador/proceso/PestanasProceso.tsx`). Cada una se
  enlaza con `?pestana=` (`documentos`, `detalles`, `comentarios`, `cronograma`, `avance`, `actores`, `historico`). La
  vista anterior (`CoordinadorProgresoClient`) solo queda para los procesos fuera del alcance de quien consulta.
- **Documentos**, por etapa (`documentosDelProceso` en `lib/procesoCoordinadorServidor.ts`):
  - Propuesta: hoja oficial, carta de aceptación, propuesta aceptada firmada y dictamen de la propuesta.
  - Plan de trabajo: en pasantía, el cronograma (Gantt) y el plan firmado; en proyecto e investigación, el protocolo
    (con Word) o el plan, con su estado y versión. Además, el dictamen del plan.
  - Ejecución: en pasantía, primer contacto, informes mensuales e informe de visita; en proyecto e investigación, un
    informe por período.
  - Informe final: el informe final y, en proyecto e investigación, el dictamen que escribe el asesor al aprobarlo.
  - Cada documento lleva su estado con el tono del sistema de diseño, su fecha y «Abrir» o «Descargar Word».
  - Lo que falta sale «Pendiente», o «Vencido» si ya pasó su fecha límite (la del semáforo, SC2).
  - Los archivos subidos se abren por una ruta nueva, `/api/coordinador/documento/[propuestaId]/[tipo]`. Revisa que
    el proceso esté en el seguimiento de quien consulta y no carga el archivo en la página.
  - Vistas nuevas de solo lectura para coordinación: `/coordinador/propuestas/[id]/plan` (protocolo),
    `/informe-final` (solo si ya se entregó, para no crear el informe al leerlo) e `/informe-periodo?periodo=`.
  - Limitaciones:
    - el informe de primer contacto no tiene vista para coordinación (es un formulario del asesor): se muestran su
      estado y su fecha;
    - en proyecto sin protocolo, el plan se verá en «Cronograma y plan» (SC5).
- **Detalles y objetivos:** título, planteamiento o justificación, alcance, objetivo general y objetivos específicos,
  con el sistema de diseño. La fortaleza de la propuesta sale aquí mientras no esté en ejecución.
- **Actores:**
  - egresado o integrantes, con carné, carrera y correo;
  - asesor, con «Cambiar asesor» (`CambiarAsesor.tsx`, sin el asesor actual en la lista), y coordinador;
  - empresa, sucursal, dirección y período de la carta;
  - supervisor, o «Sin supervisor empresarial» con su constancia, y los firmantes;
  - patrocinador, beneficiario, ejecutor y financista si la propuesta los tiene;
  - las valoraciones del cierre.
- **Histórico** (`historicoDelProceso`): une el historial de estados, la bitácora (sin sus eventos de recordatorio) y
  los recordatorios adicionales con su mensaje, en una línea de tiempo. Va de lo más reciente a lo más antiguo, se
  filtra por tipo (`?ver=estado|bitacora|recordatorio`) y se pagina de 30 en 30. La página «Bitácora» aparte redirige
  aquí con el filtro «Bitácora». El botón de la tarjeta y la bitácora del asesor llevan a esta pestaña.
- **Comentarios del asesor, Cronograma y plan, y Avance:** dicen que se habilitan en la siguiente entrega (SC5).
- **Pruebas:**
  - 5 comprobaciones nuevas en `verificar_fichas.ts` (`lib/procesoCoordinador.ts`: pestañas, filtros, informes de
    pasantía). Todo en orden.
  - `tsc` y lint de los archivos nuevos sin errores.
  - En el navegador, con el coordinador de prueba, en las propuestas 65 y 40 (pasantía), 70 y 82 (proyecto), y 71 y
    73 (investigación):
    - las cuatro pestañas cargan;
    - cada «Abrir» y «Descargar Word» responde (PDF, protocolo, informe de período, informe final y Word);
    - la ruta de archivos niega una propuesta fuera del alcance;
    - el enlace viejo de la bitácora lleva al Histórico filtrado;
    - «Cambiar asesor» abre y se cerró sin cambiar nada.
  - No se modificaron datos.

### SC5. «Ver proceso», parte 2: las otras tres pestañas. **Hecha (4-dic-2026).**

Componentes en `components/coordinador/proceso/PestanasEjecucion.tsx` y datos en `lib/procesoPestanasServidor.ts`.
Solo leen y no crean filas: no usan las acciones que «aseguran» registros.

- **Comentarios del asesor** (`comentariosDelProceso`), agrupados por etapa (propuesta, plan de trabajo, ejecución e
  informe final) y de lo más reciente a lo más antiguo. Se filtran por etapa con `?ver=`. Cada comentario dice sobre
  qué es, su resultado (con observaciones, aprobado, nota de seguimiento o para el decanato), su fecha y su texto.
  - Propuesta: cada solicitud de ajustes con su texto. Sale del aviso que recibió el líder, porque la propuesta solo
    guarda la última.
  - Plan, ejecución e informe final: los eventos de la bitácora del asesor que llevan su comentario. Así sale cada
    ronda de revisión (registros, subperíodos, entregas por objetivo, informes, capítulos) y las notas de seguimiento
    de pasantía.
  - Los comentarios para el decanato de cada informe de período.
  - Un plan revisado antes de que su revisión quedara en la bitácora muestra su último comentario.
- **Cronograma y plan** (`cronogramaDelProceso`):
  - Pasantía:
    - el cronograma por período y subperíodo, con cada actividad, su fecha y el estado de su registro, y «Ver el
      Gantt»;
    - «Modificaciones al plan»: las solicitudes de cambio de actividad, con qué se pidió, el motivo, quién lo pidió,
      quién lo resolvió y su respuesta;
    - «Correcciones y versiones»: las rondas de ajustes de la propuesta y su cronograma.
  - Proyecto e investigación:
    - el Gantt del plan (`GanttProyecto`), con el avance por período si ya está en ejecución;
    - «Modificaciones al plan»: los cambios y acontecimientos que el egresado registró en su bitácora, aceptados al
      aprobar el registro;
    - «Correcciones y versiones»: envíos, correcciones y aprobación del plan, y objetivos ajustados.
  - Si no hubo cambios, lo dice.
- **Avance** (`avanceDelProceso`). Las barras van en gris y se ponen verdes al completarse.
  - Egresado, por integrante en los equipos:
    - en proyecto e investigación: registros enviados y aprobados hasta el período actual, entregas por objetivo e
      informes de período;
    - en pasantía: actividades enviadas y aprobadas (en total y por período) e informes mensuales.
  - Asesor:
    - un aviso con las entregas por revisar y cuántas están fuera de plazo;
    - revisiones hechas, dictámenes y plan aprobado;
    - en pasantía, el primer contacto y la visita;
    - si la ficha lo pide, el informe final.
- **Pruebas:**
  - 3 comprobaciones nuevas en `verificar_fichas.ts`. Todo en orden.
  - `tsc` y lint sin errores.
  - En el navegador, con el coordinador de prueba, se probaron las tres pestañas en la pasantía 65 y la 40, el
    proyecto 70 (equipo de tres), el proyecto 82 (antes de la ejecución) y la investigación 73.
  - No se modificaron datos.

### SC6. Diseño en el menú, el encabezado y las listas del coordinador. **Hecha (4-dic-2026).**
- **Encabezado (`EncabezadoCoordinacion`):** granate de identidad liso, sin el degradado rojo y rosa. La etiqueta y el
  texto van en blanco translúcido. Lo usan todas las páginas del coordinador.
- **Menú (`DashboardHeader`):**
  - la pestaña activa, en granate de identidad;
  - los contadores («Por revisar y asignar», «Solicitudes»), en azul «te toca» en lugar de rojo. Solo los usa el
    coordinador.
  - La barra superior se queda como estaba: es identidad y la comparten el egresado y el decanato.
- **Cómo se clasificó cada color de estado:**

  | Pantalla | Elemento | Antes | Ahora |
  |---|---|---|---|
  | Por revisar y asignar | «Requisitos incompletos» | Rojo | Te toca (rechazar o pedir a la administración; cambiado en SC7) |
  | Por revisar y asignar | «Rechazada por…» | Rojo | Te toca (elegir otro asesor) |
  | Por revisar y asignar | «Rechazar» | Borde rojo | Secundario con texto de alerta |
  | Cupos | Disponible, casi lleno, lleno | Verde, ámbar, rojo | Hecho, por vencer, en espera |
  | Cupos | Carrera sin lugares | Rojo | Gris (no está vencido) |
  | Por recibir | Enviada, devuelta, en redacción | Verde, ámbar, gris | Hecho, en espera, en espera |
  | Por recibir | Sin empezar | Rojo | Por vencer (es el riesgo) |
  | Por recibir | «Faltan N lugares» | Rojo | Te toca (ajustar cupos) |
  | Empresas | Inhabilitada, verificada | Rojo, verde | Fuera de proceso, hecho |
  | Solicitudes | «N pendientes» de empresa | Rojo sólido | Te toca |
  | Asesores | Activo, inactivo, «Ver más» | Verde, gris, rojo | Hecho, en espera, granate de identidad |
  | Seguimiento | Contador de cada pestaña | Rojo | Rojo: cuenta atrasados y fuera de proceso |
  | Seguimiento, asesores | Fila con revisiones fuera de plazo y sus textos | Rojo suelto | Tono «vencido» |
  | Seguimiento, asesores | «Nada por revisar» | Verde suelto | Tono «hecho» |
  | Seguimiento, asesores | «Ver sus procesos» | Rojo | Granate, el único principal de la fila |
  | Bitácora del asesor | Error | Rojo suelto | Tono «vencido» |

- **Campos de búsqueda y filtros:** el foco en granate de identidad.
- **Lo vencido sigue latiendo:** etiquetas «Vencido» y «N atrasados» (`Etiqueta` urgente) y el indicador «Atrasado».
- **Archivos:** `EncabezadoCoordinacion`, `DashboardHeader`, `FiltrosListado`, `TablaAsesores` (la comparte la
  administración: allí solo cambian el foco, «Activo» y «Ver más») y las páginas de `/coordinador`: inicio, cupos, por
  recibir, empresas, solicitudes, seguimiento y bitácora del asesor. Ninguna usa ya `red-*`, `rose-*`, `amber-*`,
  `emerald-*`, `green-*` ni `brand-red` para estados.
- **Capturas en `specs/capturas/coordinador/`:** diez de antes y diez de después, con la misma cuenta y tamaño
  (1280 × 900). `comparacion.html` las muestra lado a lado.
- **Pruebas:** `tsc` y lint sin errores. Las diez pantallas cargan sin errores con el coordinador de prueba.
- **No probado en pantalla:**
  - los contadores del menú, porque el coordinador de prueba no tiene propuestas por asignar ni solicitudes;
  - «Casi lleno» en Cupos, «Faltan N lugares» en Por recibir y la tabla de «Por revisar y asignar», porque no hay datos
    así.
  - Solo cambiaron clases de color.
- **Queda para SC7:** `AsignarAsesor` (su botón y su ventana todavía usan rojo y ámbar), `PanelAsignacion`,
  `RevisarAsignar`, `ResolverBaja`, `TablaSolicitudesCoordinacion` y `DocumentosPropuestaSection`.

### SC7. Diseño en revisar y asignar, y en los documentos. **Hecha (4-dic-2026).**
- **Revisar y asignar (`RevisarAsignar`, `PanelAsignacion`, `AsignarAsesor`):**
  - el encabezado «Asignar asesor» y el botón «Enviar solicitud al asesor», en granate de identidad;
  - el asesor elegido, con borde y fondo granate suave;
  - «Requisitos incompletos» y el aviso de que faltan requisitos, en azul «te toca»: le toca al coordinador rechazar
    la propuesta o pedírselo a la administración. «Todo verificado» y «Completos», en verde;
  - la solicitud de asesoría: esperando, en gris; rechazada, en azul (hay que elegir otro); aceptada, en verde;
  - «Cupo lleno», en gris; «No hay asesores configurados», en azul;
  - «N sin subir» (documentos de soporte), en gris: los sube el egresado;
  - la marca «Líder», neutra.
- **Piezas compartidas con la administración:**
  - `Prioritario`: borde neutro y la estrella en granate, porque es una recomendación y no un estado;
  - `ListaRequisitos`: lo que falta, en gris con la cruz;
  - los números de cada tarjeta (`PiezasExpediente`), en granate de identidad.
- **Bajas y solicitudes (`ResolverBaja`, `TablaSolicitudesCoordinacion`):**
  - «Resolver» y «Aprobar la baja», en granate;
  - al confirmar, «Sí, anular la propuesta» pasa a rojo sólido, porque es la acción destructiva, y el aviso de que no se
    puede deshacer va en el tono «vencido»;
  - «Por atender», en azul «te toca».
- **Documentos de la propuesta (`DocumentosPropuestaSection`, la comparte el asesor):**
  - «Completos (3/3)», «Subido» y «En ejecución», con `Etiqueta` verde; lo pendiente, en azul para quien puede subirlo
    y en gris para los demás;
  - los recuadros grandes verdes y ámbar se cambiaron por `Aviso`;
  - las tarjetas, en blanco; «Ver PDF» es el único botón principal de cada una, y «Eliminar» es secundario con texto
    de alerta;
  - «Dar inicio al plan de trabajo», en granate;
  - «Pendiente de inicio (coordinador)», en gris, con un reloj dibujado en lugar del emoji.
  - Además se corrigieron los 7 errores de lint que tenía (estado copiado en un efecto, carga de documentos dentro del
    efecto y tipos `any`).
- **Capturas en `specs/capturas/coordinador/`:** cuatro más de antes y de después (11 a 14), en el mismo
  `comparacion.html`.
  - Para ver «Revisar y asignar», la propuesta 88 se asignó por un momento al coordinador de prueba. Se restauró a su
    coordinador (92).
- **Pruebas:** `tsc` y lint sin errores en los archivos tocados. En el navegador se vieron la lista con la propuesta,
  «Revisar y asignar» y los documentos de la propuesta 76.
- **No probado en pantalla:**
  - las ventanas «Asignar asesor» y «Resolver»: la propuesta 88 tiene requisitos incompletos y una solicitud en espera,
    y no hay bajas;
  - los documentos en la vista del asesor.
  - Solo cambiaron clases de color, salvo en `DocumentosPropuestaSection`, donde también cambió cómo se cargan los
    documentos. La carga se vio funcionar en la propuesta 76.
- **Queda fuera:** el encabezado de la vista antigua del proceso (`CoordinadorProgresoClient`, con «Cambiar asesor»
  verde y «Ver documento PDF» rojo). Solo se ve en procesos fuera del alcance del coordinador, como la 76.

### SC8. Pruebas. **Hecha (6-dic-2026).**
- **Semáforo con procesos de cada estado.** Los datos dan a tiempo, atrasado y fuera de proceso, pero ninguno «en
  riesgo». Para probarlo, se movió dos días atrás el envío de la propuesta 82 (`historial_estados` 196). La 82 salió
  «En riesgo» con «Requisitos de la pre-ejecución (21 días): vence en 6 días» y «Día 15 de 21». Después se restauró: la
  82 vuelve a «A tiempo» y los conteos de «Antes de la ejecución» a 2 / 0 / 1 / 3.
- **Error encontrado y corregido (de SC2):**
  - el límite de la etapa «Requisitos de la pre-ejecución (21 días)» y los atrasos por requisito se contaban desde la
    **aprobación**;
  - el contador «Día N de 21» y el seguimiento de cohortes cuentan desde la **presentación** (respuesta del
    23-nov-2026);
  - con fechas distintas, la tarjeta decía, por ejemplo, «vence en 6 días» junto a «Día 13 de 21».
  - Ahora los dos cuentan desde la presentación (`limitePre` en `seguimientoCoordinacionServidor.ts`). En los datos
    actuales no cambia ningún estado, porque las propuestas de prueba se enviaron y aprobaron el mismo día.
- **Recordatorios:** la ventana «Enviar recordatorio adicional» abre con el destinatario y el mensaje listos, y se cerró
  sin enviar. «Recordatorios (0)» muestra los automáticos con el nuevo límite.
- **Tarjeta:** Atrasos con rol y nombre, «Por vencer» y «Vencido» con su tono, y «Le toca».
- **Las siete pestañas en las tres modalidades:** pasantía 65, proyecto 70, investigación 73 y proyecto 82 (antes de la
  ejecución). Las 28 páginas responden 200 con contenido.
- **Pantallas de SC6 y SC7:** las once responden 200 sin errores, incluida la vista antigua de la 76.
- **`tsc`:** sin errores.
- **`verificar_fichas.ts`:** todo en orden.
- **Lint:** se corrió en los 49 archivos `.ts`/`.tsx` del commit `029def3` («ajustes a seguimiento cordinador») y en el
  cambio de hoy. Quedan 24 errores y 1 aviso, todos anteriores al bloque: no salen de líneas que el bloque agregó.
  - `registrosActividad.ts`: `any` y una variable sin usar;
  - `AsesorDashboardClient.tsx`: `any` y un estado copiado en un efecto;
  - `PaginaProceso.tsx`: un `as any`.
- **Bloque SC1–SC8 completo.** Sigue pendiente lo de la respuesta 1: cuando se confirme cómo funcionan los períodos
  técnico y administrativo, se cambia `fechasPeriodos()` y la etiqueta de la cohorte.
