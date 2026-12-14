# Plantillas de Propuestas: sistema de diseño y filtros (14-dic-2026)

## 1. Lo que pidió el usuario

> «Ok ahora hay que mejorar la pestaña de Administrador "Plantillas de propuestas" hay que aplicarle la configuración de
> diseño a todos las paginas de esa etapa y en la principal me gustaría que le agregues filtros que consideres
> necesarios.»

Es decir:
- aplicar el sistema de diseño aprobado (`specs/SISTEMA_DISENO.md` §7) a todas las pantallas de la sección;
- agregar a la lista de fichas los filtros que hagan falta.

Referencia de estilo: Gestión de Propuestas (`specs/GESTION_PROPUESTAS_ADMIN.md` §9 a §12, en especial la tabla de §11).

## 2. Qué abarca la sección

| Pantalla | Archivo | Componente |
| --- | --- | --- |
| Lista de fichas y catálogo de elementos | `src/app/admin/bloques-propuestas/page.tsx` | `PanelFichas` → `NuevaFichaModal`, `CatalogoElementos` → `EditorElementoPropio` |
| Detalle de una ficha (constructor) | `src/app/admin/bloques-propuestas/[fichaId]/page.tsx` | `EditorFicha` → `EditorPropuesta`, `EditorProtocolo`, `EditorPlan`, `EditorEjecucion` (con `LineaTiempo`, `EditorDocumentoFinal`, `EditorRevisionAsesor`), `EditorInformeFinal`, `EditorSubapartados`, `PestanasDiseno`, `VistaPrevia` y `comunes` |

Las dos páginas no tienen colores propios: todo está en los 17 componentes de `src/components/fichas/`.

**Qué se comparte con otras pantallas:**
- **Nada de `src/components/fichas/` se usa fuera de esta sección.** La redacción del egresado, el coordinador y el
  asesor no importan ninguno de estos componentes, así que los cambios no les llegan.
- La **«Vista del egresado»** (`VistaPrevia`: `PasosEgresado`, `PlanEgresado`, `CalendarioEjecucion`) imita las
  pantallas del egresado, pero es un dibujo propio: no es el mismo código.
- **Dentro de la sección** sí hay piezas compartidas, y conviene cambiarlas una sola vez:
  - `EditorPropuesta` exporta `campoCompacto`, `etiquetaCompacta`, `Interruptor`, `Tarjeta` y `EncabezadoSeccion`, que usan
    ocho editores;
  - `comunes.tsx` tiene `EstadoVersionBadge` (lista y encabezado del editor), `Proximamente` y `AvisoDiseno`.
- Los módulos de `src/lib/fichas/` (validación, catálogo, versiones) sí los usa el resto de la app, pero este bloque no
  los cambia.

## 3. Lo que encontré

### 3.1 Usos de color fuera del sistema

128 líneas con 246 clases de color (`brand-red`, `red-*`, `amber-*`, `emerald-*`, `indigo-*`, `blue-*`, `sky-*`,
`violet-*`, `purple-*`, `teal-*`, `pink-*`). Ninguna usa `Etiqueta`, y solo `EditorFicha` importa `Aviso` (para los avisos
de fechas de la cohorte, que ya cumplen).

| Componente | Líneas | brand-red | red | amber | emerald | otros |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `EditorFicha` | 21 | 11 | 14 | 8 | 6 | 4 |
| `EditorEjecucion` | 19 | 6 | 6 | 4 | 0 | 10 |
| `EditorPropuesta` | 17 | 17 | 11 | 5 | 0 | 0 |
| `EditorElementoPropio` | 10 | 2 | 9 | 5 | 10 | 2 |
| `CatalogoElementos` | 9 | 2 | 5 | 3 | 4 | 8 |
| `EditorPlan` | 7 | 4 | 6 | 1 | 0 | 2 |
| `VistaPrevia` | 7 | 4 | 1 | 1 | 1 | 2 |
| `NuevaFichaModal` | 6 | 6 | 6 | 3 | 0 | 0 |
| `LineaTiempo` | 6 | 1 | 3 | 1 | 1 | 8 |
| `EditorInformeFinal` | 5 | 1 | 5 | 1 | 1 | 0 |
| `EditorProtocolo` | 4 | 1 | 5 | 0 | 0 | 1 |
| `PestanasDiseno` | 4 | 4 | 1 | 0 | 0 | 0 |
| `comunes` | 4 | 0 | 0 | 2 | 2 | 6 |
| `PanelFichas` | 3 | 3 | 0 | 3 | 0 | 0 |
| `EditorDocumentoFinal`, `EditorRevisionAsesor`, `EditorSubapartados` | 6 | 4 | 3 | 0 | 0 | 0 |

Además, la sección usa `brand-red` (#c1121f, el rojo vivo) en lugar del granate de identidad (`identidad`, #800000).

### 3.2 Clasificación de cada uso

| Uso | Dónde | Hoy | Propuesta |
| --- | --- | --- | --- |
| Pestañas («Fichas», «Catálogo», las del constructor), elemento elegido en el catálogo, espacio elegido, paso actual, foco de los campos, interruptores, opciones elegidas | Todas | `brand-red` y `red-50` | **Identidad** (granate): navegación y selección |
| «Nueva ficha», «Habilitar…», «Habilitar versión», «Crear versión nueva», «Crear ficha a partir de esta», «Guardar cambios», «Agregar etapa», «Guardar cohortes» | Lista, editor, catálogo | Botón `brand-red` propio | **`clasesBoton("principal")`**, uno por sección; los demás, secundarios |
| «Abrir →», «Editar →», «Cambiar cohortes», «+ Opción», «+ Capítulo», «Actualizar la copia» | Lista, versiones, editores | Texto `brand-red` | **`clasesBoton("enlace")`** (granate de identidad) |
| Versión **habilitada** | Lista, encabezado, versiones | Verde `emerald` | **Hecho** (`Etiqueta`) |
| Versión en **borrador** | Lista, encabezado | Ámbar | **Te toca** (`Etiqueta` «accion»): falta terminarla y habilitarla |
| Versión **deshabilitada** | Lista, versiones | Gris | **Fuera de proceso** («cerrado») o gris neutro (pregunta 1) |
| Problemas por corregir antes de habilitar: número en cada pestaña, en cada espacio, la lista del encabezado, «No se puede habilitar todavía» | Editor | Rojo y ámbar | **Te toca** (`Aviso` o `Etiqueta` «accion»): es trabajo del administrador, no algo vencido |
| «Sin problemas: se puede habilitar», «Borrador guardado», «Versión habilitada», «Publicado» | Editor, catálogo | Verde | **Hecho** |
| Error al guardar, habilitar o eliminar | Editor, catálogo, nueva ficha | Rojo | **Vencido** (tono urgente, el único en rojo) |
| «Cambios sin guardar» | Editor, elemento propio | Ámbar o azul | **Te toca** |
| La copia del elemento propio cambió («Actualizar la copia») | Propuesta | Ámbar | **Te toca** |
| «Hoy usa v2» al elegir cohortes, «Requiere…», «Va después de…», «Primero agrega la etapa de ejecución», elemento sin formulario en una modalidad (borde punteado ámbar) | Habilitar, catálogo, editores | Ámbar | **En espera** o gris: informan, no piden acción |
| «Próximamente» y «Diseño de referencia» (pestañas de presentación y roles) | Editor | Índigo | **En espera** (le toca a una entrega futura) |
| «Qué usa cada modalidad» y «Así verá el egresado esta ficha» | Lista, vista del egresado | Banner ámbar y azul | **Sin banner**: una línea gris (y la primera está desactualizada, ver §3.3) |
| «Quitar», «Eliminar», «✕» | Editores, catálogo | Gris que pasa a rojo, o borde rojo | **Secundarios** en gris; el rojo solo en la ventana que confirma algo que no se puede deshacer |
| Títulos de sección en mayúsculas («ESTRUCTURA», «PORTADA», etapas en Roles) | Editores | Texto `brand-red` | **Gris oscuro**: no son navegación ni estado |
| Colores de categoría: etapas en el flujo de la ejecución (morado, celeste, índigo, rojo), hitos «antes» y «durante» (índigo, verde azulado, ámbar), línea de tiempo (rosa por período, verde azulado, colores de hitos), niveles de la tabla del plan (celeste, ámbar), chips del catálogo (azul, morado, verde, índigo) | Ejecución, plan, catálogo | Una paleta de 8 colores | **Grises y granate suave** (pregunta 2) |
| Vista del egresado: paso actual, pasos hechos, obligatorio «*», botón «Guardar y continuar» | Vista del egresado | `brand-red` y verde | Identidad (paso actual y botón), hecho (pasos hechos), gris («*») |

### 3.3 Otros hallazgos

1. **El aviso «Qué usa cada modalidad» está desactualizado.** Dice que la pasantía todavía usa el asistente de la fase 1,
   pero la pasantía ya sigue su ficha (PAS-ING-001-QUIM tiene 2 procesos). La nota al pie de la tabla repite lo mismo
   («la pasantía sigue con la fase 1»). Lo mismo dice el catálogo («El asistente de pasantía todavía es el de la fase 1»).
2. **El filtro «Deshabilitadas» siempre da 0** y no cubre las fichas que solo tienen un borrador (INV-SAL-001-LENF y
   PRO-SAL-001-LQF): esas no tienen versión habilitada, pero tampoco están deshabilitadas.
3. **Los filtros no se guardan en la dirección.** Al abrir una ficha y volver con «← Fichas» se pierden, y no se puede
   compartir un enlace filtrado. Lo mismo pasa con la pestaña «Catálogo de elementos».
4. **La búsqueda** solo mira código, nombre y alcance; distingue tildes («quimica» no encuentra «Química»).
5. **Dos botones principales a la vista** en el catálogo: «Nueva ficha» (arriba) y «+ Nuevo elemento».
6. **Tres confirmaciones con `window.confirm`** (descartar borrador, deshabilitar versión, eliminar elemento propio). El
   resto de la app ya usa `DialogoConfirmar`.
7. En «Versiones», la versión que se está viendo se marca con borde rojo y fondo rosado, como si fuera un error.

### 3.4 Capturas de antes

En `specs/capturas/plantillas-propuestas/` (1440 px):
- `antes-01-lista.jpg`: lista de fichas;
- `antes-02-catalogo.jpg`: catálogo de elementos;
- `antes-03-elemento-propio.jpg`: editor de un elemento propio publicado;
- `antes-04-borrador-propuesta.jpg`: INV-SAL-001-LENF (borrador con 1 problema), pestaña Propuesta;
- `antes-05-ejecucion.jpg`: la misma ficha, pestaña Ejecución (flujo de etapas y línea de tiempo);
- `antes-06-versiones.jpg`: INV-ING-002-SOFT, pestaña Versiones;
- `antes-07-habilitar.jpg`: ventana «Habilitar la versión 1» con el problema (la abrí y la cancelé);
- `antes-08-agregar-espacio.jpg`: espacios de la propuesta y «Agregar espacio desde el catálogo».

## 4. Propuesta de filtros para la lista

Hoy hay 12 fichas (9 propias y 3 base). Son pocas, pero crecerán con cada carrera, y la pregunta que más se hace es
«¿qué ficha le toca a tal carrera o a tal cohorte?».

| Filtro | Opciones | Para qué |
| --- | --- | --- |
| **Estado** (pestañas con su número) | Todas · Con borrador · Habilitadas · Sin versión habilitada | Encontrar lo que falta terminar. «Sin versión habilitada» reemplaza a «Deshabilitadas» (hallazgo 2) |
| **Modalidad** | Pasantía · Proyecto · Investigación | Ya existe; pasa a la dirección |
| **Facultad** y **carrera**, en cascada | Cada facultad con fichas, y «Generales (todas las facultades)» | Ver las fichas de una facultad o carrera. Al cambiar la facultad se limpia la carrera, como en Gestión de Propuestas |
| **Cohorte** | Las cohortes activas primero, las cerradas aparte | Solo las fichas que le llegan a esa cohorte, y en la columna «Cohortes» la versión que recibe («C1-2027 recibe la v1»). Usa la misma regla que la asignación (`elegirVersion` de `src/lib/fichas/cohortesFicha.ts`) |
| **Tipo** | Propias · Base · Todas | Las fichas base son referencia de solo lectura: se pueden ocultar |
| **Búsqueda** | Código, modalidad, carrera, facultad y notas de la versión | Sin importar tildes ni mayúsculas, y cada palabra por separado, como en Gestión de Propuestas |

**Cómo se comportan:**
- **Se guardan en la dirección** (`?estado=…&modalidad=…&facultad=…&carrera=…&cohorte=…&tipo=…&q=…`), también la
  pestaña (`?vista=catalogo`). «← Fichas» vuelve con los mismos filtros.
- La lógica va en un módulo puro, `src/lib/plantillasPropuestas.ts` (lectura de filtros, búsqueda, conteo por estado), y la
  página filtra en el servidor, como Gestión de Propuestas.
- **Se acomodan al ancho de la página** (rejilla `auto-fill`, igual que `FiltrosGestionPropuestas`): con el menú
  abierto quedan en dos filas sin cortar el texto.
- **Una línea de resumen** sobre la tabla: «9 fichas propias · 2 con borrador · 2 sin versión habilitada», con
  «Limpiar filtros» cuando hay alguno.
- **No propongo** filtrar por «en uso / sin procesos»: la columna «Procesos» ya lo muestra y son pocas fichas. Se puede
  agregar si el usuario lo quiere (pregunta 5).

## 5. Entregas

Una a la vez, cada una probada en el navegador con capturas de después.

| Entrega | Qué | Componentes |
| --- | --- | --- |
| **PP1** | Filtros de la lista en la dirección (§4), resumen y «Limpiar filtros»; «← Fichas» conserva los filtros | `page.tsx`, `PanelFichas`, nuevo `FiltrosPlantillas` y `src/lib/plantillasPropuestas.ts` |
| **PP2** | Diseño de la lista y de «Nueva ficha»: estados con `Etiqueta`, enlaces y botón principal con identidad, sin el banner desactualizado, un solo botón principal por pestaña | `PanelFichas`, `comunes` (`EstadoVersionBadge`), `NuevaFichaModal` |
| **PP3** | Encabezado del editor, mensajes, problemas por corregir, pestañas, «Versiones» y ventana «Habilitar»; confirmaciones con `DialogoConfirmar` | `EditorFicha` |
| **PP4** | Piezas compartidas del constructor y las pestañas Propuesta, Protocolo, Informe final, Presentaciones y Roles | `EditorPropuesta` (`campoCompacto`, `Interruptor`, `Tarjeta`, `EncabezadoSeccion`), `EditorProtocolo`, `EditorInformeFinal`, `EditorSubapartados`, `EditorDocumentoFinal`, `PestanasDiseno`, `comunes` (`Proximamente`, `AvisoDiseno`) |
| **PP5** | Pestañas Ejecución y Plan de trabajo: flujo de etapas, hitos, línea de tiempo y tabla del plan con la paleta que se decida (pregunta 2) | `EditorEjecucion`, `LineaTiempo`, `EditorRevisionAsesor`, `EditorPlan` |
| **PP6** | Catálogo de elementos, editor de elementos propios y vista del egresado | `CatalogoElementos`, `EditorElementoPropio`, `VistaPrevia` |

Al terminar PP6 no debe quedar en `src/components/fichas/` ninguna clase `brand-red`, `red-*`, `amber-*`, `emerald-*`,
`indigo-*`, `blue-*`, `sky-*`, `violet-*`, `purple-*`, `teal-*` ni `pink-*` (se comprueba con `grep`), y tsc y lint deben
quedar limpios.

## 6. Preguntas para el usuario

1. **Versión deshabilitada:** ¿con el tono «Fuera de proceso» (oscuro neutro) o en gris simple? Propongo gris simple: ya
   no se usa, pero no es un problema. Habilitada iría en «Hecho» (verde) y borrador en «Te toca» (azul).
2. **Colores de categoría** (etapas del flujo, hitos, línea de tiempo, niveles de la tabla del plan, chips del catálogo):
   hoy usan 8 colores que no significan estados. Propongo pasarlos a grises, con el granate suave solo para los períodos
   de ejecución en la línea de tiempo, y distinguir lo demás con su texto e íconos. ¿Está bien, o prefieres conservar
   algunos colores para distinguir las etapas?
3. **Aviso desactualizado:** ¿quito «Qué usa cada modalidad» y la nota de la tabla, o los dejo como una línea gris
   corregida («Cada propuesta nueva toma la versión habilitada de la ficha de su carrera, de su facultad o la general»)?
   Propongo la línea gris corregida.
4. **Filtro de estado:** ¿cambio «Deshabilitadas» (siempre 0) por «Sin versión habilitada»?
5. **Filtros de §4:** ¿te parecen bien estos seis? ¿Agrego también «En uso / Sin procesos»?
6. **Facultad y carrera:** al elegir una carrera, ¿muestro solo las fichas de esa carrera, o también las de su facultad y
   la general, que son las que recibiría si no tuviera una propia? Propongo solo las suyas, y que el filtro de cohorte
   sea el que responde «qué le llega».
7. **Confirmaciones:** ¿cambio los tres `window.confirm` (descartar borrador, deshabilitar versión, eliminar elemento
   propio) por la ventana `DialogoConfirmar` del resto de la app?

## 7. Respuestas (14-dic-2026)

El usuario aceptó todo lo propuesto:
1. **Versión deshabilitada:** gris simple. Habilitada en «Hecho» y borrador en «Te toca».
2. **Colores de categoría:** grises, con el granate suave solo para los períodos de ejecución en la línea de tiempo; lo
   demás se distingue con su texto e íconos.
3. **Aviso desactualizado:** queda como una línea gris corregida.
4. **Filtro de estado:** «Deshabilitadas» pasa a «Sin versión habilitada».
5. **Filtros:** los seis de §4, sin «En uso / Sin procesos».
6. **Facultad y carrera:** solo las fichas de esa facultad o carrera; el filtro de cohorte responde «qué le llega».
7. **Confirmaciones:** con `DialogoConfirmar`.

## 8. Hecha PP1 (14-dic-2026, sin commit)

**Qué cambió:**
- **Los filtros viven en la dirección** (`?estado=…&modalidad=…&facultad=…&carrera=…&cohorte=…&tipo=…&q=…`) y la página
  filtra en el servidor.
  - Lógica pura: `src/lib/plantillasPropuestas.ts` (lectura de los filtros, búsqueda, conteo por estado y la versión que
    recibe una cohorte).
  - Filtros: `src/components/fichas/FiltrosPlantillas.tsx`, al estilo de Gestión de Propuestas.
  - `PanelFichas` ya no filtra: recibe las filas filtradas, el número de cada pestaña y la lista completa (para «Nueva
    ficha»).
- **Estado:** pestañas «Todas · Con borrador · Habilitadas · Sin versión habilitada», con su número según los demás
  filtros. «Sin versión habilitada» reemplaza a «Deshabilitadas».
- **Facultad y carrera** en cascada. Solo aparecen las que tienen fichas, más «Generales (todas las facultades)». Al
  cambiar la facultad se limpia la carrera; un valor de la dirección que no exista se ignora.
- **Cohorte:** solo las fichas que le llegan a esa cohorte. La columna pasa a llamarse «Recibe DEMO-2026» y dice qué
  versión recibe: «v4 · marcada para esta cohorte» o «v3 · la que reciben las cohortes sin una propia». Las fichas base
  nunca le llegan (no se asignan a propuestas nuevas).
- **Tipo:** propias, base o las dos.
- **Búsqueda** en código, nombre, modalidad, carrera, facultad y notas de las versiones. No importan las tildes ni las
  mayúsculas, y cada palabra se busca por separado. Se aplica con «Buscar» o Enter.
- **Resumen** sobre la tabla («12 fichas · 3 con borrador · 2 sin versión habilitada») y «Limpiar filtros» cuando hay
  alguno.
- **La pestaña «Catálogo de elementos»** también va en la dirección (`?vista=catalogo`).
- **«← Fichas»** vuelve a la lista con los filtros que tenía: la lista guarda su dirección en `sessionStorage` y el
  editor la usa al volver.

**Probado en el navegador** (superadministrador):
- **C1-2027:** 7 fichas. INV-EMP-001-LMNI y PRO-ING-003-QUIM con la v1 marcada para ella; las demás con la versión
  general (INV-ING-002-SOFT recibe la v3).
- **DEMO-2026:** 5 fichas. INV-ING-002-SOFT y PRO-ING-002-SOFT reciben la v4 marcada.
- **Búsquedas:**
  - «quimica» sin tilde: 3 fichas;
  - «ingenieria proyecto»: 3;
  - «F1 F4», que está en las notas de una versión: INV-ING-002-SOFT.
- **Facultad y carrera:**
  - Ingeniería y Química elegidas con clics: 2 fichas;
  - abrí PRO-ING-003-QUIM y «← Fichas» volvió a `?facultad=1&carrera=26`;
  - `?carrera=999` se ignora.
- **Estado y tipo:**
  - «Sin versión habilitada»: las 2 de Salud;
  - «Con borrador» con pasantía: PAS-ING-001-QUIM;
  - «Base»: las 3 fichas base.
- **Limpiar filtros, búsqueda con Enter y `?vista=catalogo`.**
- **A 1024 px con el menú abierto**, los filtros quedan en dos filas sin desplazamiento horizontal.

tsc y lint están limpios.

**Pendiente para PP2:** el diseño de la tabla y de las etiquetas, el aviso desactualizado y los enlaces en rojo vivo
siguen como antes.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp1-01-facultad-carrera.jpg`;
- `pp1-02-cohorte.jpg`;
- `pp1-03-1024.jpg`.

## 9. Hecha PP2 (14-dic-2026, sin commit)

**Antes:** 15 líneas con color fuera del sistema (`PanelFichas` 3, `NuevaFichaModal` 6, `comunes` 4, más el aviso ámbar).
Ahora `PanelFichas`, `NuevaFichaModal`, `comunes` y `FiltrosPlantillas` no tienen ninguna.

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Versión habilitada | Verde `emerald` | `Etiqueta` «hecho» |
| Versión en borrador | Ámbar | `Etiqueta` «accion» (te toca) |
| Versión deshabilitada | Gris | Gris simple, sin tono (respuesta 1) |
| Pestañas «Fichas» y «Catálogo», pestañas de estado | `brand-red` | Identidad (granate) |
| «Abrir →» y «Editar →» | Texto `brand-red` | `clasesBoton("enlace")` |
| «Nueva ficha», «Crear borrador» | Botón `brand-red` propio | `clasesBoton("principal")`; «Cancelar», secundario |
| «Nueva ficha» en el catálogo | A la vista junto a «+ Nuevo elemento» | Solo en la pestaña «Fichas»: un botón principal por pestaña |
| Modalidad elegida en «Nueva ficha», foco de los campos | `brand-red` y `red-50` | Identidad (selección) |
| «Ya existe … con estas mismas generalidades» | Ámbar | Recuadro en tono «accion» |
| Error al crear | Rojo | Tono «urgente» |
| «Próximamente» | Índigo | Tono «espera» (`comunes`: también cambia en el editor, adelantado de PP4) |
| «Diseño de referencia» (`AvisoDiseno`) | Banner índigo | Recuadro blanco con «Próximamente» (adelantado de PP4) |
| Aviso «Qué usa cada modalidad» | Banner ámbar, desactualizado | Nota gris corregida al pie (respuesta 3): toda propuesta nueva toma la ficha de su carrera, facultad o la general; las fichas base las usan las propuestas creadas antes de tener ficha |

**La tabla:**
- **5 columnas y la acción:** el código va con la ficha («PRO-ING-003-QUIM · Proyecto»). Así la tabla cabe a 1024 px
  con el menú abierto, sin desplazamiento horizontal (656 px).
- **Con una cohorte elegida**, la columna dice «Versión 4 · Marcada para esta cohorte» o «Versión 13 · La general de la
  ficha»; al pasar el cursor por la segunda se explica: la que reciben las cohortes sin una propia.
- **Las fichas base** dicen «Propuestas sin ficha» en lugar de «Todas (fase 1)».

**Probado en el navegador** (superadministrador):
- **Lista a 1440 px:** las etiquetas de estado, por ejemplo «v2 habilitada» y «v3 borrador» en PAS-ING-001-QUIM.
- **DEMO-2026 a 1024 px:** cabe sin desplazamiento. Al principio se salía 63 px; bajé el relleno de las celdas y le
  di un ancho mínimo a la columna de la cohorte.
- **«Nueva ficha»:** con Proyecto, Ingeniería y Química aparece el aviso «Ya existe PRO-ING-003-QUIM» en azul. La cerré
  sin crear nada.
- **Catálogo:** solo «+ Nuevo elemento» como botón principal.

tsc y lint están limpios.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp2-01-lista.jpg`;
- `pp2-02-cohorte-1024.jpg`;
- `pp2-03-nueva-ficha.jpg`.

**Sigue:** PP3 (encabezado del editor, mensajes, problemas, pestañas, «Versiones» y la ventana «Habilitar», con
`DialogoConfirmar`).

## 10. Hecha PP3 (14-dic-2026, sin commit)

**Antes:** 21 líneas con color fuera del sistema en `EditorFicha`. Ahora no queda ninguna.

| Elemento | Antes | Ahora |
| --- | --- | --- |
| «← Fichas», pestañas del constructor, modo elegido («Constructor» o «Vista del egresado») | `brand-red` o gris | Identidad |
| «Habilitar…», «Crear versión nueva», «Crear ficha a partir de esta», «Habilitar versión», «Guardar cohortes» | Botón `brand-red` propio | `clasesBoton("principal")`, uno por sección |
| «Descartar borrador», «Guardar borrador», «Ir al borrador», «Cancelar», «Deshabilitar» | Botones propios; «Deshabilitar» gris que pasaba a rojo | `clasesBoton("secundario")` |
| «Cambiar cohortes» | Texto `brand-red` | `clasesBoton("enlace")` |
| «Cambios sin guardar» | Texto ámbar | `Etiqueta` «accion» |
| «N problemas por corregir antes de habilitar» y el número de problemas en cada pestaña | Ámbar y rojo | Tono «accion» (te toca) |
| «No se puede habilitar todavía» en la ventana | Recuadro rojo | `Aviso` «accion» con el número de problemas |
| «Sin problemas: se puede habilitar», «Borrador guardado», «Versión habilitada» | Verde | Tono «hecho» (`Etiqueta` o `Aviso`) |
| Error de una acción | Rojo | `Aviso` «urgente» |
| Punto de las pestañas de diseño (Presentaciones, Roles) | Índigo | Tono «espera» |
| «Así verá el egresado esta ficha» | Banner azul | Línea gris |
| «hoy usa v4» al elegir cohortes y «DEMO-2026 deja la versión 4» | Ámbar | Gris: informan, no piden nada |
| Versión que se está viendo, en «Versiones» | Borde rojo y fondo rosado | Borde y fondo suave de identidad (selección), «(viendo)» en granate |

**Confirmaciones con `DialogoConfirmar`** (respuesta 7):
- **Descartar borrador:**
  - si la ficha solo tiene ese borrador, la ventana se llama «Descartar INV-SAL-001-LENF» y el botón «Eliminar la
    ficha»;
  - si no, «Descartar el borrador de la versión N»;
  - las dos dicen «No se puede deshacer» en tono urgente.
- **Deshabilitar versión:** explica que no se borra nada y que la versión ya no se asignará a propuestas nuevas.
- Los errores se muestran dentro de la ventana sin cerrarla. En `EditorFicha` ya no queda ningún `window.confirm`.

**Probado en el navegador** (superadministrador, 1440 px):
- **INV-SAL-001-LENF (borrador):**
  - el encabezado con «Versión 1 · borrador» en azul, los botones y «1 problema por corregir»;
  - la ventana «Descartar» (al principio repetía el código como subtítulo; lo quité);
  - la ventana «Habilitar» con el problema en tono «accion».
  - Cancelé las dos.
- **INV-ING-002-SOFT, «Versiones»:**
  - la versión 4 marcada en granate;
  - «Cambiar cohortes» en la versión 3 con DEMO-2026 marcada («hoy usa v4» y «DEMO-2026 deja la versión 4» en gris).
    Lo cancelé sin guardar.
  - La ventana «Deshabilitar la versión 4» la cerré con Escape. Las cuatro versiones siguen habilitadas.
- **PAS-BASE:**
  - «Crear ficha a partir de esta» como botón principal;
  - «Vista del egresado» con la línea gris.

No descarté, habilité ni deshabilité nada. tsc y lint están limpios.

**Visto de paso** (no lo cambié): la ficha base PAS-BASE, que es de solo lectura, muestra «1» problema en la pestaña
Propuesta.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp3-01-encabezado-borrador.jpg`;
- `pp3-02-descartar.jpg`;
- `pp3-03-habilitar.jpg`;
- `pp3-04-versiones-cohortes.jpg`;
- `pp3-05-deshabilitar.jpg`.

**Sigue:** PP4 (piezas compartidas del constructor y las pestañas Propuesta, Protocolo, Informe final, Presentaciones y
Roles). Desde PP3, el encabezado ya tiene el nuevo diseño, pero el cuerpo de esas pestañas todavía usa el rojo vivo.

## 11. Hecha PP4 (14-dic-2026, sin commit)

**Antes:** 34 líneas con color fuera del sistema:
- `EditorPropuesta` 17;
- `EditorProtocolo` 4;
- `EditorInformeFinal` 5;
- `EditorSubapartados` 2;
- `EditorDocumentoFinal` 2;
- `PestanasDiseno` 4.

Ahora no queda ninguna. `Proximamente` y `AvisoDiseno` ya se habían hecho en PP2.

**Piezas compartidas** (en `EditorPropuesta`; las usan ocho editores, así que el cambio también llega a Ejecución y Plan):
- `campoCompacto`: el foco en identidad;
- `Interruptor`: encendido en identidad;
- `EncabezadoSeccion` («ESTRUCTURA», «COMPORTAMIENTO»): en gris oscuro, porque no es navegación ni estado.

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Espacio elegido en la lista y opción elegida en las listas de selección | Borde rojo y fondo rosado | Identidad (selección) |
| Número de problemas en cada espacio y la lista de problemas del espacio | Rojo | Tono «accion» |
| Nombre del elemento sobre el editor («CARTA DE ACEPTACIÓN») | Rojo sobre rosado | Gris (es una categoría) |
| Elementos del catálogo sin formulario en esta modalidad | Borde punteado ámbar | Borde punteado gris |
| Pasar el cursor por «+ Elemento» | Rojo | Identidad |
| «Quitar», «✕», «Quitar este subapartado», «Quitar protocolo», «Quitar informe final» | Gris que pasaba a rojo, o rojo | Gris que se oscurece y se subraya |
| La copia del elemento propio cambió en el catálogo | Ámbar | Recuadro «accion» con «Actualizar la copia» como enlace |
| «Falta la copia del elemento propio» | Rojo | Tono «urgente» (es un error) |
| «Agregar protocolo», «Agregar informe final», «Agregar» subapartado | Botón `brand-red` propio | `clasesBoton("principal")` |
| «+ Agregar», «+ Capítulo de texto» | Texto rojo | `clasesBoton("enlace")` |
| «Después de la propuesta», «Al final de la ejecución» | Morado y verde sólidos | Gris (respuesta 2) |
| «Primero agrega la etapa de ejecución» | Ámbar | Gris |
| Presentaciones: «Agregar»; Roles: nombre de la etapa y la opción marcada | `brand-red` | Secundario; gris oscuro; `accent-identidad` |

**Probado en el navegador** (INV-SAL-001-LENF, 1440 px):
- **Propuesta:** la Carta de Aceptación con su problema en azul (en la lista y en el editor) y el catálogo con los
  bordes punteados en gris.
- **Protocolo e Informe final:** la etapa en gris, «ESTRUCTURA» y «COMPORTAMIENTO» en gris oscuro, y los interruptores en
  granate.
- **Roles:** las opciones marcadas en granate.

No guardé nada. tsc y lint están limpios.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp4-01-propuesta-problema.jpg`;
- `pp4-02-protocolo.jpg`;
- `pp4-03-informe-final.jpg`;
- `pp4-04-roles.jpg`.

**Sigue:** PP5 (Ejecución, Plan de trabajo, línea de tiempo y revisión del asesor).

## 12. Hecha PP5 (14-dic-2026, sin commit)

**Antes:** 34 líneas con color fuera del sistema:
- `EditorEjecucion` 19;
- `LineaTiempo` 6;
- `EditorPlan` 7;
- `EditorRevisionAsesor` 2.

Ahora no queda ninguna.

Criterio (respuesta 2): las categorías pasan a grises, y solo los períodos de ejecución llevan el granate suave.

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Recorrido del trabajo (Propuesta → Protocolo → Plan → Requisitos → Ejecución → Cierre → Presentaciones) | Una etiqueta sólida de color distinto por etapa (gris, morado, celeste, índigo, rojo) | Gris con borde; la ejecución en granate suave; lo que viene después, con borde punteado |
| Número de la etapa de ejecución | Círculo rojo sólido | Círculo granate suave |
| Línea de tiempo: períodos y subperíodos | Rosados y rojos | `identidad` suave, con divisiones en `identidad/40` |
| Línea de tiempo: bandas de los hitos y del primer contacto | Ámbar, celeste, morado, verde, rosa y verde azulado | Cinco grises distintos más un gris oscuro para el primer contacto (la leyenda dice cuál es cuál) |
| Requisitos «Antes» en la línea de tiempo | Índigo | Gris con borde |
| Hitos: «Antes de iniciar» y «Durante la ejecución» | Títulos índigo y ámbar; filas índigo, verde azulado y ámbar | Títulos en gris oscuro; filas `bg-gray-50` con borde |
| «+ Dictamen…», «+ Hito personalizado» y «+ Agregar etapa» al pasar el cursor | Rojo | Identidad |
| Problemas de la etapa y del plan | Rojo | Tono «accion» |
| «Quitar», «Quitar etapa», «Quitar plan» | Gris que pasaba a rojo | Gris que se oscurece y se subraya |
| Plan: tipo de cronograma elegido | Rojo | Identidad (selección) |
| Plan: «Agregar plan de trabajo» | `brand-red` propio | `clasesBoton("principal")` |
| Plan: etiqueta «Cronograma del protocolo» o «Después de la propuesta» | Celeste sólido | Gris (como en PP4) |
| Plan: filas de nivel 2 y de cierre en el cronograma; barra «Se ejecuta» | Celeste, ámbar y rojo | Gris (el cierre en cursiva); barra en `identidad/60` |
| Rúbrica del asesor: «Quitar» y «+ Casilla de la rúbrica» | Rojo | Gris y `clasesBoton("enlace")` |

**Probado en el navegador** (INV-SAL-001-LENF, 1440 px):
- **Ejecución:** el recorrido en gris con la ejecución en granate suave; la línea de tiempo con los cinco períodos en granate suave y las bandas de primer contacto y presentación en gris (con su leyenda); los hitos y la rúbrica del informe.
- **Plan de trabajo:** la etiqueta en gris, «Cronograma de investigación» elegido en identidad y los interruptores.
- La ficha 13 no tiene actividades en el cronograma de muestra, así que la barra «Se ejecuta» no se vio; el cambio es solo de clase.

No guardé nada. tsc y lint están limpios.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp5-01-ejecucion.jpg`;
- `pp5-02-hitos-rubrica.jpg`;
- `pp5-03-plan.jpg`.

**Sigue:** PP6 (catálogo de elementos, elemento propio y vista del egresado; quedan 26 líneas en 3 componentes).

## 13. Hecha PP6 (14-dic-2026, sin commit): bloque completo

**Antes:** 26 líneas con color fuera del sistema:
- `CatalogoElementos` 9;
- `EditorElementoPropio` 10;
- `VistaPrevia` 7.

Ahora no queda ninguna.

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Catálogo: elemento elegido en la lista | Rojo sobre rosado | Identidad (selección) |
| Catálogo: «+ Nuevo elemento» | `brand-red` propio | `clasesBoton("principal")` |
| Catálogo: error al crear | Rojo | Tono «urgente» |
| Catálogo: chips (respuestas, «Se puede repetir», «Va después de…», etapa del tipo, momento del hito) | Azul, morado, ámbar, verde e índigo | Gris (son categorías); «Va después de…» con borde |
| Catálogo: asistente sin formulario | Ámbar | Gris en cursiva |
| Elemento propio: estado | Verde «Publicado» y ámbar «Borrador» | `Etiqueta` hecho y espera |
| Elemento propio: «Cambios sin guardar» | Azul propio | `Etiqueta` accion |
| Elemento propio: botones | Guardar rojo y Publicar verde, los dos sólidos; Eliminar con borde rojo | Un solo principal: Guardar si hay cambios y, si no, Publicar; el resto, secundarios |
| Elemento propio: eliminar | `window.confirm` | `DialogoConfirmar` «Eliminar «nombre»», con «Las fichas que ya lo usen conservan su copia» y «No se puede deshacer» en urgente |
| Elemento propio: mensaje y pendientes | Verde, rojo y ámbar propios | `Aviso` hecho o urgente; «Antes de publicar» en `Aviso` accion; «✓ Sin pendientes» en `Etiqueta` hecho |
| Elemento propio: ✕ del campo y «+ Opción» | Rojo | Gris con borde y enlace |
| Vista del egresado: paso actual y paso hecho | Rojo y verde esmeralda | Identidad y `CLASES_TONO.hecho.solido` con ✓ blanco |
| Vista del egresado: ayuda del paso, asterisco de obligatorio, «Guardar y continuar», «Requiere: …» | Azul, rojo, rojo y ámbar | Gris, identidad, principal y gris |

**Probado en el navegador** (1440 px):
- **Catálogo:** la Carta de aceptación (elegida en granate suave) y la Tabla (asistente de pasantía sin formulario, en gris en cursiva).
- **Elemento propio publicado** («Ficha técnica del prototipo»): la etiqueta verde, con «Guardar cambios» desactivado y «Volver a borrador».
- **Elemento propio de prueba**, creado con «+ Nuevo elemento»:
  - al cambiar el nombre aparecen «Cambios sin guardar» y Guardar como el principal;
  - la ventana de eliminar funcionó;
  - lo eliminé con esa misma ventana, así que el catálogo quedó como estaba.
- **Vista del egresado** (INV-SAL-001-LENF): avancé dos pasos.
  - Encontré que el ✓ de los pasos hechos no se veía porque al verde le faltaba el texto blanco; lo corregí.

**Resultado del bloque:**
- No queda ninguna clase de color fuera del sistema en `src/components/fichas/` ni en `src/app/admin/bloques-propuestas/` (grep, incluidos `orange`, `yellow`, `cyan`, `lime`, `fuchsia`, `fill` y `stroke`).
- tsc y eslint están limpios.

**Queda (fuera de lo pedido en las entregas):** siete `window.confirm` de acciones que no tocan la base y se deshacen
con no guardar el borrador:
- quitar una etapa, el protocolo, el plan o el informe final;
- quitar un espacio de la propuesta;
- cambiar la plantilla de subapartados por metodología;
- volver a los subapartados del tipo.

**Capturas** (`specs/capturas/plantillas-propuestas/`):
- `pp6-01-catalogo.jpg`;
- `pp6-02-elemento-publicado.jpg`;
- `pp6-03-eliminar-elemento.jpg`;
- `pp6-04-vista-egresado.jpg`.

## 14. Confirmaciones del constructor (14-dic-2026, sin commit)

Lo pidió el usuario después de PP6 («Sí, cámbialas»). Se cambiaron los siete `window.confirm` que quedaban en
`src/components/fichas/` por la ventana del sistema. Ya no queda ninguno.

**Pieza nueva:** `src/components/fichas/ConfirmarAccion.tsx`, con el gancho `useConfirmarAccion()`.
- Devuelve `{ pedir, dialogo }`.
- `pedir({ titulo, texto, textoConfirmar, accion })` abre `DialogoConfirmar`.
- Al pie, la ventana siempre dice «El cambio queda en el borrador: se guarda con «Guardar borrador»», porque ninguna de
  estas acciones toca la base.

| Dónde | Título de la ventana | Qué explica | Botón |
| --- | --- | --- | --- |
| Propuesta, Protocolo e Informe final: «Quitar» un espacio | Quitar «Portada» | Si viene del asistente actual: «el egresado ya no lo verá en esta ficha»; si no: «Se quita de esta ficha con su configuración» | Quitar el espacio |
| Ejecución: «Quitar etapa» | Quitar la etapa «Ejecución» | Se quitan también sus períodos, sus hitos y su rúbrica | Quitar la etapa |
| Protocolo: «Quitar protocolo» | Quitar el protocolo | Se quitan sus espacios; el plan de trabajo se conserva | Quitar el protocolo |
| Plan de trabajo: «Quitar plan» | Quitar el plan de trabajo | Se quita el cronograma, con su presupuesto si lo tiene | Quitar el plan |
| Informe final: «Quitar informe final» | Quitar el informe final | Se quitan sus capítulos y su configuración | Quitar el informe final |
| Subapartados: «Cuantitativa», «Cualitativa» o «Mixta» | Usar la metodología cualitativa | Se reemplazan los subapartados; se pierden los cambios hechos ahí | Reemplazar los subapartados |
| Subapartados: «Volver a los subapartados del tipo» | Volver a los subapartados del tipo | Se pierden los cambios hechos a los subapartados | Volver a los del tipo |

**Probado en el navegador** (INV-SAL-001-LENF, 1440 px), las siete:
- **Quitar la Portada:** al confirmar, la propuesta pasa de 7 a 6 espacios y aparece «Cambios sin guardar».
- **Quitar etapa:** se cierra con Escape.
- **Quitar protocolo, plan e informe final:** se cierran con Cancelar.
- **Metodología cualitativa:** al confirmar aparece «Volver a los subapartados del tipo», y al confirmar esa segunda ventana desaparece.
- **Al final:** recargué sin guardar y la ficha volvió a 7 espacios, sin cambios pendientes.

No guardé nada. tsc y eslint están limpios.

**Capturas:**
- `pp7-01-quitar-espacio.jpg`;
- `pp7-02-metodologia.jpg`.
