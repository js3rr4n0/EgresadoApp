# Gestión de Propuestas del administrador (12-dic-2026)

Punto 9 de los ajustes del superadministrador. Pantalla: `/admin/propuestas` (lista) y `/admin/propuestas/[id]` (detalle).

## 1. Lo que pidió el usuario

1. Un clasificador de cohortes en los filtros. Puede haber dos cohortes al mismo tiempo, o hacer falta buscar a un usuario
   de una cohorte pasada. Lo normal es ver las propuestas de la cohorte actual.
2. Analizar qué filtros hacen falta además de los estados.
3. Junto al nombre del usuario, un icono para copiar el correo.
4. Aplicar el sistema de diseño (`specs/SISTEMA_DISENO.md` §7).
5. Revisar si la sección queda completa o si falta algo.

## 2. Lo que encontré en el código

**Cómo funciona hoy la lista** (`src/app/admin/propuestas/page.tsx` y `PropuestasTable.tsx`):
- Trae todas las propuestas de una vez (el administrador de facultad, solo las de su facultad).
- Filtra en el navegador con 6 pestañas de estado y una búsqueda por estudiante, carnet, carrera o título.
- No tiene paginación.

**Problemas que encontré:**
- **No hay cohorte.** Cada propuesta tiene su cohorte (`propuestas.periodo_id`), pero la lista no la muestra ni la filtra.
  En desarrollo hay 12 cohortes, 9 de ellas activas al mismo tiempo, y todas se mezclan.
- **Estados sin pestaña.** «Finalizada» (2) y «Primer contacto completado» (2) solo aparecen en «Todos», y
  «anulada» tampoco tiene pestaña. «Rechazadas» sí se usa (`rechazoPropuesta.ts`), aunque en desarrollo no hay ninguna.
- **Nombres de estado.** «Aprobada por asesor» confunde: «aprobada» es la propuesta aprobada, antes del primer
  contacto. Los estados sin etiqueta salen con el código en mayúsculas («FINALIZADA»). Además, `nombreEstado`
  (`src/lib/historialEstados.ts`) no conoce «finalizada».
- **Solo el líder.** En un equipo solo aparece el líder: la búsqueda no encuentra a los demás integrantes y no se ve
  cuántos son.
- **No se ve quién lleva cada propuesta.** No hay columna de coordinador ni de asesor, aunque la lista se usa para
  asignar.
- **Fechas.** «Enviada en» usa el formato del navegador (7/6/2026) y pone «Borrador» cuando no hay fecha.
- **La tabla no cabe.** Con el menú abierto, las columnas «Enviada en», «Estado» y «Acciones» quedan fuera de la vista
  (captura `antes-01-lista.jpg`).
- **Diseño.** Las etiquetas usan colores sueltos (`emerald-*`, `rose-*`, `purple-*`, `indigo-*`), la pestaña activa es
  negra con un contador índigo, y no se usan `Etiqueta`, `Aviso` ni `clasesBoton`. En el detalle quedan tres avisos en
  `amber-*` y la etiqueta «Líder» en rojo.
- **Ya existe lo que hace falta para reutilizar:**
  - los filtros en cascada Cohorte → Facultad → Carrera del Auditor (`FiltrosAuditor`), guardados en la dirección;
  - los filtros y la paginación de las listas del coordinador (`filtrosListado.ts`, `Paginacion`);
  - el botón de copiar (`CopiarTexto`, ya usado en Usuarios y Asesores);
  - la fase de cada cohorte (`faseCohorte` en `seguimientoCohortes.ts`: recepción, pre-ejecución, ejecución, cierre,
    finalizada).

## 3. Propuesta de filtros

Todos se guardan en la dirección, como en el Auditor, para que una búsqueda se pueda compartir o recargar.

| Filtro | Opciones | Por qué |
| --- | --- | --- |
| **Cohorte** | Cohortes activas (por defecto), cada cohorte por nombre (activas primero, con su fase: «en recepción», «en ejecución»…), o «Todas, incluidas las cerradas» | Lo que pidió el usuario: lo normal son las activas, pero se puede buscar en una cohorte pasada |
| **Etapa** (las pestañas, con su número) | Borrador · Por asignar · En revisión · Aprobada, antes de ejecutar · En ejecución · Finalizada · Rechazada o anulada | Agrupa los 15 estados en lo que el administrador necesita hacer (§4) |
| **Modalidad** | Pasantía · Proyecto · Investigación | Cada modalidad sigue otro flujo |
| **Facultad** (solo superadministrador) y **Carrera** | En cascada: la carrera depende de la facultad | La administración se organiza por facultad (C3) |
| **Asignación** | Sin coordinador · Sin asesor · Con todo asignado | Encuentra lo que está atascado sin revisar fila por fila |
| **Búsqueda** | Nombre, carnet o correo de cualquier integrante, título o número; sin importar tildes | Hoy solo busca al líder y distingue tildes |

Filtros que **no** propongo agregar:
- por fechas: la cohorte ya ubica en el tiempo;
- por asesor o coordinador: se resuelve con la búsqueda, que también buscará en esos nombres.

## 4. Etapas (las pestañas)

| Etapa | Estados | Tono |
| --- | --- | --- |
| Borrador | redactando, pend_empresa_nueva, pend_revision_datos, empresa_aprobada/rechazada, datos_aprobados/rechazados | espera |
| Por asignar | enviada | accion |
| En revisión | coordinador_asignado | espera |
| Aprobada, antes de ejecutar | aprobada, primer_contacto_completado | espera |
| En ejecución | en_ejecucion | espera |
| Finalizada | finalizada | hecho |
| Rechazada o anulada | rechazada, anulada | cerrado |

Dentro de cada etapa, la etiqueta dice el estado exacto («Empresa nueva en revisión», «Primer contacto completado»…),
con los nombres de `nombreEstado`.

Ajuste al implementar GP1: «Borrador» y «En ejecución» van en «espera» y no en «cerrado» o «accion». «Cerrado» es fuera
de proceso, y «accion» es lo que le toca al administrador; de las siete etapas, eso solo pasa en «Por asignar».

## 5. Entregas

### GP1. Filtros, cohorte y paginación
- La lista se arma en el servidor con los filtros de la dirección, con la misma regla de alcance de hoy: el
  administrador de facultad solo ve su facultad y no tiene el filtro de facultad.
- Agrega los filtros del §3, con las etapas del §4 y su número de propuestas según los demás filtros.
- Agrega la paginación de 10 o 20 filas, la búsqueda sin tildes en todos los integrantes, y el botón «Limpiar filtros».
- Agrega `finalizada` a `nombreEstado`.

### GP2. Tabla con el sistema de diseño
- **Columnas:**
  - **Estudiantes:** el líder con «+N integrantes» si es equipo, su carnet y el icono de copiar el correo junto al nombre
    (`CopiarTexto`).
  - **Propuesta:** número, título y modalidad.
  - **Cohorte y carrera.**
  - **Responsables:** coordinador y asesor, o «Sin asignar».
  - **Estado:** `Etiqueta` con el tono de la etapa, más «desde el 2 dic».
  - **Acción:** «Asignar» (botón primario) solo si está por asignar; «Ver» para lo demás.
- Fechas con el formato de la app (`fechaCortaSV`).
- La tabla cabe con el menú abierto: menos columnas y texto que se corta con su título completo al pasar el cursor.
- Pestañas y botones con los estilos del sistema: granate solo en lo que identifica, el resto con los tonos de estado.

### GP3. Detalle de la propuesta con el sistema de diseño
- Cambia los avisos en `amber-*` por `Aviso` con el tono que corresponda, y la etiqueta «Líder» por `Etiqueta`.
- Agrega el icono de copiar el correo junto a cada integrante y junto al supervisor empresarial.
- Revisa que la información de la cohorte del detalle lleve a la misma cohorte en la lista (enlace «Ver las propuestas
  de esta cohorte»).

### GP4. Lo que podría faltar (según las preguntas)
- **Exportar la lista filtrada** a Excel (CSV), con las mismas columnas más los correos de todos los integrantes. Sirve
  para reportes del decanato.
- **Avisos de atraso de la cohorte:** las propuestas que siguen sin aprobar cuando ya pasó la fecha máxima de
  aprobación de su cohorte. Se verían con una etiqueta «Atrasada» (tono urgente) y un filtro rápido «Solo atrasadas».

## 6. Preguntas

1. **Cohorte por defecto.** Propongo mostrar todas las cohortes activas juntas, porque es normal que haya dos al mismo
   tiempo (una recibiendo propuestas y otra ejecutando). ¿O prefieres que se abra en una sola? En ese caso, ¿cuál: la que
   está recibiendo propuestas o la que va más avanzada?
2. **Copiar correo en equipos.** ¿El icono va solo junto al líder en la lista, y junto a cada integrante en el detalle?
   ¿O quieres en la lista un botón que copie los correos de todo el equipo?
3. **Borradores.** Hoy cuentan en «Todos». ¿Los dejo fuera de «Todas las etapas» y visibles solo en su pestaña? Son
   propuestas que el egresado todavía no envía, y el administrador casi nunca actúa sobre ellas.
4. **Exportar a Excel** (GP4). ¿Hace falta?
5. **Atrasadas** (GP4). ¿Hace falta? Si sí, ¿la fecha que cuenta es la máxima de aprobación de la propuesta o la de
   inicio del proceso?

## 7. Respuestas (12-dic-2026)

1. **Cohorte por defecto:** todas las activas. Hoy hay varias por las pruebas; lo normal serían 2 como máximo.
2. **Copiar correo:** el del líder.
3. **Borradores:** fuera de «Todas las etapas»; solo en su pestaña.
4. **Exportar a Excel:** no hace falta. GP4 queda solo con las atrasadas.
5. **Atrasadas:** sí. Cuenta la fecha máxima de aprobación de la propuesta de la cohorte.

## 8. Captura de cómo está hoy

`specs/capturas/gestion-propuestas/antes-01-lista.jpg`

## 9. Hecha GP1 (12-dic-2026, sin commit)

**Qué cambió:**
- La lista se arma en el servidor con los filtros de la dirección (`?cohorte=…&etapa=…&modalidad=…&facultad=…&carrera=…&asignacion=…&q=…&pagina=…`).
  - Lógica pura: `src/lib/gestionPropuestas.ts` (etapas, lectura de los filtros, búsqueda, conteo por etapa).
  - Datos: `src/lib/gestionPropuestasServidor.ts` (propuestas con cohorte, equipo, coordinador y asesor; cohortes con
    su fase).
  - Filtros: `src/components/admin/FiltrosGestionPropuestas.tsx`, al estilo del Auditor.
  - `PropuestasTable.tsx` ya no filtra: recibe las filas de la página. Su diseño queda para GP2.
- **Cohorte:**
  - por defecto, las activas;
  - cada cohorte, con su fase si está activa («C2-2026 · Ejecución»), y las cerradas aparte;
  - o «Todas, incluidas las cerradas».
- **Etapas:**
  - 8 pestañas con su número según los demás filtros;
  - «Todas las etapas» deja fuera los borradores y lo dice: «26 propuestas de las 9 cohortes activas · sin contar 15 en
    borrador»;
  - el número de «Por asignar» va en azul cuando hay alguna.
- **Modalidad, facultad y carrera, y asignación.** La facultad y la carrera van en cascada. El administrador de facultad
  no tiene el filtro de facultad: ve las carreras de la suya, y un `?facultad=` en la dirección no cambia su alcance.
- **Búsqueda** en nombre, carnet y correo de todos los integrantes, título, coordinador y asesor:
  - sin importar tildes ni mayúsculas;
  - cada palabra por separado: «valeria orellana» encuentra a «Valeria Isabel Orellana Mejía», integrante de un equipo;
  - «#76» busca la propuesta 76.
- **Paginación** de 20, y «Limpiar filtros» cuando hay alguno.
- `nombreEstado` ya conoce «finalizada»: la tabla mostraba «FINALIZADA» con el código.
- Los filtros se acomodan al ancho de la página, no al de la pantalla: con el menú abierto quedan en dos filas sin
  cortar el texto.

**Probado en el navegador:**
- **Superadministrador:**
  - la cohorte cerrada DEMO-AUDITOR-2026 (5 en ejecución);
  - facultad 6 (2 propuestas, 1 borrador);
  - Ingeniería en ejecución (8);
  - sin coordinador (8);
  - proyecto con todo asignado (5);
  - borradores de todas las cohortes (15);
  - todas las cohortes (32), con la página 2 en «Mostrando 21–32 de 32»;
  - las búsquedas por correo de un integrante, por «MEJIA» sin tilde, «valeria orellana», «#76» y «#999».
- **Administrador de facultad** (admin.ingenieria):
  - 21 propuestas, sin contar 14 en borrador;
  - Ingeniería Química (4);
  - Ana, de Ciencias Empresariales, no aparece.

**Pendiente:** las columnas y las etiquetas siguen como antes; la tabla todavía no cabe con el menú abierto. Ver §10 (GP2).

**Captura:** `specs/capturas/gestion-propuestas/gp1-01-por-asignar.jpg`.

## 10. Hecha GP2 (12-dic-2026, sin commit)

**Qué cambió** (`src/app/admin/propuestas/PropuestasTable.tsx`, ahora componente de servidor):
- **5 columnas en lugar de 7,** para que quepa con el menú abierto:
  - **Estudiantes:** el líder con el icono de copiar su correo (`CopiarTexto`), su carnet, «+N integrantes» si es
    equipo (los nombres al pasar el cursor) y la carrera.
  - **Propuesta:** el título (2 líneas, completo al pasar el cursor) y debajo «#117 · Pasantía · DEMO-PASANTIA-2026».
    Sin título: «Sin título todavía».
  - **Responsables:** coordinador y asesor, o «sin asignar». Si la facultad trabaja sin coordinador en esa cohorte
    (C2), dice «Sin coordinación en esta cohorte» en lugar de un coordinador que falta.
  - **Estado:** `Etiqueta` con el tono de su etapa (§4) y el nombre exacto del estado, con «desde el 26 nov»: la
    fecha del último cambio que la llevó a ese estado (`historial_estados`; en «Enviada», la fecha de envío si no hay
    historial). El año solo aparece si no es el actual.
  - **Acción:** «Asignar» (botón principal granate) solo en «Por asignar»; «Ver» como enlace en las demás.
- Se quitaron la columna «Enviada en» (la reemplaza «desde») y la de «Tipo» (va con la propuesta). Ya no quedan
  `emerald-*`, `rose-*`, `purple-*` ni `indigo-*` en la lista.
- El filtro «Asignación» tiene en cuenta las cohortes sin coordinación: no las cuenta como «Sin coordinador», y «Con
  todo asignado» (nuevo nombre) les pide solo el asesor.
- Datos nuevos en `gestionPropuestasServidor.ts`: `desde` y `sinCoordinacion` (de `cohorte_facultades`).

**Probado en el navegador** (superadministrador):
- con el menú abierto (tabla de 656 px) no hay desplazamiento horizontal;
- al principio «Asignar» se salía 20 px; la columna de acción tiene ahora ancho fijo;
- copiar el correo de Mario muestra «Copiado»;
- la 117 muestra «Sin coordinación en esta cohorte» y la 115, «+1 integrante»;
- las fechas «desde» salen del historial (por ejemplo, «Finalizada desde el 11 dic»).

**Capturas:** `gp2-01-tabla-ancha.jpg` (1440 px) y `gp2-02-tabla-menu-abierto.jpg`, en
`specs/capturas/gestion-propuestas/`.

**Sigue:** GP3 (detalle de la propuesta con el sistema de diseño) y GP4 (atrasadas). Ver §11.

## 11. Hecha GP3 (12-dic-2026, sin commit)

**Antes:** 4 usos de color en la página, 24 en el panel de gestión y 23 en los componentes de `revisarPropuesta/`.
Ahora no queda ninguno.

**Cómo clasifiqué cada uso:**

| Elemento | Antes | Ahora |
| --- | --- | --- |
| Encabezado del panel «Gestión de la propuesta» | Banner granate | Blanco, con `Etiqueta` de la etapa (sin banners que no informen) |
| Estado de la propuesta (encabezado y panel) | Gris, o un color por estado | `Etiqueta` con el tono de la etapa (§4), igual que en la lista |
| «Propuesta #1 · Pasantía» | Granate | Gris (no es navegación ni acción) |
| Coordinador o asesor elegido | Borde rojo | Granate de identidad (selección) |
| Botón «Asignar coordinador» o «Enviar solicitud al asesor» | Rojo propio | `clasesBoton("principal")` |
| Documentos sin subir, «Falta» | Ámbar y rojo | Tono «accion» (hay que rechazar o esperar) |
| Documentos completos, firmas verificadas, mensaje de éxito | Verde | Tono «hecho» |
| Requisitos para asignar sin cumplir, regla sin configurar, sin coordinadores o asesores habilitados | Rojo y ámbar | Tono «accion» (`Aviso` o recuadro) |
| La carta cambió después de verificarla | Ámbar | Tono «accion» |
| Solicitud de asesoría | Verde, rojo o ámbar | «hecho» si aceptó, «accion» si rechazó («Rechazó: elige otro asesor»), «espera» si no ha respondido |
| Sin supervisor empresarial | Ámbar | `Aviso` en tono «espera» |
| Errores, «No se puede deshacer» | Rojo | Tono «urgente» |
| «Verificar firmas», «Rechazar», «Eliminar definitivamente» (los botones que abren la ventana) | Borde rojo | Secundarios; el botón que confirma dentro de la ventana es el principal |
| «Líder», «De la carrera» | Rojo y verde | Neutros (no son estados) |

**Además:**
- **Copiar el correo** junto a cada integrante, firmante y supervisor (`PiezasExpediente.Persona`).
- **El número es el de la propuesta** (#91), como en la lista y en la búsqueda. Antes era el número interno del egresado
  (#1). Las ventanas de rechazar, eliminar y verificar firmas también usan el de la propuesta.
- **«Ver sus propuestas»** bajo la cohorte lleva a la lista filtrada por esa cohorte.

**Se comparte con el coordinador:** `DocumentoPlegable`, `VerificarFirmas`, `RechazarPropuesta` y `PiezasExpediente`
también se usan en la revisión del coordinador, así que el cambio le llega a él.

**No lo cambié:**
- El coordinador y el asesor siguen mostrando el número interno («Revisar y asignar · Propuesta #1»).
- El visor de PDF tiene una línea rosada bajo su título (`PdfToImagesViewer`, compartido por muchas pantallas).

**Probado en el navegador** (superadministrador):
- **91** (con coordinador): el encabezado, el enlace a la cohorte y la elección de coordinador marcada en granate; los
  requisitos pendientes en azul.
- **92** (sin coordinación): asignación directa de asesor.
- **117:** los correos del firmante y del supervisor con su botón de copiar, y la ventana «Verificar firmas ·
  Propuesta #117» (la abrí y la cerré sin marcar nada).

No asigné, rechacé ni eliminé nada. tsc y lint están limpios.

**Capturas** (`specs/capturas/gestion-propuestas/`):
- antes: `antes-02-detalle-91.jpg`;
- después: `gp3-01-detalle-91.jpg`, `gp3-02-asignar-91.jpg`, `gp3-03-carta-117.jpg` y `gp3-04-asesor-directo-92.jpg`.

**Sigue:** GP4 (propuestas atrasadas, contra la fecha máxima de aprobación de la cohorte). Ver §12.

## 12. Hecha GP4 (12-dic-2026, sin commit)

**La regla** (`atraso` en `src/lib/gestionPropuestas.ts`):
- Una propuesta está **atrasada** si ya se envió, sigue sin aprobar (etapas «Por asignar» o «En revisión») y hoy es
  posterior a la fecha máxima de aprobación de su cohorte (fecha 3). El mismo día del límite todavía no cuenta.
- Si el superadministrador autorizó una **aprobación fuera de fecha** (caso especial vigente, F3), deja de estar
  atrasada y lo dice: «Aprobación fuera de fecha autorizada».
- **Los borradores no cuentan:** no llegaron a enviarse, y después de la fecha 2 ya no pueden enviarse por primera vez.
  Marcarlos con el tono urgente, que late, sería ruido.

**En la lista:**
- La línea del resumen dice «2 atrasadas» en rojo, con el enlace «Ver solo esas», que va a `?atrasadas=1`; se cuenta
  con los demás filtros.
- Con el filtro puesto dice «Solo las atrasadas: enviadas y sin aprobar después de la fecha límite de su cohorte. Ver
  todas». También lo quita «Limpiar filtros».
- En la columna Estado, debajo de la etiqueta del estado: `Etiqueta` «Atrasada» (urgente) y «límite 22 oct».

**En el detalle:** `Aviso` urgente en el encabezado: «Atrasada: pasó la fecha límite de aprobación de la cohorte (22 de
octubre de 2026)», que explica que solo se puede aprobar con una aprobación fuera de fecha en «Casos especiales de la
cohorte», más abajo.

**Datos nuevos en `gestionPropuestasServidor.ts`:**
- `limiteAprobacion`: la fecha 3 de la cohorte;
- `aprobacionTardia`: si tiene una autorización vigente en `autorizaciones_cohorte`.

**Probado:**
- **En el navegador** (superadministrador):
  - «2 atrasadas» en las cohortes activas: la 67 (enviada) y la 49 (coordinador asignado), las dos de C3-2026 Ejemplo,
    con límite el 22 oct;
  - el filtro con las dos;
  - el filtro junto con C1-2027, sin ninguna;
  - el aviso en el detalle de la 67.
- **La función:** 7 casos, entre ellos la autorización vigente, el mismo día del límite, un borrador, una aprobada y
  una en ejecución. Así no hizo falta crear una autorización de prueba en la base.

**Capturas:** `gp4-01-atrasadas.jpg` y `gp4-02-detalle-67.jpg`.

**Con GP4 queda completo el bloque GP1–GP4.**

## 13. Un solo número de propuesta en toda la app (12-dic-2026, sin commit)

**Por qué:** GP3 cambió la administración al número de la propuesta (su id, #91). El coordinador, el asesor, el egresado
y los avisos seguían mostrando el número interno del egresado (`propuestas.numero`: 1, 2 o 3 por egresado y cohorte).
Por eso la misma propuesta se veía como #91 en la administración y como #1 en las demás pantallas. El usuario pidió
unificarlo.

**La regla:**
- Donde se nombra una propuesta («Propuesta #91», «N.º 91», «propuesta #91» en un aviso), el número es su id.
- `propuestas.numero` sigue en la base para su restricción (egresado, cohorte, número), pero ya no se muestra.
- Los «Informe #N», «Período N» y «Versión N» no cambian: son números del informe, del período o de la versión.

**Qué cambió:**
- **Avisos** (`src/app/actions/`): 16 archivos de acciones y `inicioEjecucionServidor.ts`. Por ejemplo: aprobación,
  ajustes, rechazo, eliminación, envíos de registros e informes, recordatorios, cambio de asesor e inicio de la ejecución.
  A 5 consultas les faltaba el id y se lo agregué.
- **Pantallas del coordinador:** inicio, asignadas, cupos, por recibir, la tarjeta de seguimiento (y el texto de sus
  recordatorios), el seguimiento por asesor, «Revisar y asignar» y la ventana de rechazar.
- **Pantallas del asesor:** encabezado del proceso («N.º 76»), hoja oficial, lista de procesos, panel, informe de
  primer contacto, fechas acordadas y ejecución.
- **Egresado:** inicio, «Mis propuestas», historial, redactar e imprimir, y las pantallas de proyecto compartidas
  (protocolo, plan, ejecución, informe final).
- **Administración:** el documento para imprimir, el expediente Word, «Seguimiento de Cohortes», procesos finalizados y
  propuestas eliminadas (`propuesta_id` del registro).

**Avisos ya enviados:** los que se guardaron antes de este cambio siguen con el número viejo; no se reescriben.
`textoAjustesPropuesta` (`procesoCoordinador.ts`) reconoce el aviso de ajustes por su texto, y ahora acepta los dos
números, para que «Ver proceso» siga mostrando los ajustes antiguos.

**Probado:**
- tsc limpio, y `verificar_fichas` «Todo en orden» (la prueba de SC5 de `textoAjustesPropuesta` sigue pasando).
- **En el navegador:**
  - **coordinador** (desde la vista del superadministrador): asignadas «N.º 42» y cupos «N.º 114, 115, 82, 113, 67»;
  - **asesor.demo:** «N.º 76 · Proyecto», «Hoja oficial de la propuesta #76», el panel «N.º 77» y la ejecución
    «Propuesta #76».

**Captura:** `num-01-asesor-76.jpg`.

