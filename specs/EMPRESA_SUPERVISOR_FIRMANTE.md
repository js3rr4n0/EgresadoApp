# Supervisor y firmantes en la carta de aceptación (1-dic-2026)

Origen: el usuario probó crear una propuesta de investigación y vio que «Datos del supervisor» aparece como un
elemento aparte del catálogo de la ficha.

**Decisión del usuario (1-dic-2026), que reemplaza la primera propuesta de juntar todo en «Datos empresariales»:**

- El supervisor y los firmantes **se quedan en la carta de aceptación**, como ya funciona en proyecto e investigación (R5).
- Se **quita «Datos del supervisor» del catálogo**.
- La carta pide esos datos en **las tres modalidades**, también en pasantía.
- **Siempre** se mantiene la opción «Sin supervisor empresarial».
- Sigue en pie lo del nombre completo en un solo cuadro.

## 1. Cómo funciona hoy

| Dónde | Qué pide | Archivo |
|---|---|---|
| «Datos empresariales» (`empresa`) | Empresa y sucursal; si no existe, solicitud de registro que incluye un supervisor (H29) con nombres y apellidos por separado | `components/DatosEmpresarialesForm.tsx` |
| «Datos del supervisor» (`supervisor`) | Supervisor de la empresa o solicitud de uno nuevo o corregido; nombres y apellidos en cuadros separados | `components/DatosSupervisorForm.tsx` |
| Carta en proyecto e investigación | PDF y fechas, y además firmantes (1 a 3), supervisor y «Sin supervisor empresarial» con motivo; nombre completo en un solo campo | `components/proyecto/CartaProyectoForm.tsx`, `PersonasCarta.tsx` |
| Carta en pasantía (con ficha y sin ficha) | PDF y fechas; muestra el supervisor elegido en el paso anterior; no pide firmantes | `components/CartaForm.tsx` |

En proyecto e investigación el supervisor se puede pedir dos veces: si la ficha tiene «Datos del supervisor», se pide
ahí y otra vez en la carta. Las dos guardan en `propuestas.supervisor_id`.

## 2. Entregas

- **E1. Quitar «Datos del supervisor» del catálogo.**
  - Sale del catálogo de elementos y del diseñador de fichas.
  - El parámetro «Un supervisor nuevo requiere revisión administrativa» pasa a la carta.
  - La ficha base de pasantía queda sin ese elemento.
  - Las fichas ya publicadas que lo tengan omiten el paso al redactar, sin publicar otra versión. Las propuestas que ya
    eligieron supervisor lo conservan, porque la carta lo trae ya marcado.
- **E2. Carta de pasantía con firmantes y supervisor.**
  - La carta de pasantía usa el mismo bloque de la de proyecto e investigación (`PersonasCarta`): firmantes, supervisor
    y «Sin supervisor empresarial».
  - Guarda igual: lo nuevo va a la administración en una sola solicitud, y con la solicitud pendiente no se puede
    enviar.
  - Se actualizan la validación del envío de pasantía, los requisitos para asignar y la verificación de firmas, que hoy
    esperan el supervisor del paso aparte.
- **E3. Nombre completo en un solo cuadro.**
  - Al mostrar un supervisor o un firmante se ve un solo dato, «Título Nombres Apellidos».
  - Al escribir uno nuevo se usa un solo campo «Nombre completo», que se divide con `dividirNombre` al aprobarse.
  - Aplica en la solicitud de empresa nueva (ver pregunta 2) y en lo que revisa la administración.
- **E4. Pruebas.**
  - Una propuesta por modalidad con:
    - empresa existente con supervisor y firmante;
    - supervisor nuevo;
    - firmante nuevo;
    - sin supervisor.
  - Una ficha publicada que todavía tenga «Datos del supervisor».
  - Que la administración apruebe una sola solicitud.
  - Restaurar los datos de prueba al terminar.

## 3. Preguntas

1. **Pasantía sin ficha** (las propuestas del flujo anterior, con pasos fijos del 1 al 7). ¿También se les quita el
   paso «Datos de supervisor» y piden firmantes en la carta?
   Recomendación: sí, para que haya una sola forma de hacerlo. A las propuestas que ya estaban enviadas no se les pide
   nada nuevo.
2. **Empresa nueva.** Hoy, al pedir el registro de una empresa se incluye su supervisor (H29), para que la
   administración apruebe una sola vez. Como la carta elige de la lista de la empresa, con la empresa todavía pendiente
   la lista está vacía.
   Recomendación: quitar el supervisor de la solicitud de empresa. Con la empresa pendiente, la carta solo deja
   agregar firmantes y supervisor nuevos (o «Sin supervisor»), y se aprueban junto con la empresa.
3. **Pasantía sin supervisor.** En pasantía el supervisor participa en la ejecución (visita, informes y evaluación).
   Si se marca «Sin supervisor empresarial», ¿quién hace esa parte?
   Recomendación: el asesor. En proyecto e investigación hoy se marca «No aplica» en lo que tocaba al supervisor (el
   primer contacto) y queda la constancia de D2. En pasantía se mostraría el aviso en la carta y en la página del
   proceso.
4. **Administración:** ¿un solo campo de nombre también en Gestión de Empresas?
   Recomendación: mostrar siempre el nombre completo. En el editor de la administración se mantienen nombres y
   apellidos por separado, porque ahí se corrige si el sistema dividió mal un nombre.

**Respuestas (1-dic-2026):** el usuario aceptó las 4 recomendaciones.

## 4. Hechas

### E1. «Datos del supervisor» fuera del catálogo. **Hecha (1-dic-2026).**
- En `lib/fichas/catalogo.ts` el elemento queda marcado como `retirado`, con un texto que dice dónde se pide ahora. No
  aparece al diseñar (`ELEMENTOS_SISTEMA`). `elementoRetirado(clave, modalidad)` decide si ya no se usa.
- `espaciosPropuesta()` omite los elementos retirados. Con eso, las versiones publicadas que lo tienen dejan de mostrar el
  paso al redactar, y tampoco cuenta para el envío, los requisitos ni la fortaleza. No hace falta publicar otra versión.
- El editor de fichas lo marca como problema: «ya no se usa… Quítalo de la ficha». Así una versión nueva no se puede
  publicar con él.
- **Excepción temporal:** en pasantía el paso sigue hasta E2, porque su carta todavía no pide supervisor ni firmantes.
- El parámetro «Un supervisor nuevo requiere revisión administrativa» no se movió a la carta: no lo aplicaba ningún
  formulario. En la carta, lo nuevo siempre va a la administración (R5).
- En dev la tienen las versiones 1 y 40–42 (pasantía, sin cambios) y la 43 (investigación INV-EMP-001-LMNI, propuesta
  96, que ahora salta el paso). Probado en el editor (ficha 18) y con `espaciosPropuesta` y `validarDefinicion` sobre
  esas versiones. No probado con la cuenta del egresado de la propuesta 96, porque no es una cuenta de prueba
  documentada.

### E2. Carta de pasantía con firmantes y supervisor. **Hecha (1-dic-2026).**
- **Toda pasantía sigue los pasos de su ficha.** Las que no tienen versión usan la ficha base, que reproduce la fase 1.
  Se quitó el asistente aparte de 7 pasos fijos de `egresado/redactar/page.tsx`, así que la pregunta 1 queda resuelta
  con un solo camino.
- **Sin «Datos de supervisor» en pasantía:**
  - la ficha base ya no lo trae;
  - `elementoRetirado` ya no tiene la excepción de pasantía;
  - las versiones publicadas con ese paso (1, 40, 41) lo omiten.
- **`CartaForm` (pasantía)** muestra la empresa y usa `PersonasCarta`: firmantes de 1 a 3 con «El firmante no está en
  la lista», supervisor de la empresa, «El supervisor no está en la lista» y «Sin supervisor empresarial». Se guarda
  con `guardarPersonasCarta`, igual que en proyecto e investigación. El supervisor que ya se había elegido en el paso
  aparte llega marcado.
- **El emisor de la carta ya no se escribe a mano:** es el primer firmante. `guardarPersonasCarta` copia su nombre
  completo y su cargo a `emisorNombre` y `emisorCargo`, que leen el documento y las vistas. Se sigue subiendo la imagen
  de su firma.
- **Pasantía sin supervisor:** aviso «el asesor asume lo que le tocaba al supervisor: la visita, los informes y la
  evaluación» (`AVISO_PASANTIA_SIN_SUPERVISOR`), en la carta y en la constancia de la página del proceso
  (`ConstanciaSinSupervisor`).
- **Envío de pasantía:** además de los documentos, exige firmantes y supervisor elegidos y validados.
- **Requisitos para asignar:** la pasantía usa el mismo estado que las demás. Las enviadas antes de este cambio, sin
  firmantes en la carta, siguen contando con el supervisor de la propuesta.
- `verificar_fichas` actualizado para la base nueva. Todo en orden.
- **Probado con `prueba.empresa@uni.test`, propuesta 85 (pasantía, versión 40):**
  - el paso del supervisor ya no aparece y los pasos siguientes quedan bloqueados hasta completar la carta;
  - sin firmante, la carta muestra «Elige al menos un firmante»;
  - «Sin supervisor» muestra el aviso;
  - con el firmante y el supervisor elegidos, la carta se guarda y avanza: `firmanteIds [5]`, emisor «Ing. Francisco
    Javier Serrano Aguilar», requisito «Firmantes y supervisor elegidos y validados»;
  - la propuesta 67 (pasantía ya enviada) sigue cumpliendo.
  - Datos de la propuesta 85 restaurados; no se crearon solicitudes ni notificaciones.
- **Falta:**
  - **Pregunta 2, empresa nueva:** la solicitud de empresa todavía incluye al supervisor (H29). La carta todavía no deja
    agregar personas mientras la empresa está pendiente: no se llega a ella hasta que la administración la aprueba.
  - **Ejecución de una pasantía sin supervisor:** los informes mensuales y el informe del supervisor todavía lo exigen,
    por ejemplo «No hay supervisor empresarial registrado» en la portada. Falta que el asesor los asuma.

### Empresa nueva con sus firmantes y supervisor (pregunta 2). **Hecha (1-dic-2026).**
- **Pedir una empresa nueva ya no bloquea la propuesta:** sigue en «redactando».
  - A la propuesta se le quitan la empresa, la sucursal y el supervisor anteriores, y a la carta los firmantes y el
    supervisor que eran de esa empresa.
  - La corrección de una empresa existente sigue bloqueando como antes.
  - El aviso del formulario lo explica, y la solicitud ya no pide supervisor (se quitó el bloque de H29).
- **En el asistente:**
  - el paso «Datos empresariales» cuenta como completo y muestra «Empresa nueva en revisión»;
  - la carta muestra la empresa «(en revisión)» y deja agregar firmantes y supervisor nuevos, o «Sin supervisor
    empresarial»;
  - `empresaNuevaPendiente()` está en `personasCartaServidor`.
- **`guardarPersonasCarta`** acepta la carta sin empresa mientras haya una empresa nueva pendiente, pero solo con
  personas nuevas. La solicitud de la carta guarda `empresaId: null` y `solicitudEmpresaId`.
- **Envío:** no se puede enviar con una solicitud de empresa (nueva o corrección) pendiente.
- **Administración:**
  - el detalle de la empresa nueva muestra «Firmantes y supervisor de la carta, que se aprueban con la empresa»;
  - en la fila de la carta se lee «Se aprueba junto con la empresa nueva», y aprobarla sola da error.
  - Al aprobar la empresa, la solicitud de la carta recibe la empresa y se aprueba en el mismo paso: las personas
    quedan registradas y elegidas en la carta.
  - Dos casos quedan pendientes, ya con la empresa, para que la administración los apruebe aparte: «Sin supervisor»,
    porque necesita su mensaje (D2), y la aprobación de la empresa hecha por un coordinador.
  - Si se rechaza la empresa, también se rechaza la solicitud de la carta.
- **Probado con `prueba.empresa@uni.test` (propuesta 85) y `admin@uni.test`:**
  - se pidió la empresa «Empresa Prueba E2 Carta» (sin bloqueo y sin campos de supervisor);
  - en la carta se agregaron un firmante y un supervisor nuevos;
  - aprobar sola la carta dio el error esperado;
  - aprobar la empresa dejó la empresa 27, el firmante 13 y el supervisor 31 elegidos en la carta, y los requisitos
    «Empresa registrada y válida» y «Carta de aceptación» quedaron cumplidos.
  - Todo restaurado: solicitudes, notificaciones, empresa, personas e historial.
- **No probado:** el rechazo de una empresa nueva, «Sin supervisor» con empresa nueva, y la aprobación hecha por un
  coordinador.

### Ejecución de una pasantía sin supervisor (pregunta 3). **Hecha (1-dic-2026).**
- **Corrección del aviso:** el aviso decía que el asesor asume «la visita, los informes y la evaluación», pero no existe
  una evaluación del egresado hecha por el supervisor. Ahora dice lo que de verdad cambia: no hay informe de primer
  contacto, los cambios al cronograma no piden la nota del supervisor y en la visita se anota quién atendió.
- **Condición:** `trabajaSinSupervisor(propuestaId)` en `constanciaSinSupervisorServidor`, que se cumple con la constancia
  «validada» por la administración (D2).
- **Primer contacto:** sin supervisor no aplica, también en pasantía (`preEjecucionServidor`). El informe ya no toma el
  primer supervisor de la empresa: con la constancia validada responde «No aplica».
- **Informe mensual:** la portada ya no lo marca como faltante. Los documentos (vista, impresión y Word) dicen «Sin
  supervisor empresarial» y quitan su línea de firma del cronograma real.
- **Cambios al cronograma:** la nota del supervisor deja de ser obligatoria. El formulario y las reglas no la piden, y
  el cambio lo sigue aprobando el asesor.
- **Valoraciones:** no se califican los aspectos del supervisor: «Acompañamiento del supervisor» (egresado a empresa) y
  «Comunicación con el supervisor» (asesor a empresa). El promedio sale de los demás aspectos, y el detalle solo muestra
  los calificados.
- **Visita:** sin cambios. El formulario ya tiene «No, otra persona me atendió en mi visita».
- **Probado por script con la propuesta 40, puesta sin supervisor validado temporalmente:**
  - `trabajaSinSupervisor` da verdadero;
  - las valoraciones aceptan los 3 aspectos sin el del supervisor (promedio 9) y, con supervisor, lo siguen exigiendo;
  - el primer contacto conserva su fecha de envío.
  - Restaurado: solicitud, validación, carta y supervisor.
- **No probado en el navegador:** el sistema no permitió entrar con la cuenta `julio.serrano`, que es la que tiene una
  pasantía en ejecución. Faltan por ver la pantalla de cambios al cronograma, la portada del informe y los documentos.

### E3. Nombre completo en un solo cuadro. **Hecha (1-dic-2026).**
- **Ya lo tenían:** los firmantes y supervisores de la carta (un solo campo «Nombre completo», dividido con
  `dividirNombre` al aprobarse). La solicitud de empresa nueva ya no pide supervisor.
- **Portada del egresado** (`PortadaForm` en pasantía y `ProyectoPortadaForm` en proyecto e investigación):
  - el nombre se mostraba en dos cuadros, «Nombres» y «Apellidos», partiendo el nombre completo por la mitad de las
    palabras; ahora es un solo cuadro, «Nombre completo».
  - La corrección «¿Datos erróneos?» pide un solo campo, con al menos dos palabras. En la base el nombre del egresado
    ya era un solo dato.
- **Detalle de solicitudes de la administración** (correcciones de supervisor y solicitudes de empresa anteriores):
  «Nombre completo» en lugar de «Nombres» y «Apellidos».
- **Sin cambio, según la respuesta 4:** el editor de Gestión de Empresas sigue con nombres y apellidos por separado,
  para corregir cómo se dividió un nombre. `DatosSupervisorForm` también los separa, pero ya no se muestra en ningún
  paso porque el elemento se retiró.
- **Probado con `prueba.empresa@uni.test`:** la portada de la pasantía 85 y la del proyecto 83 muestran «Nombre
  completo», y el formulario de corrección tiene un solo campo. Se cerró sin enviar.
- **No probado en el navegador:** el detalle de solicitudes de la administración, porque no hay solicitudes de
  supervisor pendientes en dev.

### E4. Pruebas. **Hecha (1-dic-2026).**
Además de lo probado en cada entrega (pasantía 85 con la ficha publicada v40, y empresa nueva aprobada con firmante y
supervisor):
- **Carta de proyecto (83, `prueba.empresa@uni.test`), empresa sin personas registradas:** con un firmante nuevo y
  «Sin supervisor empresarial» con su motivo, se guardó y mandó una sola solicitud a la administración. El emisor quedó
  como «Licenciada Rosa Prueba Firmante». La carta queda «completa» pero «pendiente» hasta que la administración la
  apruebe. El PDF de prueba se adjuntó desde la página porque el panel no sube archivos.
- **Rechazo de una empresa nueva (85, `admin@uni.test`):** se rechazaron la empresa y también la solicitud de su carta,
  con el motivo «Se rechazó la empresa nueva: …». La propuesta sigue en redacción y sin bloqueo.
- **Empresa nueva con «Sin supervisor» (86):** al aprobar la empresa, la carta quedó pendiente, ya con la empresa. Se
  aprobó después con el mensaje de D2: el firmante quedó registrado y elegido, la constancia quedó «validada» y
  `trabajaSinSupervisor` da verdadero.
- **Datos de prueba de E4 restaurados:** propuestas 83, 85 y 86, cartas, solicitudes, validación, notificaciones,
  empresa, firmante e historial. Los máximos coinciden con la copia previa.
- `verificar_fichas` («Todo en orden») y `tsc` sin errores. El lint de los archivos tocados solo muestra avisos que ya
  existían.
- **No probado:** las pantallas de la pasantía en ejecución sin supervisor (no se permitió usar `julio.serrano`), la
  aprobación de una empresa nueva hecha por un coordinador y la ficha de investigación 43 con la cuenta de su egresado.

**Bloque completo** (E1–E4, empresa nueva, ejecución sin supervisor). Nada tiene commit.
