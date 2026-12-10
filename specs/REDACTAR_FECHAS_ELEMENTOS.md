# Redacción de propuesta: fechas y elementos compartidos (10-dic-2026)

Pedido del usuario para cerrar la revisión de la etapa de redacción de propuesta:

1. Revisar que el cálculo de las fechas sea correcto. No solo el cálculo automático de los 150 días: también que se
   respeten las fechas de la cohorte, los 21 días y las demás fechas que deba considerar.
2. La portada de pasantía quedó con un diseño distinto a la de proyecto e investigación. «Portada» es un elemento del
   catálogo y no cambia según la modalidad, así que debería usarse el mismo. Lo mismo vale para los demás elementos que
   comparten las modalidades (documentos del estudiante, datos empresariales, carta de aceptación…): el catálogo existe
   para reutilizarlos, no para repetirlos.

Solo revisión: no se cambió código.

## 1. Fechas en la redacción

### 1.1 Dónde se piden y qué se calcula hoy

Las fechas de la propuesta salen todas de la **carta de aceptación**: emisión, inicio y fin. En pasantía, el
**cronograma** arma sus períodos a partir del inicio de la carta.

| Regla | Pasantía (`CartaForm`) | Proyecto e investigación (`CartaProyectoForm`) | Servidor (`saveCartaAceptacion`) |
|---|---|---|---|
| Emisión no futura | `max` = hoy, pero «hoy» en UTC (de 6 p. m. a medianoche ya es mañana) | No se revisa | No se revisa |
| Inicio ≥ emisión + 21 días | Sí (`min` y se llena solo) | Se llena solo, pero se puede escribir una fecha anterior | Sí |
| Fin = inicio + duración | Sí, con la duración de la ficha (fase 1: 150) | **150 fijo**, aunque la ficha diga otra cosa | Entre duración y duración + 5; en proyecto e investigación siempre 150 |
| Días de anticipación y duración del elemento «Carta» del catálogo (`diasAnticipacion`, `duracionDias`) | No se leen | No se leen | No se leen |
| Fechas de la cohorte | No se revisan | No se revisan | No se revisan |

### 1.2 Lo que está bien

- El fin se calcula solo y queda bloqueado en pasantía, con la duración de la ficha (W2).
- Los 21 días entre emisión e inicio se revisan en el cliente y en el servidor.
- La **recepción** sí respeta la cohorte: no se inicia ni se envía por primera vez una propuesta antes de la fecha 1 ni
  después de la 2, y los reenvíos tienen hasta la fecha 3 (`reglaRecepcion`, F3).
- Los períodos del cronograma se calculan con la fecha leída como local, sin el desfase de un día.

### 1.3 Lo que hay que corregir

**F-a. Dos «21 días» distintos.** Hay dos reglas con el mismo número:
- la de la **carta**: el inicio de la pasantía es al menos 21 días después de la emisión de la carta;
- la de la **pre-ejecución** (F3b): la ejecución inicia, como pronto, 21 días después de enviar la propuesta, y nunca
  antes de la fecha 4 de la cohorte.

La carta no sabe nada de la segunda. Un egresado puede poner en la carta un inicio que el sistema nunca va a respetar,
y el cronograma de la pasantía queda armado sobre ese inicio (pregunta 2).

**F-b. Fechas de la cohorte que la carta no revisa.**
- **Fecha 4** (inicio mínimo de la ejecución): la carta acepta un inicio anterior. La ejecución igual empieza en la fecha
  4, pero el egresado no se entera al redactar.
- **Fecha 5** (fin del período técnico): la carta acepta un fin posterior. El trabajo nace con retraso técnico.
- **Fecha 6** (cierre administrativo): tampoco se revisa.

**F-c. La duración y la anticipación no salen del catálogo.** El elemento «Carta de aceptación» tiene los parámetros
«Días mínimos entre la emisión y el inicio» (21) y «Duración entre el inicio y el fin» (150), pero ningún formulario los
lee. La pasantía usa la duración de su etapa de ejecución; proyecto e investigación usan 150 fijos (en el cliente y en el
servidor), aunque su ficha dure otra cosa. Los 21 días están escritos a mano en los dos formularios y en el servidor.

**F-d. Proyecto e investigación permiten fechas que luego rechaza el servidor.** El inicio se puede poner antes de los 21
días y el fin se puede editar, y el error aparece recién al guardar.

**F-e. Otro camino que cambia las fechas sin validarlas.** Al guardar el cronograma de pasantía (`saveActividades`) se
reescriben el inicio y el fin de la carta sin revisar los 21 días ni la duración.

**F-f. Guardado sin revisar de quién es la propuesta (seguridad).** `saveCartaAceptacion` y `saveActividades` solo
comprueban que la sesión sea de un egresado. No revisan que la propuesta sea suya ni que esté en redacción y sin
bloquear. Un egresado podría cambiar la carta o el cronograma de otra propuesta conociendo su número. `guardarPersonasCarta`
sí lo revisa.

**F-g. «Hoy» en UTC en la carta de pasantía.** Después de las 6 p. m. en El Salvador, la carta permite una emisión de
mañana. Hay que usar `hoyISOElSalvador()`.

## 2. Elementos del catálogo en la redacción

### 2.1 Qué formulario usa cada elemento hoy

| Elemento del catálogo | Pasantía | Proyecto e investigación | ¿Uno solo? |
|---|---|---|---|
| Portada | `PortadaForm` | `ProyectoPortadaForm` | **No** |
| Datos empresariales | `DatosEmpresarialesForm` | `DatosEmpresarialesForm` | Sí |
| Carta de aceptación | `CartaForm` | `CartaProyectoForm` | **No** |
| Cronograma de pasantía | `ActividadesForm` | (no aplica: su cronograma es el plan de trabajo) | — |
| Bloque de texto | `TextoEspacioForm` (antes `JustificacionForm`, quitada en RP4) | `TextoEspacioForm`; problema, justificación y alcance con `PartesElementoForm` | Sí |
| Actores intervinientes | — | `ActoresIntervinientesForm` | Sí |
| Objetivos | — | `ObjetivosProyectoForm` | Sí |
| Documentación de soporte | `DocumentosEstudianteForm` | `DocumentosEstudianteForm` | Sí |
| Imagen, archivo, enlace, lista, elemento propio | Los mismos formularios genéricos | Los mismos | Sí |

Además, la página envuelve los formularios de pasantía en su propia tarjeta con el título y la descripción de la ficha,
mientras que los de proyecto pintan su propia tarjeta. Por eso los márgenes y títulos tampoco coinciden.

### 2.2 Por qué la portada se ve distinta

**Son dos componentes desde la fase 1**, no un elemento nuevo. La pasantía tenía su asistente propio y proyecto otro, y
al pasar al catálogo cada modalidad siguió con su componente. Antes se veían casi iguales porque uno era copia del otro.
En RP1 apliqué el sistema de diseño solo a la de pasantía y no a la de proyecto, así que la diferencia quedó a la vista.
Lo correcto era unificarlas, y no lo hice.

**Diferencias reales entre las dos portadas:**
- la de proyecto muestra a los integrantes del equipo y distingue líder de integrante (el integrante la ve en solo
  lectura);
- la de pasantía es siempre individual.

Una sola portada sirve para las tres: con equipo, muestra a los integrantes; sin equipo, no. Es lo que dice el
catálogo: «Con equipo, incluye invitar y aceptar integrantes».

**Diferencias reales entre las dos cartas:**
- la de pasantía pide la **imagen de la firma** de quien emite la carta y sube cada archivo en cuanto se elige;
- la de proyecto solo pide el PDF y lo sube al guardar;
- las dos usan el mismo bloque de firmantes y supervisor (`PersonasCarta`) y la misma acción del servidor.

## 3. Entregas

### FE1 — Guardado seguro de la carta y el cronograma
- `saveCartaAceptacion` y `saveActividades` revisan que la propuesta sea del egresado (líder) y que se pueda editar: en
  redacción, sin bloquear y sin otra propuesta enviada.
- `saveActividades` ya no reescribe las fechas de la carta (vienen de la carta).
- El servidor revisa también que la emisión no sea futura.
- «Hoy» en hora de El Salvador en la carta.

### FE2 — Reglas de fechas de la carta en un solo lugar
- Un módulo puro (`lib/reglasCarta.ts`) con los días de anticipación y la duración de la propuesta. Salen del elemento
  «Carta» de la ficha. Si la ficha tiene etapa de ejecución, la duración es la de la ejecución (como dice la ayuda del
  catálogo). Sin ficha, 21 y 150.
- Lo usan el formulario de la carta y el servidor, en las tres modalidades. Se quitan los 21 y 150 escritos a mano.
- En proyecto e investigación el inicio tiene el mínimo y el fin se calcula solo, como en pasantía.

### FE3 — Fechas de la cohorte en la carta
- Debajo de las fechas, una línea con lo que pasará: «La ejecución iniciará el …», con la fecha más tardía entre el
  inicio de la carta, los 21 días después del envío y la fecha 4.
- Inicio antes de la fecha 4: aviso de atención.
- Fin después de la fecha 5 o de la fecha 6: según la pregunta 1.
- El cronograma de pasantía muestra el mismo aviso si su inicio no coincide con el inicio previsto.

### EL1 — Una sola portada para las tres modalidades
- Un componente `PortadaElemento` con el diseño de RP1. Recibe el equipo y el rol (líder o integrante) cuando la ficha
  admite equipo; en pasantía, sin equipo.
- Reemplaza a `PortadaForm` y `ProyectoPortadaForm`, que se borran.

### EL2 — Una sola carta de aceptación
- Un componente `CartaElemento` con el diseño de RP2: secciones, archivos con «Ver» y «Reemplazar», las reglas de FE2 y
  los avisos de FE3.
- La imagen de la firma del emisor según la pregunta 3.
- Reemplaza a `CartaForm` y `CartaProyectoForm`.

### EL3 — Mismo marco para todos los pasos
- La página deja de envolver los pasos de pasantía en su propia tarjeta. Cada elemento pinta su tarjeta con el título y la
  descripción de la ficha y usa `PieRedaccion`, en las tres modalidades.
- Se revisa `DatosEmpresarialesForm` (el mismo en las tres) con el sistema de diseño, porque hoy sigue con colores
  sueltos.
- Una tabla «elemento del catálogo → componente» en `specs/fichas/` para que al crear fichas se sepa qué formulario usa
  cada elemento.

Orden propuesto: FE1 primero (seguridad), después EL1, EL2 (que ya incluye FE2 y FE3) y EL3.

## 4. Preguntas

1. **Fin de la carta después de las fechas de la cohorte.** Si el fin cae después de la fecha 5 (fin técnico), ¿se
   bloquea o solo se avisa? ¿Y después de la fecha 6 (cierre administrativo)? Propuesta: aviso de atención con la fecha 5
   y bloqueo con la fecha 6.
2. **Inicio de la carta y los 21 días de la pre-ejecución.** Si el inicio de la carta es anterior al inicio previsto
   (21 días después del envío, o la fecha 4), ¿basta con avisar o la carta debe pedir un inicio que no sea anterior?
   Propuesta: avisar, porque la carta la emite la empresa y su fecha no se puede cambiar. El cronograma de pasantía
   también se arma desde el inicio previsto y no desde la carta.
3. **Imagen de la firma del emisor.** Hoy solo la pide la pasantía. ¿Se pide también en proyecto e investigación, o se
   vuelve un parámetro del elemento «Carta» («Pedir la imagen de la firma de quien emite la carta»)? Propuesta: el
   parámetro, activado por defecto solo en pasantía.
4. ¿Empiezo por FE1?

## 5. Respuestas (10-dic-2026)

De acuerdo con las tres propuestas:
1. Fin de la carta: aviso de atención después de la fecha 5 y bloqueo después de la fecha 6.
2. Inicio de la carta anterior al inicio previsto: solo aviso; el cronograma de pasantía se arma desde el inicio previsto.
3. Imagen de la firma del emisor: parámetro del elemento «Carta», activado por defecto solo en pasantía.
4. Empezar por FE1.

## 6. FE1 — Hecha (10-dic-2026)

- **Nuevo `lib/propuestaEditable.ts`:** `motivoNoEditable(propuestaId, egresadoId)` devuelve por qué no se puede guardar,
  o null. Son las mismas condiciones del asistente (`isFormLocked`) y del envío: la propuesta es del egresado (líder),
  está «redactando», no está bloqueada y el egresado no tiene otra propuesta enviada o aprobada.
- **`saveCartaAceptacion`:** usa `motivoNoEditable`, también en las subidas parciales del documento y de la firma. Además
  rechaza una emisión posterior a hoy (hora de El Salvador).
- **`saveActividades`:** usa `motivoNoEditable` y ya no recibe ni reescribe las fechas de la carta. Si la carta no tiene
  fechas, responde «Primero guarda la carta de aceptación con sus fechas.». Antes podía crear una carta solo con fechas.
- **«Hoy» en hora de El Salvador** (`hoyISOElSalvador`) en la carta de pasantía (antes en UTC) y en la de proyecto e
  investigación, que además tiene ahora el máximo en la emisión. El mínimo del inicio de la pasantía se calcula con
  `sumarDiasISO`, sin pasar por `Date` en UTC.
- **Probado:**
  - `motivoNoEditable` con datos reales: 86 del dueño con la 85 aprobada → «Tienes otra propuesta enviada o aprobada…»;
    86 con otro egresado → «Solo el líder…»; 85 aprobada → «…no se puede modificar en su estado actual»; propuesta
    inexistente → «Propuesta no encontrada»; 86 con la 85 en redacción → se puede (la 85 se devolvió a «aprobada»);
  - en el navegador con `prueba.empresa@uni.test`: carta de la pasantía 86 con la emisión hasta el 10-dic-2026 y el inicio
    mínimo el 14-dic-2026 (emisión 23-nov + 21); carta del proyecto 83 con la emisión hasta el 10-dic-2026; sin errores en
    la consola.
  - No se guardó ninguna carta ni ningún cronograma.
- **Fuera de FE1:** `getCartaAceptacion` y `getActividades` (lecturas) tampoco revisan de quién es la propuesta. Las usa
  la página de redacción con la propuesta ya resuelta, pero como acciones de servidor se pueden llamar con cualquier
  número. Se cerraron después a pedido del usuario (§7).
- `tsc` limpio; en los archivos tocados solo quedan errores de lint que ya estaban.

## 7. Lecturas cerradas y EL1 — Hechas (10-dic-2026)

**Lecturas de la carta y el cronograma.** `puedeLeerPropuesta(propuestaId, egresadoId)` en `lib/propuestaEditable.ts`:
la lee el líder o un integrante aceptado del equipo. `getCartaAceptacion` devuelve null y `getActividades` una lista
vacía para cualquier otro. Probado: el dueño de la 86 sí, otro egresado no, y el integrante aceptado 52 en la 51 sí.

**EL1: una sola portada.**
- Nuevo `components/redaccion/PortadaElemento.tsx`, con el diseño de RP1, para las tres modalidades:
  - pinta su propia tarjeta con el título y la descripción de la ficha (antes la página envolvía solo la de pasantía y la
    de proyecto decía «Portada de la Propuesta (Proyecto)»);
  - con equipo, la tabla «Integrantes del equipo en la portada» (encabezado neutro; «Líder» en gris, antes granate) y la
    nota de invitaciones pendientes en gris;
  - el integrante la ve en solo lectura, con la etiqueta «Integrante del equipo: la edita el líder»; puede pedir la
    corrección de sus propios datos, pero no guardar el título;
  - «Paso anterior» lleva al paso «Equipo de trabajo» en proyecto e investigación.
- `PortadaForm.tsx` y `proyecto/ProyectoPortadaForm.tsx` se borraron del directorio de trabajo (sin preparar en git).
- Diferencia con lo de antes en proyecto: con la propuesta bloqueada ya no se muestra «¿Datos erróneos?», igual que en
  pasantía desde RP1.
- `getActivePropuesta` siempre devuelve `memberInfo: null`, así que el integrante nunca recibe al líder en la tabla. Ya
  pasaba con la portada anterior; el componente acepta `lider` para cuando se llene.
- **Probado con `prueba.empresa@uni.test`:**
  - bloqueadas (por la 85 aprobada): la portada del proyecto 83 y la de la pasantía 86 se ven iguales, con «Solo lectura»
    y solo «Paso anterior» en el proyecto;
  - editables (la 85 se cambió un momento a «redactando» y se devolvió a «aprobada»): las dos con «¿Datos erróneos?»,
    «Guardar borrador» y «Guardar y continuar»;
  - sin errores en la consola.
- No se probó la tabla de integrantes en el navegador: las propuestas con equipo son de cuentas sin contraseña
  documentada.
- `tsc` limpio; `PortadaElemento` sin errores de lint.
- Capturas en `specs/capturas/redactar-fechas/`: `el1-portada-proyecto-bloqueada.jpg`,
  `el1-portada-pasantia-bloqueada.jpg`, `el1-portada-proyecto-editable.jpg`.

## 8. EL2 con FE2 y FE3 — Hechas (10-dic-2026)

**FE2: reglas de la carta en un solo lugar.**
- Nuevo `lib/reglasCarta.ts` (puro), usado por el formulario y por `saveCartaAceptacion`:
  - `reglasCartaDe(parametros, duracionEjecucion, modalidad)`: los días de anticipación salen del parámetro del elemento
    «Carta»; la duración, de la etapa de ejecución de la ficha si la tiene y, si no, del parámetro; sin parámetros, 21 y
    150;
  - `erroresFechasCarta`: emisión no futura, inicio ≥ emisión + días, fin = inicio + duración (el servidor tolera 5 días)
    y fin no posterior al cierre de la cohorte.
- Nuevo `lib/reglasCartaServidor.ts`: `reglasCartaDePropuesta` y `cohorteDeCarta`.
- Ya no quedan 21 ni 150 escritos a mano en la carta. Proyecto e investigación usan ahora la duración de su ficha
  (hoy 150 en la 83) y tienen el mínimo del inicio y el fin calculado y bloqueado, como pasantía.

**FE3: fechas de la cohorte.**
- Debajo de las fechas: «Si envías la propuesta hoy, la ejecución iniciaría el …», la fecha más tardía entre el inicio
  de la carta, los 21 días después del envío y la fecha 4.
- Inicio antes de la fecha 4 y fin después de la fecha 5: aviso de atención. Fin después de la fecha 6: no se puede
  guardar (cliente y servidor).
- El cronograma de pasantía muestra un aviso si el inicio de la carta es anterior a la fecha 4.
- **Queda pendiente de la respuesta 2** que el cronograma se arme desde el inicio previsto: durante la redacción el
  envío todavía no existe, así que el cronograma se sigue armando desde el inicio de la carta y solo avisa. Se puede
  rearmar al aprobar o al iniciar la ejecución (pregunta para el usuario).

**EL2: una sola carta.**
- Nuevo `components/redaccion/CartaElemento.tsx`, con el diseño de RP2, para las tres modalidades:
  - la tarjeta con el título y la descripción de la ficha; la empresa (en las tres; antes solo pasantía);
  - el documento y la firma se suben al elegirlos, con «Ver» y «Reemplazar». En proyecto e investigación antes se
    subía con «Guardar» y solo aceptaba PDF; ahora también acepta imagen, como pasantía;
  - la imagen de la firma solo si `pedirFirma`. Nuevo parámetro del catálogo «Pedir la imagen de la firma de quien
    emite la carta» (`pedirFirmaEmisor`); la ficha base de pasantía lo trae activado. En las versiones publicadas sin el
    parámetro, se pide solo en pasantía;
  - «Guardar borrador» y «Guardar y continuar» para el líder (pasantía antes no tenía borrador); el integrante la ve en
    solo lectura; errores y avisos con `Aviso`, sin colores sueltos.
- `CartaForm.tsx` y `proyecto/CartaProyectoForm.tsx` se borraron del directorio de trabajo (sin preparar en git).
- Se quitó el mensaje «Falta preparar la base de datos para la carta (crear_personas_carta.ts)»: sin esas tablas la
  carta se muestra sin firmantes.

**Probado:**
- Reglas con las fichas reales:
  - 83 (proyecto): 21 y 150, sin firma;
  - 85: 21 y 150, con firma;
  - 86: 21 y 180 (su ejecución), con firma.
- Casos de error (emisión futura, inicio antes de los 21 días, duración mala, fin después del cierre) y avisos (fecha 4
  y fecha 5).
- En el navegador con `prueba.empresa@uni.test`:
  - carta de la 86 bloqueada, con el aviso de la fecha 4;
  - carta del proyecto 83 editable (la 85 se cambió un momento a «redactando» y se devolvió a «aprobada»): emisión
    1-dic → inicio 22-dic y fin 21-may, aviso de la fecha 4 y «la ejecución iniciaría el 21 de febrero de 2027»;
    «Guardar borrador» sin documento ni firmantes se detiene en el formulario;
  - cronograma de la 86 con el aviso;
  - sin errores en la consola;
  - no se guardó ninguna carta (la 83 sigue sin carta y la 86 con sus fechas).
- `tsc` limpio. Capturas en `specs/capturas/redactar-fechas/`: `el2-carta-pasantia-aviso-fecha4.jpg`,
  `el2-carta-proyecto-validacion.jpg`, `el2-cronograma-aviso-fecha4.png`.

## 9. EL3 — Hecha (10-dic-2026)

- **Marco común:** nuevo `components/redaccion/TarjetaPaso.tsx`, la tarjeta con el título y la descripción de la ficha.
  - Lo usan la portada y la carta, y la página para el cronograma, la justificación de pasantía, los datos
    empresariales, el supervisor (retirado), el aviso «lo completa el líder» y «sin formulario».
  - La página ya no arma tarjetas a mano.
  - El comentario del asesor y las indicaciones de la ficha pasan a `Aviso`: atención para el comentario y espera para
    las indicaciones. Antes eran cuadros ámbar y azul.
  - La empresa nueva en revisión pasa a `Aviso` espera.
- **`DatosEmpresarialesForm`** (el mismo en las tres modalidades), con el sistema de diseño:
  - el granate queda solo para la selección en el buscador y el foco;
  - «Solicitar corrección» va en un `Aviso`, y «Registrar empresa nueva» es un botón secundario;
  - los modales usan los botones comunes, sin ámbar, morado ni azul;
  - los mensajes van en `Aviso` en lugar de `alert()`;
  - el pie es el común (`PieRedaccion`), con «Paso anterior», «Guardar borrador» y «Guardar y continuar»;
  - `InputLock` quedó fuera del render, lo que quita 4 errores de lint que ya existían.
- **Seguridad, igual que FE1:**
  - el formulario recibe `isLocked`: bloqueada, no se puede buscar ni cambiar la empresa, no se pide corrección y solo
    queda «Paso anterior»;
  - `updateEmpresa` usa `motivoNoEditable`. Antes una propuesta bloqueada podía cambiar de empresa.
- **Tabla elemento → componente** en `specs/fichas/ELEMENTOS_COMPONENTES.md`, con las modalidades, los parámetros que lee
  cada formulario y el estado del diseño.
- **Queda pendiente** pasar al pie común y al sistema de diseño a los demás formularios, que ya son uno solo por elemento
  pero conservan su pie y sus colores:
  - `PartesElementoForm`, `TextoEspacioForm`, `JustificacionForm`;
  - `ObjetivosProyectoForm`, `ActoresIntervinientesForm`;
  - `DocumentosEstudianteForm`, `RecursoEspacioForm`, `PropioEspacioForm`;
  - `EquipoTrabajoForm`, `RevisionEnvio`.
  Se propone como EL4.
- **Probado con `prueba.empresa@uni.test`:**
  - datos empresariales de la pasantía 86 bloqueada: solo «Paso anterior» y «Cambiar empresa» desactivado;
  - los del proyecto 83 editables: la 85 se cambió un momento a «redactando» y se devolvió a «aprobada». Se ven
    «Solicitar corrección de datos», «Guardar borrador» y «Guardar y continuar»;
  - sin errores en la consola. No se guardó nada.
- `tsc` limpio. Capturas: `el3-empresa-pasantia-bloqueada.jpg`, `el3-empresa-proyecto-editable.jpg`.

Bloque FE1–FE3 y EL1–EL3 completo.

## 10. EL4 — Hecha (10-dic-2026)

Los otros 10 formularios de la propuesta pasaron a `TarjetaPaso`, a `PieRedaccion` y a los tonos del sistema de diseño.
Así se ven igual que la portada, la carta y los datos empresariales.

- **Pie común:** `PieRedaccion` acepta `hrefPaso` para los formularios que también usa el protocolo
  (`TextoEspacioForm`, `RecursoEspacioForm`, `PropioEspacioForm`).
- **`PartesElementoForm`:**
  - las partes llevan `Etiqueta` hecho o espera, en lugar de fondos verdes;
  - «Completa al menos 75 %…» va en un `Aviso` de atención.
- **`TextoEspacioForm`, `JustificacionForm` y `ActoresIntervinientesForm`:**
  - errores y confirmaciones en `Aviso`;
  - el asterisco y el foco con el color de identidad;
  - «Siguiente fase» pasa a «Guardar y continuar».
- **`ObjetivosProyectoForm`:**
  - toma el título y la descripción de la ficha (antes fijos);
  - criterios SMART con los tonos hecho y atención;
  - las indicaciones del asesor en `Aviso` de atención;
  - «Reenviar propuesta ajustada» es el botón principal del pie y ya no usa `alert()`.
- **`DocumentosEstudianteForm`:**
  - **antes no tenía tarjeta**: ahora la tiene, con el título de la ficha;
  - los documentos subidos llevan `Etiqueta` «Subido», y todos los botones son los comunes;
  - el aviso ámbar «Aviso importante» pasa a `Aviso` de atención «Faltan documentos»;
  - «Mandar propuesta» deja de ser verde;
  - la confirmación del envío sigue con `confirm()` del navegador.
- **`RecursoEspacioForm` y `PropioEspacioForm`:**
  - «Quitar» en gris, «+ Agregar» como botón chico;
  - «Cada integrante responde por separado» y «Lo redacta el líder» como etiquetas;
  - lo que falta, en un `Aviso`.
- **`EquipoTrabajoForm`:**
  - la opción elegida con el color de identidad (selección);
  - estados de integrantes y firmas con `Etiqueta`, y «Líder» en gris;
  - «Ratificar versión actual» como botón secundario, para dejar un solo botón principal («Continuar a la portada»);
  - «Salir del grupo» y «Retirarse del equipo» como botones chicos neutros;
  - las confirmaciones siguen con `confirm()`.
- **`RevisionEnvio`:**
  - «Antes de enviar» como `Aviso` (hecho o atención);
  - documentos, documento completo y confirmación en `Seccion`;
  - el pie común con «Enviar propuesta».
- **`TablaDocumentosEquipo`** (la usan documentos y revisión): «Completo» y «N pendientes» con `Etiqueta`; «Falta» en tono
  espera.
- La tabla de `specs/fichas/ELEMENTOS_COMPONENTES.md` marca todos como revisados. Solo queda `DatosSupervisorForm`, que
  es de un elemento retirado.
- **Probado con `prueba.empresa@uni.test`:**
  - el proyecto 83 con la 85 cambiada un momento a «redactando» y devuelta a «aprobada»: equipo, problema, objetivos,
    documentos, actores y revisión y envío;
  - la pasantía 86 bloqueada: justificación (versión 2 de su ficha) con solo «Paso anterior»;
  - sin errores en la consola. No se guardó nada.
- `tsc` y lint limpios en los archivos tocados.
- Capturas: `el4-equipo.jpg`, `el4-problema.jpg`, `el4-objetivos.jpg`, `el4-documentos.jpg`,
  `el4-revision-envio.jpg`, `el4-justificacion-bloqueada.jpg`.
- **No probado en el navegador:**
  - recursos y elementos propios: ninguna propuesta de prueba los tiene;
  - el protocolo, que comparte `TextoEspacioForm`, `RecursoEspacioForm` y `PropioEspacioForm`. Su pie usa ahora `hrefPaso`
    y conviene revisarlo.

## 11. Revisión del protocolo después de EL4 (10-dic-2026)

El protocolo (`ProtocoloEquipo`, en `/egresado/plan?tab=protocolo` y en la vista del asesor) usa tres de los formularios
de EL4: `TextoEspacioForm`, `RecursoEspacioForm` y `PropioEspacioForm`.

**Probado** con `inv.solo@prueba.test` (propuesta 72, plan enviado al asesor) e `inv.apartados@prueba.test` (propuesta
73, en ejecución), cuentas de `specs/fichas/DEMO_AJUSTES_3DIC.md`, en solo lectura:
- texto (72, pasos 1 a 3), tabla (paso 7), lista (paso 13) y archivo (paso 15): se ven con la tarjeta y el pie nuevos;
- «Paso anterior» lleva al paso anterior del protocolo (`hrefPaso`): del 3 al 2, sin salir de la pestaña;
- sin errores en la consola. No se guardó nada.

**Encontrado:** el protocolo mezcla ahora dos diseños.
- Los pasos de texto, recursos y propios tienen el pie común.
- Los formularios propios del protocolo, `ApartadoAcademicoForm` (los apartados académicos de la 73) y
  `RecursosPresupuestoForm`, siguen con «← Volver al paso anterior» y sus colores.
- No es una regresión: esos dos no se tocaron. Pero dentro del mismo protocolo se nota.
- **Propuesta (EL5):** pasar esos dos formularios al marco, el pie y los tonos comunes.

Capturas: `el4-protocolo-texto.jpg`, `el4-protocolo-tabla.jpg`, `el4-protocolo-apartado-sin-revisar.jpg`.

## 12. EL5 — Hecha (10-dic-2026)

Los dos formularios propios del protocolo pasaron al marco, el pie y los tonos comunes. Con esto el protocolo ya no
mezcla diseños.

- **`ApartadoAcademicoForm`** (apartados académicos):
  - `TarjetaPaso` con el título de la ficha; a la derecha, el tipo de apartado y «Subapartados completos» con su barra;
  - `PieRedaccion` con `hrefPaso`: «Paso anterior», «Guardar borrador» (secundario) y «Guardar y continuar» (principal);
  - precarga, mensajes y «tipo no existe» en `Aviso`;
  - revisión automática: lo que falta en tono atención, las sugerencias en espera y lo cumplido en hecho (antes rojo,
    ámbar y verde);
  - contadores fuera de rango en tono atención; «Quitar» en gris; foco y casillas con el color de identidad.
  - El panel «Guía y revisión» queda igual, solo con los tonos nuevos.
- **`RecursosPresupuestoForm`**:
  - `TarjetaPaso` con «Recursos y presupuesto» como etiqueta;
  - «+ Agregar recurso» como botón chico, «Quitar» en gris;
  - lo que falta en un `Aviso` de atención, y el pie común.
- **Lista lateral del protocolo** (`ProtocoloEquipo`): las partes completas con el tono hecho en lugar de verde suelto.
- **Informe final:** usa `CapituloApartado` del mismo archivo. Solo le llegan los tonos nuevos; su marco no cambió.
- **Probado**, en solo lectura y sin guardar nada:
  - con `inv.apartados@prueba.test` (propuesta 73): el apartado «Generalidades del estudio» con la tarjeta, la barra y el
    pie; «Paso anterior» del 2 al 1;
  - con `inv.citas@prueba.test` (propuesta 74, de `specs/fichas/PROTOCOLO_AJUSTES.md`): «Recursos y presupuesto» con
    sus categorías, el presupuesto y solo «Paso anterior», porque está en ejecución;
  - sin errores en la consola.
- `tsc` y lint limpios.
- **No probado:** los botones de guardar de los dos formularios, porque las propuestas de prueba con protocolo editable
  no tienen estos pasos.
- Capturas: `el5-apartado-academico.jpg`, `el5-recursos-presupuesto.jpg`, `el5-presupuesto-pie.jpg`.

Bloque FE1–FE3 y EL1–EL5 completo.

## 13. Nombre de los períodos de la pasantía (10-dic-2026)

**Lo que vio el usuario:** con `ana.recinos@catolica.edu.sv` (propuesta 117, carta del 31 de diciembre al 30 de mayo),
el cronograma mostraba los períodos «Diciembre, Enero, Marzo, Marzo, Abril»: marzo repetido y sin febrero.

**Causa:**
- Los períodos son bloques de 30 días desde el inicio de la carta, no meses del calendario.
- Cada bloque se llamaba por el mes en que empieza. Como febrero tiene 28 días, el segundo bloque (30 ene – 28 feb) se
  llamaba «Enero», y el tercero (1 – 30 mar) y el cuarto (31 mar – 29 abr) se llamaban «Marzo».
- Las vistas de impresión, del asesor y del coordinador usaban otra cuenta (el mes de inicio más n meses) y daban otros
  nombres que el editor.

**Corrección (acordada con el usuario):** cada período se nombra por los meses que abarca.
- **Ejemplo de Ana:** «Diciembre – Enero», «Enero – Febrero», «Marzo», «Marzo – Abril», «Abril – Mayo».
- **Por qué no se repite:** dos bloques de 30 días no caen completos en el mismo mes, así que el nombre nunca se repite
  ni se salta un mes.
- **Inicio a mitad de mes:** los 150 días abarcan 6 meses del calendario (del 15 de enero: «Enero – Febrero» …
  «Mayo – Junio»), como en los trabajos que el usuario ha visto.
- **Cómo se calcula:**
  - `nombrePeriodo(inicio, fin, conAnio)` y `nombrePeriodoDesde(base, periodo)`, en `lib/periodosPasantia.ts`;
  - `generarPeriodosPasantia` devuelve `nombre` y `nombreConAnio`.
- **Dónde se usa el mismo nombre:**
  - el editor del cronograma (`ActividadesForm`: tarjetas y encabezados del Gantt);
  - la impresión del egresado y del administrador;
  - el plan del asesor (`PlanPasantia`);
  - la revisión del cronograma (`RevisionCronogramaPasantia`);
  - el progreso del coordinador.
- **Encabezados:** donde decía «Mes N» ahora dice «Período N», porque un período ya no es un mes.
- **Fechas:** las de cada período no cambian.

**Probado:**
- Con la cuenta de Ana, en «Descripción de actividades», salen los cinco nombres de arriba, sin guardar nada.
- `nombrePeriodoDesde` (vistas) da los mismos nombres que el editor.
- Con otras fechas de inicio (15 de enero, 1 de marzo, 1 de julio) no se repiten meses.
- `tsc` limpio; sin errores nuevos de lint (los `any` que quedan ya estaban).

**No probado en el navegador:** los encabezados del Gantt, de la impresión y de las vistas del asesor y del coordinador,
porque la propuesta 117 todavía no tiene actividades. Usan la misma función que se probó.

Captura: `periodos-meses-que-abarcan.jpg`.
