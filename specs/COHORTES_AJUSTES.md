# Ajustes a Configuración de cohortes y Configurar participantes (9-dic-2026)

Revisión del Superadministrador, pestaña 6 del menú (sigue a specs/SUPERADMIN_AJUSTES.md, U1–U5). Se aplica el sistema de
diseño (specs/SISTEMA_DISENO.md §7) en las dos pantallas.

## 1. Lo que pidió el usuario

**Configuración de cohortes** (`/admin/periodos`):

1. ¿Hay paginado para las tarjetas de cohortes?
2. No se debería poder eliminar cohortes.
3. Dividir las cohortes entre abiertas y cerradas.
4. Un borde del color de la universidad en las tarjetas («no sé si quedará bien»).

**Configurar participantes** (`/admin/periodos/[id]/configuracion`):

5. Marcar qué cohortes tienen pendiente configurar sus participantes (creadas, por iniciar y sin configurar).
6. ¿Los coordinadores y asesores elegibles ya están filtrados por su facultad?
7. Al agregar asesores, no elegir carreras: habilitados para todas, como única opción.
8. Con el asesor en varias facultades (U3/U4), ¿hay que ajustar algo aquí?
9. En todos los selectores (coordinadores, asesores, administrador) poder buscar escribiendo el nombre.
10. El mismo borde en los cuadros de cada facultad.
11. ¿La bitácora tiene paginado?

## 2. Lo que hay hoy

| # | Respuesta corta | Detalle |
|---|---|---|
| 1 | No | Las 10 cohortes de la base de desarrollo salen todas en una cuadrícula de 3 columnas. |
| 2 | Sí se puede | Ícono de papelera en cada tarjeta, con `confirm()` del navegador; la acción `deletePeriodo` solo lo impide si hay egresados activos o propuestas. |
| 3 | No | Abiertas y cerradas mezcladas, ordenadas por id. La cerrada solo se ve más clara (opacidad) y con la etiqueta «Ciclo cerrado». «Cerrar ciclo» y «Abrir ciclo» usan `confirm()`. |
| 4 | — | Borde gris. |
| 5 | No | La tarjeta no dice nada de los participantes. Ejemplo: **C1-2027 inicia mañana (10-dic) y tiene 2 de 5 facultades configuradas**; PRUEBA-INV-2026, PRUEBA-PRO-2026 y C2-2026 ya están en curso sin ninguna. |
| 6 | **No están filtrados** | El selector agrupa en «De esta facultad» y «De otras facultades», pero deja elegir de cualquiera. «De esta facultad» mira solo la facultad principal del usuario. |
| 7 | Hoy son opcionales | Cada asesor tiene botones «Todas» y uno por carrera. En la base de desarrollo **ningún asesor tiene carreras marcadas** en ninguna cohorte (13 participaciones, todas en «Todas»). |
| 8 | Sí | (a) un asesor compartido sale en «De otras facultades» aunque atienda carreras de esta; (b) dice «de otra facultad» en la lista; (c) «Agregar todos» no lo incluye; (d) el **cupo se guarda por facultad** y la carga se cuenta en todas: un asesor compartido puede tener cupo 5 en una facultad y 3 en otra. |
| 9 | No | Son `<select>` nativos: solo se busca desplazándose (o tecleando la primera letra). |
| 10 | — | Borde gris; la facultad sin configurar lleva borde ámbar. |
| 11 | No | Toda la bitácora en una lista. PRUEBA-CONF-2027 ya tiene 5 entradas. |

Además, fuera del sistema de diseño: `brand-red` en las opciones elegidas, los títulos «1. Administración…», las carreras
marcadas y «Guardar facultad»; rojos y ámbar sueltos en errores y avisos; el interruptor en verde.

Capturas de hoy: `specs/capturas/cohortes/antes-cohortes.jpg`, `antes-participantes.jpg`, `antes-tarjeta-facultad.jpg`.

## 3. Entregas

### CH1 — Lista de cohortes

- **Dos pestañas: «Abiertas» y «Cerradas»**, con su número. Abiertas primero, de la más próxima a iniciar a la más
  antigua (por inicio de recepción, no por id).
- **Paginado** de 9 tarjetas por página (3 filas de 3) en cada pestaña, con `ui/PaginadorCliente`.
- **Sin eliminar:** se quita la papelera y la acción `deletePeriodo` (no la usa nadie más). Una cohorte que no se usará
  se cierra.
- **Cerrar / Abrir ciclo** con `ui/DialogoConfirmar` en vez de `confirm()`, explicando qué cambia al cerrarla (se revisa
  en el código dónde se usa el estado «activo» de la cohorte antes de escribir el texto).
- **Borde de identidad:** franja granate arriba de cada tarjeta (ver pregunta 5). El estado sigue en las etiquetas.
- **Participantes** en cada tarjeta (lo de CH2).

### CH2 — Cohortes con participantes pendientes

- En la tarjeta, una línea «Participantes: 2 de 5 facultades» y una etiqueta:
  - **atención** «Faltan participantes» si la cohorte está abierta, aún no termina la recepción y falta alguna facultad
    (ver pregunta 2);
  - **hecho** «Participantes listos» si están todas;
  - nada más que la línea en las demás.
- Arriba de la lista, un `Aviso` de atención si hay alguna: «2 cohortes por iniciar con participantes pendientes:
  C1-2027 (inicia el 10 dic)…», con enlace a cada una.
- En la pestaña Abiertas, un filtro rápido «Solo con participantes pendientes».

### CH3 — Tarjeta de facultad en Configurar participantes

- **Elegibles por facultad** (pregunta 3):
  - coordinadores y administrador de facultad: los de esta facultad (su facultad principal);
  - asesores: los que trabajan en esta facultad según U4 (`facultadesDelAsesor`: principal o alguna carrera de aquí).
    Un asesor compartido cuenta como «de esta facultad» y entra en «Agregar todos».
- **Asesores sin carreras:** se quitan los botones de carreras; todo asesor queda para todas las carreras de la
  facultad. El servidor guarda `carreras: []` para los asesores aunque llegue otra cosa. No hay datos que migrar.
  En la asignación, para dar prioridad «de la carrera» se siguen usando las carreras de su perfil (Usuarios), como ya
  pasa cuando la cohorte no las define.
- **Cupo del asesor compartido:** según la pregunta 4.
- **Buscador al escribir:** componente nuevo `ui/SelectorBuscable` (campo de texto con lista filtrada por nombre o
  correo, teclado ↑ ↓ Enter Esc). Reemplaza los `<select>` de administrador de facultad, coordinadores y asesores.
  «Agregar» se hace al elegir de la lista, sin segundo botón.
- **Borde de identidad** en cada cuadro de facultad, igual que CH1. La facultad sin configurar lleva además la
  etiqueta de atención «Sin configurar» (hoy es borde ámbar).
- **Sistema de diseño:** opciones elegidas y carreras de coordinador en `identidad`; títulos de sección en gris
  oscuro; errores y avisos con `Aviso`; interruptor con el tono hecho; «Guardar facultad» como botón principal y
  «Descartar» secundario.

### CH4 — Encabezado, indicadores y bitácora

- **Bitácora paginada**, 10 entradas por página.
- Indicadores y aviso de inicio con los tonos del sistema (hoy `amber-*` y `brand-red`).
- «Copiar configuración de …» como botón secundario y con `DialogoConfirmar` en vez de `confirm()`.

## 4. Preguntas

1. **Abierta o cerrada:** ¿se decide con el botón «Cerrar ciclo» (lo de hoy), o también por fecha (una cohorte cuyo
   cierre administrativo ya pasó)? Propuesta: por el botón; y si una abierta ya terminó, su etiqueta «Finalizada» con
   un enlace «Cerrar ciclo» para que el superadministrador la cierre.
2. **Pendiente de participantes:** una facultad sin configurar hoy funciona con el estado base (sus asesores y su
   coordinador por facultad). ¿Cuenta como pendiente cualquier facultad sin configurar, o solo la cohorte sin ninguna
   configurada? Y ¿solo las que no han iniciado, o también las que están en recepción? Propuesta: cualquier facultad
   sin configurar, en cohortes abiertas que no han terminado la recepción.
3. **Elegibles:** ¿se deja la opción de agregar a alguien de otra facultad (por ejemplo un enlace «Mostrar de otras
   facultades»), o solo los de la facultad? Propuesta: solo los de la facultad. Si un asesor debe atender otra
   facultad, se le marcan esas carreras en Usuarios (U3) y aparece solo.
4. **Cupo del asesor compartido:** ¿un cupo por facultad (hoy) o uno solo por cohorte? Como la carga cuenta todos
   sus procesos, propuesta: uno solo; al cambiarlo en una facultad se copia a las demás donde participa.
5. **Borde de identidad:** propuesta: franja granate de 3 px arriba de cada tarjeta y de cada cuadro de facultad (no
   el borde completo, que se confundiría con el tono urgente). Lo pruebo y mando captura; si no te gusta, se quita.
6. ¿9 cohortes por página y 10 entradas de bitácora por página está bien?

## 5. Respuestas (9-dic-2026)

1. **Cerrada** = cerrada con el botón **o** con el cierre administrativo ya pasado. La pestaña «Cerradas» junta las dos;
   la que terminó por fecha sin cerrarse dice «Finalizada» y conserva el enlace «Cerrar ciclo».
2. **Pendiente** = **antes del inicio de recepción** y con algo por configurar: una facultad sin configurar, o una
   configurada con avisos (sin asesores habilitados, carreras sin coordinador).
3. **3A: solo los de la facultad.** Coordinadores y administrador: su facultad principal. Asesores: las facultades que
   les da U4 (principal o alguna carrera de allí). Para que un asesor trabaje en otra facultad se le marcan carreras de
   esa facultad en Usuarios. Los que ya están en una configuración guardada siendo de otra facultad se conservan y
   siguen marcados «de otra facultad», pero no se pueden volver a agregar si se quitan.
4. **4A: un solo cupo por cohorte.** Al guardar el cupo de un asesor en una facultad, se copia a las demás facultades
   de la misma cohorte donde participa (y queda en la bitácora de cada una). Si hoy tiene cupos distintos, se usa el
   mayor hasta que se guarde de nuevo; la tarjeta lo avisa.
5. De acuerdo: franja granate arriba; se manda captura.
6. De acuerdo: 9 cohortes y 10 entradas de bitácora por página.

## 6. Hecha: CH1 — Lista de cohortes

**Cambios** (`components/PeriodosManager.tsx`, `app/admin/periodos/page.tsx`, `app/actions/periodos.ts`):

- **Pestañas «Abiertas» y «Cerradas»** con su número. Cerrada = cerrada con el botón **o** con el cierre
  administrativo ya pasado (respuesta 1).
  - Abiertas: de la que inicia más tarde a la más antigua (por inicio de recepción; antes era por id).
  - Cerradas: de la que cerró más tarde a la más antigua (por cierre administrativo).
  - Una abierta cuyo cierre ya pasó lleva la etiqueta de atención «Finalizada, sin cerrar» y conserva «Cerrar ciclo».
    En la base de desarrollo no hay ninguna así hoy.
- **9 tarjetas por página** en cada pestaña (`ui/PaginadorCliente`); cambiar de pestaña vuelve a la página 1.
- **Sin eliminar:** se quitó la papelera y la acción `deletePeriodo` (no la usaba nadie más), con sus imports.
- **Cerrar / Abrir ciclo** con `ui/DialogoConfirmar` en vez de `confirm()`. Explica qué cambia, revisado en el código:
  al cerrarla deja de ser cohorte activa (`lib/cohortes.ts`: una propuesta nueva ya no se asocia a ella; el
  seguimiento de cohortes activas no la cuenta); no se borra nada; se puede volver a abrir. Al abrir una cuyo cierre
  ya pasó, avisa que seguirá en «Cerradas» hasta cambiar sus fechas.
- **Franja granate** de 3 px arriba de cada tarjeta (respuesta 5); el estado sigue en las etiquetas. Las cerradas ya
  no se ven atenuadas: las separa la pestaña.
- Las cohortes con participantes pendientes son CH2.

**Prueba** (superadministrador, 1440×900):

- Abiertas 7, Cerradas 3; 0 papeleras; orden de abiertas: PRUEBA-CONF-2027, C1-2027, DEMO-2026, PRUEBA-INV-2026,
  PRUEBA-PRO-2026, C2-2026, C3-2026 Ejemplo.
- Se cerró PRUEBA-PRO-2026 con la ventana nueva (6 y 4) y se volvió a abrir desde «Cerradas» (7 y 3): **restaurada**.
- Con 7 abiertas no se llega a una segunda página; el paginado es el mismo componente de Usuarios y Asesores.
- `tsc` sin errores y lint limpio en los archivos tocados.

**Capturas:** `specs/capturas/cohortes/ch1-abiertas.jpg`, `ch1-cerradas.jpg`, `ch1-cerrar-ciclo.jpg`.

## 7. Hecha: CH2 — Cohortes con participantes pendientes

**Cambios:**

- **Regla pura** `pendientesFacultad(config, carreras)` en `lib/configCohorte.ts` (respuesta 2). Una facultad está
  pendiente si:
  - no está configurada;
  - no tiene asesores habilitados;
  - tiene coordinador por carrera y alguna carrera sin coordinador. Si el administrador de facultad coordina, él cubre
    esas carreras y no cuenta.
- **Servidor** `participantesDeCohortes(ids, porRevisar)` en `lib/configCohorteServidor.ts`:
  - para cada cohorte, facultades configuradas de las activas;
  - solo para las cohortes abiertas que aún no inician (`porRevisar`), la lista de facultades pendientes con sus
    motivos. Las demás no se marcan: ya iniciaron.
- **Página** `admin/periodos/page.tsx`: ahora `force-dynamic` (los datos cambian al configurar), calcula
  `porRevisar` y pasa `participantes`.
- **Tarjeta:** bloque «Participantes: 2 de 5 facultades». En las cohortes por iniciar, además:
  - etiqueta de atención **«Faltan participantes»** y hasta 3 facultades con su motivo («Ilobasco: sin configurar»,
    «Ingeniería y Arquitectura: 9 carreras sin coordinador») y «y N más»;
  - o etiqueta hecho **«Participantes listos»**.
- **Aviso** de atención arriba de las pestañas, con cada cohorte pendiente (de la que inicia antes a la que inicia
  después), su fecha de inicio, cuántas facultades faltan y enlace a Configurar participantes.
- **Filtro** «Solo con participantes pendientes» en la pestaña Abiertas, cuando hay alguna.

**Prueba** (superadministrador, 1440×900):

- Aviso: «1 cohorte por iniciar tiene participantes pendientes: C1-2027 inicia el 10 dic 2026: 4 facultades
  pendientes».
- C1-2027 (2 de 5 configuradas) con 4 facultades pendientes. Son 3 sin configurar, más Ingeniería, que está
  configurada pero tiene 9 carreras sin coordinador. Esto coincide con el aviso que ya daba su tarjeta de facultad.
- PRUEBA-CONF-2027 (5 de 5): «Participantes listos». Las que ya iniciaron solo muestran «X de 5».
- Filtro: solo C1-2027 («1–1 de 1»); al quitarlo vuelven las 7.
- `tsc` sin errores y lint limpio. No se cambiaron datos.

**Captura:** `specs/capturas/cohortes/ch2-pendientes.jpg`.

## 8. Hecha: CH3 — Tarjeta de facultad en Configurar participantes

**Cambios:**

- **Elegibles por facultad** (respuesta 3A):
  - `UsuarioConfig` trae `facultadIds`. Para el asesor son las de U4 (`facultadesDelAsesor`: principal y las de sus
    carreras); para el coordinador y el administrador de facultad, su facultad principal.
  - El buscador solo ofrece personas de la facultad, y «Agregar todos (N)» agrega a sus activos (incluye asesores
    compartidos).
  - Quien ya estaba guardado siendo de otra facultad se conserva, marcado «de otra facultad (se conserva; si lo quitas
    no se puede volver a agregar)».
- **Asesores sin carreras:** se quitaron los botones de carreras de los asesores. El cliente y el servidor
  (`normalizar` en `actions/configCohorte.ts`) guardan siempre `carreras: []`. No hubo datos que migrar. Los
  coordinadores por carrera siguen eligiendo sus carreras.
- **Un solo cupo por cohorte** (respuesta 4A):
  - lectura (`leerConfigPorFacultad`): el cupo de cada asesor es el mismo en todas sus facultades; si quedaron
    distintos, el mayor. `DatosConfiguracion.cuposDistintos` lista a esos asesores y la tarjeta lo avisa en la fila,
    con «Guardar facultad» habilitado para igualarlos;
  - guardado (`igualarCupos`): después de guardar una facultad, el cupo de cada asesor se copia a las otras facultades
    de la cohorte donde participa, con una línea en la bitácora de cada una («igual que en …; un solo cupo por
    cohorte»). Como la asignación y los cupos leen `leerConfigPorFacultad`, todos ven el mismo número.
- **Buscador al escribir:** componente nuevo `ui/SelectorBuscable`. Busca por nombre o correo sin importar tildes y se
  maneja con el teclado (↑ ↓ Enter Esc). Reemplaza los `<select>` de administrador de facultad, coordinadores y
  asesores; al elegir se agrega, sin botón «Agregar».
- **Franja granate** arriba de cada cuadro de facultad (respuesta 5). «Sin configurar» y «Cambios sin guardar» como
  etiquetas de atención (antes, borde y texto ámbar).
- **Sistema de diseño:**
  - opciones y carreras elegidas en `identidad`; títulos de sección en gris oscuro;
  - errores y avisos con `Aviso`; interruptor con el tono hecho;
  - «Guardar facultad» principal, «Descartar» y «Agregar todos» secundarios, «Quitar» enlace.
  - `clasesBoton` ganó el estilo de deshabilitado para todos los botones.

**Prueba** (superadministrador, 1440×900):

- PRUEBA-CONF-2027, Ingeniería:
  - tres buscadores (administrador, coordinador, asesor) y ningún botón de carreras en los asesores;
  - el buscador de asesores ofrece solo a Asesor Demo, el único de Ingeniería que falta (antes salían los de todas
    las facultades).
- C1-2027:
  - Mateo (asesor de Ingeniería) participa también en Empresariales; allí sale «de otra facultad».
  - Su cupo en Ingeniería se cambió a 4 y se guardó. En la base quedaron 4 en Ingeniería y en Empresariales, con las
    dos líneas de bitácora.
  - **Restaurado:** se borraron esas dos filas de cupo y las dos de bitácora (ids 14 y 15).
- Sin datos con cupos distintos en la base de desarrollo, el aviso de la fila no se vio en pantalla.
- `tsc` sin errores y lint limpio.

**Capturas:** `specs/capturas/cohortes/ch3-tarjeta-facultad.jpg`, `ch3-buscador-asesor.jpg`,
`ch3-cupo-unico-bitacora.jpg`.

## 9. Hecha: CH4 — Encabezado, indicadores y bitácora

**Cambios** (`components/configCohorte/ConfiguracionCohorte.tsx` y `DialogoJustificacion.tsx`):

- **Bitácora de 10 en 10** (`ui/PaginadorCliente`); el encabezado dice cuántos cambios hay. El punto de los cambios
  con justificación pasa a tono de atención (antes granate), con su explicación al pasar el ratón.
- **Aviso de inicio** con `Aviso`:
  - de espera, «La cohorte inicia el …», si aún no inicia;
  - de atención, «La cohorte inició el … · Los cambios piden justificación», si ya inició (antes, caja con borde
    granate).
- **Indicadores:** «Facultades configuradas» (si falta alguna) y «Avisos» (si hay) llevan franja y número del tono de
  atención (antes, ámbar suelto).
- **Copiar configuración de …** como botón secundario:
  - antes de iniciar, se confirma con `ui/DialogoConfirmar` en vez de `confirm()`. La ventana explica qué se copia y
    que se reemplazan las facultades ya configuradas, si las hay. Antes, con ninguna configurada, copiaba sin
    preguntar;
  - después de iniciar, sigue pidiendo la justificación.
  - Un error al copiar se muestra con `Aviso`.
- **Ventana de justificación** con el mismo estilo que `DialogoConfirmar`: encabezado neutro, botones del sistema y
  etiqueta asociada al campo (antes, encabezado granate y asterisco rojo).
- «Volver a Configuración de Cohortes» en `identidad` al pasar el ratón. Ya no queda `brand-red`, `amber-*` ni
  `red-*` en `components/configCohorte`.

**Prueba** (superadministrador, 1440×900):

- PRUEBA-CONF-2027 (por iniciar): aviso de espera; «5 cambios»; paginador «1–5 de 5 cambios».
- «Copiar configuración de C1-2027» abre la ventana nueva; se cerró con Esc sin copiar.
- C3-2026 Ejemplo (iniciada): aviso de atención; indicadores «1 de 5» y «Avisos» con la franja de atención.
- Ninguna cohorte de la base tiene más de 10 cambios, así que no se vio una segunda página.
- `tsc` sin errores y lint limpio. No se cambiaron datos.

**Capturas:** `specs/capturas/cohortes/ch4-encabezado-por-iniciar.jpg`, `ch4-encabezado-iniciada.jpg`,
`ch4-copiar-configuracion.jpg`.

**Bloque CH1–CH4 completo.**
