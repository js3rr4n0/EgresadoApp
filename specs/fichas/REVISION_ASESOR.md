# Revisión del asesor en la fase 2 (fichas)

Pedido del usuario (2-dic-2026): revisar cómo revisa el asesor cada elemento de la ejecución en las tres modalidades
y armar una ruta para que la revisión vuelva a ser tan completa como en la fase 1, ahora que todo sale de la ficha.

## 1. Cómo revisaba la fase 1 (pasantía)

La revisión semanal (`asesor/seguimiento/[propuestaId]/semana/[periodo]/[semana]`) es el modelo a seguir:

| Pieza | Qué hace |
|-------|----------|
| Vista de lectura | La actividad se muestra como en el documento (marco con su cita APA, descripción, imágenes con pie y origen, conclusión), no como el formulario del egresado. |
| Comentarios por apartado | Un comentario por apartado (marco, descripción, imágenes, conclusión y general). |
| Comentarios sobre frases | El asesor selecciona una frase y la comenta, como en Word (`TextoRevisable`). |
| Observaciones estándar | Casillas de la rúbrica: redacción, involucramiento del egresado y actividad no reportable (`comentariosRevision.ts`). Alimentan la rúbrica del informe. |
| Revisión automática visible | Conteo de palabras con mínimos y máximos y los problemas de contenido (`validarContenidoRegistro`). |
| Cambios resaltados | Lo que el egresado cambió desde la última revisión. |
| Borrador de revisión | Guarda los comentarios sin enviarlos; marca qué actividades ya vio. |
| Revisión por lote | Navega las actividades de la semana y aprueba o devuelve el subperíodo completo. |
| Informe de período | Rúbrica: formato, extensión, cronograma, contenido, ortografía y producción propia (automáticos), más las tres observaciones estándar marcadas en las actividades. También las preguntas para el decanato, la visita como requisito y la carta en el informe final. |

## 2. Cómo está hoy cada elemento

| Elemento | Pasantía | Proyecto e investigación (fichas) |
|----------|----------|-----------------------------------|
| Propuesta | Revisión por actividad del cronograma, con motivo por actividad (`PropuestaProgresoClient`). | Aprobar o pedir ajustes con un solo texto. |
| Protocolo y plan de trabajo | No aplica. | Un solo texto («dictamen») y aprobar o pedir ajustes (`PlanTrabajoEquipo`). No se puede comentar un objetivo, una actividad o un capítulo del protocolo en particular. |
| Registro de actividades (y elementos de investigación) | Revisión semanal completa (§1). | **El asesor ve el formulario del egresado** (con campos de fecha y avisos pensados para el egresado) y abajo un solo texto con dos botones (`RegistroActividadProyecto`). Sin comentarios por apartado, sin frases, sin casillas de rúbrica, sin revisión automática visible, sin cambios resaltados, sin borrador y sin revisión por lote. |
| Productos de cada objetivo | No aplica. | Un solo texto y dos botones (`EntregaObjetivoProyecto`). |
| Informe de período | Revisión con rúbrica, preguntas para el decanato, visita y carta (`RevisionInformeClient`). | Vista previa del documento; la decisión se toma en la pantalla de ejecución con un solo texto. Sin rúbrica, sin preguntas para el decanato. |
| Informe final | Es el informe del último período, con la rúbrica y la verificación de la carta. | Por capítulos: cada capítulo con un solo texto y dos botones (`InformeFinalEquipo`). La revisión automática del apartado académico existe para el equipo, pero el asesor no la usa para revisar. Al final aprueba o devuelve la versión ratificada. |
| Visita y primer contacto | Formularios del asesor. | El primer contacto aplica solo con supervisor (pendiente P2 de SEGUIMIENTO_COHORTES). |

**Hallazgos de esta revisión:**
- **H-A (urgente):** en el servidor de desarrollo, las pantallas del asesor con un segundo segmento dinámico dentro de
  `seguimiento/[propuestaId]` dan **404**: `semana/[periodo]/[semana]`, `actividad/[actividadId]` e
  `informe/[informeId]`. Las estáticas (`visita`, `bitacora`) sí abren. El asesor no puede abrir la revisión semanal de
  pasantía. Puede deberse al servidor que estaba corriendo (no tuve acceso a su registro); hay que reproducirlo con el
  servidor reiniciado y, si sigue, corregirlo antes de todo lo demás.
- **H-B:** la rúbrica del informe de período dice «Extensión mínima de 20 páginas» y compara con 20 fijo. En una
  pasantía con ficha debe usar las páginas mínimas de la ficha (entrega W2).
- **H-C:** en el registro de proyecto e investigación, el asesor ve textos del egresado («Esta actividad fue enviada y
  está en revisión por su asesor designado») y campos que parecen editables («¿Cuándo se realizó?»).

## 3. Ruta de mejora

La idea es una **revisión común** para todo lo que revisa el asesor, con las piezas de la fase 1, que se arma con lo
que dice la ficha (qué apartados tiene cada registro, capítulo o informe).

| Entrega | Qué | Por qué en este orden |
|---------|-----|-----------------------|
| **R0** (hecha, 2-dic-2026) | Los 404 (H-A) eran el servidor de desarrollo: un error de módulos de Turbopack dejó mal sus rutas, y al reiniciarlo la revisión semanal, la de cada actividad y la del informe abren. La rúbrica usa las páginas mínimas de la ficha (H-B). Se corrigió un error de hidratación en la revisión semanal (la hora del borrador). | Sin esto el asesor de pasantía no puede revisar. |
| **R1** (hecha, 2-dic-2026) | **Base común de revisión.** En la ficha (ejecución, «Revisión del asesor»): las casillas de la rúbrica, con lo que marca el asesor, lo que lee el egresado y el criterio de la rúbrica, y el límite de revisión (semana, 15 días o período). Modelo de comentarios por apartado (los que defina cada pantalla), sobre frases, casillas y general (`lib/revision/comentarios.ts`); borrador por ámbito (`borradores_revision_ficha`, `actions/revisionFicha.ts`); `registros_plan.comentarios_revision`; panel reutilizable `components/revision/PanelRevision.tsx` (con `TextoRevisable`, ahora en `components/revision`). Pasantía ya usa las casillas de la ficha en la revisión semanal, en lo que ve el egresado y en la rúbrica del informe. | Lo usan todas las demás entregas. |
| **R2** (hecha para proyecto e investigación, 2-dic-2026) | **Registro de actividades.** Pantalla nueva `asesor/ejecucion/[id]/revision` (`RevisionLoteProyecto`): los registros que un integrante envió en un período, agrupados por el límite de la ficha (`lib/revision/lotesRegistros.ts`: cada registro cae en el subperíodo planificado de su actividad). Cada actividad en vista de lectura con el panel de R1: fechas, metodología planificada (investigación), lo que se hizo y el resultado (o los textos de cada elemento de investigación) con su conteo de palabras y la revisión de la conclusión, el marco teórico, las evidencias, la bitácora y el avance. Comentarios por apartado y sobre frases, casillas, borrador automático, «vistas», una decisión por actividad (aprobar o devolver) y el registro del lote de una vez (`revisarLoteRegistros`). Se guarda lo revisado para resaltar los cambios del reenvío. La bandeja del asesor y la ejecución llevan a esta pantalla; la vista de la actividad ya no tiene la caja de un solo texto. El egresado ve el resumen de la revisión (casillas con su indicación, comentarios por apartado y sobre frases). | Es lo que el usuario vio mal y lo más frecuente. |
| **R3** (hecha, 2-dic-2026) | **Productos de cada objetivo.** Cuando la entrega está enviada (o ya revisada), el asesor la ve con el panel de R1 (`components/revision/RevisionEntregaObjetivo.tsx`): las actividades del objetivo con su avance y evidencias, cada producto prometido con sus adjuntos (imagen, documento o enlace) y si cambió desde la revisión anterior, la conclusión con su conteo de palabras y su revisión automática, y la bitácora. Comentario por producto, sobre frases de la conclusión y general; casillas propias de productos, que la ficha define aparte («Casillas para los productos de cada objetivo»: el producto no corresponde al objetivo, está incompleto o no abre, la conclusión no se sustenta). Borrador automático (ámbito `objetivo:<id>`), decisión única (aprobar o devolver, con «devolver» por defecto si hay comentarios). Se guarda en `entregas_objetivo.comentarios_revision` con la versión revisada; el integrante lee el resumen. La vista del integrante ya no tiene la caja de un solo texto del asesor. | Depende de R1; lo revisa al cerrar cada objetivo. |
| **R4** | **Informe de período con fichas**: la misma revisión que pasantía. Rúbrica automática (contenido, extensión, cronograma y avance, ortografía) más los criterios marcados en las actividades, preguntas para el decanato si la ficha las pide, y comentarios por sección del informe. | Usa lo marcado en R2. |
| **R5** | **Informe final por capítulos**: lectura del capítulo con la revisión automática del apartado académico a la vista del asesor, comentarios por subapartado y sobre frases, y una rúbrica del informe final. | Usa R1 y la revisión de apartados que ya existe. |
| **R6** | **Plan de trabajo y protocolo**: comentarios por objetivo, macroactividad o actividad del plan y por capítulo del protocolo, en lugar de un solo dictamen. | Antes de la ejecución; menos frecuente. |
| **R7** | **Propuesta con fichas**: comentarios por paso de la propuesta (como hoy por actividad en pasantía). | Cierra el ciclo. |

**R2b (hecha, 2-dic-2026): límite de revisión en la pasantía.** El egresado sigue enviando semana por semana, pero
dentro de un lote (15 días o período, según la ficha) envía una semana y continúa con la siguiente sin esperar al asesor
(estado «en_espera» de la semana enviada; `lib/revision/lotesSemanas.ts`, `calcularHabilitacion(..., limite)`). El asesor
recibe el aviso cuando el lote está completo y lo revisa en la misma pantalla de subperíodo, que ahora carga el lote
entero («Subperíodos 1 y 2 del Período 1») y lo aprueba o devuelve completo. La bandeja, el panel y el seguimiento
cuentan lotes; el seguimiento marca las semanas «Enviada, falta el resto del lote». Con el límite «semana» todo queda
como en la fase 1.

Cada entrega se prueba en el navegador con un asesor de prueba en las tres modalidades. Las pasantías de la fase 1
siguen con su revisión, que es el modelo.

## 4. Decisiones (2-dic-2026)

- **Q1.** Las casillas de la rúbrica (redacción, involucramiento, actividad no reportable) son las mismas en las tres
  modalidades, y el administrador debe poder definirlas en la ficha.
- **Q2.** El asesor revisa cada elemento del plan de trabajo: actividad, macroactividad, objetivo y, en investigación,
  la metodología y los demás elementos. La ficha define el límite de revisión:
  - semana por semana (como la pasantía);
  - dos subperíodos juntos (15 días);
  - el período completo (30 días), el caso más flexible.
- **Q3.** Las preguntas del asesor para el decanato se piden siempre en las tres modalidades, pero son un formulario
  para el decanato: **no forman parte del informe**.
- **Q4.** La mayoría de los criterios de la rúbrica del informe de período y del final son los mismos en las tres
  modalidades, con unos pocos distintos. Antes de R4 y R5 hay que pedirle al usuario cada rúbrica completa (período y
  final, por modalidad).

## 5. Rúbricas de pasantía (entregadas por el usuario el 2-dic-2026; R4 para pasantía, hecha)

Principio del usuario: el sistema comprueba todo lo que puede, porque todo se redacta dentro de él; lo que no puede
comprobar es lo que el asesor marca en casillas. Código: `lib/revision/rubricaPasantia.ts` (puro) y `verificarRubrica`
en `actions/informesMensuales.ts`. Las casillas salen de la ficha (Revisión del asesor): las de las actividades y una
lista nueva, «Casillas del informe final».

**Informe de período (11 puntos)**

| # | Punto | Cómo se comprueba |
|---|-------|-------------------|
| 1 | Entregado a tiempo | Automático (fecha de envío contra el fin del período). |
| 2 | Métrica adecuada para el período | Automático: páginas estimadas ≥ páginas mínimas de la ficha (20). |
| 3 | Proporción 40 % descripción, 30 % marco teórico, 30 % soporte | Automático: líneas de cada parte (descripción y conclusión / marco y cita / imágenes), tolerancia ±10 puntos. |
| 4 | Redacción acorde al grado académico | Casilla «redacción» de las actividades del período. |
| 5 | Sin errores ortográficos | Automático (diccionario). |
| 6 | Actividades no difieren del cronograma | Automático: son las del cronograma y están aprobadas; indica los cambios aprobados. |
| 7 | Tamaño de fotografías y soporte | Automático: el sistema las ajusta a 5 × 5 cm. |
| 8 | Márgenes y edición | Automático: lo aplica el sistema. |
| 9 | Producción propia | Automático: declaración al enviar cada subperíodo. |
| 10 | Involucramiento del alumno | Casilla «involucramiento». |
| 11 | Valor para el alumno | Casilla «no reportable». |

Las casillas que el administrador agregue en la ficha aparecen después del punto 11.

**Informe final (16 puntos)**

| # | Punto | Cómo se comprueba |
|---|-------|-------------------|
| 1 | Entregado a tiempo | Automático. |
| 2 | Estructura del documento | Automático: capítulos y anexos que pide la ficha (portada, introducción, capítulos de texto, carta). |
| 3 | Agradecimientos | Mixto: una página y 4 párrafos como máximo (automático) + casilla del informe final (lenguaje, tónica, filosofía institucional). Si no hay agradecimientos, cumple (son opcionales). |
| 4 | Introducción | Mixto: sus cuatro párrafos completos y válidos + casilla (introduce el trabajo, no es una oda). |
| 5 | Redacción de las actividades | Casilla «redacción» en cualquier período. |
| 6 | Aprovechamiento del tiempo | Automático: todas las actividades de los 5 períodos (150 días) aprobadas y la extensión mínima alcanzada. |
| 7 | Actividades de valor | Casilla «no reportable» en cualquier período. |
| 8 | Gramática general | Casilla del informe final. |
| 9 | Ortografía general | Automático: actividades, agradecimientos, introducción y capítulos de texto. |
| 10 | Dicción y vocabulario | Casilla del informe final. |
| 11 | Métrica mínima (100 páginas) | Automático, a partir de los informes de período: cumple si cada uno alcanzó sus 20 páginas (20 × 5 = 100). |
| 12 | Balance del documento | Automático, igual que el punto 3 del período: cumple si cada informe de período tiene la proporción. Solo cuentan las actividades (no agradecimientos, introducción, índices ni anexos); se muestra también el balance del documento completo. |
| 13 | Conclusiones | Casilla del informe final. |
| 14 | Cronograma firmado | Casilla del informe final: el cronograma real se imprime y se firma a mano. |
| 15 | Coincidencia cronograma–informe | Automático: el informe se arma con las actividades del cronograma, todas aprobadas. |
| 16 | Carta de finalización | La verificación del asesor que ya existía. |

Las casillas del informe final se marcan en la revisión del informe final (`informes_mensuales.casillas_asesor`, lo
agrega `crear_revision_ficha`). La rúbrica se recalcula al marcar. Al devolver el informe, las casillas marcadas van
como observaciones para el estudiante. Con una casilla marcada el informe final no se puede aprobar (decisión del usuario, 2-dic): se devuelve o, si ya se corrigió, el asesor la desmarca.

**Confirmado por el usuario (2-dic):** el balance se mide en líneas con ±10 puntos; la fase 1 medía las páginas pero no
el balance (solo exigía el contenido de cada actividad), así que el balance es nuevo. Faltan las rúbricas de proyecto e
investigación (R4 con fichas).

## 6. Rúbricas de proyecto e investigación (entregadas por el usuario el 2-dic-2026)

Las dos modalidades usan la misma rúbrica, con algunos puntos que cambian para investigación. Muchos puntos son los de
pasantía, y se reutilizan sus piezas (`lib/revision/rubricaPasantia.ts`: a tiempo, ortografía, casillas de las
actividades, casillas del informe final, agradecimientos e introducción mixtos, bloqueo de la aprobación). Origen:
**A** automático, **C-act** casilla de las actividades (R2), **C-inf** casilla nueva del informe (que la ficha define),
**M** mixto (parte automática y casilla).

**Informe de período (14 puntos)**

| # | Punto | Origen | Cómo |
|---|-------|--------|------|
| 1 | Entregado a tiempo | A | Envío del informe general contra el fin del período. |
| 2 | Forma del informe de ejemplo | A | El sistema lo arma con la plantilla del informe de la ficha. |
| 3 | Secuenciación lógica; avance en recursos y actividades | M | Automático: las actividades del período tienen registro y avance, y el informe trae el presupuesto ejecutado del período. Casilla: la secuencia de lo reportado no es lógica. |
| 4 | Avances verificables; en investigación, metodología e instrumentos | M | Automático: cada actividad tiene evidencia (ya obligatoria). Casilla: en investigación, la metodología no es la adecuada o no hay evidencia de los instrumentos. |
| 5 | Resultados con sus anexos (proyecto); resultados o conclusiones parciales y métodos (investigación) | A | Proyecto: cada actividad tiene su resultado con su anexo. Investigación: las conclusiones preliminares y los métodos de recolección del período están registrados. |
| 6 | Uso efectivo del apartado de modificaciones | M | Automático: muestra las entradas de la bitácora del período. Casilla: hubo cambios que no se reportaron en la bitácora. |
| 7 | Redacción acorde al grado | C-act | «Redacción». |
| 8 | Ortografía | A | Diccionario sobre lo que se hizo, el resultado y los textos de investigación. |
| 9 | Actividades conforme al cronograma y plan | A | Son las del plan; indica las que vienen de otro período y los cambios. |
| 10 | Fotografías, gráficos, tablas e ilustraciones | M | Automático: tamaño que aplica el sistema. Casilla: los gráficos o tablas no son claros o no aportan. |
| 11 | Márgenes y edición | A | Los aplica el sistema. |
| 12 | Producción propia o citada correctamente | M | Automático: declaración de autoría al enviar el registro (nueva, como en pasantía) y fuentes citadas. Casilla: hay contenido sin citar. |
| 13 | Involucramiento del alumno | C-act | «Involucramiento». |
| 14 | Valor para el alumno | C-act | «No reportable». |

**Informe final (16 puntos)**

| # | Punto | Origen | Cómo |
|---|-------|--------|------|
| 1 | A tiempo | A | Entrega de la versión final contra la fecha del cronograma. |
| 2 | Estructura | A | Capítulos y anexos de la ficha completos y aprobados. |
| 3 | Agradecimientos | M | Igual que pasantía. |
| 4 | Introducción | M | Igual que pasantía (4 párrafos). |
| 5 | Redacción clara, objetiva y veraz | C-inf | Casilla nueva del informe final. |
| 6 | Aprovechamiento del tiempo | A | Cronograma original contra el ejecutado: todo al 100 % y aprobado. |
| 7 | Actividades de valor | C-act | «No reportable» en cualquier período. |
| 8 | Gramática general | C-inf | Igual que pasantía. |
| 9 | Ortografía general | A | Todos los capítulos de texto. |
| 10 | Dicción y vocabulario | C-inf | Igual que pasantía. |
| 11 | Resultados y su planteamiento | M | Automático: los productos y la conclusión de cada objetivo aprobados (R3) y el capítulo de resultados por objetivo. Casilla: los resultados no están bien planteados. |
| 12 | Balance del documento | A (por definir) | Investigación: peso de cada fase (desarrollo o argumentación, pruebas o experimentación, resultados o comprobación, conclusiones), medido en los capítulos de cada fase. Proyecto: por definir. |
| 13 | Cronograma firmado | C-inf | Igual que pasantía. |
| 14 | Coincidencia cronograma–informe | A | El desarrollo se arma con el plan, todo aprobado. |
| 15 | Carta de finalización | A | Capítulo de archivo «Carta» adjunto y verificado por el asesor. |
| 16 | Fecha de la presentación de resultados | Por definir | Carta del decanato con fecha, hora y lugar de la presentación pública. |

**Respuestas del usuario (2-dic-2026):** P1, balance de investigación 40/20/30/10 con ±10, medido en palabras de los
capítulos de cada fase (planteamiento: generalidades, problemática, justificación, objetivos, marco teórico, metodología;
pruebas: desarrollo o ejecución y análisis; resultados: resultados, comprobación de hipótesis y hallazgos; conclusiones).
P2, la rúbrica oficial solo define el balance de investigación: en proyecto es una casilla del asesor. P3, el decanato
le comparte la carta al equipo y el equipo la sube; aplica a las dos modalidades. P4, sí a la declaración de autoría.

**Hecho (2-dic-2026, sin commit):**
- **Declaración de autoría** al enviar cada registro de proyecto e investigación (`registros_plan.declaracion_autoria_en`,
  el mismo componente de pasantía). Los registros enviados antes no la tienen y salen en el punto 12.
- **Carta de programación de la presentación pública:** capítulo de archivo (PDF) `if_carta_presentacion` antes de la
  evidencia de la presentación, en las plantillas de proyecto e investigación. Las fichas ya habilitadas no lo tienen
  hasta una versión nueva; sin el capítulo, el punto 16 no aparece.
- **Casillas en la ficha:** «Casillas del informe de período» (nueva, `observacionesInforme`; la de metodología solo en
  investigación) y las del informe final de fichas (redacción clara, resultados y, en proyecto, balance).
- **R4f:** `lib/revision/rubricaFichas.ts` (`rubricaPeriodoFicha`), `actions/revisionInformeFicha.ts`. La pantalla del
  informe del asesor (`asesor/ejecucion/[id]/informe`) muestra la rúbrica, las casillas, las preguntas para el decanato
  (si la ficha las pide) y la decisión; la ejecución lleva a ella. No se aprueba con casillas marcadas ni con las
  preguntas incompletas (`informes_plan.casillas_asesor`, `comentarios_decanato`).
- **R5:** `rubricaFinalFicha`, `getRubricaInformeFinalFicha` y `guardarCasillasInformeFinalFicha` en
  `actions/informeFinalFicha.ts`; la rúbrica sale en la revisión de la versión entregada (`informes_finales_ficha.casillas_asesor`)
  y bloquea la aprobación con casillas marcadas. Componente común `components/revision/RubricaInforme.tsx`.
- Columnas nuevas en `crear_revision_ficha` (corrido en dev). Pruebas: sección 54.

**Preguntas para el decanato (2-dic-2026, a pedido del usuario):** en proyecto e investigación se adaptan
(`categoriasComentario(modalidad)` en `lib/comentariosAsesor.ts`): las de empresa y supervisor pasan a la institución
beneficiaria o el acceso al campo y al patrocinador o los involucrados, y las demás hablan del equipo y del trabajo. Mismos
identificadores, así que se guardan y validan igual; pasantía no cambia. Ejemplo propio (`EJEMPLO_COMENTARIOS_FICHAS`).

## 7. R6: plan de trabajo y protocolo (2-dic-2026)

En lugar de una sola caja de dictamen, el asesor comenta donde está lo que observa:

- **Plan de trabajo:** cada fila de la tabla (objetivo general o específico, macroactividad, actividad, subactividad o
  elemento del proceso de investigación) tiene «Comentar», que abre una caja debajo de la fila.
- **Protocolo:** cada capítulo tiene su caja de comentario arriba del texto; el índice de capítulos marca los que llevan
  comentario.
- **Comentario general** (el dictamen) en la caja de decisión de la pestaña del plan. En investigación sigue siendo
  obligatorio al aprobar (20 caracteres); para pedir ajustes basta un comentario en cualquier parte.
- **Borrador automático:** cada caja se guarda sola (ámbito `plan` de `borradores_revision_ficha`), así el asesor puede
  pasar de un capítulo a otro y del protocolo al plan sin perder nada. La caja de decisión cuenta lo comentado.
- **Al decidir** se guarda en `planes_trabajo.comentarios_revision` (modelo común de R1: secciones por id de nodo o
  `cap:<id>` y `general`) con la huella de cada nodo y cada capítulo revisado; `comentario_asesor` queda con el resumen en
  texto (notificación, bitácora y pantallas de un solo texto). El borrador se borra.
- **El equipo** ve cada comentario en su fila o su capítulo, además del resumen arriba.
- **Al reenviar**, el asesor ve «Cambió» en las filas y los capítulos modificados desde su revisión.

Lógica pura en `lib/revision/revisionPlan.ts`.

**Hecho (2-dic-2026, sin commit):** `lib/revision/revisionPlan.ts`, `components/revision/ComentarioPlan.tsx`,
`guardarComentarioPlan` y `revisarPlanTrabajo` (lee el borrador) en `actions/planTrabajo.ts`; la tabla del plan y el
protocolo muestran las cajas; columna `planes_trabajo.comentarios_revision` en `crear_revision_ficha` (corrido en dev).
Probado en el navegador con el plan 71 (restaurado). Pruebas: sección 55.

## 8. R7: propuesta con fichas (2-dic-2026)

**Cómo estaba:** en «Revisión de la propuesta» el asesor veía los objetivos y pedía ajustes con un solo texto (el modal de
pasantía, pensado para marcar actividades). Al volver, el egresado solo podía abrir el paso de objetivos, aunque la
observación fuera de otro paso. Además, pedir ajustes y aprobar no comprobaban que el asesor fuera el asignado.

**Cambio:**
- **Revisión por paso:** la pestaña muestra cada paso de la propuesta según su ficha, con lo escrito (los textos y los
  objetivos a la vista; los demás pasos, en el PDF) y una caja de comentario por paso, más el comentario general.
  Borrador automático (ámbito `propuesta`).
- **Solicitar ajustes** toma los comentarios del borrador: `propuestas.observaciones` queda con el resumen y
  `propuestas.comentarios_revision` con los comentarios por paso y la huella de cada paso (para marcar «Cambió» cuando
  el equipo reenvíe). Al aprobar o pedir ajustes, el borrador se borra.
- **El egresado** puede abrir los pasos comentados (además del de objetivos, como antes); cada uno muestra el comentario
  del asesor arriba del formulario y el menú de pasos los marca con 💬.
- Pedir ajustes y aprobar exigen que el asesor sea el asignado a la propuesta.
- Pasantía no cambia (sigue la revisión por actividad).

**Hecho (2-dic-2026, sin commit):** `lib/revision/revisionPropuesta.ts`, `actions/revisionPropuestaFicha.ts`,
`components/revision/RevisionPropuestaPasos.tsx` (en la pestaña «Revisión de la propuesta» del asesor; la caja de
comentario es la de R6 con `destino="propuesta"`), `egresado/redactar` (pasos comentados abiertos, 💬 y comentario
arriba del paso), comprobación del asesor asignado en `actions/asesor.ts`. Columna `propuestas.comentarios_revision` en
`crear_revision_ficha` (corrido en dev; **correrlo en la base principal antes de publicar**, porque toda lectura de
`propuestas` la usa). Al pedir ajustes o decidir, la pantalla manda lo que muestra (también en R6), así no se pierde el
último comentario escrito. Probado con la propuesta 70 como asesor y como líder (restaurada). Pruebas: sección 56.

## 9. Correcciones al plan de trabajo (notas del 3-dic-2026)

Pedido del usuario, sobre lo hecho en R6:

| # | Nota | Qué se hace |
|---|------|-------------|
| 1 | El plan se ve muy comprimido. | Tabla con letra de 14 px, filas más altas, la descripción más ancha y separación entre objetivos. |
| 2 | Los objetivos específicos en otro color. | Fila del objetivo específico en azul (fondo, borde izquierdo e identificador en etiqueta azul); el objetivo general en gris oscuro. |
| 3 | Si el asesor observa un objetivo específico, el egresado debe poder editarlo. | Con el plan observado, el líder puede editar el título y la descripción del objetivo (general o específico) que el asesor comentó. El cambio se guarda también en los objetivos de la propuesta, que son los mismos (P1), y queda en la bitácora. Los objetivos sin comentario siguen fijos. |
| 4 | Pedir correcciones seleccionando el identificador. | El asesor hace clic en el ID (1.2, 1.2.1…) de la fila: queda marcada y debajo se abre «Corrección solicitada» para escribir la observación. Una barra fija cuenta lo seleccionado y lleva a la decisión, que lista cada elemento con su observación. Al quitar la selección se borra su observación. El egresado ve las filas marcadas «Requiere ajustes» con la observación debajo, y arriba la lista de elementos a ajustar con enlace a cada fila (y a los capítulos del protocolo). |
| 5 | El aviso «Plan de trabajo: Pendiente · te toca» no llama la atención. | En el panel del asesor, el requisito del plan enviado se resalta (fondo rojo, borde, punto que late), dice si es un reenvío con ajustes y trae el botón «Revisar plan». |

**Hecho (3-dic-2026, sin commit):** puntos 1 a 5 en `components/proyecto/PlanTrabajoEquipo.tsx` (tabla de 14 px con
filas más altas; la columna de agregar y quitar solo para quien edita, así cabe a 1024 px; objetivo general en gris,
específicos en azul; selección por ID, fila «Corrección solicitada», barra fija y lista en la decisión; panel «N elementos
requieren ajustes» con enlace a cada fila; «Editar objetivo»), `ajustarObjetivoPlan` en `actions/planTrabajo.ts` (evento
`objetivo_ajustado`), `requisitosProceso(..., { propuestaId, reenviado })` y la fila destacada en `asesor/ProcesosAsesor.tsx`.
Probado con la propuesta 71 como asesor y como líder (restaurada). Pruebas: sección 57.

## 10. Cronograma de pasantía por actividad (4-dic-2026)

Las mejoras del §9 llevadas al cronograma de la propuesta de pasantía (antes el asesor solo escribía un texto general):

- **Asesor** (`components/revision/RevisionCronogramaPasantia.tsx`, pestaña del plan en `asesor/propuestas/[id]`): un
  bloque por mes con su tabla (código, semana, actividad) en letra de 14 px. Clic en el código (1.2.2) marca la fila y
  abre «Corrección solicitada» con guardado automático (borrador de ámbito `cronograma`). Barra fija con el conteo y la
  decisión al final con la lista, el comentario general y «Solicitar ajustes». En una segunda revisión, las actividades
  editadas llevan «Cambió desde tu revisión» y debajo «Tu corrección anterior».
- **Egresado** (`components/ActividadesForm.tsx`): arriba «N actividad(es) requieren ajustes» con un botón por código
  que abre el período y lleva a la fila; la fila va en ámbar con la corrección debajo y cada período dice «N por
  ajustar».
- **Datos:** `propuestas.comentarios_revision` con las correcciones por código (`act:P.S.N`) y la huella de cada
  actividad (`lib/revision/revisionCronograma.ts`, acciones en `actions/revisionCronograma.ts`). La solicitud usa la de
  siempre (`solicitarAjustesPropuestaAsesor`: estado, historial y aviso) con el resumen en `observaciones`. Al aprobar se
  borran los borradores de `propuesta` y `cronograma`.
- **Panel del asesor:** la propuesta en revisión se resalta como el plan del §9 (punto que late, «Lista para revisar» o
  «Ajustes recibidos» y el botón «Revisar propuesta»), en todas las modalidades.
- El punto 3 del §9 (editar el objetivo observado) no aplica: en pasantía el egresado ya edita sus actividades.

**Hecho (4-dic-2026, sin commit).** Probado con la propuesta 85 (prueba.empresa@uni.test, Marco Solis): solicitud con
2 correcciones, vista del egresado, reenvío con la 2.2.2 editada y segunda revisión. Pruebas: sección 59.
