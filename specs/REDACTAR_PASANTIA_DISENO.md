# Diseño de «Redacción de propuesta» en pasantía (10-dic-2026)

Pedido del usuario: revisar el diseño de la redacción de la propuesta de **pasantía** y aplicarle el sistema de diseño
(specs/SISTEMA_DISENO.md §7). Proyecto e investigación ya tienen un buen diseño. En pasantía, los elementos que comparte
con ellas ya están bien; los que son **propios de la pasantía** necesitan revisión.

Revisado con `prueba.empresa@uni.test`, que tiene una pasantía (propuesta 86, ficha PAS-ING-001-QUIM v2) y un proyecto
(propuesta 83) en redacción. Las dos están en solo lectura porque su propuesta #2 está en revisión: eso sirvió también para
ver cómo se comporta cada paso bloqueado.

## 1. Qué es compartido y qué es propio de la pasantía

| Paso de la pasantía | Componente | ¿Lo usan proyecto o investigación? |
|---|---|---|
| 1. Portada | `PortadaForm` | No: proyecto usa `ProyectoPortadaForm`, casi igual a la vista |
| 2. Datos empresariales | `DatosEmpresarialesForm` | **Sí** (proyecto, paso 3) |
| 3. Carta de aceptación | `CartaForm` | No: proyecto usa `CartaProyectoForm` |
| 4. Descripción de actividades | `ActividadesForm` | No: solo pasantía |
| 5. Justificación del proceso | `JustificacionForm` | No: proyecto usa `PartesElementoForm` (4 partes con fortaleza) |
| 6. Objetivos | `ObjetivosProyectoForm` | **Sí** |
| 7. Documentos del estudiante | `DocumentosEstudianteForm` | **Sí** |
| (Supervisor, si la ficha lo tiene) | `DatosSupervisorForm` | No; la ficha revisada no lo tiene |

Lo que se revisa: **pasos 1, 3 y 4**; los pasos 5 y 6 se quitan (§5). Los pasos 2, 6 y 7 y el marco de la página (encabezado, barra de progreso,
vista previa) quedan como están.

## 2. Lo que se encontró

**Portada (paso 1)** — `antes-1-portada.jpg` y `antes-proyecto-portada.jpg`
- A la vista es igual a la del proyecto. Pero **no respeta el bloqueo**: con la propuesta en solo lectura dice
  «Campo editable» y muestra «Datos erróneos», «Guardar borrador» y «Guardar y continuar». El proyecto, bloqueado, dice
  «Modo lectura» y no muestra botones. `PortadaForm` no recibe `isLocked`.

**Carta de aceptación (paso 3)** — `antes-3-carta.jpg` frente a `antes-proyecto-carta.jpg`
- Títulos de sección en granate con raya granate («Información vinculada», «Fechas de pasantía», «Firma de quien emite
  la carta»): el granate es solo para identidad.
- Caja grande de «Carta de aceptación subida» con ícono verde, en vez del campo de documento del proyecto.
- «Aviso importante» en ámbar con «RECHAZADA» en rojo subrayado.
- Botón «Siguiente fase» en granate claro cuando está deshabilitado («Bloqueado»); el proyecto, bloqueado, solo muestra
  «Paso anterior».
- Botones de archivo con estilos propios (`file:bg-red-50`).

**Descripción de actividades (paso 4)** — `antes-4-actividades.jpg`
- **No respeta el bloqueo**: muestra «Agregar actividad» y «Guardar cambios del plan». `ActividadesForm` no recibe
  `isLocked`.
- Las tarjetas de período: la elegida en granate sólido con borde granate; las demás con un aviso ámbar «0/4 act.».
  Con todo vacío, las seis tarjetas están en ámbar a la vez y no se distingue qué falta de qué está bien.
- Encabezado de «Fechas de ejecución» en granate con raya granate.
- Tabla de actividades con encabezado granate claro.
- Rojos y ámbar sueltos (`red-*`, `amber-*`) en errores, avisos y comentarios del asesor.

**Justificación del proceso (paso 5)** — `antes-5-justificacion.jpg` frente a `antes-proyecto-justificacion.jpg`
- Un solo cuadro de texto muy alto, sin contador de palabras ni indicación de cuánto escribir (el proyecto muestra
  palabras por parte y la fortaleza).
- Subtítulo «Justificación y objetivos» que repite el título y habla de objetivos, que tienen su propio paso (6).
- Botón «Siguiente fase» en granate claro deshabilitado y error en rojo suelto.

**En todos los pasos propios**
- Pie de navegación distinto al del proyecto («Volver al paso anterior» / «Siguiente fase» frente a «Paso anterior» /
  «Guardar y continuar»).
- La página los envuelve en una tarjeta con `p-8` y su propio título; el proyecto pinta el título dentro del formulario.
  A la vista casi no se nota, pero los márgenes difieren.

## 3. Entregas

### RP1 — Portada y pie común
- `PortadaForm` recibe `isLocked`. Bloqueada: «Modo lectura», campos sin edición y sin botones, igual que el proyecto.
- Pie común para los pasos propios: «Paso anterior» (enlace) a la izquierda y un solo botón principal a la derecha
  («Guardar y continuar»), con `Boton`/`clasesBoton`. Bloqueado: solo «Paso anterior».
- Avisos de la portada con `Aviso` y los tonos del sistema.

### RP2 — Carta de aceptación
- Secciones con título neutro (gris oscuro, sin raya granate), como en el proyecto.
- El documento de la carta como en el proyecto: nombre del archivo, «Ver documento» y «Reemplazar» (sin caja grande).
- «Aviso importante» con `Aviso` de atención: «Los datos deben ser idénticos a los de la carta; si no, la propuesta será
  rechazada», sin rojo subrayado.
- Botones de archivo con el estilo secundario; errores con `Aviso` urgente; el pie de RP1.

### RP3 — Descripción de actividades
- `ActividadesForm` recibe `isLocked`. Bloqueada: sin «Agregar actividad», sin editar ni borrar y sin «Guardar».
- Tarjetas de período con tonos:
  - la elegida, en `identidad` (borde y fondo suave, no sólido);
  - completa (tiene el mínimo de actividades), etiqueta hecho «4 de 4»;
  - incompleta, etiqueta de espera «0 de 4» mientras no se intente guardar; atención solo si se intentó guardar o si el
    asesor la comentó.
- «Fechas de ejecución» y la tabla con encabezados neutros.
- Comentarios del asesor, errores y avisos con `Aviso`. «Ver diagrama de Gantt» como botón secundario y «Guardar cambios
  del plan» como principal.

### RP4 — Quitar la justificación y los objetivos de la pasantía
Ver §5: la propuesta de pasantía que pide hoy la universidad no lleva ninguno de los dos.
- **Justificación del proceso:** sale de la ficha base de pasantía (`fichasBase.ts`), que también usan las propuestas sin
  ficha. Se quita de la base, de lo que se exige para enviar y de las vistas de impresión de la pasantía («5. Justificación
  del proyecto»). El dato guardado (`propuestas.justificacion_proceso`) no se borra.
- **Objetivos de la pasantía:** no está en el código; es un apartado propio que se agregó a la ficha PAS-ING-001-QUIM desde
  el catálogo (versiones 40, 41 y el borrador 42). Se quitan los dos apartados del borrador 42, que es el que se publicará.
- Las versiones ya habilitadas (1, 40 y 41) no se tocan, porque una versión publicada no cambia; en desarrollo solo las usan
  las propuestas de prueba 85 y 86.
- No se agrega la «Fortaleza de la propuesta» a la pasantía.

## 4. Preguntas (respondidas en §5)

1. Justificación del proceso: ¿un solo texto o en partes?
2. ¿Fortaleza de la propuesta en la pasantía?
3. ¿Empiezo por RP1 y sigo en orden?

## 5. Respuestas (10-dic-2026)

1 y 2. La propuesta de pasantía que pide hoy la universidad **no lleva justificación del proceso ni objetivos**; solo los
demás elementos. Por eso tampoco hace falta la fortaleza. RP4 pasa a ser quitar esos dos pasos.

## 6. RP1 — Hecha (10-dic-2026)

- **Pie común:** nuevo `components/redaccion/PieRedaccion.tsx`, con «Paso anterior» a la izquierda y las acciones a la
  derecha. Exporta `BOTON_PASO` (principal y secundario), del mismo tamaño que los botones del proyecto y con el granate
  de identidad. Bloqueado, solo queda «Paso anterior».
- **Portada (`PortadaForm`):**
  - recibe `isLocked`; bloqueada, el título queda en solo lectura con la etiqueta «Solo lectura» y no hay botones;
  - el título sin el recuadro ámbar: etiqueta «Se puede editar» y la ayuda en gris;
  - «¿Datos erróneos?» y «Guardar borrador» como secundarios, «Guardar y continuar» como principal;
  - los `alert()` pasaron a `Aviso` (hecho o urgente) dentro de la tarjeta;
  - diálogo «Datos erróneos»: sin el ícono ámbar, la advertencia con `Aviso` de atención, «Enviar a revisión» como
    principal y los errores dentro del diálogo;
  - el ícono del candado salió del render (arreglaba un error de lint que ya estaba).
- **Carta (`CartaForm`):** el pie común con «Guardar y continuar»; bloqueada ya no muestra «Bloqueado».
- **Actividades (`ActividadesForm`):** recibe `isLocked` y usa el pie común: «Guardar y continuar»; con observaciones,
  «Guardar cambios del plan» pasa a secundario y «Reenviar» queda como principal. Agregar, editar y borrar actividades
  con la propuesta bloqueada se resuelve en RP3.
- La justificación no se tocó porque se quita en RP4.
- **Probado con `prueba.empresa@uni.test`, propuesta 86:**
  - bloqueada (por la 85 aprobada): portada en solo lectura sin botones; en actividades solo «Paso anterior»;
  - para verla editable se cambió un momento la 85 a «redactando» y se devolvió a «aprobada»;
  - editable: «Guardar borrador» muestra «Borrador del título guardado.» (con el mismo título, sin cambiar datos);
    el diálogo «Datos erróneos» se abrió y se cerró con «Cancelar», sin enviar;
  - el pie de la carta y el de actividades con «Paso anterior» y «Guardar y continuar».
- `tsc` limpio; en los archivos tocados solo quedan errores de lint que ya estaban (`any`, efectos).
- Capturas: `rp1-portada-bloqueada.jpg`, `rp1-portada-editable.jpg`, `rp1-datos-erroneos.jpg`, `rp1-pie-carta.jpg`,
  `rp1-pie-actividades.jpg`.

## 7. RP2 — Hecha (10-dic-2026)

- **`CartaForm`, rehecho con el sistema de diseño:**
  - secciones con encabezado neutro (`Seccion`, mismo estilo que «Firmantes de la carta»): empresa, documento, fechas y
    firma de quien emite la carta; sin títulos ni rayas granate;
  - documento y firma con `CampoArchivo`: subido, etiqueta hecho («Carta subida», «Firma subida») con «Ver» y
    «Reemplazar»; sin subir, un botón secundario «Elegir documento» o «Elegir imagen»; bloqueada, solo «Ver» (o «Sin
    subir»). Ya no está la caja grande con el ícono verde;
  - como los archivos se suben al elegirlos, al continuar se revisa que estén los dos («Sube el documento de la carta de
    aceptación.»);
  - la duración calculada con los tonos hecho y urgente; las fechas con el foco en el color de identidad;
  - el aviso «Los datos deben coincidir con la carta» con `Aviso` de atención, sin el «RECHAZADA» rojo subrayado;
  - errores con `Aviso` urgente junto al pie; sin empresa elegida, un `Aviso` de atención;
  - sin `brand-red`, `red-*`, `amber-*` ni `emerald-*` en el archivo.
- `BOTON_PASO.chico` en `PieRedaccion`: secundario pequeño para acciones dentro de una sección.
- `PersonasCarta` (firmantes y supervisor) no se tocó: es compartido con proyecto e investigación.
- **Probado con `prueba.empresa@uni.test`, propuesta 86** (la 85 se cambió un momento a «redactando» y se devolvió a
  «aprobada»):
  - editable: las cinco secciones, «Carta subida» y «Firma subida» con «Ver» y «Reemplazar»;
  - «Reemplazar» en el documento muestra «Elegir documento»; «Guardar y continuar» muestra el aviso «Sube el documento
    de la carta de aceptación.» sin guardar nada;
  - bloqueada: solo «Ver» en los archivos y «Paso anterior» en el pie.
- La imagen de firma de la propuesta de prueba es blanca; ya se veía así antes.
- `tsc` limpio; en `CartaForm` solo quedan los dos `any` de las props, que ya estaban.
- Capturas: `rp2-carta-editable.jpg`, `rp2-carta-falta-documento.jpg`, `rp2-carta-bloqueada.jpg`.

## 8. RP3 — Hecha (10-dic-2026)

- **Bloqueo:** con la propuesta en solo lectura no hay «Agregar actividad», ni la columna de acciones (borrar), ni
  botón de guardar; semana, título y descripción quedan sin edición. `addRow`, `deleteRow` y el envío no hacen nada si
  está bloqueada.
- **Tarjetas de período:**
  - la elegida con borde y fondo suave de identidad (antes granate sólido y agrandada);
  - etiqueta «N de M» actividades: hecho si llega al mínimo; espera mientras no se intente guardar; atención después
    de intentar guardar con el período incompleto;
  - «N por ajustar» con etiqueta de atención cuando el asesor comentó actividades del período.
- **Secciones:** «Fechas de ejecución» con el encabezado neutro (`components/redaccion/Seccion.tsx`, que ahora comparte
  con la carta); la tabla de actividades y el diagrama de Gantt con encabezados neutros. El Gantt ya no tiene el
  degradado granate: barras en gris oscuro, igual que las barras de aspectos del asesor.
- **Avisos:** observaciones del asesor con `Aviso` de atención (los códigos llevan a cada actividad); cada fila observada
  con franja de atención y la etiqueta «Requiere ajustes»; el error de validación con `Aviso` urgente junto al pie, para
  que se vea al pulsar «Guardar y continuar».
- Código de actividad en gris (antes azul), «Ver diagrama de Gantt» y «Agregar actividad» como botones secundarios
  pequeños, sin emojis.
- **Probado con `prueba.empresa@uni.test`:**
  - propuesta 85 (aprobada, 20 actividades): solo lectura, sin agregar, borrar ni guardar; Gantt con barras grises;
  - propuesta 86 (la 85 se cambió un momento a «redactando» y se devolvió a «aprobada»): vacía, los seis períodos en
    espera «0 de 4»; con una actividad agregada en pantalla, «Guardar y continuar» marcó los períodos en atención y mostró
    «El Período 1 (Diciembre) debe contener un mínimo de 4 actividades…» sin guardar (la 86 sigue con 0 actividades
    en la base).
- `tsc` limpio; en `ActividadesForm` solo quedan los errores de lint que ya estaban (`any` y efectos).
- Capturas: `rp3-actividades-bloqueada.jpg`, `rp3-actividades-vacia.jpg`, `rp3-actividades-incompleta.jpg`.

## 9. RP4 — Hecha (10-dic-2026)

- **Ficha base de pasantía (`fichasBase.ts`):** sin «Justificación del proceso». Queda portada, datos empresariales, carta
  de aceptación, descripción de actividades y documentos del estudiante. La usan las pasantías sin ficha (fase 1).
- **Copia guardada de la ficha base (PAS-BASE, versión 1, id 1):** actualizada desde el código, como hace
  `sembrar_fichas_base --actualizar-base`, pero solo la de pasantía. Además de la justificación, la copia todavía tenía
  «Datos de supervisor», que el código ya no tenía desde E1.
- **Borrador PAS-ING-001-QUIM v3 (id 42):** sin «Justificación del proceso» ni «Objetivos de la pasantía»; quedan 6
  apartados. La definición anterior quedó en `specs/capturas/redactar-pasantia/rp4-ficha42-antes.json` por si hay que
  volver atrás. El aviso «1 problema por corregir antes de habilitar» ya estaba: es «Datos de supervisor», que ya no se usa
  y hay que quitar desde el constructor antes de habilitar.
- **Impresión (administración y egresado):** el apartado «5. Justificación del proceso» solo aparece si la propuesta tiene
  el texto (pasantías anteriores); antes salía siempre, con «Sin justificación provista» o «Pendiente».
- **Sin tocar:** las versiones habilitadas 40 y 41 (propuestas de prueba 85 y 86), que conservan los dos pasos; el paso
  `justificacion_pasantia` del asistente sigue para ellas; el dato `propuestas.justificacion_proceso` y el expediente en
  Word (que ya lo incluía solo si había texto).
- **Probado como `admin@uni.test`:**
  - «Plantillas de propuestas» → PAS-ING-001-QUIM v3 en borrador con 6 apartados; PAS-BASE con 5;
  - impresión de la 87 (sin justificación): sin el apartado; de la 85 (con texto): «5. Justificación del proceso».
- No se pudo abrir en el asistente una pasantía sin ficha: las que hay en redacción (44, 46, 79 y 117) son de cuentas sin
  contraseña documentada. El asistente arma sus pasos con la ficha base, así que ya no muestra la justificación.
- `tsc` limpio.
- **En la base principal:** correr `npx tsx --env-file=.env.local scripts/fichas/sembrar_fichas_base.ts --actualizar-base`
  (revisando antes que no se pierda nada en las fichas base de proyecto e investigación) y quitar los dos apartados de
  las fichas de pasantía en borrador desde el constructor.
- Capturas: `rp4-borrador-v3.jpg`, `rp4-ficha-base.jpg`.

- **Después (10-dic-2026), a pedido del usuario:** también se quitó «Datos de supervisor» del borrador v3. Quedan 5
  apartados, los mismos de la ficha base, y el constructor ya dice «Sin problemas: se puede habilitar». Captura:
  `rp4-borrador-v3-sin-supervisor.jpg`. El respaldo `rp4-ficha42-antes.json` es de antes de los dos cambios.

**Bloque RP1–RP4 completo.**
