# «Ver progreso» del asesor: diseño y pestañas (6-dic-2026)

Origen: notas del usuario «Ver progreso de un trabajo», del 6-dic-2026. Piden lo siguiente:

- aplicar el sistema de diseño aprobado (`specs/SISTEMA_DISENO.md` §7) y quitar los emojis;
- en proyecto e investigación, ordenar las pestañas:
  - **Datos de la propuesta**, con dos subpestañas: «Datos de la propuesta» (lo que muestra hoy) y «Revisión de la
    propuesta». La fortaleza de la propuesta va en la revisión;
  - **Plan de trabajo**, que hoy es un cuadro arriba de la página, al mismo nivel que las demás pestañas;
  - **Informe de primer contacto**, en las tres modalidades;
  - **Documentación final**, sin cambios de contenido;
- pasantía: ya está más completa, así que solo recibe el diseño.

La pantalla es `/asesor/propuestas/[id]`, a la que lleva el botón «Ver progreso» de las tarjetas del panel del asesor.

Capturas de cómo se ve hoy: `specs/capturas/ver-progreso/antes-investigacion-73.jpg` y `antes-pasantia-65.jpg`.

## 1. Cómo funciona hoy

| Parte | Hoy | Archivo |
|---|---|---|
| Arriba de todo | Tres cuadros sueltos antes del título. (1) «Plan de trabajo del equipo», con el estado del plan y los botones «Ver plan» o «Revisar plan» y «Ejecución del equipo». (2) «Cambio de asesor». (3) La constancia de trabajar sin supervisor y la fortaleza de la propuesta. | `asesor/propuestas/[id]/page.tsx` |
| Encabezado | «Progreso de Propuesta», el tipo en morado y el estado en colores propios, por ejemplo verde para «aprobada» y morado para «coordinador asignado». A la derecha, «Exportar Gantt» (solo pasantía, en índigo), «Solicitar Dar de Baja Proyecto» (rosa) y «Regresar» (negro). | `PropuestaProgresoClient.tsx` |
| Pestañas | Botones grandes. La activa se marca en rojo `brand-red`. Proyecto e investigación tienen tres: «Datos de Propuesta», «Revisión de la propuesta» y «Documentación Final». Pasantía tiene cuatro: «Datos de Propuesta», «Visualizar plan de trabajo», «Informe de primer contacto» y «Documentación Final». Las pestañas viven en el estado del componente, así que no se pueden enlazar y al recargar se vuelve a «Datos». | `PropuestaProgresoClient.tsx` |
| Datos | Datos del egresado, la hoja oficial en un visor PDF (morado) y la empresa con su supervisor. | idem |
| Revisión (proyecto e investigación) | La revisión por paso (R7). Debajo: un recuadro verde de dictámenes, un banner índigo oscuro con la «comparativa de cambios», los objetivos (con un botón «Solicitar Ajustes de Objetivos» que ya no se usa con fichas) y la barra «Aprobación de la propuesta» con «Generar Dictamen de Plan de Trabajo». | idem; `components/revision/RevisionPropuestaPasos.tsx` |
| Plan de trabajo (proyecto e investigación) | No es una pestaña. El cuadro de arriba lleva a otra página, `/asesor/plan/[id]`, con el protocolo y el plan (`ProtocoloYPlan`). | `asesor/plan/[propuestaId]/page.tsx` |
| Primer contacto | Solo en pasantía. En proyecto e investigación no hay pestaña, aunque el informe **sí es un requisito** de los 21 días: sin supervisor cuenta como «no aplica», y casi ningún proyecto o investigación tiene supervisor (1 de 22 en la base de prueba). | `PropuestaProgresoClient.tsx`, `lib/preEjecucionServidor.ts` |
| Documentación final | `DocumentosPropuestaSection` (ya con el diseño, SC7), debajo de un banner oscuro con emoji. | idem |
| Emojis y colores fuera del sistema | `PropuestaProgresoClient`: 45 emojis o flechas y 162 clases de color fuera del sistema (morado, índigo, rosa, ámbar, verde). `InformePrimerContactoClient`: 40 y 87. `RevisionCronogramaPasantia`: 1 y 34. `PedirCambioAsesor` y `ConstanciaSinSupervisor`: unas pocas. El texto que se envía al pedir ajustes lleva «📍», «➡» y «💬». | varios |

## 2. Propuesta

### 2.1 Encabezado

Una sola tarjeta, como la de «Cómo va el proceso» del coordinador:

- arriba, en gris: «N.º 73 · Investigación · Cohorte …»;
- el título del trabajo y el nombre de los egresados;
- el estado con `Etiqueta`, usando los tonos del sistema (por ejemplo, «Te toca: revisar el plan» en azul, «En
  ejecución» neutro);
- acciones a la derecha, todas secundarias, salvo una principal cuando algo espera al asesor:
  - «Ejecución del equipo», solo con el plan aprobado;
  - «Exportar Gantt», solo en pasantía;
  - «Pedir cambio de asesor», que abre lo que hoy es el cuadro «Cambio de asesor»;
  - «Solicitar baja», con texto rojo pero sin fondo, como el «Eliminar» de SC7;
- «Volver a mis procesos», como enlace.

Los tres cuadros de arriba desaparecen:

- el del plan pasa a ser una pestaña;
- el del cambio de asesor, un botón del encabezado;
- la constancia sin supervisor va a «Datos de la propuesta», junto a la empresa;
- la fortaleza va a la revisión.

### 2.2 Pestañas

Son pestañas con subrayado, como las de «Ver proceso» del coordinador (SC4): la activa va en granate de identidad, con
un contador o la etiqueta «Te toca» cuando algo espera al asesor. Se pueden enlazar con `?pestana=…&sub=…`.

**Proyecto e investigación**

| Pestaña | Subpestañas | Contenido |
|---|---|---|
| Datos de la propuesta | **Datos** · **Revisión de la propuesta** | *Datos*: lo de hoy (egresados, hoja oficial, empresa y supervisor, constancia sin supervisor). *Revisión*: la fortaleza arriba; después la revisión por paso; la comparativa de cambios si el equipo reenvió; los objetivos (sin el botón viejo de ajustes); y al final la aprobación con los dictámenes. |
| Plan de trabajo | (investigación) **Protocolo** · **Plan de trabajo (cronograma)** | Lo que hoy está en `/asesor/plan/[id]`, dentro de la pestaña. Antes de aprobar la propuesta: «El equipo elabora el plan después de que apruebes la propuesta». |
| Informe de primer contacto | — | El mismo formulario de pasantía, adaptado (ver pregunta 1). |
| Documentación final | — | Sin cambios de contenido; solo se quita el banner con emoji. |

**Pasantía**: las mismas cuatro pestañas de hoy, con estos ajustes:

- «Visualizar plan de trabajo» pasa a llamarse «Plan de trabajo», para que se llame igual en las tres modalidades;
- todo recibe el diseño: la revisión del cronograma, el Gantt, el primer contacto y la documentación final;
- dónde va la fortaleza en pasantía: pregunta 3.

**Pestaña que se abre primero**: la que espera algo del asesor. Por ejemplo, «Revisión de la propuesta» si está por
revisar, «Plan de trabajo» si el plan está enviado y «Primer contacto» si es lo que falta de los 21 días. Si nada espera
al asesor, se abre «Datos».

**La página `/asesor/plan/[id]`** redirige a `?pestana=plan`, conservando `tab` y `paso`. Así siguen funcionando los
enlaces del panel («Revisar plan →», «Listo para revisar») y de la ejecución. La página de impresión no cambia.

### 2.3 Diseño

Las reglas son las de `SISTEMA_DISENO.md` §7:

- el granate solo para la identidad, la pestaña activa y un botón principal por tarjeta;
- los estados con `Etiqueta` y `Aviso`;
- los botones con `clasesBoton`;
- sin emojis;
- las flechas «↗» de «abre en otra pestaña» se cambian por el texto «(se abre en otra pestaña)» o por un ícono SVG
  sencillo;
- los colores morado, índigo, rosa, ámbar y verde, cuando no son un estado, se cambian por neutros.

El texto que se envía al egresado al pedir ajustes (el modal de pasantía) queda sin emojis, por ejemplo «Actividades
marcadas para corrección:» y «Motivo:».

## 3. Entregas

| Entrega | Qué incluye | Archivos principales |
|---|---|---|
| **VP1. Encabezado y pestañas** | Encabezado nuevo (2.1). Pestañas enlazables con subpestañas (2.2). Quitar los tres cuadros de arriba y mover su contenido a su lugar. La pestaña que se abre primero. Por ahora la pestaña «Plan de trabajo» muestra el estado y el enlace de hoy; el contenido completo llega en VP3. | `page.tsx`, `PropuestaProgresoClient.tsx` (se divide en piezas por pestaña), `PedirCambioAsesor.tsx` |
| **VP2. Datos y Revisión con el diseño** | Subpestañas «Datos» y «Revisión de la propuesta» con el diseño. Fortaleza dentro de la revisión. Quitar el botón viejo «Solicitar Ajustes de Objetivos» en proyecto e investigación. Dictámenes y aprobación sin emojis, con un solo botón principal. | `PropuestaProgresoClient.tsx`, `RevisionPropuestaPasos.tsx`, `FortalezaResumen.tsx`, `ConstanciaSinSupervisor.tsx` |
| **VP3. Plan de trabajo como pestaña** | `ProtocoloYPlan` dentro de la pestaña. En investigación, las subpestañas «Protocolo» y «Plan de trabajo (cronograma)». Redirigir `/asesor/plan/[id]`. Revisar que aprobar u observar el plan vuelva a la pestaña. | `page.tsx`, `ProtocoloYPlan.tsx`, `asesor/plan/[propuestaId]/page.tsx` |
| **VP4. Primer contacto en las tres modalidades** | Pestaña en proyecto e investigación. Cambiar la regla del requisito según la pregunta 1. Adaptar el formulario: sin el cronograma de pasantía; con los datos del equipo y, si la hay, la institución. Aplicarle el diseño (sirve también para pasantía). Revisar que el panel del asesor, el seguimiento del coordinador y el informe de cohortes cuenten bien el requisito. | `lib/preEjecucionServidor.ts`, `app/actions/informes.ts`, `InformePrimerContactoClient.tsx` |
| **VP5. Pasantía y documentación final** | Diseño de la revisión del cronograma, del Gantt y del modal de ajustes (con el texto sin emojis). Cambiar el nombre a «Plan de trabajo». Fortaleza según la pregunta 3. Quitar el banner de la documentación final. | `RevisionCronogramaPasantia.tsx`, `PropuestaProgresoClient.tsx` |
| **VP6. Prueba integral** | Recorrer las pestañas en pasantía (65, 85), proyecto (70) e investigación (73, 72 aprobada, 51). Revisar los enlaces del panel. Contar los emojis y colores que quedan. Correr `tsc`, el lint de los archivos tocados y `verificar_fichas`. Guardar capturas de antes y después. | — |

## 4. Preguntas

**Respuestas del 6-dic-2026**

1. Es lo mismo que en pasantía, en las tres modalidades: las tres llevan datos de la empresa y de un supervisor. El
   informe se hace con el supervisor y «no aplica» solo con la constancia de trabajar sin supervisor, validada por la
   administración. VP4 aplica esa regla y el mismo formulario a proyecto e investigación.
2. Sí: la revisión se sigue viendo después de aprobada la propuesta, solo para consultar.
3. Sí: en pasantía, la fortaleza va arriba de la pestaña «Plan de trabajo».

Preguntas tal como se plantearon:

1. **Primer contacto en proyecto e investigación: ¿con quién se hace?** Hoy el informe es «del asesor con el
   supervisor», y sin supervisor «no aplica». En las fichas, el hito se llama «Primer contacto con el asesor» y dice
   «Informe del asesor al iniciar la ejecución».
   **Propuesta**:
   - en proyecto e investigación es el primer encuentro del asesor con el equipo, y con la institución si la hay;
   - siempre aplica, así que cuenta para los 21 días;
   - en pasantía sigue igual: con el supervisor, y «no aplica» solo con la constancia validada.

   Efecto: los procesos de proyecto e investigación que ya están antes de la ejecución (en la base de prueba, 51 y 72)
   pasan a tener este requisito pendiente. Los que ya están en ejecución **no** se marcan como atrasados por esto.
2. **¿La revisión de la propuesta se sigue viendo después de aprobada?** **Propuesta**: sí, de solo lectura, para
   consultar qué se pidió y qué se corrigió.
3. **Pasantía: ¿dónde va la fortaleza?** Hoy sale arriba de todo, cuando hay datos. **Propuesta**: arriba de la pestaña
   «Plan de trabajo», que en pasantía es donde se revisa la propuesta. La pasantía no recibe las subpestañas.

## 5. VP1 hecha (6-dic-2026)

**Qué cambió**

- **Reglas** en `src/lib/progresoAsesor.ts` (módulo puro):
  - pestañas por modalidad;
  - pendientes del asesor:
    - revisión: la etapa «revisión»;
    - plan: enviado, en proyecto e investigación;
    - primer contacto: pasantía antes de la ejecución, sin informe enviado;
  - la pestaña que se abre primero;
  - lectura de `?pestana=…&sub=…`;
  - el estado del encabezado en palabras del asesor.
- **Encabezado** (`EncabezadoProgreso.tsx`):
  - «Volver a mis procesos»;
  - n.º, modalidad, cohorte, título, egresados, carrera y empresa (tomados del panel del asesor);
  - el estado con `Etiqueta`.
  - Acciones:
    - «Ejecución del equipo», principal en ejecución;
    - «Exportar Gantt (PDF)», en pasantía;
    - «Pedir cambio de asesor»;
    - «Solicitar baja», con texto rojo sin fondo.
  - El modal de baja se movió aquí, con el diseño.
- **Pestañas** (`PestanasProgreso.tsx`):
  - subrayadas y enlazables, la activa en granate, con «Te toca» en azul;
  - en proyecto e investigación, las subpestañas «Datos» y «Revisión de la propuesta».
- **Lo que estaba arriba de la página:**
  - la constancia sin supervisor pasó a «Datos»;
  - la fortaleza, a «Revisión de la propuesta» (en pasantía, arriba de «Plan de trabajo»);
  - el cambio de asesor es un botón del encabezado: `PedirCambioAsesor` tiene ahora la variante `boton`. Con una
    solicitud en curso, muestra su estado. Su ventana pasó al granate de identidad y a los tonos;
  - el cuadro del plan es la pestaña «Plan de trabajo». Por ahora muestra el estado y «Revisar el plan» o «Ver el plan».
    El contenido completo llega en VP3.
- **`PropuestaProgresoClient`:**
  - recibe `vista` en lugar de guardar la pestaña en su estado;
  - se quitaron la barra de arriba, el modal de baja y los botones viejos de pestañas;
  - el aviso «Esta propuesta espera tu revisión» usa `Aviso`.

**Prueba** (servidor del puerto 3000, como Marco Solis)

| Proceso | Resultado |
|---|---|
| 73 (investigación en ejecución) | Abre en «Datos». Revisión con la fortaleza arriba. Plan con «Ver el plan». |
| 72 (investigación con el plan enviado) | Abre en «Plan de trabajo» con «Te toca». El encabezado dice «Te toca: revisar el protocolo y el plan». |
| 85 (pasantía enviada) | Abre en «Plan de trabajo» con «Te toca» y «Te toca revisar la propuesta». |
| 65 (pasantía en ejecución) | El primer contacto se ve bien. |
| 70 (proyecto) | La documentación final se ve bien. |
| 51 (investigación aprobada) | «El equipo elabora el protocolo y el plan». |

- Las ventanas de cambio de asesor y de baja abren y se cierran sin enviar nada.
- La consola no muestra errores.
- `tsc` pasa sin errores.
- Lint: los archivos nuevos no tienen errores. Los 13 errores y 8 avisos que quedan en `PropuestaProgresoClient.tsx`
  ya estaban (`any`, variables sin uso, comillas). Se van al rehacer el archivo en VP2.

Capturas: `specs/capturas/ver-progreso/vp1-*.jpg`.

**Para VP2:**

- quedan los emojis y colores dentro de las pestañas;
- el visor de la hoja oficial muestra dentro del recuadro el encabezado completo del panel del asesor, porque
  `/asesor/propuestas/[id]/imprimir` usa el layout del asesor. Ya pasaba antes de VP1.

## 6. VP2 hecha (6-dic-2026)

**Qué cambió**

- **Subpestaña «Datos»** (`PestanaDatos.tsx`), en las tres modalidades. Son tarjetas neutras:
  - «Egresado» o «Equipo»: el líder, el carnet, la carrera y los integrantes;
  - «Hoja oficial de la propuesta #N», con «Ver carta de aceptación» y «Abrir en otra pestaña» como botones secundarios;
  - «Empresa y supervisor»;
  - la constancia sin supervisor.

  El visor usa `?embebido=1`, igual que la revisión del coordinador. Ya no muestra dentro el encabezado del panel del
  asesor.
- **Subpestaña «Revisión de la propuesta»** de proyecto e investigación (`RevisionFicha.tsx`), en este orden:
  1. la fortaleza;
  2. la revisión por paso;
  3. «Objetivos», de solo lectura, con «Cambió» en azul y el texto anterior tachado en gris;
  4. «Aprobación y dictámenes».
     - Mientras espera la revisión, un `Aviso` «te toca» con el único botón principal, «Aprobar propuesta». Aprobar
       recarga los datos con `router.refresh`; antes recargaba toda la página.
     - Ya aprobada: la etiqueta «Propuesta aprobada» y los dos dictámenes como botones secundarios.
     - Antes de aprobar: «Los dictámenes se habilitan al aprobar la propuesta».

  Se quitó lo que ya no se usa con fichas:
  - el botón «Solicitar Ajustes de Objetivos»;
  - el banner índigo de la comparativa;
  - el recuadro verde de dictámenes;
  - la barra inferior con «Generar Dictamen de Plan de Trabajo».

  Después de aprobada se sigue viendo, solo para consultar (respuesta 2).
- **`RevisionPropuestaPasos`:**
  - neutros y tonos;
  - trato de tú, como el resto del panel;
  - «Pedir ajustes al equipo» como botón secundario.
- **`ComentarioPlan`:**
  - «Comentar» sin emoji, en granate como enlace;
  - el comentario del asesor y el campo de texto con los tonos.

  También lo usan el plan de trabajo y el egresado.
- **`ConstanciaSinSupervisor`:** la versión pendiente usa el tono «atención» y la validada, la marca en verde de «hecho».
- **El bloque viejo de revisión** quedó solo para pasantía (pestaña «Plan de trabajo»). Se rehace en VP5. Por eso
  `PropuestaProgresoClient` todavía tiene 35 emojis o flechas y 104 colores fuera del sistema.

**Prueba** (como Marco Solis, en el puerto 3000)

| Proceso | Resultado |
|---|---|
| 70 (proyecto, equipo de 3) | Tarjeta «Equipo» con los integrantes. La hoja oficial sale sin el encabezado del panel. |
| 73 (investigación en ejecución) | La revisión, solo para consultar. Objetivos y «Propuesta aprobada» con los dos dictámenes. |
| 51 (investigación) | Se pasó un momento a `coordinador_asignado`. Abre en «Revisión de la propuesta» con «Te toca» en la pestaña y la subpestaña. Muestra «Pedir ajustes al equipo» y el aviso «Aprobar propuesta». En «Datos», el aviso «Esta propuesta espera tu revisión» con «Ir a la revisión». No se aprobó nada. Se restauró a `aprobada` (verificado). |
| 85 (pasantía) | «Datos» con la tarjeta nueva. |

- `tsc` pasa sin errores.
- Lint: los archivos nuevos y los rediseñados no tienen errores. Siguen los 13 errores que ya estaban en
  `PropuestaProgresoClient` y 2 en `dictamen/`, que no se tocó.
- La consola solo muestra un 500 de la primera carga, mientras el servidor compilaba. Después, todas las páginas
  responden 200.

Capturas: `specs/capturas/ver-progreso/vp2-*.jpg`.

**No se cambió:** las barras de fortaleza (`BarraFortaleza`) siguen en verde, ámbar y rojo, como se aprobó en R3. Las
usan también el egresado, el coordinador y la administración.

## 7. VP3 hecha (6-dic-2026)

**Qué cambió**

- **La pestaña «Plan de trabajo»** de proyecto e investigación muestra `ProtocoloYPlan` dentro, con
  `consulta="?pestana=plan"`.
  - En investigación tiene dos subpestañas, «Protocolo de investigación» y «Plan de trabajo (cronograma)»:
    `?pestana=plan&tab=protocolo|plan&paso=n`.
  - Antes de aprobar la propuesta dice «El equipo elabora … después de que apruebes la propuesta». Con la propuesta
    aprobada y el plan sin empezar dice «El equipo todavía no ha empezado …».
- **`/asesor/plan/[id]`** redirige a la pestaña y conserva `tab` y `paso`, para los enlaces viejos y las notificaciones.
  La impresión (`/asesor/plan/[id]/imprimir`) no cambió.
- **Enlaces directos a la pestaña:**
  - «Listo para revisar» y «Ajustes recibidos» del panel (`procesosAsesor.ts`);
  - la bandeja de fichas (`bandejaFichasServidor.ts`);
  - «Plan de trabajo» en la ejecución (`EjecucionProyecto.tsx`).
- **Revalidación:** la decisión sobre el plan (`planTrabajo.ts`) y las fuentes (`fuentesTrabajo.ts`) ahora revalidan
  `/asesor/propuestas/[id]`. Los componentes ya hacían `router.refresh`, así que siguen en la misma pestaña.
- **Diseño de `PlanTrabajoEquipo`, `ProtocoloEquipo` y `ProtocoloYPlan`:**
  - el granate de identidad solo en la pestaña o el paso activo y en el botón principal («Aprobar protocolo y plan»,
    «Guardar», «Enviar»);
  - «Pedir ajustes» como botón secundario;
  - los estados del plan con los tonos: en elaboración y con observaciones en «atención», enviado en «te toca»,
    aprobado en «hecho»;
  - lo marcado para corregir, en «atención»;
  - las filas de objetivos y los rótulos de nivel, en grises (antes en celeste);
  - la barra flotante «N elementos con corrección», blanca y con «Ir a la decisión» como botón principal;
  - sin emojis: el globo de los capítulos comentados es ahora la etiqueta «Comentado», y se quitaron el lápiz de
    «Editar objetivo» y la flecha de «Ir a la decisión».

  **Estos componentes también los ve el egresado en `/egresado/plan`**: el cambio de colores le llega a él.

**Prueba** (como Marco Solis)

| Caso | Resultado |
|---|---|
| `/asesor/plan/72?tab=plan` | Redirige a `/asesor/propuestas/72?pestana=plan&tab=plan`. |
| 72, protocolo en el paso 2 | El menú de capítulos, el comentario y el capítulo se ven bien. |
| 72, cronograma | Muestra el «Dictamen del protocolo y el plan de trabajo» con «Pedir ajustes» y «Aprobar protocolo y plan». |
| 70 (proyecto) | El plan aprobado, con el cronograma por períodos y los montos. |
| 51 | «El equipo todavía no ha empezado …». |
| Panel del asesor | Los enlaces del plan apuntan a la pestaña. |

- `tsc` pasa sin errores.
- Lint: solo queda un aviso que ya estaba en `planTrabajo.ts` (`EtapaEjecucion` importado sin uso).

**No probado:**

- registrar la decisión sobre el plan, porque cambiaría los datos de la 72;
- la vista del egresado en `/egresado/plan` (solo cambiaron las clases de color).

Capturas: `specs/capturas/ver-progreso/vp3-*.jpg`.

## 8. VP4 hecha (6-dic-2026)

**Qué cambió**

- **Pestaña «Informe de primer contacto» en las tres modalidades** (`progresoAsesor.ts`), como pasó la respuesta 1.
  Se marca con «Te toca» y se abre primero cuando la propuesta está en pre-ejecución, el informe aplica y no se ha
  enviado.
- **Sin informe**, la pestaña muestra un aviso en «espera» con el motivo (por ejemplo, «La propuesta no tiene un
  supervisor empresarial asignado»).
- **Formulario rediseñado** (`InformePrimerContactoClient.tsx`), con la misma lógica de borrador, evidencias y envío:
  - secciones blancas, opciones con borde, estado con `Etiqueta` y «Vencido» en urgente cuando pasó la fecha límite;
  - «Enviar informe» como botón principal y «Guardar borrador» como secundario;
  - sin emojis;
  - en proyecto e investigación: el guion nombra a todo el equipo, dice «informes de período» en vez de «informes
    mensuales» y, en vez de la lista de actividades, enlaza a la pestaña «Plan de trabajo».
- **Redirección:** `/asesor/informes/primer-contacto/[id]` lleva a `/asesor/propuestas/[id]?pestana=primer_contacto`.
- **Requisito alineado con el informe** (`preEjecucionServidor.ts`). El informe toma el supervisor de la empresa
  cuando la propuesta no tiene uno propio, pero el requisito solo miraba `supervisorId`. Ahora el primer contacto
  aplica si la propuesta tiene supervisor, o si su empresa tiene uno y la carta no se validó «sin supervisor».
  - Impacto en los 16 procesos activos de la base de desarrollo: **solo cambia la 82**, que pasa de «no aplica» a
    pendiente (tiene un borrador con el supervisor de la empresa).
- **Documento del coordinador** (`procesoCoordinadorServidor.ts`): el informe de primer contacto se lista en las tres
  modalidades, ya no solo en pasantía. Se sigue decidiendo por `supervisorId`; no se usó la empresa porque marcaría
  como faltante el informe en pasantías validadas sin supervisor.

**Prueba** (como Marco Solis)

| Caso | Resultado |
|---|---|
| 70 (proyecto sin supervisor) | Aviso «Sin informe de primer contacto» con el motivo. |
| 65 (pasantía, enviado) | El formulario en consulta, «Enviado a tiempo», con la evidencia «IMG_1146.jpg». |
| 82 (proyecto, borrador vencido)* | Se abre en la pestaña con «Te toca»; encabezado «Te toca: informe de primer contacto»; etiqueta vencida; supervisor de la empresa; paso 2 con el guion del equipo. |

\* Para probar la 82 se le asignó Marco por un momento y después se devolvió a su asesor (asesorId 50).

- `tsc` pasa sin errores; lint sin errores en los archivos tocados.

**No probado:** guardar o enviar el informe (cambiaría los datos), y la vista del coordinador con el nuevo pendiente
de la 82.

Capturas: `specs/capturas/ver-progreso/vp4-*.jpg`.

## 9. VP5 hecha (6-dic-2026)

**Qué cambió**

- **Plan de trabajo de pasantía** en un componente propio (`PlanPasantia.tsx`), en este orden:
  - la fortaleza arriba (respuesta 3), cuando hay datos;
  - «Cronograma de actividades», con la revisión por actividad;
  - «Diagrama de Gantt», con «Exportar Gantt (PDF)» como botón secundario;
  - «Aprobación y dictámenes», la misma tarjeta de proyecto e investigación.
- **Tarjeta de aprobación compartida** (`AprobacionPropuesta.tsx`): la usan `RevisionFicha` y la pasantía. Mientras la
  propuesta espera al asesor, un aviso «te toca» con «Aprobar propuesta» como único botón principal y «Solicitar
  ajustes» como secundario; después, los dos dictámenes.
- **Se quitó del bloque viejo:**
  - el cuadro verde de dictámenes, que se repetía con la barra de abajo;
  - el banner índigo «Comparativa de cambios»: lo que cambió ya se marca en cada actividad («Corregida», «Nueva»,
    «Cambió desde tu revisión») con el texto anterior tachado;
  - la sección de objetivos, que en pasantía no se usa (ninguna pasantía de la base tiene objetivos registrados);
  - el estado y las funciones sin uso (editar actividad, datos viejos de primer contacto): eran los 13 errores de lint
    que ya tenía el archivo.
  - El archivo `PropuestaProgresoClient.tsx` pasó de unas 850 líneas a unas 160.
- **Revisión del cronograma** (`RevisionCronogramaPasantia.tsx`), con el diseño:
  - la instrucción como aviso «te toca»;
  - los meses en gris (antes celeste);
  - lo marcado para corregir, en «por vencer» (atención);
  - «Cambió desde tu revisión» como etiqueta azul; «Nueva» y «Corregida», neutras;
  - «Solicitar ajustes» como botón secundario;
  - la barra flotante blanca, con «Ir a la decisión» como botón principal y sin la flecha.
- **Ajustes sin la revisión por actividad:** cuando no está disponible (por ejemplo, si quien entra no es el asesor
  asignado), «Solicitar ajustes» abre una ventana sencilla. El texto llega al egresado tal cual, sin emojis ni los
  rótulos viejos («📍 ACTIVIDADES MARCADAS…», «💬 INDICACIONES GENERALES»).
- **Documentación final:** sin el banner oscuro; queda una línea que dice qué documentos son. El componente de
  documentos (`DocumentosPropuestaSection`) no cambió, como pedía la nota.
- **Enlaces:** en pasantía, «Datos de la propuesta» ya no lleva `&sub=revision`, y el aviso «Ir a la revisión» lleva a la
  pestaña «Plan de trabajo».
- Los archivos de «Ver progreso» y el de la revisión del cronograma ya no tienen emojis ni flechas.

**Prueba** (como Marco Solis)

| Caso | Resultado |
|---|---|
| 85 (pasantía por revisar) | Se abre en «Plan de trabajo» con «Te toca»; meses en gris, «Corregida» y «Cambió desde tu revisión» en la 2.2.2; Gantt; aprobación con «Solicitar ajustes» y «Aprobar propuesta». |
| 85, marcar la 1.2.2 | La fila en ámbar de atención, la caja de corrección y la barra flotante. Se desmarcó sin escribir nada. |
| 65 (pasantía aprobada) | «El cronograma de la propuesta, solo para consultar», sin botones de código; «Propuesta aprobada» con los dos dictámenes. |
| 65, documentación final | Sin banner; los cuatro documentos cargan. |
| 73 (investigación) | La revisión termina con la tarjeta compartida, «Propuesta aprobada» y los dictámenes. |

- `tsc` pasa sin errores. Lint sin errores en los archivos tocados; quedan dos que ya estaban en `dictamen/`.

**No probado:** aprobar la propuesta ni enviar ajustes (cambiaría la 85), ni la ventana de ajustes sin revisión por
actividad.

Capturas: `specs/capturas/ver-progreso/vp5-*.jpg`.

## 10. VP6 hecha (6-dic-2026)

**Recorrido** (como Marco Solis): las seis vistas (`datos`, `datos&sub=revision`, `plan`, `plan&tab=plan`,
`primer_contacto`, `documentos`) de 65, 85, 70, 73, 72 y 51. Las 36 responden 200 y ninguna muestra emojis. Lo único que
queda son las marcas ✓ del menú de capítulos del protocolo (73 y 72), que indican un capítulo completo; se dejaron a
propósito.

**Enlaces del panel del asesor:** «Revisar plan» y «Revisar» llevan a `?pestana=plan` (con `&tab=plan` cuando es el
cronograma); «Revisar propuesta» y «Ver progreso» abren la pestaña que espera al asesor.

**Corregido en esta entrega**

- **El informe de primer contacto se creaba al abrir la página**, aunque la propuesta estuviera en revisión, con fecha
  límite a 7 días desde esa visita (`getOrCreateInformePrimerContacto`; ya pasaba antes de este bloque, en las tres
  modalidades). Ahora, en revisión o en ajustes, la pestaña dice «El informe de primer contacto se hace después de que
  apruebes la propuesta» y no se crea nada.
  - **Quedaron dos borradores creados antes de tiempo** en la base de desarrollo: la 84 (proyecto, coordinador asignado,
    límite 30 nov) y la 85 (pasantía, enviada, límite 11 dic). Se borraron con el visto bueno del usuario (informes 23 y
    24, sin evidencias): se crearán al aprobar cada propuesta, con su plazo desde ese momento.
- **Barra de fortaleza** (`BarraFortaleza.tsx`): «Débil» usaba el granate de identidad; ahora usa los tonos (hecho,
  atención y rojo). La nota «se redactó antes del indicador» pasa a «atención». **Las ve también el egresado** al
  redactar la propuesta.
- `verificar_fichas`: la comprobación 57 esperaba el enlace viejo `/asesor/plan/70`; ahora espera la pestaña. Todo en
  orden.

**Conteo de emojis y colores fuera del sistema**

| Archivo | Antes | Ahora |
|---|---|---|
| `PropuestaProgresoClient.tsx` | 42 emojis y flechas, 301 clases de color | 0 y 0 |
| Resto de «Ver progreso» (`page`, encabezado, pestañas, datos, revisión, plan de pasantía, aprobación), revisión del cronograma, primer contacto, cambio de asesor, constancia, comentarios | — | 0 y 0 |
| `PlanTrabajoEquipo.tsx`, `ProtocoloEquipo.tsx` | — | Solo grises «slate» y las marcas ✓ y ○ de selección |
| `DocumentosPropuestaSection.tsx` | — | Grises «slate»; ya tenía el diseño de SC (un botón principal por documento) |

**Revisiones**

- `tsc` sin errores.
- Lint sin errores en los archivos tocados; quedan dos de `dictamen/` que ya estaban.
- `verificar_fichas`: todo en orden.

**No probado en todo el bloque:**
- aprobar una propuesta, pedir ajustes, decidir sobre un plan, y guardar o enviar el informe de primer contacto (todo
  cambiaría datos);
- la vista del egresado (`/egresado/plan` y el formulario de la propuesta con la barra de fortaleza);
- la vista del coordinador con el nuevo pendiente de la 82.

Capturas: `vp6-*.jpg`, y `despues-investigacion-73.jpg` y `despues-pasantia-65.jpg` para comparar con las de `antes-*`.

## 11. Plan de trabajo firmado en proyecto e investigación (6-dic-2026)

Pedido del usuario: en «Documentación final» de proyecto e investigación falta el espacio para subir el «Plan de trabajo
firmado», como en pasantía.

**Qué cambió**

- `getRequiredDocsForTipo` (`lib/proposalUtils.ts`): proyecto e investigación piden ahora los mismos cuatro documentos
  que pasantía (propuesta aceptada o modificada, plan de trabajo firmado, dictamen del plan y dictamen de la propuesta).
- «Ver proceso» del coordinador (`procesoCoordinadorServidor.ts`): el plan firmado aparece en el grupo «Plan de trabajo»
  en las tres modalidades.

**Efecto**

- Para dar inicio a la ejecución de un proyecto o una investigación, ahora también falta subir el plan firmado (el
  inicio pide todos los documentos obligatorios). Los procesos que ya están en ejecución no cambian, pero su
  documentación final muestra el espacio pendiente (por ejemplo, la 70 queda en 0/4).
- **Requisito «Plan de trabajo» de los 21 días** (respuesta del usuario: «también debe pedir el plan firmado»): en
  proyecto e investigación se cumple cuando el asesor aprobó el plan en el sistema **y** se subió el plan firmado, con la
  fecha del último de los dos (`planConFicha` en `seguimientoCohortes.ts`, usado en `preEjecucionServidor.ts`). Con el
  plan aprobado y sin el firmado, le toca al asesor: «Sube el plan de trabajo firmado.» (`requisitosProceso`). En
  pasantía sigue siendo solo el plan firmado.
  - Impacto en la base de desarrollo: de los procesos con el plan aprobado, ninguno tiene el firmado. Antes de la
    ejecución solo está la **82**, que pasa a tener el requisito pendiente. Ya en ejecución están 70, 71, 73, 74, 75 y
    76: en los informes que cuentan los requisitos, su plan aparece como no cumplido hasta que se suba el firmado.

**Prueba** (como Marco Solis): 70 (proyecto) y 73 (investigación) muestran «Plan de Trabajo Firmado» con «Seleccionar
archivo» y el contador sobre 4. `tsc` sin errores y `verificar_fichas` en orden, con 2 comprobaciones nuevas (61). No se subió ningún archivo.

Captura: `specs/capturas/ver-progreso/plan-firmado-proyecto-70.jpg`.
