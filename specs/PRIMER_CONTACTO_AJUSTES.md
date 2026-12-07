# Ajustes al informe de primer contacto (notas del 7-dic-2026)

El informe de primer contacto se llena en «Ver progreso» del asesor, pestaña «Informe de primer contacto» (VP4,
`specs/VER_PROGRESO_ASESOR.md`). El formulario está en
`src/app/asesor/informes/primer-contacto/[id]/InformePrimerContactoClient.tsx` y lo guardan `guardarBorradorInforme` y
`enviarInformePrimerContacto` (`src/app/actions/informes.ts`), en la tabla `informes_primer_contacto`.

## 1. Lo que pidió el usuario

**Paso 1.** En «¿Ya tenías comunicación con el supervisor?» → «Sí, ya había contacto», el medio del contacto previo
admite solo cuatro opciones: **Llamada, Videollamada, Visita presencial y Otro (especificar)**. La rama «No, es el primer
contacto» queda como está.

**Paso 2.** El guion que se sigue en la reunión, con **siete temas obligatorios**. De cada uno debe quedar constancia de
la decisión que se tomó:

1. **Medios de comunicación acordados**: lo primero que se acuerda. Mantener las tres opciones de hoy.
2. **Consenso del plan de trabajo**: si hay consenso o no. Mostrar mejor las actividades del plan, con la opción de
   marcar las que el supervisor no acepta. Preguntar si el plan cuenta con el **aval del supervisor** (si el plan ya está
   hecho, lo lógico es que lo esté).
3. **Consultas y notificaciones de la empresa**: cómo se atenderán las consultas o avisos de la empresa al asesor.
4. **Certificación o modificaciones al plan de trabajo**: cómo se tratarán los cambios al plan y cómo se aprueban (por
   ejemplo, en pasantía, la nota de autorización del cambio).
5. **Expectativas para los informes mensuales**: el supervisor recibe una copia de cada informe.
6. **Visita del asesor**: cómo y cuándo será la visita del tercer período. Puede quedar una fecha aproximada o un acuerdo
   como «comunicarse un mes antes de los 90 días».
7. **Carta de finalización satisfactoria**: cuándo debe empezar la empresa a preparar la carta. Lo ideal es durante el
   quinto período, para tenerla lista al terminar y evitar atrasos.

**Guion de presentación.** El asesor se presenta como **representante de la Universidad**, no como asesor.

**Extra.** Si en la reunión se define una fecha (por ejemplo, la de pedir la carta de finalización), que quede como
pendiente del asesor para que no se le olvide.

## 2. Cómo funciona hoy

**Paso 1**

- `MEDIOS`: llamada, correo, videollamada, WhatsApp y visita presencial (columna `medio_contacto`).
- La rama «No» pide fecha de la cita, modalidad y evidencia (foto o PDF). No cambia.

**Paso 2**

| Bloque de hoy | Guarda en | Problema |
|---|---|---|
| Guion: «Soy el docente asesor asignado por la Universidad…» | — | No dice «representante de la Universidad». |
| «Objetivos de la entrevista»: 6 casillas, «marca al menos uno» | `objetivos_entrevista` (lista) | Son los temas del guion, pero solo se marcan; no queda qué se decidió. |
| «Medios de comunicación acordados»: WhatsApp, correo y llamadas | `mecanismos_comunicacion` (lista) | Bien; es el tema 1. |
| «¿El supervisor está de acuerdo con los informes…?» Sí / No | `acepta_informes_mensuales` | Es parte del tema 5, sin la expectativa. |
| «Validación del plan de trabajo»: lista de actividades (pasantía) o enlace al plan (fichas), y Aprobado / Con modificaciones / Rechazado | `resultado_validacion`, `justificacion_resultado` | No se pueden marcar actividades; no se pregunta por el aval. |

**Qué hace el resultado al enviar** (`enviarInformePrimerContacto`):

- Aprobado: la propuesta pasa a `primer_contacto_completado`.
- Con modificaciones: se abren correcciones para el egresado.
- Rechazado: la propuesta pasa a `rechazada`.

**Quién más lee el informe:** el expediente del auditor (`src/lib/expedienteWord.ts`, AU4 en `specs/ROL_AUDITOR.md`) lo
exporta a Word, y la pestaña «Documentos» del coordinador lo lista. Si cambian los campos, el Word del expediente se
tiene que ajustar.

**Pendientes del asesor:** hoy no hay una agenda de fechas del asesor. Su panel muestra los requisitos de los 21 días y
lo que espera revisión; el coordinador puede mandarle recordatorios (`recordatorios_seguimiento`), pero no tienen fecha.

## 3. Propuesta

### 3.1 Paso 1

Cuatro opciones: Llamada, Videollamada, Visita presencial y Otro. Con «Otro», un campo obligatorio «¿Cuál?».

Los informes viejos con «correo» o «WhatsApp» se muestran como «Otro: Correo» u «Otro: WhatsApp», sin cambiar la base.

### 3.2 Paso 2: el guion por temas

**Presentación** (texto fijo, no se llena):

> «Buenas tardes. Soy {asesor}, representante de la Universidad Católica de El Salvador para el trabajo de graduación de
> {egresado o equipo}, de la carrera de {carrera}. Me pongo a su disposición para coordinar el plan de trabajo y
> acompañar el trabajo hasta su finalización.»

**Siete temas**, en el orden de las notas, cada uno en su tarjeta numerada («Tema 3 de 7»). Cada tarjeta tiene:

- una línea de qué se habla;
- las opciones de decisión que correspondan;
- **«Decisión tomada»**: texto obligatorio. Puede venir prellenado con una frase sugerida que el asesor edita.

Una barra arriba dice cuántos temas faltan («5 de 7 temas con decisión»). No se puede enviar hasta que estén los siete.

| Tema | Opciones | Decisión tomada |
|---|---|---|
| 1. Medios de comunicación | WhatsApp, correo electrónico, llamadas (al menos uno) | Opcional: horarios o con quién. |
| 2. Consenso del plan | Ver 3.3 | Obligatoria si hay actividades no aceptadas. |
| 3. Consultas y notificaciones de la empresa | Por qué medio y a quién (asesor o asesor con copia a la coordinación) | Obligatoria. |
| 4. Modificaciones al plan | Cómo se piden (nota de autorización firmada, correo del supervisor, otro) y quién las aprueba | Obligatoria. |
| 5. Informes mensuales (de período en fichas) | ¿Recibe copia? Sí / No; cómo se le envía | Obligatoria: qué espera el supervisor de los informes. |
| 6. Visita del asesor | Fecha aproximada **o** acuerdo de avisar antes (por ejemplo, un mes antes del tercer período) | Obligatoria. |
| 7. Carta de finalización | Fecha en que la empresa empieza a preparar la carta. Se sugiere el inicio del quinto período, calculado con el plan o la cohorte | Obligatoria. |

### 3.3 Tema 2: consenso del plan de trabajo

1. **¿El plan cuenta con el aval del supervisor?**
   - «Sí, lo elaboró junto con el egresado».
   - «Sí, lo revisó y lo aceptó».
   - «No lo conocía o no lo ha aceptado».
2. **Actividades del plan**, agrupadas por período o mes, como en el cronograma de VP5. Cada una se puede marcar como
   «No está de acuerdo», con un motivo obligatorio.
   - En pasantía son las actividades del cronograma.
   - En proyecto e investigación son los elementos del plan (pregunta 2).
3. **Resultado**: se calcula y el asesor lo confirma.

| Situación | Resultado sugerido |
|---|---|
| Hay aval y ninguna actividad marcada | Aprobado |
| Hay actividades marcadas | Con modificaciones (el motivo de cada una se manda al egresado) |
| No hay aval | El asesor elige entre «Con modificaciones» y «Rechazado» |

El efecto de cada resultado al enviar no cambia.

### 3.4 Fechas acordadas como pendientes del asesor (extra)

- Las fechas de los temas 6 (visita) y 7 (carta) se guardan como **fechas acordadas** del proceso.
- En el panel del asesor, el proceso muestra «Próximas fechas acordadas» con la más cercana.
- Desde 7 días antes, la fecha aparece con el tono «por vencer»; pasada, en rojo.
- Ese día le llega una notificación al asesor. Se genera al abrir el panel, como los demás avisos (pregunta 6).
- El coordinador las ve en «Ver proceso».

### 3.5 Datos

Para no llenar la tabla de columnas, se agrega **una columna `acuerdos` (JSON)** a `informes_primer_contacto`, con los
siete temas:

```ts
{ tema: "medios" | "plan" | "consultas" | "modificaciones" | "informes" | "visita" | "carta";
  opciones: string[]; decision: string; fecha?: string }
```

Más el aval y las actividades no aceptadas: `{ aval: "elaborado" | "aceptado" | "no", noAceptadas: { codigo, motivo }[] }`.

- Las columnas de hoy (`mecanismos_comunicacion`, `acepta_informes_mensuales`, `resultado_validacion`,
  `justificacion_resultado`) se siguen llenando, para no romper lo que ya las lee.
- `objetivos_entrevista` deja de usarse; los informes viejos lo conservan.
- Fechas acordadas: tabla nueva `fechas_acordadas` (propuesta, tipo `visita` | `carta`, fecha, nota, origen
  `primer_contacto`, avisada). Así el panel no tiene que leer el JSON.
- Script: `scripts/crear_acuerdos_primer_contacto.ts`, que también se corre en la base principal.

## 4. Entregas

| Entrega | Qué incluye | Archivos principales |
|---|---|---|
| **PC1. Paso 1 y presentación** | Las cuatro opciones del medio, con «Otro: ¿cuál?»; los valores viejos como «Otro: …»; la presentación como representante de la Universidad; la validación del envío. | `InformePrimerContactoClient.tsx`, `informes.ts` |
| **PC2. Guion por temas** | Columna `acuerdos` y su script. Los siete temas en tarjetas con opciones y «Decisión tomada»; la barra de avance; el envío exige los siete. Quitar «Objetivos de la entrevista». | `schema.ts`, `informes.ts`, el cliente, script nuevo |
| **PC3. Consenso del plan** | El aval; las actividades por período con «No está de acuerdo» y su motivo (pasantía y fichas); el resultado sugerido; los motivos llegan al egresado como corrección. | el cliente, `informes.ts`, `RevisionCronogramaPasantia` o el plan de la ficha |
| **PC4. Fechas acordadas** | Tabla `fechas_acordadas`; se guardan al enviar; «Próximas fechas acordadas» en el panel del asesor; el aviso del día; la vista del coordinador. | `schema.ts`, `procesosAsesor*`, panel del asesor, `procesoCoordinadorServidor.ts` |
| **PC5. Expediente y prueba integral** | El Word del informe en el expediente del auditor con los siete temas; la vista de consulta de un informe enviado; recorrido en pasantía (85 al aprobarla, o una de prueba), proyecto e investigación; `tsc`, lint y `verificar_fichas`. | `expedienteWord.ts`, el cliente |

## 5. Preguntas

**Respuestas del 7-dic-2026**

1. De acuerdo con las opciones propuestas para los temas 3 y 4.
2. En proyecto e investigación basta el **aval y un comentario general**; no se marcan elementos.
3. Marcar una actividad deja una **observación**; el asesor decide el resultado (no se abren correcciones solas).
4. Sí: se sugiere el inicio del quinto período y el asesor la puede cambiar.
5. Basta con guardar una **fecha aproximada** de la visita.
6. Basta con ponerla **en el panel** del asesor (sin notificación ni correo; el egresado no la ve).
7. De acuerdo: los informes ya enviados se quedan y se muestran con el formato viejo.

Cambios a la propuesta por estas respuestas:

- 3.3: en proyecto e investigación, el tema 2 pide el aval y un comentario general (sin lista de elementos). En pasantía,
  las actividades marcadas «No está de acuerdo» quedan como observaciones en el informe; el resultado no se sugiere solo:
  el asesor elige Aprobado, Con modificaciones o Rechazado, como hoy.
- Tema 6: solo una fecha aproximada (y la decisión tomada).
- 3.4: sin notificación del día; solo «Próximas fechas acordadas» en el panel del asesor, con los tonos, y en «Ver
  proceso» del coordinador.

Preguntas tal como se plantearon:


1. **Opciones de los temas 3 y 4.** Propongo para el tema 3: «WhatsApp», «Correo», «Llamada», más «a quién»: al asesor,
   o al asesor con copia a la coordinación. Para el tema 4: «Nota de autorización firmada por el supervisor», «Correo del
   supervisor», «Otro». ¿Son esas, o el guion que te compartieron trae otras?
2. **Actividades en proyecto e investigación.** En pasantía hay un cronograma por actividad. En proyecto e investigación
   el plan es por objetivos y elementos (1.1, 1.1.1…). ¿El supervisor marca los elementos que no acepta, o en esas
   modalidades basta el aval y un comentario general?
3. **«No está de acuerdo» en alguna actividad.** ¿Siempre se abren correcciones para el egresado («Con modificaciones»),
   o el asesor decide si es solo una observación?
4. **Fecha de la carta (tema 7).** ¿Se sugiere el inicio del quinto período (según el plan o la cohorte) y el asesor la
   puede cambiar? En pasantías más cortas, ¿el penúltimo período?
5. **Visita (tema 6).** ¿Basta guardar «fecha aproximada» o «avisar N días antes de X», o la visita debe quedar ligada a
   la de los informes (por ejemplo, a la «Visita del asesor» de pasantía)?
6. **Aviso de las fechas acordadas.** ¿Basta el panel con el tono de «por vencer» y una notificación ese día, o también
   un correo? ¿Las ve el egresado?
7. **Informes ya enviados.** Los informes enviados con el formato viejo (por ejemplo, 65 y 66) se quedan como están y se
   muestran con el formato viejo. ¿De acuerdo?

## 6. PC1 hecha (7-dic-2026)

**Qué cambió**

- **Medio del contacto previo** (paso 1, «Sí, ya había contacto»): Llamada, Videollamada, Visita presencial y Otro. Con
  «Otro» aparece «¿Cuál? (obligatorio)», de hasta 40 caracteres.
  - Ya no viene una opción elegida por omisión: antes quedaba «Llamada» aunque el asesor no la marcara.
  - Las reglas están en un módulo puro, `src/lib/medioContactoPrevio.ts`: las opciones; cómo se guarda (`llamada`,
    `videollamada`, `visita` u `otro:<cuál>`, en la misma columna `medio_contacto`); cómo se muestra; y qué error da el
    envío. Lo usan el formulario, `enviarInformePrimerContacto` y el Word del expediente del auditor
    (`expedienteWord.ts`).
  - Los valores viejos se leen como «Otro»: `correo` → «Otro: Correo», `whatsapp` → «Otro: WhatsApp». La base no se
    toca.
- **El envío** valida el medio en el formulario (vuelve al paso 1 con el aviso) y en el servidor.
- **Presentación**: «Buenas tardes. Soy {asesor}, representante de la Universidad Católica de El Salvador para el
  trabajo de graduación de {egresado o equipo}, de la carrera de {carrera}…». El nombre es el del asesor con la sesión
  abierta (`asesorNombre`, desde la página «Ver progreso»).
- `verificar_fichas`: 4 comprobaciones nuevas (62).

**Prueba** (como Marco Solis, con la 82 asignada a Marco por un momento y devuelta después a su asesor, asesorId 50)

| Caso | Resultado |
|---|---|
| «Sí, ya había contacto» | Las cuatro opciones, ninguna elegida. |
| «Otro» | Aparece «¿Cuál? (obligatorio)». |
| «Otro» sin cuál y «Enviar informe» | Vuelve al paso 1 con «Con «Otro», escribe cuál fue el medio del contacto previo». No se envió nada. |
| Paso 2 | «Soy Marco Antony Solis, representante de la Universidad Católica de El Salvador…» |

- No se guardó ni se envió el informe de la 82: sigue en borrador, sin medio ni contacto previo.
- `tsc` sin errores. Lint: los errores de `informes.ts` ya estaban (`catch` con `any` e imports sin uso).

Capturas: `specs/capturas/primer-contacto/pc1-*.jpg`.

## 7. PC2 hecha (7-dic-2026, sin commit)

- **Paso 2 como guion de siete temas**, en el orden de las notas. Cada tema va en su tarjeta («Tema n de 7»), con sus
  opciones, la decisión tomada y, arriba a la derecha, lo que le falta o «Con decisión». Arriba de las tarjetas, una
  barra con «N de 7 temas con decisión». Se quitó «Objetivos de la entrevista».
  - **Tema 1, medios:** las mismas casillas (WhatsApp, correo, llamadas), al menos una; los detalles son opcionales.
  - **Tema 2, plan:** el cronograma (pasantía) o el enlace al plan (fichas), la postura del supervisor (Aprobado, Con
    modificaciones o Rechazado, sin elegir de entrada), lo que pide o el motivo cuando no es «Aprobado», y el
    comentario general (respuesta 2).
  - **Tema 3, consultas:** por qué medio (WhatsApp, correo, llamada) y a quién (al asesor, o al asesor con copia a la
    coordinación).
  - **Tema 4, modificaciones:** nota de autorización firmada, correo del supervisor u otro (con cuál).
  - **Tema 5, informes:** si el supervisor está de acuerdo (sin respuesta de entrada) y cómo recibe su copia.
  - **Tema 6, visita:** fecha aproximada (respuesta 5), con el aviso de cuándo empieza el tercer período.
  - **Tema 7, carta:** fecha que viene puesta con el inicio del quinto período (o del penúltimo si hay menos de cinco) y
    se puede cambiar (respuesta 4); botón «Usar la sugerida» si se cambió.
- **De dónde salen las fechas sugeridas:** los períodos de la ficha (etapa de ejecución) o, en pasantía, 5 de 30 días.
  Se cuentan desde lo más pronto que puede iniciar la ejecución (el contador «Inicio de la ejecución») en proyecto e
  investigación, y desde la fecha de inicio de la carta de aceptación en pasantía. Si el inicio es el previsto, el
  texto lo dice.
- **Dónde se guarda:** columna nueva `informes_primer_contacto.acuerdos` (JSON), creada con
  `scripts/crear_acuerdos_primer_contacto.ts` (ya corrido en desarrollo; **falta en la base principal**). Los temas 1,
  2 y 5 siguen usando sus columnas (`mecanismos_comunicacion`, `resultado_validacion` y `justificacion_resultado`,
  `acepta_informes_mensuales`), porque otras pantallas las leen. Al enviar, `objetivos_entrevista` guarda los títulos de
  los siete temas.
- **Reglas en un módulo puro**, `src/lib/acuerdosPrimerContacto.ts`: temas, opciones, qué le falta a cada tema, el
  error del envío («Tema n (título): lo que falta.»), la lectura de lo guardado y las fechas por período.
- **Envío:** el formulario vuelve al paso 2 con el primer tema incompleto; `enviarInformePrimerContacto` valida lo
  mismo en el servidor (reemplaza las reglas R6 a R10). `guardarBorradorInforme` guarda los acuerdos del borrador.
- **Informes viejos (respuesta 7):** un informe enviado sin `acuerdos` se ve con el formato anterior.
- Archivos: `GuionPorTemas.tsx` (nuevo), `InformePrimerContactoClient.tsx`, `actions/informes.ts`, la página «Ver
  progreso» (`page.tsx` y `PropuestaProgresoClient.tsx`) y `schema.ts`.
- `verificar_fichas`: 7 comprobaciones nuevas (63). Todo en orden.

**Prueba** (como Marco Solis, con la 82 asignada a Marco por un momento y devuelta después a su asesor, asesorId 50)

| Caso | Resultado |
|---|---|
| Paso 2 de la 82 (proyecto, 5 períodos de 30 días) | Siete tarjetas y «0 de 7 temas con decisión». |
| Fechas sugeridas | Inicio previsto 21 feb 2027: tercer período el 22 abr 2027; carta puesta en 21 jun 2027 (período 5 de 5). |
| Tema 1 marcado y «Aprobado» en el tema 2 | «1 de 7»; el tema 1 dice «Con decisión»; el tema 2, «Falta: escribe el comentario general». |
| «Enviar informe» incompleto | «Tema 2 (Consenso del plan de trabajo): escribe el comentario general.» No se envió nada. |

- No se guardó ni se envió el informe de la 82: sigue en borrador, sin acuerdos, medio ni contacto previo.
- `tsc` y lint de los archivos tocados sin errores nuevos.

Capturas: `specs/capturas/primer-contacto/pc2-*.jpg`.

## 8. PC3 hecha (7-dic-2026, sin commit)

Con las respuestas 2 y 3: el resultado no se sugiere ni se fuerza; el asesor lo decide.

- **Aval del supervisor** (tema 2, las tres modalidades, obligatorio): «Sí, lo elaboró junto con el egresado», «Sí, lo
  revisó y lo aceptó» o «No lo conocía o no lo ha aceptado».
- **Pasantía: actividades por período.** El cronograma se muestra agrupado por período y ordenado por semana. Cada
  actividad tiene «No está de acuerdo»; al marcarla pide el motivo (obligatorio, hasta 500 caracteres). Debajo dice
  cuántas hay marcadas y que son observaciones.
  - Se guardan en `acuerdos.plan.noAceptadas` con el período, la semana y el título del momento, por si el cronograma
    cambia. Si una actividad marcada ya no está en el cronograma, se muestra aparte con «Quitar», y el envío no pasa
    hasta quitarla (el servidor comprueba que sean de esa propuesta).
- **Proyecto e investigación:** el aval y el comentario general; no se marcan elementos (el enlace a la pestaña «Plan
  de trabajo» sigue).
- **Resultado:** se llama «Resultado (lo decides tú)» y, si hay marcas, dice cuántas observaciones hay. Ayudas, sin
  bloquear:
  - Con «Con modificaciones» y actividades marcadas: botón «Agregar la actividad marcada a las modificaciones» (o «las
    N actividades»), que lleva «Período p, semana s, «título»: motivo» al texto que llega al egresado.
  - Sin aval y con «Aprobado»: «El supervisor no ha dado su aval al plan: revisa si corresponde «Aprobado».»
- El efecto de cada resultado al enviar no cambió.
- Archivos: `acuerdosPrimerContacto.ts` (aval, `noAceptadas`, `textoNoAceptadas`, lo que falta en el tema 2),
  `GuionPorTemas.tsx` (`ActividadesDelPlan`) y `actions/informes.ts` (actividades de la propuesta).
- `verificar_fichas`: 6 comprobaciones nuevas (64); la 63 se ajustó al aval. Todo en orden.

**Prueba** (como Marco Solis en la 85, pasantía suya con el informe en borrador; nada se guardó)

| Caso | Resultado |
|---|---|
| Tema 2 sin aval | «Falta: responde si el plan cuenta con el aval del supervisor». |
| «Sí, lo revisó y lo aceptó» | Pasa a «Falta: elige el resultado del plan». |
| Marcar «Análisis de requerimientos» | Aparece «Motivo (obligatorio)» y «Falta: escribe el motivo de «Análisis de requerimientos»». |
| Motivo y «Con modificaciones» | «Resultado (lo decides tú; hay 1 observación)» y el botón para agregarla. |
| Botón | El texto de modificaciones queda «Período 1, semana 2, «Análisis de requerimientos»: …». |
| «No lo conocía…» y «Aprobado» | El aviso de revisar si corresponde «Aprobado». |

- El informe de la 85 sigue en borrador, sin acuerdos ni resultado.
- En proyecto e investigación el aval sale en la misma tarjeta; no se volvió a abrir la 82 en el navegador.

Capturas: `specs/capturas/primer-contacto/pc3-*.jpg`.

## 9. PC4 hecha (7-dic-2026, sin commit)

Con la respuesta 6: sin notificación ni correo, y el egresado no las ve.

- **Sin tabla nueva** (cambio respecto de §3.5): las fechas ya están en `acuerdos` del informe enviado (temas 6 y 7), y
  se leen de ahí. Así no hace falta otro script en la base principal. Para que una fecha pasada no quede en rojo para
  siempre, el asesor la marca como hecha: se guarda `hechaEn` dentro de `acuerdos.visita` o `acuerdos.carta`.
- **Panel del asesor: «Próximas fechas acordadas»**, entre los avisos y las pestañas, solo si hay alguna. Una fila por
  fecha que no está hecha, la más cercana primero, de procesos en curso (aprobada, primer contacto completado o en
  ejecución). Cada fila tiene:
  - qué es («Visita del asesor a la empresa» o «La empresa empieza la carta de finalización»), el número, la modalidad
    y el egresado;
  - la fecha con su tono: más de 7 días, «En N días» en neutro; 7 o menos y el mismo día, «por vencer» («En 3 días»,
    «Es hoy»); pasada, «Pasó hace N días» en rojo;
  - la decisión tomada en el tema;
  - «Ver lo acordado» (abre el informe) y «Ya está hecha» (la quita de la lista).
- **«Ver proceso» del coordinador**, pestaña Documentos, bajo el informe de primer contacto: «Fecha acordada: visita del
  asesor a la empresa» y «Fecha acordada: la empresa empieza la carta de finalización», con el mismo estado, «Acordada
  para: fecha», la decisión y, si ya está, «Hecha el …» en verde.
- Archivos: `acuerdosPrimerContacto.ts` (`hechaEn`, `fechasAcordadas`, `estadoFechaAcordada`),
  `fechasAcordadasServidor.ts` (nuevo), `components/fechasAcordadas/` (nuevo: la tarjeta y el botón), la acción
  `marcarFechaAcordada` en `actions/informes.ts` (solo el asesor de la propuesta y en un informe enviado),
  `asesor/page.tsx` y `procesoCoordinadorServidor.ts`.
- `verificar_fichas`: 4 comprobaciones nuevas (65). Todo en orden.

**Prueba** (como Marco Solis y como el coordinador de prueba; los informes 19 y 20, de las pasantías 65 y 66, ya
enviados, tuvieron fechas de prueba por un momento y volvieron a `acuerdos` null)

| Caso | Resultado |
|---|---|
| Panel del asesor | Tres filas: visita de la 66 del 1-dic, «Pasó hace 6 días» en rojo; visita de la 65 del 10-dic, «En 3 días» por vencer; carta de la 65 del 15-feb-2027, «En 70 días». |
| «Ya está hecha» en la visita de la 66 | Sale de la lista. |
| «Ver proceso» de la 65 (coordinador) | Las dos fechas bajo el informe de primer contacto, con su estado y la decisión. |
| «Ver proceso» de la 66 | «Hecha el 07 dic 2026» en verde. |
| Datos restaurados | El panel ya no muestra la tarjeta. |

Capturas: `specs/capturas/primer-contacto/pc4-*`.

## 10. PC5 hecha (7-dic-2026, sin commit). Bloque completo

- **Word del expediente** (`generarPrimerContactoWord`, el que descarga el auditor): un informe con `acuerdos` sale con
  «Guion de la entrevista por temas», y cada tema lleva sus datos en tabla y la decisión tomada. El tema 2 lleva el
  aval, el resultado, lo que pide el supervisor o el motivo del rechazo, la tabla de actividades observadas (período,
  semana, actividad y motivo) y el comentario general. Los informes anteriores salen con el formato viejo (respuesta 7).
  El texto de cada tema sale de `resumenTemas` (`acuerdosPrimerContacto.ts`), que sirve también para otras vistas.
- **Vista de un informe enviado:**
  - en el tema 2 de pasantía solo se ven las actividades observadas, con su motivo, o «El supervisor no marcó
    actividades del cronograma»;
  - ya no sale «Los siete son obligatorios para enviar»;
  - el encabezado ya no dice «(-7 días de desvío)» cuando se envió antes del plazo: solo «(N días después del plazo)»
    si se envió tarde.
- **Corrección encontrada en el recorrido:** «Guardar borrador» fallaba con contacto previo, porque mandaba la fecha de
  la cita vacía (`""`) a una columna de fecha. Ya pasaba antes de estos cambios. Ahora se guarda null.
- `verificar_fichas`: 4 comprobaciones nuevas (66). Todo en orden. `tsc` sin errores; lint sin errores nuevos (quedan
  los de antes en `informes.ts` y en el dictamen).

**Recorrido integral** (como Marco Solis; se guardó una copia de la 82 y la 85 antes y se restauró después: informes en
borrador, la 82 con su asesor, sin la fila de historial ni las 2 notificaciones de prueba)

| Paso | Resultado |
|---|---|
| Pasantía 85: llamada; los siete temas; una actividad observada y «Con modificaciones» | «7 de 7»; el borrador se guarda (después de la corrección) y se conserva al recargar. |
| Enviar la 85 | «Informe de primer contacto enviado.»; la propuesta queda aprobada con las observaciones del supervisor para el egresado. |
| Consulta del informe enviado | Todo deshabilitado; en el tema 2, la actividad observada con su motivo; «Enviado el 7 dic 2026». |
| Proyecto 82: videollamada; aval «lo elaboró», «Aprobado»; visita el 12-dic | Enviado; la propuesta pasa a «primer contacto completado». |
| Panel del asesor | «Próximas fechas acordadas»: visita de la 82 «En 5 días» (por vencer), visita y carta de la 85 y carta de la 82 (21-jun-2027, sugerida). |
| Word de la 85 y de la 82 | Los siete temas; la 85 con la tabla de observaciones. El Word de la 65 (informe viejo) sale con el formato anterior. |

- Investigación no se recorrió: ningún informe de investigación está en borrador. Usa el mismo camino que proyecto
  (fichas: aval y comentario general).

Capturas: `specs/capturas/primer-contacto/pc5-*` (incluye los dos Word de prueba).

**Antes de publicar:** correr `scripts/crear_acuerdos_primer_contacto.ts` en la base principal (la columna `acuerdos`).
