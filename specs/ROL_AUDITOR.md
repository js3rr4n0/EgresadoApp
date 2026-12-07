# Rol «Auditor»: expediente de los trabajos concluidos (7-dic-2026)

Origen: notas del usuario del 7-dic-2026. Piden un rol nuevo, «Auditor», con una sola función:

- una pantalla con los procesos (trabajos de graduación) **concluidos**;
- filtros en cascada **Cohorte → Facultad → Carrera**;
- por cada egresado, sus **datos importantes** y un botón **«Ver expediente»**;
- el expediente reúne **todos los documentos importantes del proceso**, los mismos de la pestaña «Documentos» de
  «Ver proceso» del coordinador (SC4 en `SEGUIMIENTO_COORDINADOR_AJUSTES.md`);
- el auditor no puede hacer nada más: **solo lee**.

Estado: **en implementación**. Preguntas respondidas (sección 2 y final de la sección 6). Entregas hechas al final del
documento.

## 1. Cómo funciona hoy

### 1.1 Roles, sesión y proxy

| Pieza | Hoy | Archivo |
|---|---|---|
| Roles en la base | `usuarios.rol` es texto con la restricción `rol_check`: `admin`, `decanato`, `coordinador`, `asesor`, `egresado`. Comprobado en la base de desarrollo: la restricción es la misma. Agregar un rol obliga a cambiarla con un script. | `src/lib/schema.ts` (tabla `usuarios`) |
| Alcance de un usuario | `usuarios.facultadId`, `carreraId`, `carrerasAsignadas` y `cohortesAsignadas`. El administrador de facultad (`decanato`) usa `facultadId` como su alcance; sin facultad no ve nada. | `src/lib/schema.ts`, `src/lib/permisos.ts` (`alcanceAdmin`) |
| Nombres en pantalla | `NOMBRE_ROL`: Superadministrador, Administrador de facultad, Coordinador, Asesor, Egresado. | `src/lib/rolesNombres.ts` |
| Sesión | JWT en la cookie `session` con `userId`, `rol`, `nombreCompleto` y `correo`. El tipo `UserRole` enumera los cinco roles y `getDashboardPath` da la página de inicio de cada uno. | `src/lib/session.ts` |
| Inicio de sesión | `login` crea la sesión y redirige con `getDashboardPath`. | `src/app/actions/auth.ts` |
| Proxy (Next 16, reemplaza al middleware) | `ROLE_PATHS` asigna un prefijo por rol (`/admin`, `/coordinador`, `/asesor`, `/egresado`). `admin` entra a todo; `decanato` entra a parte de `/admin` (`adminFacultadPuedeAbrir`) y a `/coordinador`. Cualquier otro rol que salga de su prefijo vuelve a su inicio. **Las rutas `/api/**` y `/informes/**` no pasan por el control de rol**: cada una revisa permisos por su cuenta. | `src/proxy.ts` |
| Menús | Cada panel tiene su `layout.tsx` con su menú: `/admin` usa `AdminSidebar`; el coordinador, el asesor y el egresado usan `DashboardHeader` con una lista `navItems`. `/decanato` quedó como redirección a `/admin` (C3). | `src/app/*/layout.tsx`, `src/components/DashboardHeader.tsx`, `src/components/AdminSidebar.tsx` |
| Creación de cuentas | El superadministrador crea usuarios en `/admin/usuarios` con `UserForm` (elige el rol de una lista) o por CSV. El administrador de facultad solo crea coordinadores y asesores de su facultad (`permitirGestion`). | `src/components/UserForm.tsx`, `src/app/actions/usuarios.ts`, `src/app/actions/csv.ts` |

### 1.2 La pestaña «Documentos» del coordinador (SC4)

`documentosDelProceso(propuestaId, etapas)` en `src/lib/procesoCoordinadorServidor.ts` arma los documentos en cuatro
grupos. La pinta `Documentos` en `src/components/coordinador/proceso/PestanasProceso.tsx`, dentro de
`/coordinador/seguimiento/[id]?pestana=documentos` (`PaginaProceso`).

| Grupo | Documento | Se abre en | Permiso que revisa hoy |
|---|---|---|---|
| Propuesta | Hoja oficial de la propuesta | `/coordinador/propuestas/[id]/imprimir` (reexporta la de `/admin`) | La página acepta `admin`, `decanato`, `coordinador`, `asesor` |
| | Carta de aceptación, propuesta aceptada (firmada), dictamen de la propuesta | `/api/coordinador/documento/[id]/[tipo]` | `puedeVerProceso` |
| Plan de trabajo | Plan (cronograma en pasantía; protocolo o plan en proyecto e investigación) | `/coordinador/propuestas/[id]/imprimir?ganttOnly=true` o `/coordinador/propuestas/[id]/plan`; Word en `/api/protocolo/[id]/word` | `puedeVerProceso`; el Word, `getDocumentoProtocolo` |
| | Plan de trabajo firmado, dictamen del plan | `/api/coordinador/documento/[id]/[tipo]` | `puedeVerProceso` |
| Ejecución | Informe de primer contacto (las tres modalidades) | No tiene página: solo estado y fecha | — |
| | Pasantía: informes mensuales; visita del asesor | `/informes/[informeId]/imprimir`, Word en `/api/informes/[id]/word`; `/informes/visita/[id]` | `getInformeCompilado`: dueño, asesor, `admin` o `coordinador` |
| | Proyecto e investigación: informes de período | `/coordinador/propuestas/[id]/informe-periodo?periodo=n` | `puedeVerProceso` |
| Informe final | Pasantía: el último informe mensual. Proyecto e investigación: informe final por capítulos y dictamen escrito | `/coordinador/propuestas/[id]/informe-final`, Word en `/api/informe-final/[id]/word` | `puedeVerProceso`; el Word, `getDocumentoInformeFinal` |

`puedeVerProceso` solo acepta `coordinador`, `admin` y `decanato`, y además exige que el proceso esté en su seguimiento
(`idsEnSeguimiento`). Ninguna de estas rutas deja entrar a un rol nuevo sin cambios.

Lo que la pestaña **no** muestra y podría ir al expediente:

- los documentos del egresado previos a la propuesta (`documentos_egresado`: servicio social, certificación de notas,
  pago del trabajo de graduación);
- las valoraciones de cierre (V3: empresa, asesor y egresado);
- la bitácora de eventos y el histórico (pestaña «Histórico»).

### 1.3 ¿Qué es un trabajo «concluido» hoy?

No hay un estado guardado. `propuestas.estado` termina en `en_ejecucion`; el código menciona `finalizada` en algunos
lugares, pero la restricción de la tabla no lo permite y nada lo escribe. Lo que sí existe es
`estadoInformeFinal(propuestaId, tipo)` en `src/lib/reglasCohorteServidor.ts`, que da `terminado: true` cuando el
**informe final está aprobado**:

- pasantía: el último informe mensual aprobado;
- proyecto e investigación con etapa «Informe final»: `informes_finales_ficha.estado = 'aprobado'`;
- sin esa etapa: el informe general del último período aprobado.

Es el mismo criterio del semáforo de finalización («Informe final aprobado»). En la base de desarrollo hay **dos**
trabajos que lo cumplen (una investigación y una pasantía), así que para las pruebas hará falta preparar más.

Los trabajos en equipo (proyecto e investigación) tienen varios egresados en `integrantes_proyecto`; el expediente es
del trabajo, y cada integrante aparece como una fila de la lista.

## 2. Respuestas del usuario (7-dic-2026)

| # | Pregunta | Respuesta |
|---|---|---|
| 1 | Qué es «concluido» | Por ahora, **informe final aprobado** (sección 1.3). Los aspectos de cierre de procesos se verán más adelante. |
| 2 | Facultades | Ve **todas** y las filtra. La cuenta no lleva facultad. |
| 3 | Quién crea la cuenta | Solo el **superadministrador**. |
| 4 | Descargas | **Solo descarga**, archivo por archivo. **No hay visor** de documentos ni descarga del expediente completo. |
| 5 | Datos del egresado | Solo de identificación: **nombre completo, carnet, carrera, modalidad del trabajo, asesor, coordinador asignado (si lo tuvo), fecha de inicio y fecha de conclusión**. |
| 6 | Qué entra al expediente | Solo estos documentos: **propuesta original, propuesta ajustada o aceptada, informe de primer contacto, dictámenes, plan de trabajo firmado, informes de período, informe final y otros dictámenes**. |
| 7 | Cohortes | El filtro solo ofrece **cohortes que ya cerraron**. |

Quedan fuera, por lo tanto: la carta de aceptación, el plan o cronograma generado, el informe de visita, los documentos
del egresado previos a la propuesta, las valoraciones, el histórico y la bitácora. Tampoco se registran las consultas
del auditor (la pregunta 6 original no lo pidió); se puede agregar luego.

## 3. Propuesta ajustada

### 3.1 El rol

- Nuevo valor `auditor` en `usuarios.rol` (script `scripts/crear_rol_auditor.ts` que cambia `rol_check`), en
  `UserRole`, en `NOMBRE_ROL` («Auditor»), en `getDashboardPath` y en `ROLE_PATHS` del proxy, con prefijo **`/auditor`**.
- El auditor solo entra a `/auditor/**`; cualquier otra ruta lo devuelve a `/auditor`. Las descargas salen de una sola
  ruta propia, `/api/auditor/expediente/[propuestaId]/[documento]`, con su guarda.
- Sin facultad ni carrera: ve toda la universidad.
- Solo el superadministrador lo ve en la lista de roles de `UserForm` y en `crearUsuario` (`permitirGestion` ya impide
  que el administrador de facultad cree otros roles). No entra a la carga por CSV.
- **Solo lectura**: ninguna acción del servidor acepta el rol `auditor`; la ruta de descarga solo hace `GET`.

### 3.2 Cohorte cerrada

Una cohorte está cerrada cuando ya pasó su **fin del período administrativo** (`periodos.fin_periodo_administrativo`,
fecha 6 de la cohorte, F1–F5), con la fecha de El Salvador (`hoyISOElSalvador`). Es la última fecha de la cohorte;
después de ella nadie puede seguir trabajando (F4). Ver pregunta A.

### 3.3 Pantalla `/auditor` — Trabajos concluidos

1. Filtros en cascada: **Cohorte** (solo cerradas, la más reciente primero, elegida por defecto) → **Facultad** (todas,
   o una) → **Carrera** (las de esa facultad). En la URL (`?cohorte=…&facultad=…&carrera=…`). Un buscador por nombre o
   carnet.
2. Una fila por egresado (en equipo, una por integrante; el expediente es el mismo):

   | Columna | De dónde sale |
   |---|---|
   | Nombre completo, carnet | `usuarios` del egresado o integrante |
   | Carrera | `usuarios.carreraId` → `carreras` (con su título, `tituloCarrera`) |
   | Modalidad | `propuestas.tipo`: Pasantía, Proyecto, Investigación |
   | Asesor | `propuestas.asesorId` |
   | Coordinador | `propuestas.coordinadorId`; si no tuvo, «Sin coordinador» |
   | Fecha de inicio | Inicio de la ejecución: el paso a `en_ejecucion` en `historial_estados` (F3b) |
   | Fecha de conclusión | Aprobación del informe final (`estadoInformeFinal().aprobadoEn`) |
   | | Botón «Ver expediente» |

3. Contador «N trabajos concluidos», paginación (`Paginacion`) y estado vacío explicado («Esta cohorte no tiene
   trabajos concluidos en esa carrera»).

### 3.4 Pantalla `/auditor/expediente/[propuestaId]` — Expediente

Arriba, los mismos datos de identificación (con los integrantes si es en equipo). Debajo, la lista de documentos, cada
uno con su fecha y un solo botón **«Descargar»**. Lo que no exista sale como «No se entregó», sin botón.

| Documento | Pasantía | Proyecto e investigación | Formato de la descarga |
|---|---|---|---|
| Propuesta original | Hoja oficial de la propuesta | Igual | **No existe archivo hoy** (ver 3.5) |
| Propuesta ajustada o aceptada | `documentos_propuesta` tipo `propuesta_aceptada` | Igual | El archivo subido |
| Informe de primer contacto | `informes_primer_contacto` (enviado) | Igual | **No existe archivo hoy**: solo datos en la tabla |
| Dictamen de la propuesta | `dictamen_propuesta` | Igual | El archivo subido |
| Plan de trabajo firmado | `plan_trabajo_firmado` | Igual | El archivo subido |
| Dictamen del plan de trabajo | `dictamen_plan_trabajo` | Igual | El archivo subido |
| Informes de período | Informes mensuales #1 … #n-1 | Informes del período 1 … n | Pasantía: Word que ya existe (`generarInformeWord`). Proyecto e investigación: **no hay Word** del informe de período |
| Informe final | Último informe mensual | Informe final por capítulos (o el informe del último período si la ficha no tiene esa etapa) | Word que ya existe (`generarInformeWord`, `generarInformeFinalFichaWord`) |
| Otros dictámenes | — | Dictamen escrito del informe final (`informes_finales_ficha.comentario_final`) | **Solo es texto**: se arma un Word corto |

Los archivos subidos se envían con `Content-Disposition: attachment` y un nombre legible
(`Dictamen_propuesta_<carnet>.pdf`), para que se descarguen y no se abran en el navegador.

### 3.5 Lo que hay que generar

Tres documentos no existen como archivo y hay que armarlos en Word con la librería `docx` (la misma de los informes):

- **Propuesta original.** Hoy no se guarda una copia de la propuesta tal como se envió la primera vez: la hoja oficial
  (`/admin/propuestas/[id]/imprimir`) siempre muestra el contenido actual, que en un trabajo concluido ya es la versión
  corregida. Ver pregunta B.
- **Informe de primer contacto**: un Word con lo que registró el asesor (contacto previo, cita, objetivos, acuerdos,
  resultado de la validación de actividades y su justificación, fecha de envío y cumplimiento).
- **Informe de período de proyecto e investigación**: un Word con lo que hoy muestra
  `/coordinador/propuestas/[id]/informe-periodo` (reutilizando `lib/fichas/informePeriodo.ts`).
- **Dictamen del informe final**: un Word de una página con el texto del asesor, el trabajo y la fecha.

### 3.6 Guarda

`puedeVerExpediente(propuestaId)` en `src/lib/expedienteAuditorServidor.ts`: sesión con rol `auditor` y trabajo
concluido de una cohorte cerrada. No se tocan `puedeVerProceso`, `getInformeCompilado`, `getDocumentoProtocolo` ni
`getDocumentoInformeFinal`: la ruta del auditor arma los documentos con las mismas funciones internas, después de su
propia guarda. Así ninguna pantalla de otro rol queda abierta para el auditor.

## 4. Diseño

Sistema de diseño aprobado (`specs/SISTEMA_DISENO.md` §7): granate solo en el encabezado, «Descargar» como botón
secundario, etiquetas de tono `hecho` para lo entregado y `espera` para «No se entregó», nada que lata, sin emojis.

## 5. Entregas

| Entrega | Qué incluye | Archivos principales |
|---|---|---|
| **AU1. El rol** | Script `crear_rol_auditor.ts` (cambia `rol_check`); `UserRole`, `NOMBRE_ROL`, `getDashboardPath`, `ROLE_PATHS`; layout `/auditor` con menú de un elemento y página vacía; el superadministrador crea la cuenta en `/admin/usuarios`; cuenta de prueba documentada en `DEMO_AJUSTES_3DIC.md`; prueba de que el auditor no entra a `/admin`, `/coordinador`, `/asesor`, `/egresado` ni a `/informes`. | `schema.ts`, `session.ts`, `rolesNombres.ts`, `proxy.ts`, `UserForm.tsx`, `actions/usuarios.ts`, `app/auditor/*` |
| **AU2. Lista de concluidos** | `cohortesCerradas()` y `trabajosConcluidos({ cohorte, facultad, carrera, buscar, pagina })`; filtros en cascada en la URL; tabla con los datos de 3.3; paginación y estado vacío. Datos de prueba: script `scripts/demo_auditor.ts` que deja algunos trabajos concluidos en una cohorte cerrada, con `--restaurar`. | `lib/expedienteAuditorServidor.ts`, `app/auditor/page.tsx`, `components/auditor/*` |
| **AU3. Expediente y descargas de archivos** | Página del expediente con los datos y la lista de documentos de 3.4; guarda `puedeVerExpediente`; ruta `/api/auditor/expediente/[id]/[documento]` para los archivos subidos (propuesta aceptada, dictámenes, plan firmado) y los Word que ya existen (informes mensuales, informe final). | `app/auditor/expediente/[id]/page.tsx`, `app/api/auditor/expediente/[id]/[documento]/route.ts` |
| **AU4. Documentos que hay que generar** | Los Word de 3.5: propuesta original (según la pregunta B), informe de primer contacto, informes de período de proyecto e investigación y dictamen del informe final. | `lib/expedienteWord.ts`, la ruta de AU3 |

Cada entrega se prueba en el navegador integrado sobre `localhost:3000`, deja una sección «AUn hecha» en este documento
con capturas en `specs/capturas/auditor/`, y se corre `tsc`, el lint de los archivos tocados y
`scripts/fichas/verificar_fichas.ts`.

## 6. Preguntas que quedan

A. **¿Cuándo está «cerrada» una cohorte?** Propuesta: cuando pasó su fin del período administrativo (fecha 6). ¿O
   basta con que pase el fin del período técnico (fecha 5, `max_aprobacion_final`)? Con la fecha 6, un trabajo que
   concluyó en junio no le aparece al auditor hasta que cierre toda su cohorte.

B. **«Propuesta original».** No existe una copia de la versión enviada la primera vez; la hoja oficial siempre muestra
   el contenido actual. Opciones:
   1. *(recomendada)* Desde ahora guardar una copia congelada de la propuesta en su primer envío al asesor, y para las
      propuestas anteriores descargar la hoja oficial actual marcada «Versión final (no se guardó la original)».
   2. Llamar a la hoja oficial actual «Propuesta (versión final)» y no ofrecer la original.
   ¿Y la descarga en Word sirve, o la propuesta debe ir en PDF? (Los informes ya salen en Word; el PDF del navegador
   necesitaría otra herramienta en el servidor.)

### Respuestas (7-dic-2026)

- **A.** La cohorte está cerrada **al terminar el período administrativo** (fecha 6, `fin_periodo_administrativo`).
- **B.** Se acepta la recomendación: desde ahora se guarda una copia congelada de la propuesta en su primer envío al
  asesor; para las anteriores se descarga la versión actual marcada «Versión final (no se guardó la original)». Todas
  las descargas generadas van **en Word**. La copia congelada se agrega en AU4.

## AU1 hecha (7-dic-2026)

**Qué se hizo**

- `scripts/crear_rol_auditor.ts`: cambia `rol_check` para aceptar `auditor`. **Ya corrió en la base de desarrollo.**
  En la base principal hay que correrlo antes de publicar (con `--confirmo-base-principal`).
- `schema.ts` (`rol_check`), `session.ts` (`UserRole` y `getDashboardPath` → `/auditor`), `rolesNombres.ts`
  (`NOMBRE_ROL.auditor = "Auditor"`, lista `ROLES`, que ahora usan `UserForm`, `EditUserForm` y `UsuariosTable`).
- `proxy.ts`: prefijo `/auditor`. El auditor que pide cualquier otra página (incluidas `/informes/**`, que no estaban
  bajo ningún prefijo) vuelve a `/auditor`; los archivos de `/public` (el logo) sí se sirven.
- `app/auditor/layout.tsx` y `page.tsx`: encabezado con el menú «Trabajos concluidos», sin campana de notificaciones
  (`DashboardHeader` tiene la opción `sinNotificaciones`), y una página provisional hasta AU2.
- `actions/usuarios.ts`: `permitirGestion` rechaza un rol que no esté en `ROLES`. El administrador de facultad sigue
  sin poder crear auditores (solo coordinadores y asesores); el auditor no tiene facultad ni carrera.
- `actions/planTrabajo.ts`: `getPlanTrabajo` rechaza al auditor. **Hallazgo:** esa función le da lectura a cualquier
  rol que no sea egresado ni asesor, sin revisar el alcance; por eso el auditor podía descargar el Word del protocolo
  (`/api/protocolo/[id]/word`), el del informe final (`/api/informe-final/[id]/word`) y las figuras
  (`/api/figuras/[id]`) de cualquier propuesta. Con el cambio los tres responden 403 al auditor.
- Cuenta de prueba `auditor@uni.test` (contraseña de las cuentas de prueba), agregada a `fichas/DEMO_AJUSTES_3DIC.md`.

**Probado en el navegador** (`localhost:3000`)

- Como `admin@uni.test`, en *Usuarios → Nuevo usuario* aparece «Auditor» en la lista de roles; al elegirlo se ocultan
  facultad y carrera. La cuenta se creó y sale en la tabla con el rol «AUDITOR» y en el filtro de roles.
  Captura: `capturas/auditor/au1-crear-cuenta.jpg`.
- Como `auditor@uni.test`, el inicio de sesión lleva a `/auditor`. Captura: `capturas/auditor/au1-panel-auditor.jpg`.
- Desde la sesión del auditor, todas estas rutas terminan en `/auditor`: `/admin`, `/admin/usuarios`, `/coordinador`,
  `/coordinador/propuestas/73/imprimir`, `/asesor`, `/egresado`, `/decanato`, `/informes/1/imprimir`,
  `/informes/visita/85`, `/login` y `/`. El logo se sirve.
- Rutas `/api` con la sesión del auditor: documento del coordinador (403), Word de informe mensual (403), Word del
  protocolo (403), Word del informe final (403), figuras (403).

**Comprobaciones:** `tsc` sin errores; lint de los archivos tocados sin errores nuevos (quedan 3 `any` que ya estaban en
`actions/usuarios.ts`); `verificar_fichas` «Todo en orden».

**Para revisar fuera de esta entrega**

- `getPlanTrabajo` sigue dando lectura sin alcance a coordinadores y administradores de facultad de cualquier facultad.
- `deleteFacultad` y `deleteCarrera` (`actions/facultades.ts`) no revisan la sesión ni el rol.

## AU2 hecha (7-dic-2026)

**Qué se hizo**

- `src/lib/expedienteAuditorServidor.ts`:
  - `cohortesCerradas()`: las cohortes cuyo fin del período administrativo ya pasó (fecha de El Salvador), la más
    reciente primero.
  - `egresadosConcluidos(periodoId)`: los trabajos de la cohorte con el informe final aprobado
    (`estadoInformeFinal().terminado`), una fila por egresado (líder e integrantes aceptados). Trae carrera y facultad
    del egresado, modalidad, asesor, coordinador (o ninguno), inicio (primer paso a «en ejecución» en el historial) y
    conclusión (aprobación del informe final), y los compañeros de equipo. Si la cohorte no está cerrada, devuelve [].
  - `filtrarConcluidos`: facultad y carrera del egresado, y búsqueda por nombre (sin tildes) o carnet.
  - `facultadesFiltro()`, `carrerasFiltro(facultad)` (incluye las carreras de sede, como Ilobasco).
  - `puedeVerExpediente(propuestaId)`: auditor y trabajo concluido en cohorte cerrada. Ya protege la página del
    expediente.
- `src/lib/auditor.ts`: `hrefAuditor`, la URL de la lista con sus filtros (pura, para cliente y servidor).
- `src/components/auditor/FiltrosAuditor.tsx`: Cohorte → Facultad → Carrera y «Nombre o carnet». Viven en la URL
  (`?cohorte=&facultad=&carrera=&buscar=&pagina=`). Cambiar la cohorte limpia facultad y carrera; cambiar la facultad
  limpia la carrera; la carrera queda desactivada hasta elegir facultad.
- `src/app/auditor/page.tsx`: la lista. Por defecto, la cohorte cerrada más reciente; una cohorte abierta en la URL
  cae en esa misma. Muestra cuántos egresados hay, en qué cohorte y cuándo cerró; tabla con egresado (nombre, carnet y
  compañeros de equipo), carrera, modalidad, asesor, coordinador («Sin coordinador» si no tuvo), inicio, conclusión y
  «Ver expediente»; paginación de 20 y estados vacíos («No hay cohortes cerradas», «No hay trabajos concluidos…»,
  «Ningún egresado coincide…»).
- `src/app/auditor/expediente/[propuestaId]/page.tsx`: provisional hasta AU3, ya con la guarda (404 si no corresponde).

**Datos de prueba:** `scripts/demo_auditor.ts` (solo en desarrollo; **ya se corrió**). Crea la cohorte cerrada
`DEMO-AUDITOR-2026` (cerró el 20-nov-2026) con seis egresados de prueba (`*@auditor-demo.test`):

| Propuesta | Egresado | Facultad · carrera | Modalidad | Sale en la lista |
|---|---|---|---|---|
| 97 | Laura Méndez | Ingeniería · Sistemas Informáticos | Pasantía | Sí |
| 98 | Carlos Hernández | Ingeniería · Desarrollo de Software | Pasantía, sin coordinador | Sí |
| 99 | Sofía Ramírez | Salud · Enfermería | Investigación individual | Sí |
| 100 | Diego Castillo y Valeria Orellana | Empresariales · Mercadeo | Proyecto en equipo | Sí, una fila por integrante |
| 101 | Mario Flores | Humanidades · Ciencias Jurídicas | Pasantía con el informe final enviado, sin aprobar | No |

Para deshacerlo: `npx tsx --env-file=.env.local scripts/demo_auditor.ts --restaurar`. Además, en `C1-2026` (cerrada el
4-nov-2026) sale la pasantía 66, que ya existía.

**Probado en el navegador** (`localhost:3000`, como `auditor@uni.test`, ventana de 1280 × 800)

- Sin filtros: 5 egresados en DEMO-AUDITOR-2026; la propuesta 101 no aparece. Captura:
  `capturas/auditor/au2-lista-cohorte.jpg`.
- Facultad de Ingeniería: 2 egresados; la carrera se activa con las de esa facultad. Ingeniería en Sistemas: 1
  (Laura Méndez). Captura: `capturas/auditor/au2-filtro-carrera.jpg`.
- Salud · Nutrición: estado vacío. Búsqueda «castillo» y «2021OM» (carnet): 1 cada una. Cohorte C1-2026: 1 (66).
  `?cohorte=11` (DEMO-2026, abierta) muestra la cohorte cerrada más reciente. `?carrera=1` sin facultad se ignora.
- «Ver expediente» de 97, 100 y 66 abre la página provisional; `/auditor/expediente/101` (sin concluir) y `/73`
  (cohorte abierta) dan 404.

**Comprobaciones:** `tsc` sin errores; lint de los archivos nuevos sin avisos; `verificar_fichas` «Todo en orden».

## AU3 hecha (7-dic-2026)

**Qué se hizo**

- `src/lib/expedienteAuditorServidor.ts`:
  - `documentosExpediente(propuestaId)`: los documentos de la respuesta 6 en cuatro grupos (Propuesta, Plan de trabajo,
    Ejecución, Informe final y otros dictámenes). Cada uno sale como **Entregado** (se descarga), **Entregado ·
    descarga en preparación** (existe pero su Word llega en AU4), **No se entregó** o **No aplica** (primer contacto sin
    supervisor). Un archivo cuya dirección no es un archivo guardado (algunas propuestas viejas guardan la dirección de
    una página) sale como «No se entregó» con la nota «El archivo no quedó guardado en el sistema».
  - `datosExpediente(propuestaId)`: título, cohorte y los datos de identificación de cada integrante (el líder
    primero).
- `src/app/api/auditor/expediente/[propuestaId]/[documento]/route.ts`: la única descarga del auditor. Revisa
  `puedeVerExpediente`, acepta solo las claves que la lista ofrece como «Entregado» y responde siempre como adjunto
  (`Content-Disposition: attachment`), con nombres como `Dictamen_de_la_propuesta_2021MC101.pdf` o
  `Informe_mensual_2_2021MC101.docx`. Sirve:
  - los archivos subidos (propuesta aceptada, dictamen de la propuesta, plan firmado, dictamen del plan);
  - en pasantía, los informes mensuales y el informe final en el Word que ya existía (`generarInformeWord`);
  - en proyecto e investigación, el informe final por capítulos en su Word (`generarInformeFinalFichaWord`).
- `src/app/auditor/expediente/[propuestaId]/page.tsx`: el expediente. Arriba, modalidad, cohorte y título; asesor,
  coordinador («Sin coordinador»), inicio y conclusión; y cada egresado con carnet y carrera. Debajo, «N de M se
  pueden descargar» y los grupos de documentos con su estado, su fecha, su formato y «Descargar». Sin visor.
- **Permisos (cambio respecto de la sección 3.6):** para no copiar el armado de los informes, `getInformeCompilado` y
  `getPlanTrabajo` aceptan al auditor **solo** si `puedeVerExpediente` da verdadero (trabajo concluido en cohorte
  cerrada). Para que no descargue por otro lado, las rutas compartidas `/api/informes/[id]/word`,
  `/api/protocolo/[id]/word` y `/api/informe-final/[id]/word` responden 403 al auditor siempre.
- `scripts/demo_auditor.ts` ahora agrega PDF de prueba (propuesta aceptada, dictámenes, plan firmado), informe de
  primer contacto, informes de período y el plan de trabajo (copiado del de las propuestas 71 y 76, porque el Word del
  informe final lo necesita). Los números de propuesta cambian en cada ejecución; hoy son **107** (Laura, pasantía),
  **108** (Carlos, pasantía sin supervisor ni dictamen del plan), **109** (Sofía, investigación), **110** (Diego y
  Valeria, proyecto) y **111** (Mario, sin concluir).

**Probado en el navegador** (`localhost:3000`, como `auditor@uni.test`)

- Expediente de la pasantía (107/102): 9 de 11 descargables. Captura `capturas/auditor/au3-expediente-pasantia.jpg`.
- Expediente del proyecto en equipo (110): dos egresados, 5 de 13 descargables (los informes de período, el primer
  contacto, la propuesta original y el dictamen final esperan su Word de AU4). Capturas
  `au3-expediente-equipo.jpg` y `au3-expediente-equipo-documentos.jpg`.
- Pasantía 108: «Sin coordinador», dictamen del plan «No se entregó», primer contacto «No aplica». Captura
  `au3-expediente-no-entregado.jpg`.
- Descargas: PDF de propuesta aceptada, dictamen del plan y plan firmado (200, adjunto, unos 3 KB); Word de informe
  mensual #1, #2 y final de pasantía; Word del informe final del proyecto (110) y de la investigación (109) (200, unos
  600 KB). La primera descarga tarda mientras el servidor compila la ruta.
- Rechazos: documento «por generar» o no entregado → 404; clave inventada → 400; trabajo sin concluir (111/106) y de
  cohorte abierta (73) → 403; las tres rutas compartidas de Word → 403.

**Comprobaciones:** `tsc` sin errores; lint de los archivos nuevos y tocados sin avisos; `verificar_fichas` «Todo en
orden».

**Queda para AU4:** el Word de la propuesta original (con la copia congelada al primer envío), del informe de primer
contacto, de los informes de período de proyecto e investigación y del dictamen del informe final.

## AU4 hecha (7-dic-2026)

**Qué se hizo**

- Tabla nueva `propuestas_originales` (`propuesta_id` único, `datos` en JSON, `enviada_en`). Se crea con
  `scripts/crear_propuestas_originales.ts`.
- Al **enviar por primera vez** una propuesta (`src/app/actions/propuestas.ts`), se guarda una copia congelada: título,
  modalidad, egresados, asesor, empresa y supervisor, detalles (problema, justificación, alcance, objetivos) y
  actividades.
  - Los reenvíos tras observaciones no la tocan.
  - Si la copia falla, el envío sigue igual.
- `src/lib/expedienteWord.ts` (solo servidor) arma los Word que faltaban. Todos llevan el logo y el encabezado de la
  universidad, igual que los demás Word.
  - **Propuesta original.** Usa la copia congelada, marcada «Propuesta original: copia guardada al enviarla por primera
    vez». Si no hay copia (propuestas enviadas antes de AU4), usa la versión actual, marcada «Versión final (no se
    guardó la original)». En el expediente lo avisa una nota bajo el documento.
  - **Informe de primer contacto.**
  - **Informes de período** de proyecto e investigación: actividades y avance por objetivo del período. No lleva el
    Gantt ni las imágenes de evidencia.
  - **Dictamen del informe final.**
- `documentosExpediente` ya no tiene el estado «por generar». Esos documentos salen como «Entregado» con formato Word
  cuando el trabajo los tiene.
- La ruta `/api/auditor/expediente/[id]/[documento]` los genera al descargarlos, con la misma guarda que AU3. Los
  nombres de archivo llevan el carnet, por ejemplo `Informe_del_periodo_2_2021CR104.docx`.
- `scripts/demo_auditor.ts`:
  - Agrega actividades a la pasantía de Laura y detalles al proyecto de Diego.
  - Congela las dos propuestas. A la de Laura le cambia el título después, para ver la diferencia.
  - Se corre con `--conditions=react-server`.
  - Números de hoy: **112** (Laura), **113** (Carlos, sin copia), **114** (Sofía, investigación), **115** (Diego y
    Valeria) y **116** (Mario, sin concluir).

**Probado en el navegador** (`localhost:3000`, como `auditor@uni.test`)

- Pasantía 112: 11 de 11 descargables. Captura `capturas/auditor/au4-expediente-pasantia-completo.jpg`.
  - El título en pantalla es el ajustado; el Word de la propuesta original trae el título del primer envío.
- Proyecto 115: 13 de 13 descargables (primer contacto, 5 informes de período, informe final y dictamen). Captura
  `au4-expediente-equipo-ejecucion.jpg`.
- Pasantía 113 (sin copia congelada): nota «No se guardó la copia del primer envío: se descarga la versión final».
  El Word trae la marca «Versión final». Captura `au4-propuesta-sin-copia.jpg`.
- Descargas Word, todas con respuesta 200, como adjunto y de unos 600 KB:
  - propuesta original de 112, 113 y 115;
  - primer contacto de 112;
  - período 1 de 114 y período 2 de 115;
  - dictamen final de 114.
- Rechazo: trabajo sin concluir (116), 403.

**Comprobaciones:**

- `tsc` sin errores.
- Lint de los archivos nuevos y tocados sin avisos. En `actions/propuestas.ts` quedan los `any` de antes, ninguno en
  las líneas nuevas.
- `verificar_fichas` «Todo en orden».

**Antes de publicar, en la base principal:** correr `scripts/crear_rol_auditor.ts` y
`scripts/crear_propuestas_originales.ts`.
