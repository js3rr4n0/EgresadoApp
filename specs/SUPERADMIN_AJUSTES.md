# Ajustes del superadministrador (notas del 8-dic-2026)

Revisión pantalla por pantalla del usuario Superadministrador. Esta primera parte cubre el menú y las pestañas 2 a 5:
Facultad y Carreras, Carga Masiva, Usuarios y Asesores. Las demás pestañas llegarán en otras notas.

Todo lo nuevo usa el sistema de diseño aprobado (specs/SISTEMA_DISENO.md §7): granate solo para la identidad, estados
con sus tonos, un solo botón principal por tarjeta y sin emojis.

## 1. Lo que pidió el usuario

### Menú (orden y nombres)

| # | Pestaña | Hoy se llama |
|---|---------|--------------|
| 1 | Dashboard | igual |
| 2 | Facultad y Carreras | Facultades y Carreras |
| 3 | Carga Masiva | igual (hoy va en el lugar 12) |
| 4 | Usuarios | igual |
| 5 | Asesores | igual |
| 6 | Configuración de cohortes | Configuración de Cohortes |
| 7 | Plantillas de Propuestas | Editar Bloques Propuestas |
| 8 | Gestión de Empresas | igual |
| 9 | Gestión de Propuestas | Propuestas |
| 10 | Solicitudes | igual |
| 11 | Seguimiento de Cohortes | igual (hoy va en el lugar 6) |
| 12 | Notificaciones por Correo | Notificaciones por correo |
| 13 | Vista Coordinador | igual |

El administrador de facultad sigue viendo solo sus secciones, en el mismo orden.

### Pestañas

- **2. Facultad y Carreras:** revisar el diseño y paginar la tabla «Código / Carrera y Facultad».
- **3. Carga Masiva:** revisar el diseño.
- **4. Usuarios:**
  - revisar el diseño;
  - los filtros de facultad y carrera no están sincronizados;
  - agregar paginado y un botón para copiar el correo;
  - no se debe poder eliminar usuarios;
  - pedir confirmación en una ventana al deshabilitar o habilitar;
  - revisar el diseño de «Agregar usuario» y «Editar usuario»;
  - en el formulario, primero los datos personales (nombre, correo, contraseña temporal), luego el rol, y según el rol:

| Rol | Qué se pide |
|-----|-------------|
| Superadministrador | Nada más (ya es así). |
| Administrador de facultad | Facultad, obligatoria. Sin carrera ni cohortes: eso se configura en «Configuración de cohortes». |
| Asesor | Puede trabajar para una o varias facultades. El selector de carreras está bien, pero con todas marcadas desde el inicio. |
| Egresado | Facultad y carrera, obligatorias. |
| Auditor | Nada más (ya es así). |

- **5. Asesores:**
  - filtrar por facultad, no por carrera;
  - mostrar en la tabla las facultades del asesor, no las carreras;
  - paginar la tabla y «Procesos asesorados» (en el detalle);
  - botón para copiar el correo;
  - no se puede eliminar.

## 2. Lo que encontré en el código

- **Menú** (`src/components/AdminSidebar.tsx`): el orden y los nombres salen de una sola lista, así que el cambio es
  sencillo.
- **Filtros de Usuarios** (`src/components/UsuariosTable.tsx`): el filtro de carrera siempre ofrece todas las carreras
  de todos los usuarios, aunque se haya elegido una facultad. Además, solo mira la carrera del egresado, no las
  carreras asignadas a coordinadores y asesores. Por eso parecen no estar sincronizados.
- **Usuarios en general:**
  - no tiene paginado: carga todos los usuarios de una vez;
  - la confirmación es el cuadro del navegador (`confirm`) y los errores salen con `alert`;
  - hay un botón Eliminar (solo para el superadministrador) que borra de verdad. Si el usuario tiene propuestas, falla y
    sugiere desactivarlo.
- **Diseño de Usuarios y del formulario:** insignias índigo y verde azulado, el nombre en granate y un emoji en la
  columna Carrera.
- **Asesores** (`src/components/asesores/TablaAsesores.tsx`):
  - ya pide confirmación al deshabilitar (`DialogoEstadoAsesor`) y no tiene botón Eliminar;
  - no tiene paginado, ni tampoco «Procesos asesorados» en el detalle;
  - el filtro y la columna son de carreras.
- **El asesor tiene una sola facultad** (`usuarios.facultad_id`) y una lista de carreras (`carreras_asignadas`). Varias
  pantallas buscan asesores por esa única facultad:
  - la lista de asesores que se pueden asignar cuando la cohorte no tiene configuración (`asignacionServidor.ts`);
  - la lista del coordinador (`actions/coordinador.ts`);
  - lo que ve el administrador de facultad en Usuarios y Asesores;
  - el número de asesores en el Dashboard.

  Para que trabaje en varias facultades, propongo que **sus facultades salgan de sus carreras**: cada carrera es de una
  facultad o se ofrece también en una sede, como Ilobasco. Así no hace falta una tabla nueva.

### ¿Para qué es «Historial de Cohortes»?

Es un campo antiguo (`usuarios.cohortes_asignadas`), anterior a «Configuración de cohortes». Servía para anotar a mano
en qué ciclos trabajaba un asesor o un administrador de facultad. Hoy no decide nada del proceso:

- solo se muestra en la columna Cohorte de Usuarios y en su filtro;
- impide borrar una cohorte si alguien la tiene anotada.

Quién trabaja en cada cohorte se decide en «Configuración de cohortes» (`cohorte_participantes`). Eso es lo que usan la
asignación de asesores, los cupos y el seguimiento. Además, «Asesores» ya calcula sus cohortes de los procesos reales.

**Propuesta:** quitarlo de Agregar y Editar usuario. En la columna Cohorte de Usuarios, mostrar para coordinadores y
asesores las cohortes en las que participan según «Configuración de cohortes». El dato viejo se deja en la base, sin
usarlo.

## 3. Entregas

### U1. Menú, Facultad y Carreras, y Carga Masiva

- Menú con el orden y los nombres de la tabla de arriba. Los títulos de cada página se cambian para que coincidan.
- Facultad y Carreras: diseño del sistema (neutros, estado con su tono, un botón principal) y la tabla de carreras con
  buscador y 20 por página.
- Carga Masiva: diseño del sistema, sin cambiar cómo valida ni cómo guarda.

### U2. Tabla de Usuarios

- Diseño del sistema: nombre en negro, rol y estado con sus tonos, sin emojis.
- Filtros sincronizados:
  - al elegir una facultad, el filtro de carrera solo ofrece las carreras de esa facultad (y de sus sedes);
  - el filtro de carrera también encuentra a coordinadores y asesores por sus carreras asignadas.
- Paginado de 25 por página, con el total («120 usuarios, 1–25»). Los filtros vuelven a la página 1.
- Botón «Copiar correo» junto a cada correo, con el aviso «Copiado».
- Sin botón Eliminar. La acción `eliminarUsuario` deja de borrar y responde que se deshabilite.
- Deshabilitar o habilitar abre una ventana de confirmación del sistema de diseño. Dice qué pasa: no podrá entrar, sus
  procesos siguen y se puede volver a habilitar. Para un asesor se usa la misma ventana que ya existe en Asesores (con
  sus procesos en curso).

### U3. Agregar y Editar usuario

- Orden: datos personales (nombre, correo y contraseña temporal; en Editar, la contraseña es opcional) → rol → los
  campos del rol.
- Campos por rol, también validados en el servidor:
  - Superadministrador y Auditor: nada más.
  - Administrador de facultad: facultad obligatoria; sin carreras ni cohortes.
  - Asesor: facultades y carreras (ver U4).
  - Egresado: facultad o sede y carrera, obligatorias; la carrera se filtra por la facultad elegida. Carnet y cohorte
    siguen como hoy.
  - Coordinador: ver la pregunta 1.
- Se quita «Historial de Cohortes». La columna Cohorte de Usuarios muestra la cohorte del egresado y, para coordinadores
  y asesores, las cohortes de «Configuración de cohortes».
- Diseño del sistema: un solo botón principal («Guardar usuario»), sin índigo ni verde azulado.

### U4. Asesor en varias facultades

- En el formulario, el asesor elige una o varias facultades con casillas. Al marcar una, todas sus carreras aparecen
  marcadas, y se pueden desmarcar las que no atiende. Al desmarcar una facultad, se quitan sus carreras.
- Se guardan sus carreras. `facultad_id` queda con la primera facultad, para no romper lo que todavía lo lee.
- Un helper `facultadesDelAsesor` (carreras → facultades, con sedes) se usa en:
  - la asignación sin configuración de cohorte;
  - la lista de asesores del coordinador;
  - lo que ve el administrador de facultad en Usuarios y Asesores (lo ve si atiende alguna carrera de su facultad,
    pero solo puede editarlo si su facultad principal es la suya; ver la pregunta 4);
  - el número de asesores en el Dashboard.
- Script `scripts/revisar_facultades_asesores.ts`: muestra los asesores sin carreras (quedarían sin facultad) para
  completarlos. No cambia nada solo.

### U5. Asesores

- Filtro por facultad en lugar de carrera. La columna «Carreras» pasa a «Facultades»; las carreras se ven en el detalle.
- Paginado de 25 por página en la tabla y de 10 en «Procesos asesorados» del detalle.
- Botón «Copiar correo» en la tabla y en el detalle.
- Sin eliminar (hoy ya no hay botón; se confirma que tampoco aparezca en el detalle).

Orden sugerido: U1 → U2 → U3 → U4 → U5. U4 va antes de U5 porque la columna Facultades necesita el helper.

## 4. Preguntas (respondidas el 8-dic-2026)

**Respuestas:**

1. Coordinador: solo la facultad. Sus carreras se definen al configurar la cohorte; en su estado base coordina todas
   las carreras de su facultad, así que no se le piden carreras. Con esto, en U3 el coordinador pide facultad
   obligatoria y nada más, y se guarda sin carreras asignadas (= todas).
2. Historial de Cohortes: quitarlo.
3. Carrera principal del asesor: quitarla.
4. Asesor compartido: el administrador de otra facultad solo lo ve; no lo edita ni lo deshabilita.

**Preguntas como se hicieron:**

1. **Coordinador:** no aparece en tu lista de roles. ¿Se queda como hoy (facultad obligatoria y las carreras que
   coordina, con todas marcadas al inicio, igual que el asesor)? ¿O también su facultad y sus carreras se configuran
   solo en «Configuración de cohortes», como el administrador de facultad?
2. **Historial de Cohortes:** ¿de acuerdo con quitarlo y mostrar en su lugar las cohortes de «Configuración de
   cohortes»?
3. **Carrera principal del asesor:** hoy el asesor tiene una «Carrera principal (opcional)» además de sus carreras
   asignadas. Propongo quitarla, porque con las carreras asignadas basta. ¿De acuerdo?
4. **Administrador de facultad y asesores compartidos:** si un asesor trabaja en Economía y en Ingeniería, ¿el
   administrador de Ingeniería puede editarlo y deshabilitarlo, o solo verlo? Propongo que solo lo vea: si lo
   deshabilita, también lo quita de la otra facultad.

## 5. Hecha U1 (8-dic-2026, sin commit)

- **Menú** (`AdminSidebar.tsx`): el orden y los nombres de la tabla de §1. Los títulos de Plantillas de Propuestas
  (antes «Fichas de trabajos de graduación») y Configuración de cohortes se cambiaron para que coincidan.
- **Componentes nuevos del sistema de diseño**, que también usarán U2 y U5:
  - `components/ui/PaginadorCliente.tsx`: paginado de tablas que se filtran en el navegador (`paginarLista`), con
    «1–20 de 38 carreras», Anterior / Siguiente y los números;
  - `components/ui/DialogoConfirmar.tsx`: ventana de confirmación en lugar del `confirm()` del navegador. Muestra el
    error sin cerrarse y se cierra con Esc.
- **Facultad y Carreras** (`FacultadesManager.tsx`):
  - las dos tarjetas, una sobre otra, con neutros y el estado con su tono (Activa / Inactiva);
  - los formularios se abren con «Agregar facultad» o «Agregar carrera», el único botón principal de cada tarjeta;
  - Editar y Eliminar son enlaces de texto, y Eliminar pide confirmación en la ventana nueva;
  - los errores se muestran en la tarjeta, en lugar de `alert`;
  - la tabla de carreras tiene un buscador (nombre, código o título), un filtro por facultad (incluye las carreras que
    se ofrecen en esa sede) y 20 por página.
- **Carga Masiva** (`CsvUploader.tsx`):
  - los mismos tres pasos, con neutros: el formato elegido en granate (selección), los errores con el tono «vencido»
    y la importación terminada con el tono «hecho»;
  - un solo botón principal: «Guardar N registros»;
  - la validación y el guardado no cambian.

**Prueba** (como superadministrador, con la cuenta de prueba documentada en specs/PLAN.md):

- Menú: el orden y los nombres nuevos.
- Facultad y Carreras:
  - 38 carreras en 2 páginas (20 y 18);
  - «sistemas» deja 2;
  - «Facultad de Ingeniería y Arquitectura» deja 12;
  - Agregar y Editar se abren y se cancelan;
  - la ventana de Eliminar se abre y se cierra con Cancelar. No se probó el botón de confirmar, para no tocar datos.
- Carga Masiva: un archivo de facultades con un código repetido (`ING`), solo validado y sin guardar, muestra «Fila 1:
  el código "ING" ya existe» y deja «Guardar 2 registros» deshabilitado. «Cancelar y subir otro» vuelve al paso 2.
- Sin errores en la consola. `tsc` sin errores y lint limpio en los archivos tocados (se tiparon tres `any` que ya
  había en `CsvUploader`).

**Capturas** en `specs/capturas/superadmin/`:

- `u1-facultades-antes.jpg`, `u1-facultades-despues.jpg` y `u1-facultades-confirmar.jpg`;
- `u1-carga-masiva-antes.jpg`, `u1-carga-masiva-despues.jpg` y `u1-carga-masiva-revision.jpg`.

**Pendiente para U3:** el CSV de usuarios todavía tiene la columna `cohortes_asignadas` (Historial de cohortes). Se quita
junto con el campo del formulario.

## 6. Hecha U2 (8-dic-2026, sin commit)

- **Tabla de Usuarios** (`UsuariosTable.tsx`, reescrita):
  - sistema de diseño: el nombre en negro y el rol como texto, el estado con su tono (Activo / Inactivo) y sin emojis;
  - las columnas Facultad y Carrera se juntan en «Facultad y carrera»; Editar y Deshabilitar / Habilitar van juntos en
    la última columna, para que la tabla quepa sin barra horizontal en 1440 px;
  - los datos vienen del servidor y se refrescan después de cada cambio, en lugar de una copia local.
- **Filtros sincronizados:**
  - el filtro de carrera solo ofrece las carreras de la facultad elegida, incluidas las que se ofrecen en esa sede
    (`seOfreceEn`);
  - al cambiar de facultad, la carrera elegida se quita si no se ofrece en la nueva;
  - el filtro de carrera también encuentra a coordinadores y asesores por sus carreras asignadas;
  - se filtra por id, no por nombre;
  - un contador dice cuántos usuarios hay con los filtros, junto a «Quitar filtros».
- **Paginado:** 25 por página, con `PaginadorCliente`. Cada filtro vuelve a la página 1.
- **Copiar correo:** `components/ui/CopiarTexto.tsx`, un ícono junto al correo que muestra «Copiado». Si el navegador
  no deja usar el portapapeles (fuera de HTTPS o sin permiso), copia con un campo temporal.
- **Sin eliminar:** se quitó el botón y la acción `eliminarUsuario`, que nadie más usaba. La página lo dice: «Los
  usuarios no se eliminan: se deshabilitan».
- **Confirmación al habilitar o deshabilitar:**
  - para coordinadores, egresados y demás, `DialogoConfirmar` explica qué pasa (no podrá iniciar sesión, sus datos y
    procesos se conservan, se puede volver a habilitar);
  - para un asesor se abre la ventana de Asesores (`DialogoEstadoAsesor`), con su nota, sus procesos en curso y el
    motivo obligatorio para la bitácora. La página le pasa esos datos con `leerAsesores`.
- **`DialogoEstadoAsesor`** pasa al sistema de diseño: encabezado neutro, un botón principal, el aviso de procesos en
  curso con el tono «por vencer» y el error con el tono «vencido». Se usa igual desde Asesores.

**Prueba** (como superadministrador):

- 68 usuarios en 3 páginas (25, 25 y 18), y ninguna opción de eliminar.
- Facultad de Ingeniería y Arquitectura: la lista de carreras pasa de 37 a 12, y la tabla muestra 46 usuarios.
- Con «Ingeniería en Sistemas Informáticos» quedan 19, incluidos 2 asesores que la tienen entre sus carreras asignadas.
- Al cambiar a Ciencias de la Salud se quita la carrera, quedan 5 carreras en la lista y 5 usuarios.
- «Quitar filtros» vuelve a los 68.
- Copiar el correo muestra «Copiado». En el navegador integrado, el portapapeles fallaba y entró el método alterno.
- Deshabilitar y volver a habilitar al egresado de demostración Mario José Flores Guevara: la ventana, el cambio y la
  fila actualizada. Quedó activo, como estaba.
- La ventana del asesor (Marco Antony Solis): nota 9.0, 12 procesos en curso y el aviso. Se cerró con Cancelar, sin
  cambios. También se abre igual desde Asesores.
- `tsc` sin errores y lint limpio en los archivos tocados. En `actions/usuarios.ts` quedan dos `any` que ya estaban en
  crear y editar usuario; se arreglan en U3.

**Capturas:** `u2-usuarios-antes.jpg`, `u2-usuarios-despues.jpg`, `u2-usuarios-confirmar.jpg` y
`u2-usuarios-asesor.jpg`.

## 7. Hecha U3 (8-dic-2026, sin commit). Incluye el formulario del asesor de U4

- **Un solo formulario** para Agregar y Editar: `components/usuarios/FormularioUsuario.tsx`. Se borraron `UserForm.tsx`
  y `EditUserForm.tsx`. Tiene tres tarjetas:
  1. Datos personales: nombre, correo y contraseña temporal, de al menos 8 caracteres. En Editar, «Nueva contraseña
     temporal (opcional)»: vacía no cambia nada.
  2. Rol: tarjetas con una línea que explica cada rol. Por defecto, Egresado.
  3. Datos del rol.
- **Campos por rol** (`lib/usuariosRol.ts`, módulo puro con `CAMPOS_ROL`, `validarDatosRol` y `facultadesDelAsesor`):

| Rol | Pide | Se guarda |
|-----|------|-----------|
| Superadministrador, Auditor | nada | sin facultad, carrera ni cohorte |
| Administrador de facultad | facultad | solo la facultad |
| Coordinador | facultad | la facultad; al editar un coordinador, conserva las carreras que ya tenía (el formulario ya no las pide; en su estado base coordina todas) |
| Asesor | una o varias facultades y sus carreras | `carreras_asignadas`; `facultad_id` = la principal (la que tenía si sigue marcada; si no, la primera); sin «carrera principal» |
| Egresado | facultad o sede, carrera (filtrada por la facultad), carnet, cohorte | igual que antes |

- **Asesor:**
  - al marcar una facultad, todas sus carreras (también las que se ofrecen en esa sede) quedan marcadas;
  - cada facultad tiene «Marcar todas» y «Quitar todas» y muestra cuántas lleva («11 de 12 carreras»);
  - al desmarcar una facultad, se quitan sus carreras, salvo las que también se ofrecen en otra facultad marcada;
  - al editar, la antigua «carrera principal» se suma a sus carreras para no perderla, y queda en null al guardar.
- **Facultades del asesor** (`facultadesDelAsesor`): su facultad principal y la facultad propia de cada carrera. Una
  sede sola no lo hace de esa facultad. Así se pueden reconstruir sus facultades sin una columna nueva; U4 usará esta
  misma regla.
- **Validación en el servidor** (`crearUsuario` y `updateUsuario`, reescritas con `leerFormularioUsuario`):
  - aplica las mismas reglas por rol y comprueba que la carrera del egresado se ofrezca en su facultad;
  - el administrador de facultad solo puede usar su facultad y las carreras que se ofrecen en ella;
  - el correo se guarda tal como se escribe, sin pasarlo a minúsculas, porque el inicio de sesión lo compara exacto;
  - se quitaron los `any`.
- **Historial de cohortes quitado:**
  - del formulario, del CSV de usuarios (columna `cohortes_asignadas`) y de la regla para eliminar una cohorte
    (`deletePeriodo`, que lo contaba);
  - el dato viejo queda en la base, sin usarse;
  - en Usuarios, la columna y el filtro Cohorte muestran, para coordinadores y asesores, las cohortes donde participan
    según «Configuración de cohortes» (`cohorte_participantes`). Por ejemplo: Marco, «PRUEBA-CONF-2027, C1-2027, C3-2026
    Ejemplo».
- **Diseño:** neutros, la selección en granate y un botón principal («Guardar usuario» / «Guardar cambios»). Se quitó el
  texto «deberá cambiarla al primer acceso», porque el sistema no lo pide.

**Prueba** (como superadministrador):

- **Nuevo usuario:**
  - Egresado con Ciencias de la Salud: la lista de carreras baja a 5.
  - Asesor con Salud e Ingeniería: «5 de 5» y «12 de 12».
  - Desmarcar Arquitectura deja «11 de 12». Desmarcar Salud quita su grupo. «Quitar todas» deja «0 de 12».
  - Al guardar, el servidor respondió «Marca al menos una carrera que atiende el asesor» y no creó el usuario. Se
    comprobó en la base.
- **Editar Marco** (asesor): Ingeniería y Arquitectura marcada, con «1 de 12» (Sistemas). Al guardar sin cambios quedó
  `carreras_asignadas` [1], `carrera_id` null y el correo con sus mayúsculas.
- **Editar Jose Luis** (coordinador): solo la facultad. Al guardar, conservó su carrera [9].
- Los tres usuarios se respaldaron antes y se restauraron después. Marco volvió a `carrera_id` 1.
- El CSV de usuarios ya no pide `cohortes_asignadas`.
- `tsc` sin errores. Lint limpio en los archivos nuevos. En `csv.ts` y `periodos.ts` quedan avisos que ya estaban.

**Capturas:** `u3-nuevo-asesor.jpg` y `u3-editar-coordinador.jpg`.

**Para U4:** usar `facultadesDelAsesor` en la asignación sin configuración, en la lista del coordinador, en lo que ve
el administrador de facultad, en el Dashboard y en la tabla de Asesores. El administrador de facultad solo podrá
editar un asesor si es de su facultad principal.

## 8. Hecha U4 (8-dic-2026, sin commit)

El formulario del asesor en varias facultades quedó en U3. U4 lleva la misma regla al resto del sistema.

- **Regla:** las facultades del asesor son su facultad principal y la facultad propia de cada una de sus carreras
  (`facultadesDelAsesor` en `lib/usuariosRol.ts`). No hay tabla nueva.
- **`lib/facultadesAsesorServidor.ts`:**
  - `facultadesDeAsesores()`: id → facultades;
  - `idsAsesoresDeFacultad(facultadId)`;
  - `idsCarrerasAsesor` (las asignadas más la antigua carrera principal).
- **Dónde se usa:**
  - **Asignación sin configuración de cohorte** (`asignacionServidor.opcionesAsesor`): los asesores activos que trabajan
    en la facultad, también los de otra facultad principal que atienden una carrera de esta;
  - **lista de asesores del coordinador** (`actions/coordinador.ts`, cuando no hay propuesta con regla);
  - **Dashboard:** el administrador de facultad cuenta también a los asesores compartidos;
  - **Asesores** (`leerAsesores`): filtra por las facultades del asesor. Cada fila trae `facultadIds` y `facultades`
    (nombres) y la función devuelve la lista de facultades para el filtro de U5. El detalle se abre si el asesor trabaja
    en la facultad del administrador;
  - **Usuarios** (`getUsuarios`): el administrador de facultad ve también a los asesores compartidos.
- **Asesor compartido** (respuesta 4 de §4): el administrador de facultad lo ve en Usuarios y en Asesores, pero solo lo
  edita o lo deshabilita si su facultad principal es la suya.
  - En las tablas no aparecen Editar ni Deshabilitar.
  - En el detalle, `gestionar` es falso.
  - En el servidor ya era así: `usuarioEnAlcance` compara la facultad principal.
- **Script** `scripts/revisar_facultades_asesores.ts`: solo lee. Muestra, por asesor, sus facultades y sus carreras;
  marca los que no tienen carreras y cuenta los que están en más de una facultad. Se puede correr en cualquier base.

**Prueba:**

- **Script en la base de desarrollo:** 8 asesores, 5 sin carreras (los «Asesoría … (prueba)», que siguen solo en su
  facultad principal, como antes) y ninguno en más de una facultad.
- **Asesor compartido de prueba:** a «Asesoría Salud (prueba)» (id 99, principal Salud) se le dio por un momento la
  carrera Ingeniería en Sistemas. Resultados:
  - aparece en los asesores de Ingeniería ([39, 50, 79, 99]) y de Salud ([99]);
  - sus facultades son Salud e Ingeniería;
  - el administrador de Ingeniería lo ve, pero no lo gestiona (principal 4 ≠ 1);
  - en Editar usuario salen los dos grupos, «0 de 5» y «1 de 12»;
  - el detalle, la tabla de Asesores y el Dashboard cargan bien como superadministrador.
- Después se restauró (`carreras_asignadas` null).
- **Sin probar con sesión:** la cuenta `decanato@uni.test` de specs/PLAN.md no existe en esta base, así que la vista
  del administrador de facultad se comprobó con las funciones del servidor, no iniciando sesión.
- `tsc` sin errores y lint limpio en los archivos tocados.

## §9 Hecha: U5 — Asesores

**Cambios:**

- **Tabla** (`components/asesores/TablaAsesores.tsx`):
  - el filtro «Todas las carreras» pasa a **«Todas las facultades»**; filtra por las facultades del asesor
    (`facultadIds`, U4), así un asesor compartido sale en cada facultad donde trabaja;
  - la columna «Carreras» pasa a **«Facultades»**, con el número de carreras debajo; las carreras están en el detalle;
  - **copiar correo** (`ui/CopiarTexto`) junto al correo; el correo largo se corta y se ve completo al pasar el ratón;
  - **25 asesores por página** (`ui/PaginadorCliente`); cada filtro vuelve a la página 1;
  - columnas más angostas: la tabla cabe sin barra horizontal a 1440 px.
- **Páginas:** `admin/asesores` y `coordinador/asesores` pasan `facultades` (ya lo devolvía `leerAsesores`) en vez de
  los nombres de carrera.
- **Detalle** (`components/asesores/DetalleAsesor.tsx`):
  - encabezado con **Facultad(es)** y **Carreras** en dos renglones, y copiar correo;
  - **«Procesos asesorados»** en el componente nuevo `ProcesosAsesorados.tsx`, **10 por página**, con el total en el
    encabezado de la sección;
  - sistema de diseño: estado Activo/Inactivo y estado de cada proceso con `Etiqueta` (en curso = acción,
    cerrado = hecho, dado de baja = cerrado), bitácora con los tonos hecho/espera, «Editar datos» como botón principal
    y «Deshabilitar/Habilitar» (`BotonEstadoAsesor`) como secundario; las barras por aspecto en gris (son datos, no
    identidad). Ya no quedan `brand-red` ni verdes sueltos.
- **Sin eliminar:** ni la tabla ni el detalle tienen «Eliminar» (comprobado en la página: 0 botones).

**Prueba** (superadministrador, 1440×900):

- Filtro: Ilobasco → 1 asesor; Ingeniería → Asesor Demo, Marco Antony Solis y Mateo Alejandro Rivas Morales.
- Detalle de Marco (id 39): 15 procesos → «1–10 de 15», página 2 → «11–15 de 15» con 5 filas; copiar correo muestra
  «Copiado».
- Vista del coordinador (`/coordinador/asesores` y su detalle): mismo filtro por facultad, sin Editar ni Deshabilitar
  y sin enlaces a empresas; procesos también de 10 en 10.
- Con 8 asesores en la base de desarrollo la tabla cabe en una página; el paginado es el mismo componente ya probado
  en Usuarios.
- `tsc` sin errores y lint limpio en los archivos tocados. No se cambiaron datos.

**Capturas:** `specs/capturas/superadmin/u5-asesores-antes.jpg`, `u5-asesores-despues.jpg`, `u5-detalle-asesor.jpg`,
`u5-procesos-pagina2.jpg`.
