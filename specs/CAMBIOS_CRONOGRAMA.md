# Cambios al cronograma en las tres modalidades (14-dic-2026)

## 1. Lo que pidió el usuario

> «Cambios al cronograma/Plan de trabajo. Me gustaría revisar y plantear una propuesta.
>
> Actualmente la única modalidad que permite los cambios al cronograma es la Pasantía correcto? pues también hay que
> agregarle esa funcionalidad a Proyectos e Investigaciones.
>
> Actualmente en la modalidad de pasantía y entrar a la pestaña de "Ejecución del trabajo" al final aparece el formulario
> de cambios al cronograma y sus respectivas reglas, esa funcionalidad y reglas hay que aplicarlas también a las otras
> modalidades aunque con ciertos detalles diferentes.
>
> En proyectos e Investigaciones dentro de la redacción de actividades del plan de trabajo existe el elemento "Reporte de
> modificaciones (bitácora)" donde el egresado puede reportar cambios, modificaciones etc, pero actualmente el sistema
> solo le permite redactar/informar como comentario ese cambio correcto? y eso está bien, porque luego ese conjunto de
> bloques de texto de cambios van en el informe pero falta la parte más elaborada, y es que de nada sirve que escriba esos
> cambios como comentarios si luego el plan de trabajo se mantiene idéntico que el original, por eso en el informe final
> esta los elementos de "cronograma original" y el "final o ejecutado" donde aparecen esos cambios.
>
> Entonces por lógica y hubo un cambio de tiempo, alcance etc lo correcto es que se reporte y se hará el cambio al igual
> que en pasantía.
>
> Y aquí viene la propuesta, se podría utilizar la pestaña de "Plan de trabajo" que tienen las 3 modalidades para que el
> egresado haga los cambios ahí mismo? Es decir en esa pestaña tendría 2 apartados "Cronograma original" solo lectura, y
> luego el cronograma actual (Original + cualquier cambio) que son los 2 elementos que luego lleva el informe y el que el
> sistema le pide al egresado que imprima y suba firmado al final etc.
>
> Pero en proyecto e Investigación van las 2 cosas de la mano: la redacción o reporte de modificaciones que el egresado
> puede hacer (opcional) al redactar una actividad si hubo un inconveniente y si lo hubo que lo mande a esa pestaña a
> confirmar el cambio.
>
> Con respecto a las reglas tendría que confirmar más adelante pero por el momento sería de hacer la funcionalidad. Esa
> solo era una idea, me gustaría que revises y si consideras otra solución mejor se puede hacer.»

Las dos suposiciones del usuario son correctas:
- hoy solo la pasantía permite cambiar el cronograma;
- en proyecto e investigación la bitácora es solo texto: el plan no cambia.

## 2. Cómo funciona hoy

### 2.1 Pasantía

**Dónde está:** al final de «Ejecución del trabajo» (`/egresado/reportes`), el recuadro «Cambios al Cronograma (Gantt)»
con sus reglas, la lista de solicitudes y el botón «Solicitar cambio» (capturas `hoy-01` y `hoy-02`).

**Archivos:**
- acciones: `src/app/actions/cambiosActividad.ts`;
- egresado: `src/app/egresado/reportes/SolicitudesCambioActividad.tsx`;
- asesor: `src/app/asesor/seguimiento/[propuestaId]/SolicitudesCambioAsesor.tsx`;
- tabla: `solicitudes_cambio_actividad`.

**Cómo se guarda el cronograma:** una fila por actividad en `actividades` (período, subperíodo, número).
- No hay copia del original. Se reconstruye con las marcas de cada actividad (`esNueva`, `eliminada`, que es una baja
  lógica) y con las solicitudes aprobadas.
- `armarCambiosCronograma` (`src/app/actions/informeCompilado.ts`) arma con eso:
  - el cronograma real, con el estado de cada actividad («Desarrollada (pospuesta)», «Eliminada»…);
  - las «Modificaciones autorizadas al cronograma original», con su justificación y su validación.

**Tipos de cambio:**

| Tipo | Qué hace | Reglas |
| --- | --- | --- |
| Agregar | Actividad nueva en un subperíodo | Título y descripción obligatorios. |
| Eliminar | Baja lógica | Una por período con el asesor; la segunda la autoriza el decanato. |
| Posponer | A un subperíodo posterior del mismo período | No puede pasar a otro período: si no se hará, se elimina. |
| Reubicar | Adelanta a un subperíodo anterior, opcionalmente intercambiando con otra actividad | El intercambio debe estar en el subperíodo destino y sin enviar. |
| Modificar | — | Retirado: ya no se ofrece. |

**Reglas comunes:**
- Solo sobre actividades no enviadas del período actual.
- No se puede programar en un subperíodo anterior al actual ni en períodos con el informe enviado o cerrado.
- Justificación de al menos 15 caracteres.
- Nota del supervisor empresarial (PDF, PNG o JPG de 5 MB como máximo). No se pide si la pasantía no tiene supervisor.
- Una sola solicitud pendiente por actividad.
- Queda bloqueado con retraso técnico o fuera de proceso (F4).

**Quién aprueba:** el asesor designado. Al aprobar:
- se revalida la solicitud contra el cronograma de ese momento;
- se aplica el cambio;
- se renumeran los códigos del período (`renumerarMes`);
- queda en la línea de tiempo (`cambio_solicitado`, `cambio_aprobado`, `cambio_rechazado`);
- se avisa al egresado.

**Pestaña «Plan de trabajo» (PS2):** ya muestra el cronograma vigente en solo lectura (captura `hoy-03`):
- las actividades que cambiaron llevan una etiqueta («Pospuesta», «Reubicada», «Agregada por un cambio»);
- las eliminadas no aparecen;
- al final, la lista «Cambios aprobados durante la ejecución».
- **No muestra el cronograma original.**

### 2.2 Proyecto e investigación

**El plan es un árbol en JSON** (`planes_trabajo.arbol`, `NodoPlan` en `src/lib/fichas/planTrabajo.ts`):
- cada nodo tiene un id estable;
- las hojas tienen un monto por columna (subperíodo o período, según la ficha);
- **«planificada en una columna» = monto mayor que 0 en esa columna.** El cronograma y el presupuesto salen del mismo
  dato.

**Proyecto:** objetivo general → objetivo específico → macroactividad → actividad → subactividad.

**Investigación:**
- cada objetivo tiene 5 elementos fijos (`componente`) con subactividades de un nivel;
- al final va el bloque fijo «Preparación del informe final y conclusiones finales» (`cierre: true`);
- `normalizarArbol` los vuelve a crear si faltan.

**Estados del plan:** redactando → enviado → observado o aprobado.
- **Aprobado, queda congelado.** `guardarPlanTrabajo` rechaza cualquier cambio.
- **No hay copia del original.** Si el plan cambiara hoy, se perdería lo aprobado.

**Quién lee `planes_trabajo.arbol`** (25 archivos):
- ejecución: `getEjecucionProyecto`, `actividadesDelPeriodo`, `registrable`, el arrastre de lo no terminado y
  «adelantar»;
- avance: `avancePorNodo`, y el porcentaje de referencia, que usa los montos por subperíodo;
- informes del período (`armarInformePeriodo`) y entregas por objetivo;
- revisión del asesor por lotes;
- «Ver proceso» y el seguimiento del coordinador; el expediente Word del auditor;
- protocolo: documento e insertado «Cronograma de actividades»;
- informe final: capítulo «Cronograma original y ejecutado» y cronograma para firmar (CF1).

Todos leen **el árbol vigente desde la misma fila**. Por eso conviene que el árbol vigente siga ahí y que el original
sea la copia nueva.

**Registros de la ejecución** (`registros_plan`): uno por nodo y período (`nodo_id`, `periodo`).
- Cada registro tiene la bitácora opcional (`modificacion_tipo`, `modificacion`, limpiada con `limpiarModificacion`).
  Los tipos son tiempo, recursos y costos, alcance, ajuste a la metodología, hallazgo y otro.
- Las entregas por objetivo (`entregas_objetivo`) tienen la misma bitácora.
- `entradasBitacora` (`src/lib/fichas/bitacora.ts`) la junta en orden para los informes.
- Ya hay un ajuste automático de tiempo: una actividad que no llegó al 100 % **se arrastra sola** al período siguiente
  (`arrastradasAlPeriodo`). Con «adelantar», una actividad futura se puede registrar en el período abierto. Ninguno de
  los dos cambia el plan.

**Captura `hoy-06`:** registro de la 74 con «Ajuste a la metodología: la muestra se redujo de 150 a 120». Es texto en la
bitácora; el plan sigue igual.

### 2.3 El cronograma original y el ejecutado del informe final

`bloquesCronogramaComparado` (`src/lib/fichas/documentoProtocolo.ts`) arma una tabla por nodo y período:
- ■ = planificado (monto > 0 **en el árbol de hoy**);
- ● = ejecutado (registros enviados o aprobados en ese período).

Lo usan:
- el capítulo `cronograma_comparado` del informe final;
- `getCronogramaParaFirmar` (CF1), que el equipo imprime, firma y sube.

Hoy el «original» es el árbol vigente, que coincide con el aprobado porque no cambia. **En cuanto haya cambios, el
original tiene que salir de una copia.**

### 2.4 Lo que se rompería si se cambiara el árbol sin más

1. **Las firmas del protocolo.**
   - La ratificación del equipo (`ratificaciones_plan`) guarda la huella de las respuestas del protocolo **y del árbol**
     (`huella` en `src/app/actions/protocolo.ts`).
   - Si el árbol cambia, las firmas de todos los integrantes pasan a «no vigentes».
   - El protocolo aprobado tiene que seguir leyendo el original.
2. **El documento del protocolo y su cronograma**, y el expediente del auditor (`propuestas_originales`): deben mostrar
   lo que se aprobó.
3. **Los códigos.** `numerar()` recalcula 1.1, 1.1.1… cada vez. Si se borra un nodo, los siguientes cambian de código,
   y la bitácora y los informes ya enviados los citan por código.
4. **Los registros de un nodo borrado.** Quedarían huérfanos: `entradasBitacora` y el informe filtran por los nodos del
   árbol, así que desaparecerían de los informes.

### 2.5 Otra observación (pasantía)

En la 40 (julio.serrano):
- «Plan de trabajo» marca el **Período 4** como actual (por calendario);
- el recuadro de cambios dice «su período actual (Período 1)».

Los cambios usan la posición de registro (`grupoActualDe`: el primer subperíodo sin completar), no el calendario. Con
datos de demo atrasados, el egresado solo puede pedir cambios en el período 1. Hay que tenerlo presente al fijar las
reglas (pregunta 10).

## 3. Evaluación de la propuesta del usuario

La idea es buena y la recomiendo con tres ajustes. Las dos piezas:
1. la pestaña «Plan de trabajo» con el original en solo lectura y el actual;
2. la bitácora del registro que lleva a confirmar el cambio en esa pestaña.

**Ajuste 1. El egresado no edita el plan aprobado: solicita un cambio por nodo y lo aplica el asesor al aprobar.**
- Es lo que ya hace la pasantía, y la regla académica es la misma: el plan aprobado lo firmó el asesor.
- Editar libre en la pestaña obligaría a un segundo ciclo de «enviar plan → revisar plan entero»: el asesor tendría que
  comparar dos árboles.
- Una solicitud por nodo («reprogramar 1.2.1.1 del período 2 al 3, porque…») se revisa en un minuto, deja la
  justificación y es lo que el informe necesita en «Modificaciones autorizadas».
- En la pestaña, el egresado sí ve el cronograma actual con lo pendiente marcado («cambio por aprobar»).

**Ajuste 2. Un solo árbol vigente y una copia congelada del original.**
- `planes_trabajo.arbol` sigue siendo el cronograma actual, así la ejecución, el avance, los informes, el coordinador y
  el asesor siguen funcionando sin tocarlos.
- Se agrega `arbol_original` (con sus columnas), que se copia al aprobar el plan.
- El protocolo, su ratificación, el expediente del auditor y el ■ del informe final leen el original.

**Ajuste 3. Nada se borra: los nodos quitados quedan marcados y con su código.**
- Un nodo quitado lleva `quitado: true` (y la solicitud que lo quitó). Conserva su código y sus registros.
- No cuenta en el avance ni en el período, y en el cronograma actual se ve tachado.
- Los nodos nuevos toman el siguiente código dentro de su padre.
- Así lo ya informado sigue citando el código correcto (§2.4, puntos 3 y 4).

**La alternativa que descarté:** dejar la bitácora como único registro y «calcular» el cronograma ejecutado solo con los
registros (●). Es lo que hay hoy. No resuelve lo que pide el usuario: el plan seguiría diciendo que la actividad era en
el período 2, la ejecución la seguiría arrastrando y el informe no podría decir qué cambio se autorizó.

## 4. Propuesta recomendada

### 4.1 La pestaña «Plan de trabajo» en ejecución (proyecto e investigación)

Una vez aprobado el plan, la pestaña tiene tres partes:

1. **Cronograma actual** (por defecto).
   - La tabla de hoy (`PlanTrabajoEquipo` en lectura) con los cambios aprobados aplicados.
   - Cada nodo cambiado lleva una etiqueta: «Reprogramada», «Agregada», «Quitada» (tachada) o «Modificada».
   - Lo que tiene una solicitud pendiente lleva «Cambio por aprobar».
2. **Cronograma original**: la copia aprobada, en solo lectura y con la fecha de aprobación.
   - Propuesta: un selector «Actual / Original» encima de la tabla, en lugar de dos tablas seguidas, porque el plan de un
     proyecto ya ocupa varias pantallas (captura `hoy-04`). Ver pregunta 7.
3. **Cambios al cronograma**:
   - la lista de solicitudes (pendientes, aprobadas y rechazadas) con su justificación y la respuesta del asesor;
   - el botón «Solicitar cambio»;
   - las reglas en un desplegable, como en pasantía.

### 4.2 Tipos de cambio en proyecto e investigación

| Tipo | Sobre qué | Qué cambia |
| --- | --- | --- |
| Reprogramar | Una hoja (actividad, subactividad o elemento sin subactividades) | Mueve lo planificado entre columnas: posponer, adelantar o repartir en más subperíodos. Cubre «posponer» y «reubicar» de pasantía. El monto total se conserva salvo que se pida cambiarlo. |
| Agregar | Actividad o subactividad bajo un nodo existente (en investigación, subactividad bajo un elemento) | Nodo nuevo con título, responsable y columnas. Cubre el pendiente de E3: un hallazgo que pide trabajo nuevo. |
| Quitar | Una hoja sin registros enviados ni aprobados | Queda tachada y fuera del avance. |
| Modificar | Título o monto de una hoja | Cambios de alcance o de costo. Opcional (pregunta 3). |

**Lo que no se toca con una solicitud:**
- los objetivos (vienen de la propuesta);
- en investigación, los 5 elementos fijos y el bloque de cierre: se pueden reprogramar, pero no quitar ni renombrar.

### 4.3 Reglas provisionales (las finas quedan para después)

- **Solo en columnas abiertas:** el período actual y los futuros. Nada en períodos con el informe del período enviado o
  cerrado. Nada antes de la fecha de hoy.
- **Con trabajo ya informado:** no se puede quitar una hoja con registros enviados o aprobados. Reprogramar solo mueve
  las columnas futuras; lo ejecutado se queda donde está.
- **Justificación de al menos 15 caracteres.** Si la solicitud nace de la bitácora, se precarga con ese texto.
- Una solicitud pendiente por nodo.
- Sin la nota del supervisor: en proyecto e investigación no hay supervisor empresarial (pregunta 11).
- Bloqueo F4 igual que en pasantía.
- **Al aprobar,** se revalida y se aplica al árbol con su `version` (la misma protección de escritura que ya tiene el
  plan).

### 4.4 Quién solicita y quién aprueba (equipos)

- **Solicita** el responsable del nodo, como en los registros, o el líder sobre cualquier nodo.
- **Ven la solicitud** los demás integrantes, sin firmarla.
- **Aprueba o rechaza** el asesor, con respuesta obligatoria al rechazar.
- Se avisa al equipo y queda en la línea de tiempo (`cambio_solicitado`, `cambio_aprobado`, `cambio_rechazado`, los
  mismos de pasantía). El coordinador lo ve en «Ver proceso».

### 4.5 Avance, períodos y registros

**Avance:**
- `avancePorNodo` ya recorre el árbol vigente: los nodos quitados se excluyen y los nuevos cuentan desde que se aprueban.
- El porcentaje de referencia (proyecto) se recalcula solo, porque sale de los montos por subperíodo.

**Períodos:** `actividadesDelPeriodo` usa los montos vigentes. Una actividad reprogramada al período 3:
- deja de aparecer como planificada en el 2;
- si tenía avance en el 2, ese registro sigue en el 2.

**Arrastre:** se mantiene. Lo no terminado sigue pasando solo al período siguiente. Reprogramar es la forma de dejarlo
escrito en el plan, con autorización.

**Registros:** se quedan en su nodo y período. Nada se mueve ni se borra.

### 4.6 La bitácora del registro lleva a la pestaña

En el registro (y en la entrega por objetivo), al elegir «Tiempo», «Alcance», «Recursos y costos» o «Hallazgo», aparece
debajo del texto:

> «¿Este cambio modifica el plan? Proponer el cambio en el plan de trabajo →»

- Abre la pestaña «Plan de trabajo» con el formulario listo:
  - el nodo seleccionado;
  - el tipo sugerido (tiempo → reprogramar; hallazgo → agregar subactividad);
  - la justificación precargada con el texto de la bitácora.
- La solicitud guarda de qué registro nació.
- La entrada de la bitácora muestra el estado del cambio («cambio al plan aprobado el…»).

La bitácora sigue siendo opcional y sigue yendo como texto a los informes. El cambio al plan es un paso aparte.

### 4.7 Informes y cronograma firmado

**Informe final** (`cronograma_comparado`) y **cronograma para firmar (CF1)**:
- **Cronograma original:** ■ desde `arbol_original`.
- **Cronograma final ejecutado:** el árbol vigente, con ● donde hubo registros. Lo agregado y lo quitado van marcados.
- **Modificaciones autorizadas al cronograma original:** fecha, tipo, nodo, justificación y aprobación del asesor,
  como en pasantía.

**Informe del período:** la misma lista, filtrada por el período, junto a la bitácora.

**Protocolo, ratificación y expediente del auditor:** siguen con el original.

### 4.8 Pasantía

Su lógica no cambia. Propuesta (entrega CC8, pregunta 9):
- llevar el recuadro de solicitudes de «Ejecución del trabajo» a la pestaña «Plan de trabajo», debajo del cronograma
  (en «Ejecución» queda un enlace «Solicitar un cambio al cronograma»);
- agregar el mismo selector «Actual / Original».

El original de la pasantía se reconstruye deshaciendo los cambios aprobados: ya están guardados en las solicitudes.

Así las tres modalidades quedan iguales para el egresado: el plan y sus cambios se ven en «Plan de trabajo» y se ejecuta
en «Ejecución del trabajo».

## 5. Entregas

Una a la vez, cada una probada en el navegador.

| Entrega | Qué incluye | Se prueba con |
| --- | --- | --- |
| **CC1. Copia del original** | Columnas `arbol_original` y `columnas_original` en `planes_trabajo`, con su script de creación. Se llenan al aprobar el plan. Otro script copia el árbol actual en los planes ya aprobados. El protocolo (documento, cronograma insertado, huella de la ratificación) y el expediente del auditor pasan a leer el original. Sin cambios visibles. | 70 y 74: el protocolo y sus firmas siguen iguales; `tsc` y `verificar_fichas`. |
| **CC2. «Actual / Original» en la pestaña** | Selector en «Plan de trabajo» de proyecto e investigación, con etiquetas por nodo (aún sin cambios reales). En el plan: `quitado` en `NodoPlan` y numeración que respeta los códigos existentes. | 70 y 74 como egresado, asesor y coordinador. |
| **CC3. Solicitar un cambio** | Tabla `solicitudes_cambio_plan`: propuesta, nodo, tipo, detalle en JSON, justificación, registro de origen, estado, quién y cuándo. Acciones de crear y listar con las reglas de §4.3. Formulario en la pestaña para reprogramar (selector de columnas), agregar, quitar y modificar. | 70 (líder e integrante) y 74. |
| **CC4. Revisión del asesor** | Aprobar o rechazar en el plan del asesor y en su seguimiento. Al aprobar se aplica al árbol (revalidando). Notificaciones, línea de tiempo y número en el menú del asesor. | 70 y 74 completos: el cambio aparece en la ejecución y en el avance. |
| **CC5. Desde la bitácora** | Enlace «Proponer el cambio en el plan» en el registro y en la entrega por objetivo, con el formulario precargado. Estado del cambio en la entrada de la bitácora. | 74: hallazgo → subactividad nueva. 70: tiempo → reprogramar. |
| **CC6. Informes** | Cronograma original, final ejecutado y modificaciones autorizadas, en el informe final, el cronograma para firmar y el informe del período. | Documento de la 70 y la 74 con un cambio aprobado. |
| **CC7. Coordinador y auditor** | «Ver proceso» con el selector y la lista de cambios. El historial del egresado con los eventos. | Coordinador y auditor sobre la 70. |
| **CC8. Pasantía igual** | Solicitudes en «Plan de trabajo» y selector «Actual / Original» reconstruido. | 40 y 117. |
| **CC9. Prueba integral y demo** | Datos de demo con cambios en las tres modalidades. Recorrido por los roles y capturas. | — |

## 6. Preguntas para el usuario

1. **¿Quién aprueba?** Propuesta: el asesor, como en pasantía. ¿El coordinador solo se entera, o algún tipo de cambio
   (por ejemplo, quitar) necesita su visto bueno o el del decanato, como la segunda eliminación de pasantía?
2. **Equipos:** ¿puede solicitar el responsable del nodo y el líder sobre cualquier nodo? ¿O solo el líder? ¿Los demás
   integrantes deben dar su conformidad?
3. **Tipos:** ¿están bien reprogramar, agregar y quitar? ¿Se incluye «modificar» (título o monto)? En pasantía se retiró
   «modificar».
4. **Niveles en proyecto:** ¿se pueden agregar macroactividades, o solo actividades y subactividades? Propuesta: también
   macroactividades; objetivos no.
5. **Investigación:** ¿bien que los 5 elementos y el bloque de cierre solo se reprogramen, y que las subactividades se
   puedan agregar o quitar?
6. **Códigos:** propuesta: no renumerar. Lo quitado conserva su código tachado y lo nuevo va al final de su padre. En
   pasantía sí se renumera el período. ¿Lo dejamos distinto o igualamos?
7. **Presentación:** ¿selector «Actual / Original» sobre una sola tabla (recomendado), o los dos cronogramas uno debajo
   del otro, como en su idea?
8. **Bitácora:** ¿el enlace a la pestaña es solo una sugerencia, o algunos tipos (por ejemplo, «Tiempo») deben pedir que
   se solicite el cambio para poder enviar el registro? Propuesta: solo sugerencia.
9. **Pasantía:** ¿llevamos también sus solicitudes a la pestaña «Plan de trabajo» (CC8), para que las tres modalidades
   queden iguales?
10. **Hasta cuándo:** reglas provisionales de §4.3: período actual y futuros, nada en períodos con el informe enviado.
    ¿Se usa el período por calendario (como en proyecto) o la posición de registro (como en pasantía, §2.5)?
11. **Documento de respaldo:** en pasantía se exige la nota del supervisor. ¿En proyecto o investigación se pide algún
    adjunto (por ejemplo, de la institución beneficiaria), o basta la justificación?

### 6.1 Respuestas (14-dic-2026)

> «Estoy de acuerdo con tus sugerencias, las preguntas que no tiene sugerencia: 9-Si, las 3 modalidades. 11-que se pida lo
> mismo que pasantía. Puedes empezar con CC1»

| # | Decisión |
| --- | --- |
| 1 | Aprueba el asesor. El coordinador solo se entera (línea de tiempo y «Ver proceso»). |
| 2 | Solicita el responsable del nodo, o el líder sobre cualquier nodo. Los demás integrantes ven la solicitud, sin firmarla. |
| 3 | Reprogramar, agregar, quitar y modificar (título o monto). |
| 4 | Se pueden agregar macroactividades, actividades y subactividades; objetivos no. |
| 5 | Investigación: los 5 elementos y el bloque de cierre solo se reprograman; las subactividades se agregan o se quitan. |
| 6 | No se renumera: lo quitado conserva su código tachado y lo nuevo va al final de su padre. |
| 7 | Selector «Actual / Original» sobre una sola tabla. |
| 8 | El enlace desde la bitácora es solo una sugerencia: no bloquea el envío del registro. |
| 9 | Sí: las tres modalidades piden y ven los cambios en «Plan de trabajo» (CC8 deja de ser opcional). |
| 10 | Reglas provisionales de §4.3: el período actual (por calendario) y los futuros, nada en períodos con el informe enviado ni antes de hoy. |
| 11 | Se pide lo mismo que en pasantía: un documento de respaldo obligatorio (nota de solicitud o aprobación, PDF, PNG o JPG de 5 MB como máximo). Quién la firma en proyecto e investigación se precisa con las reglas finas. |

## 7. Capturas de cómo está hoy

En `specs/capturas/cambios-cronograma/`:
- `hoy-01-pasantia-cambios-cronograma.jpg`: el recuadro de pasantía con sus reglas y solicitudes (40, julio.serrano).
- `hoy-02-pasantia-formulario.jpg`: el formulario «Solicitar cambio al cronograma».
- `hoy-03-pasantia-plan.jpg`: la pestaña «Plan de trabajo» de pasantía: el vigente y la lista de cambios aprobados, sin
  el original.
- `hoy-04-pro-plan.jpg`: «Plan de trabajo» de la 70 (proyecto, aprobado, solo lectura).
- `hoy-05-inv-plan.jpg`: «Plan de trabajo (cronograma)» de la 74 (investigación, elementos fijos).
- `hoy-06-inv-registro-bitacora.jpg`: la bitácora de un registro de la 74. El cambio de metodología queda solo como
  texto.
- `hoy-07-inv-ejecucion.jpg`: «Ejecución del trabajo» de la 74.

## 8. CC1 hecha (14-dic-2026): copia del original

**Qué cambió:** nada visible. El plan aprobado ahora tiene una copia que no cambia, y el protocolo la lee.

**Base de datos** (`planes_trabajo`):
- `arbol_original` (jsonb): el árbol tal como lo aprobó el asesor.
- `original_en` (fecha): cuándo se copió.
- `arbol` sigue siendo el cronograma vigente; desde CC4 recibirá los cambios aprobados.
- Script `scripts/fichas/crear_arbol_original.ts`: agrega las columnas y copia el árbol actual en los planes aprobados
  que no tienen copia (hasta hoy no cambiaban, así que coincide con lo aprobado). Se puede correr más de una vez.
  - En desarrollo copió 9 planes: 70, 71, 73, 74, 75, 76, 82, 114 y 115. La 72 (enviada) queda sin copia hasta que se
    apruebe.
  - **En la base principal** hay que correrlo con `--confirmo-base-principal`.

**Código:**
- `revisarPlanTrabajo` (`src/app/actions/planTrabajo.ts`): al aprobar copia el árbol en la misma escritura
  (`arbol_original = arbol`), así la copia es exactamente lo que estaba en la base.
- `getPlanTrabajo` devuelve `plan.original` (`{ arbol, en }`, normalizado igual que el vigente) o null si no está aprobado.
- `arbolAprobado(plan)` (`src/lib/fichas/planTrabajo.ts`): el original si existe; si no, el que se redacta.
- Protocolo (`src/app/actions/protocolo.ts`): la huella de la ratificación y el «Cronograma de actividades» insertado
  en el documento (PDF y Word) usan `arbolAprobado`. Así un cambio en la ejecución no invalida las firmas ni altera el
  protocolo aprobado.
- `recalcularCitas` (`src/app/actions/fuentesTrabajo.ts`): si se corrige una fuente, actualiza las citas de la
  metodología también en la copia. Es lo que ya hacía con el árbol y con los textos del protocolo.

**Sin cambiar todavía** (entregas siguientes):
- el ■ del informe final y del cronograma para firmar sigue leyendo el vigente (CC6);
- la pestaña aún no muestra el original (CC2).

Mientras no haya cambios aprobados los dos árboles son iguales, así que nada se ve distinto.

**El expediente del auditor:** guarda la propuesta (`propuestas_originales`), no el plan. Su documento del protocolo
sale de `getDocumentoProtocolo`, que ya usa el original.

**Pruebas:**
- `tsc` sin errores.
- Lint sin errores. Queda un aviso que ya estaba: `EtapaEjecucion` sin usar en `planTrabajo.ts`.
- `verificar_fichas`: todo en orden.
- Base: en los 9 planes, `arbol = arbol_original`.
- Las firmas de la 71 (equipo, 3 firmas) no cambian: la huella sale de un árbol idéntico.
- La escritura de la copia al aprobar se probó en la 72 y se revirtió:
  `set "arbol_original" = "planes_trabajo"."arbol"` copia el árbol tal cual. La 72 quedó como estaba.
- **Navegador**, 74 (inv.citas), después de que el usuario reiniciara el servidor de desarrollo, que se había colgado:
  - el PDF del protocolo dice «Versión aprobada» con su huella;
  - «9. Cronograma de actividades» sale del original con los mismos ■ de antes (P1 a P4);
  - la pestaña «Plan de trabajo (cronograma)» se ve igual;
  - sin errores en la consola.
  - Capturas `cc1-01-protocolo-cronograma-74.jpg` y `cc1-02-plan-74.jpg`.

## 9. CC2 hecha (14-dic-2026): «Actual / Original» en la pestaña

**Qué ve el equipo (y el asesor) en «Plan de trabajo» con el plan aprobado:**
- Arriba de la tabla, junto a «General / Mi plan», el selector **«Actual · N cambios / Original»**.
- **Actual** (por defecto): el original con los cambios aprobados.
  - Cada fila que cambió lleva una etiqueta: «Agregada por un cambio», «Reprogramada por un cambio», «Modificada por
    un cambio» o «Quitada por un cambio». Es el mismo estilo de pasantía (`Etiqueta` con tono «cerrado»).
  - Lo quitado aparece tachado, en su lugar y con su código.
  - Un texto explica qué es el cronograma actual o dice que todavía es igual al original.
- **Original:** la copia de CC1, en solo lectura, con la fecha de aprobación, sin etiquetas.
- Los contadores por período y la carga por integrante cuentan el cronograma elegido. En «Actual», sin lo quitado.
- Mientras el plan se redacta o está observado no hay selector: no existe original todavía.

**Modelo** (`src/lib/fichas/planTrabajo.ts`):
- `NodoPlan.quitado`: nodo quitado por un cambio aprobado. No se borra.
- **Códigos estables sin cambiar `numerar()`.** El código sale de la posición; como lo quitado se queda en su lugar y lo
  nuevo se agrega al final de su padre, nadie cambia de código. Así se resuelve la pregunta 6.
- `podarQuitados(arbol)`: el vigente sin lo quitado (ni lo que contiene).
- `cambiosFrenteAlOriginal(original, vigente, columnas)`: el cambio de cada nodo.
  - **Quitado** gana a «agregado».
  - **Reprogramado:** una hoja que cambió de columnas.
  - **Modificado:** cambió el título o, en las mismas columnas, el monto.
- `TEXTO_CAMBIO_NODO`: los textos de las etiquetas.

**Servidor** (`getPlanTrabajo`):
- `plan.arbol` es ahora el vigente **sin lo quitado**, ya numerado. Es lo que siguen leyendo, sin cambios:
  - la ejecución;
  - el avance;
  - los informes;
  - el coordinador;
  - el informe final.
- `plan.completo` es el mismo con lo quitado, solo para mostrarlo.
- Se puede quitar sin perder nada de los informes: la regla de §4.3 solo permite quitar lo que no tiene registros
  enviados ni aprobados.

**Para CC3:**
- Quitar un nodo quita todo lo que contiene.
- No se debe poder quitar el último hijo de una actividad, porque quedaría como hoja sin columnas.

**Pruebas:**
- `tsc` sin errores. Lint sin errores nuevos.
- `verificar_fichas`: todo en orden.
- **Demo temporal en la 70** (`demo_cc2.ts` del scratchpad, con respaldo del árbol), con tres cambios:
  - 1.2.1.1 reprogramada (de P1·S2 a P1·S3);
  - 1.1.1.2 agregada en P2;
  - 1.9.1.2 agregada y quitada.
- **Con los datos reales de la 70:**
  - `cambiosFrenteAlOriginal` da los 3 cambios;
  - lo quitado no está en el vigente;
  - `actividadesDelPeriodo` lleva la agregada en el período 2;
  - el total pasa de $1,400 a $1,440 (solo suma la agregada);
  - ningún código del original cambió.
- **Error encontrado y corregido en la prueba:** en «Actual», los niveles superiores (1.9.1, 1.9 y el objetivo general)
  seguían sumando el monto de lo quitado. Ahora `totalesNodo` no suma lo quitado hacia arriba. La fila quitada muestra
  su monto tachado.
- **Navegador, 70 como líder** (con la demo):
  - «Actual · 3 cambios» con las tres etiquetas; la fila 1.9.1.2 tachada; los totales sin los $30 de lo quitado;
    «Período 2 · 8 actividades»; la carga del líder con 4 actividades y $490.
  - «Original» con la fecha de aprobación (5 de noviembre de 2026), sin etiquetas, con $1,400 y 7 actividades en el
    período 2.
  - «Ejecución del trabajo» muestra la actividad agregada y no la quitada.
  - Sin errores nuevos en la consola.
- **74 (investigación, sin cambios):** selector «Actual / Original» con «Todavía no hay cambios aprobados, así que es
  igual al original».
- **Al terminar se restauró la 70:** `arbol = arbol_original` otra vez.
- **Capturas:**
  - `cc2-01-pro-actual.jpg`;
  - `cc2-02-pro-original.jpg` (tomada antes de corregir los totales; la tabla del original no cambia);
  - `cc2-03-pro-ejecucion.jpg`;
  - `cc2-04-inv-sin-cambios.jpg`.
- **El servidor de desarrollo** volvió a quedarse sin responder unos minutos durante la prueba (proceso de 4,9 GB) y
  después siguió solo. El navegador integrado había quedado reintentando el PDF del protocolo de la 74 cientos de veces
  mientras estaba caído; puede haber sumado carga.

## 10. CC3 hecha (14-dic-2026): solicitar un cambio

**Qué ve el equipo:** con el plan aprobado y la ejecución iniciada, debajo de la tabla de «Plan de trabajo» aparece la
tarjeta «Cambios al cronograma»:
- el botón «Solicitar un cambio» (líder e integrantes);
- las reglas en un desplegable;
- la lista de solicitudes, con su estado («Por aprobar», «Aprobado», «Rechazado»), la frase del cambio, la
  justificación, quién la pidió y el documento de respaldo;
- en la tabla, la etiqueta «Cambio por aprobar» en la fila afectada (al agregar, en el nodo bajo el que se agrega).

El asesor y quien solo consulta ven la lista, sin el botón. La aprobación es CC4.

**Formulario:** cuatro tipos, el nodo y lo propio de cada uno.
- **Reprogramar:** los montos por columna. Las cerradas se ven, pero no se editan. Arriba dice «Ahora en… · quedará
  en…».
- **Agregar:** dónde se agrega, el nombre y los montos.
  - Una macroactividad nueva lleva su primera actividad.
  - En equipo se elige el responsable. Un integrante solo puede quedar él o el heredado.
  - Si la ficha lo pide, el documento de prueba de la actividad.
- **Quitar:** solo dice qué quedará tachado.
- **Modificar:** el nombre y los montos en los mismos subperíodos.
- **Comunes:** justificación (mínimo 15 caracteres) y documento de respaldo (PDF, PNG o JPG de 5 MB como máximo).
- El selector de nodos solo ofrece lo que se puede pedir. El servidor vuelve a validar todo.

**Reglas** (`src/lib/fichas/cambiosPlan.ts`, módulo puro que también usará CC4 al aprobar):

| Regla | Detalle |
| --- | --- |
| Columnas abiertas | Período actual por calendario y los siguientes; fuera los períodos con un informe enviado o aprobado y los subperíodos que terminaron antes de hoy (`columnasAbiertas`). Lo cerrado no puede cambiar de monto. |
| Quién | El líder sobre cualquier nodo; un integrante sobre lo que tiene a su cargo (responsable efectivo), y lo nuevo queda a su nombre. |
| Reprogramar | Hojas. Deben cambiar las columnas planificadas; si solo cambia el monto, es «Modificar». |
| Agregar | Proyecto: macroactividad bajo un objetivo (con su primera actividad), actividad bajo una macroactividad y subactividad bajo una actividad si la ficha las usa. Investigación: subactividad bajo un elemento. |
| Agregar bajo una hoja | Solo si la hoja no tiene registros. Lo planificado en ella pasa a una primera subactividad con su mismo nombre y la nueva va después (por ejemplo, 1.2.2 «Desarrollo» de la 74). |
| Quitar | Proyecto: desde macroactividades; investigación: solo subactividades. Nada con trabajo informado (registros enviados, observados o aprobados) en el nodo o debajo. Nunca lo último que queda en su padre. |
| Modificar | Nombre (los objetivos y los elementos del proceso no se renombran) o montos en los mismos subperíodos. |
| Una pendiente por nodo | Salvo agregar: se pueden pedir varias cosas nuevas bajo el mismo nodo. |
| La ficha se sigue cumpliendo | Se aplica el cambio a una copia y se compara con `validarPlanEquipo`: se rechaza si aparece un problema que antes no estaba. Además, ningún período que tenía actividades puede quedarse sin ninguna (los que ya estaban vacíos no cuentan). |
| Bloqueo F4 | Igual que en pasantía. Con el proceso finalizado, en solo lectura. |

**Modelo:** tabla `solicitudes_cambio_plan` (script `scripts/fichas/crear_solicitudes_cambio_plan.ts`, ya corrido en
desarrollo):
- `nodo_id`: el nodo que cambia o, al agregar, bajo el que se agrega;
- `detalle` (jsonb): el pedido y una foto del nodo al solicitar (código, título y montos), para que la frase de la
  solicitud no cambie aunque el cronograma cambie después;
- `documento_url` y `documento_nombre`: obligatorios;
- `registro_id` y `entrega_id`: quedan listos para CC5;
- estado, quién solicita, respuesta, quién revisa y fechas.

Los id de lo nuevo los pone el servidor al solicitar. Al aprobar, el árbol con el cambio sale de `aplicarPedido`.

**Servidor** (`src/app/actions/cambiosPlan.ts`):
- `getCambiosPlan`: lista y datos del formulario. Lo llama `ProtocoloYPlan` y lo recibe `PlanTrabajoEquipo`.
- `solicitarCambioPlan`: valida, guarda, registra `cambio_solicitado` en la línea de tiempo y avisa al asesor
  (`solicitud_cambio_plan`).
- `getDocumentoCambioPlan`: el documento, para quien puede ver el plan.

**Pruebas:**
- `tsc` y lint sin errores. `verificar_fichas`: todo en orden.
- **Columnas abiertas al 14-dic:**
  - 70: desde P3·S3. El período 3 va del 30 de noviembre al 29 de diciembre y sus subperíodos duran 7, 7, 7 y 9 días.
  - 74: desde P3·S1, porque hoy empieza su período 3.
- **Navegador, 70 como líder:**
  - Reprogramar 1.3.1.1 agregando P3·S3: la primera vez lo rechazó, por un error que se corrigió (abajo).
  - Agregar la macroactividad «Validación con usuarios» en 1.1, con la actividad «Pruebas con coordinadores» en P3·S4.
  - Las dos quedaron «Por aprobar». La fila 1.3.1.1 lleva «Cambio por aprobar».
  - En la base: el `detalle`, el evento en la línea de tiempo y la notificación al asesor. El árbol no cambia hasta
    aprobar: `arbol = arbol_original`.
- **Errores encontrados y corregidos:**
  - La regla «el plan dejaría de cumplir la ficha» comparaba como texto el aviso de períodos vacíos. Ese aviso enumera
    los períodos: la 70 ya no tenía nada en P3 a P5, y al llenar el P3 el aviso cambió de redacción y pareció un
    problema nuevo. Ahora se compara período por período.
  - El error del formulario se mostraba arriba de la tarjeta, fuera de la vista. Ahora va junto al botón de enviar.
- **Reglas con los datos reales** (script del scratchpad):

  | Caso | Resultado |
  | --- | --- |
  | Integrante sobre lo del líder | Rechazado |
  | Integrante sobre lo suyo | Permitido |
  | Integrante que toca una columna cerrada | Rechazado |
  | Integrante que asigna lo nuevo a otro | Rechazado |
  | Quitar algo con trabajo informado | Rechazado |
  | Quitar un objetivo | Rechazado |
  | Modificar con el mismo monto | Rechazado |
  | Renombrar | Permitido |
  | 74: agregar bajo 1.2.2 | Permitido: «Desarrollo» pasa a 1.2.2.1 con lo planificado y la nueva queda en 1.2.2.2 |
  | 74: agregar bajo un elemento con registros | Rechazado |
  | 74: quitar un elemento | Rechazado |
  | 74: quitar la única subactividad | Rechazado |
  | 74: renombrar un elemento | Rechazado |
  | 74: reprogramar un elemento | Permitido |
  | 70: aplicar las dos solicitudes | Los códigos existentes no cambian y la macroactividad nueva queda en 1.1.2 |

- **Capturas:**
  - `cc3-01-pro-lider-solicitudes.jpg`;
  - `cc3-02-pro-fila-por-aprobar.jpg`;
  - `cc3-03-pro-integrante-reprogramar.jpg` (el integrante ve solo lo suyo y las columnas cerradas en gris);
  - `cc3-04-inv-agregar-subactividad.jpg` (aviso de que 1.2.2 pasa a tener subactividades).
- **No probado en pantalla:** «Ver documento de respaldo». El navegador integrado bloquea la ventana que abre cuando el
  clic es automático.

**Datos de prueba:** las dos solicitudes de la 70 (ids 1 y 2) quedan pendientes para probar la aprobación en CC4.

**Para la base principal:** correr `crear_solicitudes_cambio_plan.ts --confirmo-base-principal`.

## 11. CC4 hecha (14-dic-2026): revisión del asesor

**Dónde revisa el asesor:**
- **Pestaña «Plan de trabajo»** de la propuesta (`/asesor/propuestas/[id]?pestana=plan`, y `&tab=plan` en
  investigación): la misma tarjeta «Cambios al cronograma».
  - Cada solicitud pendiente tiene «Ver en el cronograma» (lleva a la fila) y «Revisar».
  - «Revisar» abre la respuesta al equipo, obligatoria al rechazar (mínimo 10 caracteres), con «Rechazar» y «Aprobar y
    aplicar».
  - Lo aprobado y lo rechazado quedan en la lista con la respuesta y la fecha.
- **Panel del asesor, pestaña «En ejecución»:** grupo nuevo «Cambios al cronograma · N» en la tarjeta de cada
  egresado, con «Revisar». Las entradas salen de `entradasBandejaFichas`, que también usa el seguimiento del
  coordinador, así que ahí cuentan como pendientes del asesor.
- **«Ejecución del trabajo» del asesor:** aviso «N cambios al cronograma por aprobar» con el botón «Revisar los
  cambios».

**Al aprobar** (`revisarCambioPlan` en `src/app/actions/cambiosPlan.ts`):
- Se vuelve a validar con `validarPedido` contra el cronograma de ese momento: pudo cambiar por otro cambio aprobado, un
  registro enviado o un subperíodo que ya pasó. Se revalida todo menos quién lo pidió.
- Si ya no procede, el asesor ve el motivo y se le sugiere rechazarlo con esa explicación.
- **Cómo se guarda sin transacciones:**
  1. se toma la solicitud (`pendiente` → `aprobada`);
  2. se guarda el árbol con la protección de versión del plan;
  3. si otro guardó antes, la solicitud vuelve a `pendiente` y se pide recargar.
- El original (`arbol_original`) no cambia.

**Al aprobar o rechazar:**
- queda en la línea de tiempo (`cambio_aprobado` o `cambio_rechazado`, con la respuesta como detalle);
- se avisa a todo el equipo (`cambio_plan_aprobado` o `cambio_plan_rechazado`; al rechazar, con el motivo).

**Ajustes de la prueba:**
- **Contadores después de aprobar.** Los contadores de períodos y el responsable heredado leían el árbol guardado al
  abrir la página. Por eso, después de aprobar, la tabla ya mostraba el cambio, pero «Período 3 · Sin actividades» no.
  Con el plan aprobado ahora leen lo que llega del servidor.
- **Etiquetas al dividir una hoja.** La primera subactividad, que solo hereda lo de la hoja, salía «Agregada por un
  cambio». Ahora no lleva etiqueta y la hoja que se dividió sale «Modificada» (`cambiosFrenteAlOriginal`).
- **Botón del aviso.** En «Ejecución del trabajo», «Revisar los cambios» pasó a secundario: la página ya tiene su botón
  principal.

**Pruebas** (asesor de demo, `Marco.solis`):

| Propuesta | Qué se probó | Resultado |
| --- | --- | --- |
| 70 | Rechazar sin respuesta | Pide la respuesta. |
| 70 | Aprobar la reprogramación de 1.3.1.1 | «Actual · 1 cambio»; «Período 3 · 1 actividad». |
| 70 | Aprobar la macroactividad 1.1.2 con la actividad 1.1.2.1 en P3·S4 | «Actual · 3 cambios»; la actividad aparece en la ejecución del período 3 con «Registrar». |
| 70 | Avance con la macroactividad nueva | El objetivo 1.1 baja de 100 % a 50 % y el general, de 78 % a 72 %: la actividad nueva cuenta sin avance. |
| 70 | Rechazar un cambio de nombre de 1.2.1.1, con motivo | Queda «Rechazado» con la respuesta. |
| 74 | Aprobar la subactividad bajo 1.2.2 | 1.2.2 «Modificada», 1.2.2.1 «Desarrollo» con lo de P2 y 1.2.2.2 «Agregada» en P3. Las dos aparecen en la ejecución con «Registrar». El avance no cambia, porque ese objetivo estaba en 0 %. |
| 70 y 74 | Base de datos | Eventos en la línea de tiempo, avisos a cada integrante y la solicitud con quién la revisó y cuándo. |

- **Cómo se crearon las solicitudes de la 74 y la del rechazo:** directo en la base, con `validarPedido`; el formulario
  ya se había probado en CC3.
- `tsc` sin errores. Lint sin errores nuevos: los que muestra `src/app/asesor` son de archivos que no se tocaron.
  `verificar_fichas`: todo en orden.
- **Capturas:**
  - `cc4-01-asesor-panel.jpg`;
  - `cc4-02-asesor-aviso-ejecucion.jpg` (tomada antes de pasar el botón a secundario);
  - `cc4-03-pro-ejecucion-nueva.jpg`;
  - `cc4-04-pro-solicitudes-aprobadas.jpg`;
  - `cc4-05-inv-ejecucion-nueva.jpg`;
  - `cc4-06-asesor-revisar.jpg`.
- **Al terminar se restauraron la 70 y la 74:** `arbol = arbol_original`. Se borraron las 5 solicitudes de prueba, sus 6
  eventos y sus 12 avisos.

## 12. CC5 hecha (14-dic-2026): desde la bitácora

**En el registro de actividad y en la entrega por objetivo** (`ModificacionCampo`):
- **Cuándo aparece el enlace** «¿Este cambio modifica el plan? Proponer el cambio en el plan de trabajo →»: al elegir un
  tipo de bitácora que puede cambiar el plan.
- **Tipo sugerido** (`CAMBIO_SUGERIDO` en `lib/fichas/cambiosPlan.ts`):

  | Bitácora | Cambio sugerido |
  | --- | --- |
  | Tiempo | Reprogramar |
  | Alcance | Modificar |
  | Recursos y costos | Modificar |
  | Ajuste a la metodología | Modificar |
  | Hallazgo | Agregar |
  | Otro acontecimiento | Sin enlace: un problema registrado no siempre cambia el plan. |

- **Quién lo ve:** el responsable del nodo o el líder, fuera de solo lectura. El asesor no.
- **Mientras hay una solicitud pendiente** de esa bitácora, el enlace no aparece.
- **Cómo se abre:** en otra pestaña, para no perder lo que se está escribiendo en el registro.
- **Justificación:** el texto de la bitácora viaja por el almacenamiento del navegador, no por la dirección.
- **Sin registro guardado:** el enlace pide guardar antes el borrador, porque sin registro la solicitud no queda ligada a
  la bitácora.
- **Estado de lo propuesto desde esa bitácora:** «Cambio al plan por aprobar», «aprobado» o «rechazado», con la frase del
  cambio y la fecha.

**En «Plan de trabajo»** (`CambiosPlanEquipo`, con `?cambio=&nodo=&registro=|entrega=`):
- El formulario se abre solo, con el tipo y la justificación.
- **Qué nodo se elige:**
  - el de la bitácora, si admite ese tipo;
  - si no, el más cercano hacia arriba que lo admita: un hallazgo en una subactividad se agrega en su elemento;
  - si ninguno lo admite, la lista se reduce a lo que está dentro del nodo (un objetivo, por ejemplo), con «Ver todo el
    plan».
- Una nota dice qué viene de la bitácora.
- Después de leer la dirección se limpia con `router.replace`: `history.replaceState` no sirve porque el efecto corre
  antes de que el enrutador lo integre, y al refrescar volvían los parámetros. Así, recargar no reabre el formulario.

**En el servidor:**
- `solicitarCambioPlan` guarda también `entrega_id`, después de comprobar que esa entrega es de la propuesta.
- `getCambiosDeBitacora(propuestaId)` da los cambios ligados a registros o entregas.
- Las páginas del registro (egresado y asesor), de la entrega del egresado y de la ejecución (egresado y asesor) los
  pasan a los componentes.
- `entradasBitacora` lleva el id del registro o de la entrega (`origenId`). Con él, el «Reporte de modificaciones» de la
  ejecución muestra el estado debajo de cada entrada.

**Pruebas** (74, `inv.citas`, en el navegador):

| Bitácora | Qué pasó | Resultado |
| --- | --- | --- |
| Tiempo en el registro de 1.2.1, período 3 | Abrió «Reprogramar» con 1.2.1 elegido y la justificación precargada. Se agregó P3·S2 y se envió. | El registro muestra «Cambio al plan por aprobar». |
| Hallazgo en el registro de 1.1.2.1 | Abrió «Agregar» con el elemento 1.1.2 elegido, porque bajo una subactividad no se agrega. Se envió «Revisión de los registros de asistencia a tutorías» en P3·S3. | Queda ligada al registro 167. |
| Abrir con parámetros y recargar | La dirección quedó en `?id=74&tab=plan`. | El formulario no se reabre. |
| Reporte de modificaciones | Una solicitud ligada por un momento, en la base, al registro aprobado 22 y marcada aprobada. | Muestra «Cambio al plan aprobado» con la frase. La pastilla «Aceptada por el asesor» ya no se estira con la fila. |

**Lo que no se pudo probar en el navegador:**
- **La 70 no tiene bitácora:** su ficha no la pide.
- **La entrega por objetivo:** las propuestas con bitácora y productos por objetivo (76 y 115) usan cuentas de demo.
  El cambio ahí es el mismo componente con `entregaId`; se revisó por código y tipos.

**Ajuste de la prueba:**
- **El aviso de la nota del formulario** decía «la justificación está precargada» aunque no hubiera texto. Ahora nombra
  solo lo que de verdad se precargó.

**Revisiones y limpieza:**
- `tsc` y lint sin errores. `verificar_fichas`: todo en orden.
- **Capturas:**
  - `cc5-01-inv-registro-enlace.jpg`;
  - `cc5-02-inv-formulario-precargado.jpg` (abierto con 1.1.3: la lista se reduce a su elemento);
  - `cc5-03-inv-registro-por-aprobar.jpg`;
  - `cc5-04-inv-bitacora-estado.jpg`.
- **Al terminar se dejó la 74 como estaba:** se borraron los dos registros en borrador (166 y 167), las 2 solicitudes, sus
  eventos y avisos, y se restauró el plan (`arbol = arbol_original`).

## 13. CC6 hecha (14-dic-2026): informes

**El cronograma de los documentos** (`bloquesCronogramaConCambios` en `lib/fichas/documentoCambiosPlan.ts`):
- **Con cambios aprobados**, se divide en tres partes, cada una con su párrafo de explicación:
  1. **Cronograma original:** ■ desde `arbol_original`, el plan aprobado.
  2. **Cronograma final ejecutado:** el vigente con lo quitado, con ■ planificado después de los cambios y ● ejecutado.
     Lleva una columna «Cambio» (Agregado, Quitado, Reprogramado o Modificado, de `cambiosFrenteAlOriginal`). Lo quitado
     conserva su código, queda sin ■ y mantiene el ● de lo que sí se alcanzó a ejecutar.
  3. **Modificaciones autorizadas al cronograma original:** fecha de aprobación, la frase del cambio, la justificación y
     quién lo aprobó, con su respuesta si la dio.
- **Sin cambios aprobados**, sale el cronograma original y ejecutado de siempre: el documento no cambia.

**Dónde sale:**
- **Informe final:** en el capítulo «Cronograma original y ejecutado» y en el cronograma que va al final del capítulo de
  desarrollo. `datosResultados` lo arma una vez y `resultadosPorObjetivo` lo recibe en `cronograma`. La vista previa, el
  documento para imprimir y el Word usan esos mismos bloques.
- **Cronograma para firmar (CF1):** las mismas tres partes, antes de las firmas.
- **Informe del período:** sección nueva «Modificaciones autorizadas al cronograma», después del reporte de
  modificaciones (o en su número, si la ficha no tiene bitácora).
  - Lista los cambios aprobados dentro de las fechas del período.
  - Sale solo si el plan tuvo algún cambio aprobado. Los demás períodos dicen «En este período no se autorizaron
    modificaciones al cronograma».
- **Sin cambios:** el protocolo, la ratificación y el expediente del auditor siguen con el original.

**De dónde salen los datos:**
- `lib/cambiosPlanServidor.ts` (`modificacionesAutorizadas`): lee las solicitudes aprobadas, con quién las aprobó. Es un
  módulo de servidor, no una acción: quien lo llama ya comprobó el acceso.

**Pruebas:**
- **Datos:** un cambio aprobado y aplicado en cada propuesta, como lo hace `revisarCambioPlan`:
  - 70: reprogramar 1.3.1.1 a P3·S3;
  - 74: agregar «Entrevistas a docentes de Programación I» bajo 1.2.2, en P3·S2.

| Documento | Resultado |
| --- | --- |
| Cronograma para firmar de la 74 | Las tres partes. 1.2.2 «Modificado», 1.2.2.1 sin marca, 1.2.2.2 «Agregado». La tabla de modificaciones con la fecha, la justificación y «Marco Antony Solis (De acuerdo con el cambio.)». |
| Informe final de la 74, capítulo 8 (resultados) | Termina con las tres partes. |
| Informe del período de la 74 | Período 2 (del 14-nov al 13-dic): «no se autorizaron modificaciones». Período 3: la modificación aprobada el 14-dic. |
| Informe del período de la 70 | Sección «7. Modificaciones autorizadas al cronograma», porque su ficha no tiene bitácora. |
| Función pura con algo quitado (70, quitar 1.9.1 con un registro aprobado en P1) | 1.9.1 y 1.9.1.1 «Quitado», sin ■ y con ●. Sin cambios, sale una sola tabla, como antes. |

- **La 70 no tiene informe final:** su ficha no tiene esa etapa.
- `tsc` y lint sin errores. `verificar_fichas`: todo en orden.
- **Capturas:**
  - `cc6-01-inv-cronograma-firmar.jpg`;
  - `cc6-02-inv-modificaciones-autorizadas.jpg`;
  - `cc6-03-inv-informe-periodo.jpg`;
  - `cc6-04-pro-informe-periodo.jpg`.
- **Al terminar** se restauraron la 70 y la 74 (`arbol = arbol_original`) y se borraron las 2 solicitudes de prueba.

## 14. CC7 hecha (14-dic-2026): coordinador y auditor

**«Ver proceso» del coordinador, pestaña «Cronograma y plan»** (proyecto e investigación):
- **Selector «Actual · N cambios / Original»** sobre el Gantt, con enlaces (`?pestana=cronograma&ver=original`).
  - Solo aparece si el plan tuvo cambios frente al original.
  - «Original» muestra el Gantt de `arbol_original`, con una nota que lo explica.
- **«Qué cambió frente al original · N»:** lista plegable, en el orden del plan, con el código, el nombre y la etiqueta
  de `TEXTO_CAMBIO_NODO`. Incluye lo quitado, que el Gantt actual ya no muestra.
- **«Modificaciones al plan»** ahora junta las solicitudes de cambio al cronograma (todos sus estados) con lo que reporta
  la bitácora. Cada solicitud muestra:
  - «Cambio al cronograma» y la frase de `describirCambio`;
  - el motivo;
  - quién la pidió y quién la aprobó o rechazó;
  - la respuesta del asesor;
  - el estado: «Aprobada», «Rechazada» o «Por resolver».
- **Código:**
  - servidor: `cronogramaDelProceso` en `lib/procesoPestanasServidor.ts` devuelve `filasOriginal` y `cambiosNodo`;
  - vista: `Cronograma` en `components/coordinador/proceso/PestanasEjecucion.tsx` recibe `base` y `ver`.

**Historial:**
- Los eventos `cambio_solicitado`, `cambio_aprobado` y `cambio_rechazado` ya salían en el histórico del coordinador y en
  el historial del egresado, con su frase y la respuesta en «Ver el detalle». No hizo falta código: se comprobó.

**Auditor:**
- No tiene «Ver proceso»: ve el expediente de documentos, y solo de procesos concluidos.
- Su informe final ya trae el cronograma original, el final ejecutado y las modificaciones autorizadas (CC6).
- La propuesta y el protocolo siguen siendo los originales (CC1).
- No se probó con la 70: no está concluida.

**Pruebas** (coordinador de demo sobre la 70):
- **Datos:** un cambio aprobado (reprogramar 1.3.1.1 a P3·S3, con sus eventos) y uno pendiente (cambiar el nombre de
  1.9.1.1).

| Qué se probó | Resultado |
| --- | --- |
| Selector | «Actual · 1 cambio» y «Original». Con el clic, cambia la dirección y el Gantt. |
| «Qué cambió frente al original» | 1.3.1.1 «Reprogramada por un cambio». |
| «Modificaciones al plan» | Las dos solicitudes, con su estado y quién intervino. |
| Histórico del coordinador | «Solicitud de cambio» y «Cambio aprobado» con la frase. |
| Historial del líder | Lo mismo. |

**Ajuste de la prueba:**
- El tipo decía «Cambio al cronograma · Reprogramar» y la frase repetía el verbo. Ahora el tipo es solo «Cambio al
  cronograma».

**Revisiones y limpieza:**
- `tsc` sin errores. Lint: solo un aviso que ya existía (`leerComentarios` sin usar). `verificar_fichas`: todo en orden.
- **Capturas:**
  - `cc7-01-coord-actual.jpg`;
  - `cc7-02-coord-original.jpg`;
  - `cc7-03-coord-modificaciones.jpg`;
  - `cc7-04-egresado-historial.jpg`.
- **Al terminar** se restauró la 70 y se borraron las 2 solicitudes y los 2 eventos de prueba.

## 15. CC8 hecha (14-dic-2026): pasantía igual

**Origen de cada cambio:**
- Columna nueva `origen` en `solicitudes_cambio_actividad`: el código que tenía la actividad justo antes de aplicar el
  cambio. La llena `responderSolicitudCambioActividad` al aprobar.
- Sin ella no se puede deshacer «posponer» ni «reubicar» sin intercambio: la solicitud solo guarda el destino.
- Script `scripts/fichas/crear_origen_cambio_actividad.ts`: crea la columna y llena las ya aprobadas con el código de su
  evento «Solicitó…» (el del mismo minuto). En desarrollo llenó 5 (40 y 66). **Falta correrlo en la principal.**

**Original reconstruido** (`src/lib/cronogramaOriginalPasantia.ts`, lógica pura):
- Deshace los cambios aprobados del último al primero, como se aplicaron:
  - agregar: quita la actividad agregada;
  - eliminar: la devuelve a su lugar (la baja es lógica y conserva su posición);
  - reubicar con intercambio: vuelve a cambiar los lugares;
  - posponer o reubicar sin intercambio: la regresa a su `origen`.
- Renumera el período después de cada paso, respetando su numeración: seguida en todo el período o desde 1 en cada
  subperíodo (datos de demo).
- Si un cambio no se puede deshacer, se cuenta y la pantalla lo dice.
- `planPasantiaDe` devuelve `original` (null si no hubo cambios aprobados).

**«Plan de trabajo» de pasantía (egresado):**
- Selector «Actual · N cambios / Original» (`/egresado/plan?ver=original`). En «Original», sin estados ni etiquetas de
  cambio, con una nota que explica cómo se arma.
- Debajo del cronograma, el recuadro de solicitudes («Solicitar cambio», reglas y lista con su estado), que antes estaba
  en «Ejecución del trabajo». Ancla `#cambios-cronograma`.
- «Ejecución del trabajo» queda con una tarjeta «Cambios al cronograma»: dice cuántas solicitudes hay por resolver y
  lleva a «Plan de trabajo» con «Solicitar un cambio al cronograma».

**Pruebas:**

| Qué se probó | Resultado |
| --- | --- |
| Reconstrucción, 40 (por script) | Entorno de desarrollo vuelve a 1.2.6, Autenticación y roles a 1.2.7, Recepción de órdenes reaparece (1.4.8), Asignación técnica a 2.1.1; el período 2 se renumera. 24 actividades, 0 sin deshacer. |
| Reconstrucción, 66 (por script) | Sale la agregada (4.2.5) y vuelve la eliminada (2.3.5); 0 sin deshacer. |
| Navegador, 40 (julio.serrano) | Selector con «Actual · 3 cambios»; «Original» con las 24 actividades en su lugar; el recuadro abre el formulario de siempre (no se envió); la tarjeta de «Ejecución» lleva al recuadro. |

- No se probó de punta a punta una aprobación nueva (que guarde `origen`): pide la nota del supervisor y la cuenta del
  asesor. La 117 está finalizada y sin cambios aprobados: no muestra selector.
- `tsc` sin errores. Lint: solo los `any` que ya estaban en `cambiosActividad.ts`.
- **Capturas:** `cc8-01-pasantia-actual.jpg`, `cc8-02-pasantia-original.jpg`, `cc8-03-pasantia-solicitudes.jpg`,
  `cc8-04-ejecucion-enlace.jpg`.

## 16. CC9 hecha (14-dic-2026): prueba integral y demo

**Datos de demo:**
- `scripts/fichas/demo_cambios_cronograma.ts` valida y aplica los cambios con la misma lógica de la app (`validarPedido`).
  Deja las solicitudes con fechas escalonadas y sus eventos en la línea de tiempo.
  - **70 (proyecto):**
    - reprogramar 1.3.1.1 a P3·S3 (aprobado);
    - agregar «Prueba del tablero con coordinadores» bajo 1.2.1, en P3·S4 (aprobado);
    - cambiar el nombre de 1.9.1.1 (por aprobar);
    - reprogramar 1.8.1.1 al período 4 (rechazado, con la respuesta del asesor).
  - **74 (investigación):**
    - agregar «Revisar los registros de asistencia a tutorías» bajo 1.1.2, por un hallazgo (aprobado);
    - reprogramar 1.2.4 de P2·S4 a P3·S1 (aprobado).
  - **40 (pasantía):** ya traía 3 cambios aprobados y 1 por resolver.
- Si la 70 o la 74 ya tienen solicitudes, el script se niega a correr.
- `--restaurar` borra las solicitudes y eventos de cambio de la 70 y la 74 y deja su árbol igual al original.
- **Los datos de demo quedan cargados.**

**Recorrido:**

| Rol | Qué se vio | Captura |
| --- | --- | --- |
| Líder de proyecto (70) | «Cambios al cronograma» con los 4 estados, las respuestas del asesor y «Ver en el cronograma» en el pendiente. | `cc9-01` |
| Líder de proyecto (70) | En la ejecución, la nueva 1.2.1.2 con su registro en P3. | `cc9-02` |
| Asesor | Panel de ejecución: «Cambios al cronograma · 1» con «Revisar». | `cc9-03` |
| Asesor | En el plan, el pendiente con «Revisar». | `cc9-04` |
| Investigación (74) | Las 2 solicitudes aprobadas. | `cc9-05` |
| Investigación (74) | Cronograma para firmar con la tabla de modificaciones autorizadas (quién aprobó y su respuesta). | `cc9-06` |
| Coordinador | 74: «Actual · 2 cambios», con 1.1.2.2 nueva. | `cc9-07` |
| Coordinador | 70: «Modificaciones al plan» con las 4 solicitudes. | `cc9-08` |
| Pasantía (40) | Ya probado en CC8. | `cc8-*` |

- El auditor no se recorrió: ninguno de los procesos con cambios está concluido (CC7).

**Hallazgo para decidir:**
- Al agregar una actividad, el avance de sus niveles superiores en los períodos ya cerrados baja. El padre promedia a
  sus hijos y la nueva entra con 0 %.
  - **Ejemplo, 70:** 1.2.1 «Tablero de estados» bajó en P1 de 60 % a 30 %, y el objetivo general de 73 % a 70 %.
  - El informe de P1 ya se entregó con el valor anterior.
- **Opciones:**
  1. Dejarlo así: el avance es frente al plan vigente.
  2. Congelar el avance de los períodos cerrados.
  3. Que la actividad agregada no cuente en los períodos anteriores a su primera semana planificada.

## 17. Avance de períodos cerrados al agregar (14-dic-2026)

**Decisión del usuario:** opción 3 de §16. Lo agregado por un cambio no cuenta en los períodos anteriores al primero en
que está planificado.

**Cómo funciona:**
- **Marca en el nodo:** `NodoPlan.agregado`. La pone `aplicarPedido` al aprobar un «agregar»; no la lleva la hoja que se
  convierte en hija al partirse.
- **`avancePorNodo(raiz, avanceHoja, alPeriodo?)`:** con `alPeriodo` (`{ periodo, columnas }`), un nodo agregado no
  cuenta si cumple las tres condiciones:
  - no tiene avance registrado;
  - no tiene nada planificado hasta ese período;
  - tiene la marca `agregado`.
  Sin `alPeriodo` cuenta todo, como antes: informe final y resultados por objetivo.
- **Lo usan:**
  - `ganttPlan`, por cada período: ejecución, «Ver proceso» del coordinador e informe del período;
  - `armarInformePeriodo`;
  - el avance actual de la ejecución (`EjecucionProyecto`);
  - el seguimiento del coordinador (`seguimientoCoordinacionServidor`).
- Se volvió a cargar la demo (`demo_cambios_cronograma.ts --restaurar` y luego sin opción) para que sus nodos agregados
  lleven la marca.

**Prueba (70, líder, ejecución):**

| Período | Antes | Ahora |
| --- | --- | --- |
| P1 | 1.2.1: 30 %; objetivo general: 70 % | 1.2.1: 60 %; objetivo general: 73 % (lo que se informó) |
| P2 | — | 1.2.1: 100 %, como antes del cambio |
| P3 | — | La nueva 1.2.1.2 cuenta: 1.2.1 al 50 %; avance actual 72 % |

- Captura: `cc9-09-pro-avance-periodos-cerrados.jpg`.
- `tsc` sin errores.
