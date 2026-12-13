# Ajustes a «Ver proceso» y al menú del coordinador (13-dic-2026)

Origen: notas del usuario del 13-dic-2026, «Seguimiento de Coordinador "Ver proceso"». Este documento sigue a
`SEGUIMIENTO_COORDINADOR_AJUSTES.md` (SC4 y SC5 crearon las siete pestañas de «Ver proceso»).

## 1. Lo que pidió el usuario

1. Cambiar el nombre de la pestaña «Documentos» a «Expediente».
2. Agregar el **informe de primer contacto** como pestaña propia, para ver en todo momento el guion y lo que se redactó,
   como lo ve el asesor.
3. Agregar como pestaña el **informe de visita del asesor**. Si todavía no es el momento de hacerlo, mostrar un mensaje.
4. Cambiar «Detalles y objetivos» por «Detalles», porque en una pasantía sin objetivos queda mal.
5. «Comentarios del asesor»: las respuestas que el asesor da al final de cada informe de período son solo para la
   administración y la coordinación, no van en los informes. Quizá separar dos tipos: los comentarios que se muestran
   hoy y los importantes, que son los de los informes.
6. Quitar la pestaña «Actores» y pasar sus datos a «Detalles».
7. Revisar dónde falta aplicar el sistema de diseño, también en las demás páginas del coordinador.
8. ¿Pueden «Cupos» y «Asesores» ser una sola pestaña del menú, para que no haya tantas y sea menos confuso?
9. Orden sugerido del menú: Por revisar y asignar, Por recibir, Asesores y Cupos, Asignadas, Empresas, Solicitudes,
   Seguimiento.

## 2. Cómo está hoy

### «Ver proceso»

`src/app/coordinador/propuestas/[id]/PaginaProceso.tsx` muestra la tarjeta «Cómo va el proceso» y, debajo, las pestañas de
`src/components/coordinador/proceso/PestanasProceso.tsx`. La lista de pestañas está en `PESTANAS_PROCESO`
(`src/lib/procesoCoordinador.ts`) y se abre con `?pestana=…`:

| Pestaña de hoy | Qué muestra | Dónde |
|---|---|---|
| Documentos | Todos los documentos del proceso por etapa (Propuesta, Plan de trabajo, Ejecución, Informe final), con estado, fecha y «Abrir». | `documentosDelProceso` en `src/lib/procesoCoordinadorServidor.ts` |
| Detalles y objetivos | Título y modalidad, planteamiento o justificación, alcance, objetivo general y específicos, y la fortaleza de la propuesta. Si no hay objetivos sale «Sin registrar». | `Detalles` en `PestanasProceso.tsx` |
| Comentarios del asesor | Comentarios de cada revisión, por etapa: solicitudes de ajustes de la propuesta, revisiones del plan, de actividades, subperíodos e informes, notas de seguimiento y **también** las respuestas para el decanato de cada informe, mezcladas con lo demás. | `Comentarios` en `PestanasEjecucion.tsx`, `comentariosDelProceso` en `src/lib/procesoPestanasServidor.ts` |
| Cronograma y plan | Cronograma planificado y registrado, versiones del plan y modificaciones. | `Cronograma` |
| Avance | Avance del proceso. | `Avance` |
| Actores | Egresado o equipo; asesor (con «Cambiar asesor») y coordinador; empresa, sucursal, dirección, período de la carta, supervisor, firmantes y constancia sin supervisor; actores e involucrados de la propuesta; valoraciones del cierre. | `Actores` en `PestanasProceso.tsx` |
| Histórico | Línea de tiempo con filtros. | `Historico` |

**Primer contacto.** En «Documentos» es una fila: «Enviado», «En borrador», «Pendiente» o «No aplica» (sin supervisor).
No tiene «Abrir»: la nota dice que «el paso queda en el Histórico». El coordinador **no puede leer el guion ni lo que el
asesor redactó**. Las fechas acordadas con el supervisor (visita y carta, PC4) sí salen como filas aparte.

El asesor lo ve en la pestaña «Informe de primer contacto» de «Ver progreso»
(`src/app/asesor/propuestas/[id]/PropuestaProgresoClient.tsx`, con `InformePrimerContactoClient.tsx` y `GuionPorTemas.tsx`
de `src/app/asesor/informes/primer-contacto/[id]/`). La página del asesor lo obtiene con `getOrCreateInformePrimerContacto`,
que **crea** el informe y su fecha límite la primera vez; el coordinador no debe usarla porque crearía el plazo. El
componente ya se bloquea cuando el informe está enviado o anulado, pero no tiene un modo de solo lectura para quien no es
el asesor (mientras está en borrador muestra los botones de guardar y enviar).

**Informe de visita.** Solo existe en **pasantía** (`src/app/actions/informeVisita.ts`, tabla `informes_visita`). En
«Documentos» es una fila; cuando está completado, «Abrir» lleva a `/informes/visita/[id]`, la hoja imprimible, que el
coordinador ya puede leer. La ventana de la visita sale de la ficha: días 90 a 100 desde el inicio de la pasantía
(`ventanaVisita`). Los avances en borrador del asesor se tratan como personales: el evento `visita_actualizada` no sale en
el Histórico del coordinador (`BITACORA_SOLO_PERSONAL`).

En **proyecto e investigación** no hay informe de visita: la visita es el tema 6 del guion de primer contacto (fecha
aproximada, decisión y la marca «hecha el…»), y sale en «Documentos» como fecha acordada.

**Respuestas para el decanato.** Se guardan en `comentarios_decanato` de `informes_mensuales` (pasantía,
`src/app/actions/comentariosAsesor.ts`) y de `informes_plan` (proyecto e investigación,
`src/app/actions/revisionInformeFicha.ts`). Son seis preguntas (retos, aspectos por mejorar, ambiente o acceso al campo,
supervisor o involucrados, aportes de la formación y acciones del asesor) más un comentario general; las preguntas cambian
según la modalidad (`categoriasComentario`). No salen en el informe del egresado. Hoy se ven en «Comentarios del asesor»
como un bloque de texto «Para el decanato», entre las revisiones (captura 03). En pasantía, además, las notas de
seguimiento semanales usan las mismas preguntas y se acumulan en los comentarios del período.

### Menú del coordinador

`src/app/coordinador/layout.tsx`, en este orden: Por revisar y asignar, Asignadas, Cupos, Por recibir, Empresas,
Solicitudes, Asesores, Seguimiento.

- **Cupos** (`/coordinador/cupos`): por carrera, cuántos procesos y solicitudes tiene cada asesor frente a su cupo, con
  filtro de cohorte, buscador y estado del cupo. Ya usa el sistema de diseño.
- **Asesores** (`/coordinador/asesores` y `/coordinador/asesores/[id]`): tabla de desempeño (valoraciones, en curso,
  cerrados, cohortes, empresas) con el componente `TablaAsesores`, el mismo de la administración, en solo lectura.

Las dos responden a «¿a qué asesor le asigno?»: una por carga, la otra por desempeño.

### Sistema de diseño en el coordinador

Busqué clases de color fuera del sistema (`red-*`, `amber-*`, `emerald-*`, `green-*`, `blue-*`, `brand-red`) en
`src/app/coordinador/**` y en los componentes que esas páginas usan:

| Archivo | Usos | Dónde se ve |
|---|---|---|
| `src/app/coordinador/propuestas/[id]/CoordinadorProgresoClient.tsx` | 55 | Vista vieja de la propuesta: hoy se ve sobre todo en propuestas sin asesor que ya no están por asignar (rechazadas o anuladas), o si el proceso no sale en el seguimiento de quien consulta. |
| `src/components/solicitudes/SolicitudesTable.tsx` | 103 | Solicitudes de empresa en «Solicitudes» (cuando el coordinador las atiende); compartida con la administración. |
| `src/components/coordinador/TablaSolicitudesCoordinacion.tsx` | 4 | «Solicitudes»: contador «por atender» en `brand-red` y foco del buscador. |
| `src/app/coordinador/propuestas/[id]/PaginaProceso.tsx` | 4 | Mensajes de error (botón `brand-red`), «Volver» de la vista vieja y el borde `red-200` de «Verificado antes de asignar». |
| `src/components/proyecto/GanttProyecto.tsx` | 5 | Gantt de «Cronograma y plan» en proyecto e investigación: avance en `emerald` y `amber`. Compartido con el asesor y el egresado. |
| `src/components/coordinador/DocumentosPropuestaSection.tsx` | 1 | Indicador de carga en `brand-red`. |

Las demás páginas del coordinador (Por revisar y asignar, Asignadas, Cupos, Por recibir, Empresas, Asesores, Seguimiento
y las pestañas de «Ver proceso») ya no usan colores sueltos.

Hallazgo de paso: en la 117 la pestaña «Actores» dice «Coordinador: Sin coordinador asignado» (captura 04). La propuesta
no tiene `coordinador_id`; no es parte de estas notas, lo dejo anotado.

### Capturas de hoy (`specs/capturas/ver-proceso-ajustes/`)

| Captura | Qué muestra |
|---|---|
| `antes-01-documentos-117.jpg` | Pestañas de hoy y «Documentos» en la pasantía 117. |
| `antes-02-detalles-117-sin-objetivos.jpg` | «Detalles y objetivos» en una pasantía: objetivos «Sin registrar». |
| `antes-03-comentarios-117.jpg` | «Comentarios del asesor»: las respuestas para el decanato del informe #5 mezcladas con las notas y revisiones. |
| `antes-04-actores-117.jpg` | «Actores»: egresado, universidad, empresa, firmantes y valoraciones. |
| `antes-05-menu-cupos.jpg` | Menú de hoy y la página «Cupos». |
| `antes-06-menu-asesores.jpg` | La página «Asesores». |
| `antes-07-solicitudes.jpg` | «Solicitudes»: el contador «0 por atender». |
| `antes-08-informe-visita-117.jpg` | Hoja del informe de visita completado de la 117 (`/informes/visita/117`). |
| `antes-09-documentos-76-primer-contacto.jpg` | Investigación 76: el primer contacto es solo una fila («No aplica», sin supervisor). |
| `antes-10-vista-vieja-43.jpg` | La vista vieja de la propuesta (43, en redacción): pestañas de antes, «N.º 2» y «Asignar Asesor». |

Cómo lo ve el asesor: `specs/capturas/ver-progreso/vp4-pasantia-65-enviado.jpg` y `vp4-proyecto-82-entrevista.jpg`.

## 3. Propuesta (con las respuestas del 13-dic-2026, §6)

Pestañas de «Ver proceso», en este orden:

**Expediente · Detalles · Primer contacto · Visita del asesor · Comentarios del asesor · Cronograma y plan · Avance ·
Histórico** (ocho; hoy son siete). «Expediente» sigue siendo la primera y la que se abre por defecto.

- **Expediente** es la pestaña «Documentos» con otro nombre. Las filas de primer contacto y visita se quedan (para que el
  expediente esté completo) y su «Abrir» lleva a la pestaña nueva cuando ya hay algo que leer.
- **Detalles** reúne lo de «Actores» y lo de «Detalles y objetivos»: primero las personas (egresado o equipo, asesor con
  «Cambiar asesor», coordinador, empresa, supervisor y firmantes), luego la propuesta (título, justificación, alcance) y,
  solo si la modalidad tiene objetivos, el objetivo general y los específicos. Al final, las valoraciones y la fortaleza.
  En pasantía no aparece el bloque de objetivos.
- **Primer contacto**, en las tres modalidades. **Enviado**: el guion por temas y lo que el asesor redactó, en solo
  lectura, con las fechas acordadas y sus marcas. **Sin enviar** (no existe todavía o está en borrador): solo un mensaje,
  sin mostrar el borrador («El asesor todavía no ha enviado el informe de primer contacto»; con la fecha límite si ya la
  tiene). **Sin supervisor**: el motivo («No aplica: trabaja sin supervisor empresarial»). Nunca crea el informe ni su
  plazo.
- **Visita del asesor**, en las tres modalidades:
  - Pasantía: **completado**, el informe dentro de la pestaña y el botón para imprimirlo. Mientras no esté completado
    (antes de la ventana, dentro de ella o en borrador), solo un mensaje con las fechas de la ventana («La visita
    corresponde del … al …»; si ya pasó, que está pendiente). El borrador no se muestra.
  - Proyecto e investigación: la visita acordada en el primer contacto. **Marcada como hecha**: la fecha acordada, la
    decisión que se tomó y la fecha en que se hizo. Si no se ha hecho, o el primer contacto no se ha enviado, o no aplica
    (sin supervisor), un mensaje que lo diga.
- **Comentarios del asesor** en la misma pestaña, con dos secciones:
  - **«Informes»**, primero: las respuestas del asesor al final de cada informe de período, por informe, cada pregunta
    con su título y la respuesta, más el comentario general. Un aviso dice que solo las ven la coordinación y la
    administración y que no van en el informe del egresado.
  - **«General»**: los comentarios de revisión de hoy (ajustes de la propuesta, plan, actividades, subperíodos, informes
    e informe final), sin las respuestas de los informes.
  - Las notas de seguimiento semanales de pasantía **dejan de mostrarse**: son borradores de esas mismas respuestas y lo
    que importa ya sale en «Informes».

Menú del coordinador: **Por revisar y asignar · Por recibir · Asesores y Cupos · Asignadas · Empresas · Solicitudes ·
Seguimiento**. «Asesores y Cupos» es una sola página en `/coordinador/asesores` con dos subpestañas, **«Asesores»** (la
tabla de desempeño de hoy, la que se abre primero) y **«Cupos»**. `/coordinador/cupos` redirige a la subpestaña «Cupos»
para no romper enlaces viejos. El detalle de un asesor (`/coordinador/asesores/[id]`) no cambia.

## 4. Entregas

| Entrega | Qué | Archivos principales |
|---|---|---|
| **VA1** | Nombres de las pestañas: «Documentos» → «Expediente», «Detalles y objetivos» → «Detalles»; «Expediente» sigue primero; los enlaces viejos `?pestana=documentos` siguen funcionando. | `procesoCoordinador.ts`, `PestanasProceso.tsx` |
| **VA2** | «Actores» dentro de «Detalles»: personas, empresa y propuesta en una sola pestaña; objetivos solo si la modalidad los tiene; se quita «Actores» (`?pestana=actores` abre «Detalles»). | `PestanasProceso.tsx` |
| **VA3** | Pestaña «Primer contacto»: lectura del informe enviado sin crearlo, un modo de solo lectura del componente del asesor (sin botones de guardar, enviar ni subir evidencias) y los mensajes de sin enviar y no aplica. | `PestanasProceso.tsx`, `InformePrimerContactoClient.tsx`, `GuionPorTemas.tsx`, una lectura nueva en `procesoCoordinadorServidor.ts` |
| **VA4** | Pestaña «Visita del asesor»: en pasantía el informe completado dentro de la pestaña y, si no, el mensaje con la ventana; en proyecto e investigación la visita acordada y marcada como hecha, o el mensaje. | `PestanasProceso.tsx`, lecturas de `informes_visita` y de los acuerdos del primer contacto |
| **VA5** | «Comentarios del asesor» en dos secciones, «Informes» (por pregunta) y «General»; se quitan las notas semanales. | `PestanasEjecucion.tsx`, `procesoPestanasServidor.ts`, `procesoCoordinador.ts` |
| **VA6** | Menú: «Asesores y Cupos» con las subpestañas «Asesores» y «Cupos», redirección de `/coordinador/cupos` y el orden nuevo. | `layout.tsx`, `coordinador/asesores/page.tsx`, `coordinador/cupos/page.tsx` |
| **VA7** | Sistema de diseño en lo que falta: `TablaSolicitudesCoordinacion`, `PaginaProceso`, `DocumentosPropuestaSection`, `SolicitudesTable` y `GanttProyecto` (los dos últimos cambian en todas partes, respuesta 7). | ver §2 |
| **VA8** | Quitar la vista vieja (`CoordinadorProgresoClient` en «Ver proceso»): una propuesta sin asesor que no espera asignación muestra un aviso según su estado (en redacción, rechazada o anulada) y el botón para volver. Revisar antes si algo más importa ese componente. | `PaginaProceso.tsx`, `CoordinadorProgresoClient.tsx` |

Cada entrega se prueba en el navegador contra `localhost:3000` con capturas de antes y después.

## 5. Preguntas para el usuario

1. **Orden de las pestañas.** ¿Te sirve el orden de §3 (Detalles primero, luego Expediente, Primer contacto, Visita del
   asesor, Comentarios, Cronograma, Avance, Histórico), o prefieres que «Expediente» siga primero, como hoy?
2. **Primer contacto en borrador.** ¿El coordinador ve lo que el asesor va escribiendo antes de enviarlo, o solo el
   guion vacío hasta que el asesor lo envía? Las notas dicen «en todo momento»; lo propongo con lo escrito, marcado
   «En borrador».
3. **Visita en proyecto e investigación.** Ahí no hay informe de visita, solo la visita acordada en el primer contacto
   (fecha, decisión y si ya se hizo). ¿La pestaña «Visita del asesor» sale en las tres modalidades mostrando eso, o solo
   en pasantía?
4. **Desde cuándo se muestra la visita en pasantía.** ¿El mensaje de «todavía no» se muestra hasta que el asesor la
   **completa**, o desde que **abre la ventana** (día 90) se muestra lo que el asesor lleva escrito? Hoy los borradores de
   la visita se consideran del asesor y no salen en el Histórico.
5. **Respuestas de los informes.** ¿Las separo como dos secciones dentro de la misma pestaña o como dos subpestañas? ¿Y
   las notas de seguimiento semanales de pasantía (las mismas preguntas, opcionales) van con las respuestas de los
   informes o con los comentarios de revisión?
6. **«Asesores y Cupos».** ¿Una página con dos subpestañas («Cupos» y «Desempeño»), o una sola tabla que junte las dos
   cosas (cupo, en curso, disponibles y nota)? Propongo las subpestañas: la de cupos va por carrera y la de desempeño por
   asesor, y juntarlas haría una tabla muy ancha. ¿Y cuál se abre primero?
7. **Diseño en componentes compartidos.** `SolicitudesTable` (solicitudes de empresa) y `GanttProyecto` también los usan la
   administración, el asesor y el egresado. ¿Los ajusto en esta entrega (cambia en todas partes) o solo lo que es del
   coordinador?
8. **Vista vieja de la propuesta.** `CoordinadorProgresoClient` solo se ve en propuestas sin asesor que ya no están por
   asignar (rechazadas o anuladas). ¿Le aplico el diseño o la cambio por las pestañas nuevas en solo lectura?

## 6. Respuestas del usuario (13-dic-2026)

1. **Orden.** «Expediente» sigue primero; en las notas no había puesto un orden.
2. **Primer contacto.** Se muestra cuando el asesor ya lo envió; antes, un mensaje.
3. **Visita en las tres modalidades.** Si no hubo visita o todavía no es el momento, un mensaje.
4. **Visita en pasantía.** Solo cuando el asesor la completa.
5. **Comentarios.** En la misma pestaña, una sección de informes y otra general. Las notas semanales no se muestran: son
   borradores de los comentarios del asesor en los informes.
6. **«Asesores y Cupos».** Se abre primero «Asesores».
7. **Componentes compartidos.** Está bien que cambien en todas partes.
8. **Vista vieja.** Quitarla: era la vista del asesor y no tenía nada que ver con la coordinación (§7).

## 7. La vista vieja de la propuesta (pregunta 8: se quita)

Es la página que el coordinador ve en `/coordinador/propuestas/[id]` cuando la propuesta no tiene asesor y no está
«enviada» ni «con coordinador asignado» (ahí se abre «Revisar y asignar»). Es la vista de antes de SC4: fortaleza arriba,
un encabezado «Revisión de la propuesta» con «Asignar Asesor» y «Ver documento PDF», y seis pestañas («Documentos
obligatorios», «Documento PDF (hoja oficial)», «Egresado, empresa y actores», «Detalles y objetivos», «Plan de trabajo» e
«Histórico»), con el rojo de antes (captura `antes-10-vista-vieja-43.jpg`).

En la base de desarrollo, las únicas propuestas que caen ahí son **15 en redacción** (el egresado todavía no la envía; por
ejemplo la 43). Ningún listado del coordinador lleva a ellas: solo se llega escribiendo la dirección. Además, esa vista
todavía dice «N.º 2» (el número interno) en vez de «N.º 43», y ofrece «Asignar Asesor» en una propuesta que no se ha
enviado.

**Decidido (13-dic-2026):** quitarla. En su lugar, un aviso corto: «Esta propuesta todavía no ha sido enviada a coordinación» (o
«fue rechazada» o «anulada», según el estado) con el botón para volver. Así no queda una tercera vista que mantener.

## 8. Avance de las entregas

### VA1 — Nombres de las pestañas (hecha, 13-dic-2026)

- `PESTANAS_PROCESO` (`src/lib/procesoCoordinador.ts`): la primera pestaña es `expediente` («Expediente») y la segunda
  se llama «Detalles». «Expediente» sigue siendo la que se abre por defecto.
- `leerPestana` acepta el nombre viejo: `?pestana=documentos` abre el Expediente, para los enlaces guardados.
- Los «Volver» del plan, del informe final y de los informes de período del coordinador llevan a `?pestana=expediente`,
  con el texto «Volver al expediente». El comentario de `expedienteAuditorServidor.ts` también usa el nombre nuevo.
- Pruebas en `scripts/fichas/verificar_fichas.ts`: los nombres nuevos y el enlace viejo. Todo en orden; `tsc` sin
  errores.

Probado en el navegador con el administrador en «Vista Coordinador»:

| Captura | Qué muestra |
|---|---|
| `va1-01-expediente-117-enlace-viejo.jpg` | La 117 abierta con el enlace viejo `?pestana=documentos`: marca «Expediente». |
| `va1-02-detalles-117.jpg` | La pestaña «Detalles» (el contenido cambia en VA2). |
| `va1-03-volver-al-expediente-75.jpg` | Informe final de la 75: «Volver al expediente», que abre la 75 en «Expediente». |

Para VA7: el «Volver» de `DocumentoInformeFinalVista` todavía es rojo (`hover:text-brand-red`).

### VA2 — «Actores» dentro de «Detalles» (hecha, 13-dic-2026)

- Se quitó la pestaña «Actores»; quedan seis: Expediente, Detalles, Comentarios del asesor, Cronograma y plan, Avance e
  Histórico. El enlace viejo `?pestana=actores` abre «Detalles».
- «Detalles» (`PestanasProceso.tsx`), de arriba abajo: título y modalidad; egresado o equipo; universidad (asesor con
  «Cambiar asesor» y coordinador); empresa, supervisor, constancia sin supervisor y firmantes; actores e involucrados de
  la propuesta (si los hay); **«La propuesta»** (justificación o planteamiento, alcance y objetivos); la fortaleza (solo
  antes de la ejecución) y las valoraciones del cierre.
- Los objetivos salen en proyecto e investigación. En pasantía solo si el egresado los registró; si no, el bloque no
  aparece (antes decía «Sin registrar»).
- Pruebas: seis pestañas sin «Actores» y el enlace viejo. Todo en orden; `tsc` sin errores; consola sin errores.

| Captura | Qué muestra |
|---|---|
| `va2-01-detalles-117-personas.jpg` | La 117 abierta con el enlace viejo `?pestana=actores`: marca «Detalles», con egresado, universidad y empresa. |
| `va2-02-detalles-117-sin-objetivos.jpg` | Más abajo en la 117: «La propuesta» sin bloque de objetivos, y las valoraciones. |
| `va2-03-detalles-76-con-objetivos.jpg` | Proyecto 76: «La propuesta» con objetivo general y específicos. |

### VA3 — Pestaña «Primer contacto» (hecha, 13-dic-2026)

- Pestaña nueva después de «Detalles» (`primer_contacto`); son siete: Expediente, Detalles, Primer contacto, Comentarios
  del asesor, Cronograma y plan, Avance e Histórico.
- Lectura nueva `primerContactoDelProceso` (`src/lib/procesoCoordinadorServidor.ts`). Solo lee: no usa
  `getOrCreateInformePrimerContacto`, así que no crea el informe ni su plazo. Tres casos:
  - **Enviado** (o anulado): el mismo componente del asesor, `InformePrimerContactoClient`, con sus dos pasos, en solo
    lectura (está bloqueado por estar enviado: sin guardar, enviar, subir ni eliminar evidencias). Con la propiedad nueva
    `paraCoordinacion` no muestra el enlace al dictamen del asesor (el dictamen está en el Expediente) y «Plan de trabajo»
    lleva a la pestaña «Cronograma y plan» del coordinador (también en `GuionPorTemas`, propiedad `rutaPlan`). Arriba,
    las fechas acordadas con el supervisor (visita y carta) y si ya se hicieron, cuando el informe usa el guion por temas.
  - **Sin enviar** (no existe o está en borrador): solo un mensaje, con la fecha límite («vence» o «venció»). El borrador
    no se muestra (respuesta 2).
  - **No aplica**: sin informe y sin supervisor, igual que la fila del Expediente; dice si la administración lo validó.
- La fila del Expediente ahora dice «Se lee en la pestaña "Primer contacto"».
- Pruebas: las siete pestañas en su orden. Todo en orden; `tsc` sin errores; consola sin errores.

En la base de desarrollo no hay ningún informe **enviado con el guion por temas** (todos los enviados son del formato
anterior, sin `acuerdos`), así que el guion por temas y la lista de fechas acordadas se probaron solo con el tipo de
datos, no en pantalla. Se verá con el primer informe que un asesor envíe con el guion.

| Captura | Qué muestra |
|---|---|
| `va3-01-primer-contacto-117-paso1.jpg` | Pasantía 117: paso 1 (supervisor, primer contacto, cita y evidencia), en solo lectura. |
| `va3-02-primer-contacto-117-paso2.jpg` | Pasantía 117: paso 2, guion de presentación y objetivos marcados. |
| `va3-03-primer-contacto-115-enlace-plan.jpg` | Proyecto 115: validación del plan con «Plan de trabajo» hacia la pestaña del coordinador; nombres del equipo en el guion. |
| `va3-04-primer-contacto-82-sin-enviar.jpg` | Proyecto 82 en borrador: mensaje con la fecha límite vencida. |
| `va3-05-primer-contacto-76-no-aplica.jpg` | Proyecto 76 sin supervisor: «No aplica». |

### VA4 — Pestaña «Visita del asesor» (hecha, 13-dic-2026)

- Pestaña nueva después de «Primer contacto» (`visita`), en las tres modalidades; son ocho: Expediente, Detalles,
  Primer contacto, Visita del asesor, Comentarios del asesor, Cronograma y plan, Avance e Histórico.
- Componente nuevo `src/components/coordinador/proceso/PestanaVisita.tsx`. Solo lee.
- **Pasantía** (usa `getInformeVisita`, que ya permitía leer a la coordinación y no escribe nada):
  - Completado: el informe dentro de la pestaña, por secciones (pregunta y respuesta), con la autorización de la visita
    virtual si la hay y las fotografías; arriba, «Completado el …» y «Abrir para imprimir» (la hoja de siempre).
  - Sin completar (el borrador no se muestra, respuesta 4): sin fecha de inicio, que las fechas se sabrán con la fecha de
    inicio de la carta; antes de la ventana, «Todavía no es el momento» con las fechas; dentro, «La visita está en curso»;
    pasada la ventana, aviso de atención «El asesor no ha completado el informe de visita».
- **Proyecto e investigación** (la visita acordada en el primer contacto, tema 6):
  - Sin supervisor: «No aplica». Primer contacto sin enviar: «Todavía no hay visita acordada». Enviado con el formato
    anterior: «Sin visita registrada».
  - Con fecha y sin marcar como hecha: el mensaje con la fecha acordada (de atención si ya pasó).
  - Marcada como hecha: el estado «Hecha el …», la fecha acordada y lo que se decidió.
- Pruebas: las ocho pestañas en su orden. Todo en orden; `tsc` sin errores; consola sin errores.

En la base de desarrollo no hay ningún proyecto o investigación con la visita acordada en el guion por temas (los
informes enviados son del formato anterior), así que el caso «marcada como hecha» se revisó solo en el código.

| Captura | Qué muestra |
|---|---|
| `va4-01-visita-117-completada.jpg` | Pasantía 117: informe de visita completado dentro de la pestaña. |
| `va4-02-visita-117-fotos.jpg` | Final del informe de la 117: recomendación del asesor y fotografías. |
| `va4-03-visita-47-en-curso.jpg` | Pasantía 47: «La visita está en curso», del 3 al 13 de diciembre. |
| `va4-04-visita-40-vencida.jpg` | Pasantía 40: la ventana pasó sin informe (aviso de atención). |
| `va4-05-visita-115-proyecto.jpg` | Proyecto 115: primer contacto del formato anterior, «Sin visita registrada». |

Probados también por texto: 116, 112 y 113 (pasantías sin fecha de inicio), 82 (primer contacto sin enviar), 76 y 75
(sin supervisor, «No aplica»).

Para VA7: en «Autorización de impresión» el enlace «Ver el documento final (con marca de agua)» es rojo.

### VA5 — «Comentarios del asesor» en dos secciones (hecha, 13-dic-2026)

- La pestaña tiene dos secciones (`PestanasEjecucion.tsx`):
  - **Informes**, primero: las respuestas del asesor al final de cada informe de período, por informe y de lo más
    reciente a lo más antiguo; cada pregunta con su título, la pregunta completa (según la modalidad) y la respuesta, más
    el comentario general. El más reciente abierto y los demás plegados. Un texto dice que solo las ven la coordinación
    y la administración y que no van en el informe del egresado.
  - **General**: los comentarios de cada revisión, con el filtro por etapa de antes.
- Lectura nueva `respuestasInformesDelProceso` (`src/lib/procesoPestanasServidor.ts`): informes mensuales (pasantía) e
  informes de período (proyecto e investigación, con el nombre del integrante si se entregan por persona). **Solo de
  informes aprobados**: antes de aprobar, las respuestas son un borrador del asesor, como las notas semanales.
- `comentariosDelProceso` ya no incluye las respuestas para el decanato ni las notas de seguimiento semanales
  (`nota_seguimiento` salió de `EVENTOS_COMENTARIO`). En la 117, «General» pasó de 23 a 8 comentarios.
- Función pura `respuestasDeInforme` (`src/lib/procesoCoordinador.ts`): ordena por pregunta y quita las vacías.
- Pruebas: sin notas semanales en los comentarios; orden de las respuestas; informe sin respuestas. Todo en orden;
  `tsc` sin errores; consola sin errores.

| Captura | Qué muestra |
|---|---|
| `va5-01-informes-117.jpg` | Pasantía 117: «Informes», con el Informe #5 abierto y sus seis preguntas. |
| `va5-02-general-117.jpg` | Pasantía 117: los otros informes plegados y «General» con sus 8 comentarios, sin notas semanales. |
| `va5-03-informes-75-investigacion.jpg` | Investigación 75: las preguntas de investigación (acceso al campo, involucrados). |

Probado también por texto: 82, sin informes aprobados («Todavía no hay informes aprobados con respuestas del asesor»).

### VA6 — Menú y «Asesores y Cupos» (hecha, 13-dic-2026)

- Menú del coordinador (`src/app/coordinador/layout.tsx`) en el orden de las notas: Por revisar y asignar, Por recibir,
  Asesores y Cupos, Asignadas, Empresas, Solicitudes, Seguimiento.
- `/coordinador/asesores` es «Asesores y cupos», con dos subpestañas: **Asesores** (se abre primero; la tabla de
  valoraciones de antes) y **Cupos** (`?vista=cupos`; la carga frente al cupo de antes, con sus filtros de cohorte,
  búsqueda y estado). El contenido de Cupos pasó al componente `src/components/coordinador/CuposAsesores.tsx`.
- `/coordinador/cupos` redirige a `/coordinador/asesores?vista=cupos` conservando cohorte, búsqueda y estado, para los
  enlaces viejos.
- El administrador de facultad (decanato) sigue viendo sus asesores en `/admin/asesores`; la subpestaña «Asesores» lo
  lleva allá y «Cupos» se le abre aquí.
- El texto de «Por recibir» que nombraba la página «Cupos de asesores» ahora dice «Asesores y Cupos», subpestaña «Cupos».
- Probado: menú en el orden nuevo y resaltado también en el detalle de un asesor (`/coordinador/asesores/79`, con
  «Volver a asesores»); `/coordinador/cupos?estado=disponible` llega a Cupos con el filtro puesto; filtrar por «Salud»
  se queda en Cupos y «Limpiar» vuelve a Cupos. `tsc` sin errores; consola sin errores.

| Captura | Qué muestra |
|---|---|
| `va6-01-asesores.jpg` | Menú nuevo y la subpestaña «Asesores», abierta por defecto. |
| `va6-02-cupos-desde-direccion-vieja.jpg` | `/coordinador/cupos?estado=disponible` ya redirigido a la subpestaña «Cupos» con el filtro. |

### VA7 — Sistema de diseño en lo que faltaba (hecha, 13-dic-2026)

- `SolicitudesTable` (solicitudes de empresa; se ve en Gestión de Empresas del admin y en Solicitudes del coordinador):
  estado con `Etiqueta` (Pendiente «te toca», Aprobada «hecho», Rechazada «fuera de proceso»); el tipo (Empresa nueva,
  Carta de aceptación, Datos del egresado) en un chip neutro; «Aprobar», «Rechazar» y «Detalles» de cada fila como botón
  secundario; en los diálogos, un solo botón principal (aprobar o confirmar el rechazo); los paneles de antes y después,
  motivo, justificación y firmantes en neutros; los títulos «Datos de la Empresa» y «Datos del Supervisor» sin rojo; el
  aviso de caracteres que faltan en el tono «por vencer».
- `TablaSolicitudesCoordinacion` (bajas y cambios de asesor): «N por atender» con `Etiqueta` «te toca»; foco y enlaces en
  granate de identidad, no en rojo.
- `PaginaProceso`: los avisos de propuesta inválida o que no carga con el botón principal del sistema; «Volver» en
  identidad; el borde de «Verificado antes de asignar» cuando falta algo, en el tono «vencido».
- `DocumentosPropuestaSection`: el indicador de carga en gris.
- `GanttProyecto` (cambia en todas partes, respuesta 7): avance completo en «hecho» sólido, parcial en «hecho» suave, el
  borde de lo que viene de un período anterior en «por vencer», «✓ productos» en «hecho» y el período actual en identidad;
  la leyenda dice «borde de color» en lugar de «borde ámbar».
- `DocumentoInformeFinalVista`: «Volver al expediente» en gris con hover en identidad.
- «Ver el documento final (con marca de agua)» en Autorización de impresión ya usa `clasesBoton("enlace")`: es el granate
  de identidad que el sistema da a los enlaces, así que se deja.
- En `src/app/coordinador`, `src/components/coordinador` y `src/components/solicitudes` ya no queda ninguna clase de rojo,
  ámbar, verde ni azul de Tailwind, salvo `CoordinadorProgresoClient`, que se quita en VA8.
- Pruebas: todo en orden; `tsc` sin errores; consola sin errores. No hay en dev solicitudes de empresa pendientes ni bajas
  por atender: los botones de aprobar y rechazar de las filas y «N por atender» solo se revisaron en el código.

| Captura | Qué muestra |
|---|---|
| `va7-01-antes-solicitudes-empresa.jpg` | Antes: tipo en rojo y estado en verde. |
| `va7-02-despues-solicitudes-empresa.jpg` | Después: tipo neutro, estado con la etiqueta «hecho», «Detalles» como botón secundario. |
| `va7-03-detalle-solicitud.jpg` | Diálogo de detalles de un supervisor nuevo, en neutros. |
| `va7-04-gantt-76.jpg` | Gantt del proyecto 76 con los tonos del sistema. |
| `va7-05-propuesta-invalida.jpg` | Propuesta inválida con el botón principal del sistema. |

### VA8 — Sin la vista vieja de la propuesta (hecha, 13-dic-2026)

- Se borró `src/app/coordinador/propuestas/[id]/CoordinadorProgresoClient.tsx`: solo lo importaba `PaginaProceso`. Los
  componentes que usaba (`DocumentosPropuestaSection`, `HistorialProyectoAccordion`) siguen en uso en otras pantallas.
- `PaginaProceso`, cuando la propuesta no tiene proceso que mostrar, ahora enseña una tarjeta con «Propuesta N.º {id}»,
  un aviso según el estado y el botón para volver (a la sección de donde vino o a «Por revisar y asignar»). Función pura
  `avisoPropuestaSinProceso` (`src/lib/procesoCoordinador.ts`):
  - En redacción (o con empresa o datos en revisión): «Esta propuesta todavía no ha sido enviada a coordinación», tono
    «en espera».
  - Rechazada o anulada: «La propuesta fue rechazada / anulada · Ya no sigue en proceso», tono «fuera de proceso».
  - Con asesor pero de otra coordinación: «Este proceso no es de tu coordinación».
  - Número que no existe: «No se encontró la propuesta».
  No muestra el título: la propuesta puede no ser de su coordinación.
- `PaginaProceso` ya no llama a `getDetallePropuestaCoordinador` ni a `getAsesoresFacultad` en ese caso. La acción
  `getDetallePropuestaCoordinador` (`src/app/actions/coordinador.ts`) quedó sin uso; no se borró.
- Pruebas: el aviso por estado. Todo en orden; `tsc` sin errores; consola sin errores. Probado en el navegador: 43 (en
  redacción), 99999 (no existe, desde seguimiento con «Volver al seguimiento»); 67 sigue abriendo «Revisar y asignar» y
  76 sus ocho pestañas.

| Captura | Qué muestra |
|---|---|
| `va8-01-redaccion-43.jpg` | Propuesta 43 en redacción: el aviso en lugar de la vista vieja (antes: `antes-10-vista-vieja-43.jpg`). |

**Bloque VA1–VA8 completo.**
