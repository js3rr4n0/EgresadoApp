# Pasantía con las mismas pestañas que proyecto e investigación (notas del 11-dic-2026)

Objetivo, en palabras del usuario: mejorar la pasantía «al mismo nivel que las otras 2 modalidades», con las mismas
pestañas para el egresado:

1. Envío de Propuestas
2. Historial del proceso
3. Plan de trabajo (no está en pasantía): con el cronograma de actividades.
4. Ejecución del trabajo
5. Informe final (no está en pasantía): una pestaña propia con agradecimientos (opcional), introducción, cronograma
   final firmado, carta de finalización satisfactoria, glosario de términos (opcional), etc.

Sistema de diseño: `specs/SISTEMA_DISENO.md` §7.

## 1. Cómo está hoy (revisado en el código)

**Menú del egresado** (`src/app/egresado/layout.tsx`):
- Con una pasantía se ocultan «Plan de trabajo», «Ejecución del trabajo» e «Informe final» (`SOLO_PROYECTO_INVESTIGACION`).
- En su lugar aparece «Reportes de actividades» (`/egresado/reportes`), que solo existe en pasantía.
- Así, la pasantía tiene cuatro pestañas: Envío de Propuestas, Historial del proceso, Reportes de actividades y
  (oculta) Preferencias.

**Cronograma de la pasantía:**
- Se redacta en la propuesta y lo revisa el asesor actividad por actividad (`RevisionCronogramaPasantia.tsx`), con el
  diagrama de Gantt (`/asesor/propuestas/[id]/imprimir?ganttOnly=true`).
- El coordinador ya lo ve, por período y subperíodo, con el estado de cada actividad, en la pestaña «Cronograma» de
  «Ver proceso» (`cronogramaDelProceso` en `src/lib/procesoPestanasServidor.ts`).
- El egresado no tiene una pantalla para consultarlo: lo ve repartido semana por semana en «Reportes de actividades».

**Informe final de la pasantía:**
- Es el último informe de período (`informes_mensuales` con `numero = periodos`). Las filas de los 5 informes se crean
  al inicio de la ejecución, así que el informe final existe desde el principio.
- Se abre desde la lista de informes de «Reportes de actividades», en `/egresado/reportes/informe/[id]`.
- En esa pantalla, una debajo de otra, están:
  - los datos del período y las actividades;
  - la introducción;
  - «Elementos del informe final»: los capítulos extra de la ficha, los agradecimientos, el cronograma final firmado
    y la carta;
  - el glosario;
  - los requisitos y el botón de envío.
- Lo que genera el sistema (portada, autoridades, índice, descripción de la empresa, las actividades de todos los
  períodos, las conclusiones y los anexos) solo se ve en «Ver documento del informe».

## 2. Entregas

### PS1. Menú igual en las tres modalidades

- La pasantía muestra Envío de Propuestas, Historial del proceso, Plan de trabajo, Ejecución del trabajo e Informe final.
- «Ejecución del trabajo» de la pasantía es la pantalla actual de «Reportes de actividades», con el nuevo nombre
  (pregunta 1). La dirección `/egresado/reportes` y todo lo que cuelga de ella se mantiene, para no romper enlaces ni
  avisos.
- Las direcciones `/egresado/plan` y `/egresado/informe-final` muestran la versión de pasantía cuando el proceso es una
  pasantía.

### PS2. Plan de trabajo de la pasantía (solo lectura)

- **Cronograma de actividades** por período (con los meses que abarca) y por subperíodo, con cada actividad: código,
  título, descripción y estado del registro («Sin registrar», «Borrador», «Enviada», «Con observaciones»,
  «Aprobada»).
- Avance de cada período («12 de 16 actividades aprobadas»), como en el coordinador.
- Marca de las actividades que cambiaron por una solicitud de cambio aprobada (nueva o modificada).
- Botón «Ver diagrama de Gantt», con la misma vista de impresión que usan el asesor y el coordinador.
- Arriba, el estado del plan: aprobado por el asesor, con su fecha y su dictamen (pregunta 4).
- Antes de que el asesor apruebe la propuesta, un aviso: «El cronograma se aprueba con la propuesta».

### PS3. Pestaña «Informe final» de la pasantía

Con la misma forma que el informe final de proyecto e investigación: la lista de elementos a la izquierda y el
elemento abierto a la derecha.

**Elementos que redacta o sube el egresado**, en el orden del documento:
1. Agradecimientos (opcional)
2. Introducción
3. Capítulos de texto que agregue la ficha (W3), si hay
4. Cronograma final firmado
5. Carta de finalización satisfactoria
6. Glosario de términos (opcional)

Cada uno muestra su estado en la lista, como los capítulos de las otras modalidades:
- texto: «Sin empezar», «En redacción» o «Completo»;
- documentos: «Falta subir», «Por verificar» o «Verificado por el asesor»;
- y, después de la revisión, «Con observaciones» si el asesor devolvió el informe.

**Elementos que genera el sistema**, en la misma lista con la etiqueta «Se genera solo» y de solo lectura: portada,
descripción de la empresa, actividades realizadas (el recopilado de todos los informes), conclusiones y cronograma real.
Al abrirlos se explica de dónde salen y se muestra un resumen.

**Abajo, «Envío del informe final»:**
- lo que falta para enviarlo (los mismos requisitos de hoy);
- el botón «Enviar informe final al asesor»;
- después del envío, el estado de la revisión y el dictamen del asesor;
- al final del proceso, la autorización de impresión (CF5).

**Botones de arriba:** «Ver documento del informe» (con la marca de agua de CF2 mientras no se autorice) y «Descargar
Word».

**Relación con «Ejecución del trabajo»** (pregunta 2): en la lista de informes, el último sale como «Informe final» y
lleva a la nueva pestaña. Los informes de los períodos 1 a 4 no cambian.

### PS4. Demostración

- Probar con la pasantía de Ana (117), tanto a la mitad del período 4 como en el cierre (`sembrar_pasantias_prueba.ts
  ana` y `ana --cierre`), y dejarla finalizada como está.
- Capturas en `specs/capturas/pasantia-pestanas/`.

## 3. Preguntas, con lo que se hará mientras tanto

| # | Pregunta | Mientras tanto |
|---|---|---|
| 1 | ¿«Reportes de actividades» pasa a llamarse «Ejecución del trabajo» en pasantía? | Sí, el mismo nombre en las tres modalidades. |
| 2 | El informe final de la pasantía también es el informe del último período, con sus actividades. ¿Ese período se reporta en «Ejecución del trabajo», como los demás, y la pestaña «Informe final» solo tiene los elementos del cierre? | Sí: las actividades del último período se siguen registrando en «Ejecución del trabajo»; el envío del informe pasa a la pestaña «Informe final». |
| 3 | ¿Desde cuándo se puede redactar el informe final? | Como hoy: desde el inicio de la ejecución, para que el egresado avance cuando quiera. El envío sigue sujeto a los requisitos de siempre. |
| 4 | ¿El plan de trabajo de la pasantía muestra algo más que el cronograma (objetivos, la fortaleza de la propuesta, el dictamen de aprobación)? | El cronograma, el Gantt y el estado de aprobación con el dictamen del asesor. |
| 5 | ¿El asesor y el coordinador también ven el informe final de la pasantía con la lista de elementos? | No en este bloque: el asesor sigue revisando en su pantalla actual, que ya tiene el cronograma antes de la carta. Se puede hacer después. |

## 4. Estado

| Entrega | Estado |
|---|---|
| PS1 | Hecha (11-dic-2026), sin commit; detalle en §5 |
| PS2 | Hecha (11-dic-2026), sin commit; detalle en §6 |
| PS3 | Hecha (11-dic-2026), sin commit; detalle en §7 |
| PS4 | Hecha (11-dic-2026), sin commit; detalle en §8 |

## 5. PS1 hecha (11-dic-2026)

Con las respuestas provisionales de §3.

**Menú** (`src/app/egresado/layout.tsx`):
- Las tres modalidades muestran las mismas cinco pestañas: Envío de Propuestas, Historial del proceso, Plan de trabajo,
  Ejecución del trabajo e Informe final.
- En pasantía, «Ejecución del trabajo» lleva a `/egresado/reportes` (la pantalla de reportes de actividades con el
  nuevo nombre). En proyecto e investigación sigue en `/egresado/ejecucion`.
- Antes de tener un proceso, también se muestran las cinco.
- La modalidad se lee con `procesoDelEgresado` (nuevo, `src/lib/procesoEgresado.ts`): la propuesta propia o la del
  equipo, fuera de los estados de redacción, rechazo o anulación.

**Pantallas de pasantía:**
- `/egresado/ejecucion` redirige a `/egresado/reportes`.
- `/egresado/plan` mostraba un aviso provisional; PS2 lo reemplazó por el cronograma.
- `/egresado/informe-final` llevaba al último informe de período; PS3 le dio su pantalla propia.

**Textos:**
- El título de `/egresado/reportes`, el subtítulo y el botón del inicio, y el «Volver» de la bitácora dicen ahora
  «Ejecución del trabajo».
- El subtítulo del inicio de un proceso finalizado decía «Su propuesta ha sido enviada a revisión». Ahora dice que el
  proceso finalizó con éxito.

**Limitación provisional:** al abrir «Informe final» en pasantía, la pestaña marcada es «Ejecución del trabajo», porque
el informe todavía vive bajo `/egresado/reportes`. Se corrige en PS3.

**Pruebas:**
- `tsc` y lint, sin errores.
- **Navegador, Ana (117, finalizada):** las cinco pestañas; Plan con el aviso; Ejecución con la pantalla de reportes;
  Informe final abre el informe 5; `/egresado/ejecucion` redirige.
- **inv.solo.demo (75):** «Ejecución del trabajo» sigue llevando a `/egresado/ejecucion`.

**Capturas:** `ps1-01` a `ps1-03` en `specs/capturas/pasantia-pestanas/`.

## 6. PS2 hecha (11-dic-2026)

**Qué ve el egresado en «Plan de trabajo»** (solo lectura):
- **Encabezado:** el título de la propuesta y el botón «Ver diagrama de Gantt».
- **Estado del plan:**
  - aprobado: «Cronograma aprobado», con el asesor y la fecha en que aprobó la propuesta y su cronograma. En ejecución
    recuerda que las actividades se registran en «Ejecución del trabajo» y que los cambios se piden desde ahí;
  - sin aprobar: «El cronograma se aprueba con la propuesta».
- **Cronograma de actividades:**
  - un bloque por período, con sus meses y sus fechas, y el avance («0 de 4 aprobadas»);
  - el período actual se abre solo y lleva la etiqueta «Período actual»;
  - dentro, cada subperíodo con sus fechas y sus actividades: código, título, descripción y estado del registro
    («Sin registrar», «Borrador», «Enviada», «Con observaciones», «Aprobada»);
  - las actividades que cambiaron por una solicitud aprobada llevan «Reubicada», «Pospuesta», «Modificada» o
    «Agregada por un cambio»;
  - arriba, el total: períodos, actividades, cuántas con cambios y cuántas aprobadas.
  - Las actividades eliminadas no aparecen.
- **Cambios aprobados durante la ejecución:** la lista de solicitudes aprobadas, con su fecha.
- Botón «Ir a la ejecución del trabajo».

**Diagrama de Gantt:** `/egresado/plan/gantt/[id]` usa la misma vista de impresión que el asesor y el coordinador.
- Esa vista ahora admite al egresado, solo en modo Gantt y solo para su propia propuesta (otra propuesta da 404).
- Las rutas `/admin/...` siguen cerradas para el egresado.

**Archivos:**
- `src/lib/planPasantiaServidor.ts` (`planPasantiaDe`);
- `src/components/egresado/PlanPasantiaEgresado.tsx`;
- `src/app/egresado/plan/gantt/[id]/page.tsx`;
- cambios en `src/app/egresado/plan/page.tsx` y `src/app/admin/propuestas/[id]/imprimir/page.tsx`.

**Hallazgo corregido:** en proyecto e investigación, la pestaña «Plan de trabajo» de un proceso finalizado decía «El
plan de trabajo se elabora después de que tu propuesta sea aprobada». Ahora incluye el estado `finalizada` (probado con
la 75).

**Pruebas:**
- `tsc` y lint, sin errores.
- **Navegador, pasantía 40** (julio.serrano, en el período 4): los cinco períodos con sus fechas, el período 4 abierto,
  los estados «Enviada», «Borrador» y «Sin registrar», dos actividades con cambio y los tres cambios aprobados.
- El Gantt abre; el de la 117 da 404 para este egresado.

**Capturas:** `ps2-01` a `ps2-04` en `specs/capturas/pasantia-pestanas/`.

**Notas para la reunión, sin tocar:**
- En la pasantía 40, las actividades «reubicada» y «pospuesta» siguen en su lugar original (1.2.6 y 1.2.7). Así están
  los datos de prueba; el coordinador las ve igual.
- La vista del Gantt muestra todavía la actividad eliminada 1.4.4 y el encabezado «Universidad de El Salvador». Las dos
  cosas ya estaban así para el asesor y el coordinador.

## 7. PS3 hecha (11-dic-2026), con los 3 puntos pendientes de PS2

**Pestaña «Informe final» de la pasantía** (`/egresado/informe-final`, `src/components/egresado/InformeFinalPasantia.tsx`):
- **Encabezado:** «Informe final», cuántos elementos obligatorios están listos («0 de 3») y «Descargar Word».
- **Avisos:** en revisión, con correcciones (con el comentario del asesor), aprobado o proceso finalizado con la
  impresión autorizada.
- **Datos del informe:** el período, la fecha de entrega, el envío, la extensión y «Ver documento del informe» (el mismo
  recuadro de antes).
- **Lista de elementos**, en el orden del documento que define la ficha:
  1. Portada, autoridades e índices
  2. Agradecimientos (opcional)
  3. Introducción
  4. Descripción de la empresa
  5. Descripción de las actividades realizadas por el pasante
  6. Conclusiones
  7. Cronograma final firmado
  8. Bitácora de modificaciones al cronograma
  9. Cronograma final ejecutado
  10. Contenido adicional
  11. Bibliografía
  12. Glosario de términos (opcional)
  13. Carta de finalización satisfactoria

  Los capítulos de texto que agregue la ficha entran en su lugar. Si la ficha quita un capítulo o un anexo, no aparece.
- **Estado de cada elemento:**
  - del egresado: «Pendiente», «Por corregir», «Completo», «Sin redactar» (opcionales), «N términos»;
  - documentos: «Falta subir», «Por verificar», «Verificado por el asesor»;
  - lo demás: «Se genera solo».
- **Al abrir un elemento:**
  - los del egresado muestran su editor de siempre (introducción, agradecimientos, capítulos de la ficha, glosario, carta y
    cronograma firmado);
  - los que genera el sistema explican de dónde salen. «Actividades realizadas» lista los informes de cada período con su
    estado, cuántas actividades están aprobadas y un enlace a cada uno.
  - Cada elemento tiene un enlace «Siguiente: …».
  - Sin elemento elegido, se abre el primero obligatorio que falta.
- **Envío del informe final:** los mismos requisitos de siempre y el botón «Enviar informe final al asesor».
  - Los requisitos y el envío se separaron en `RequisitosEnvio.tsx`, que también usa el informe de período.
  - El requisito del cronograma firmado ahora dice dónde subirlo: «Cronograma final firmado», en la pestaña «Informe
    final».

**Enlaces:**
- La dirección antigua del informe final (`/egresado/reportes/informe/[id]` del último informe) redirige a la pestaña,
  así que los avisos y los enlaces viejos siguen funcionando.
- En «Ejecución del trabajo», el botón del último informe lleva a la pestaña.
- Ya no queda la limitación de PS1: el menú marca «Informe final».
- El asesor sigue revisando en su pantalla de siempre (pregunta 5).

**Los 3 puntos de PS2:**
1. **Encabezado del Gantt:** decía «Universidad de El Salvador». Ahora dice «Universidad Católica de El Salvador», para
   todos los roles.
2. **Actividades eliminadas:** ya no salen en el Gantt ni en el documento de la propuesta (`imprimir` filtra
   `eliminada = false`).
3. **Cambios aprobados de la 40:**
   - La reubicación sí se había aplicado: fue un intercambio y «Asignación técnica» tomó el lugar 1.2.6. Lo que estaba
     mal era el texto del plan, que usaba el destino guardado en la solicitud. Ahora cada cambio se describe por su
     resultado: «Se reubicó «Asignación técnica»: intercambió su lugar con «Entorno de desarrollo»; ahora es la 1.2.6».
   - La postergación de «Autenticación y roles» (solicitud de prueba del 24 de septiembre) estaba aprobada sin aplicar.
     El script nuevo `scripts/reparar_cambios_aprobados.ts` busca los cambios aprobados sin aplicar y, con
     `--aplicar`, los aplica igual que la app. En desarrollo solo había ese; ahora es la 2.2.3.
   - Conviene correr el script sin `--aplicar` en la base principal, para ver si hay alguno.

**Otros ajustes:**
- El plan de una pasantía finalizada dice «La pasantía finalizó con éxito: este es el cronograma con el que se ejecutó».

**Pruebas:**
- `tsc` sin errores.
- Lint sin errores en los archivos nuevos. Los que quedan ya estaban, en archivos que no se tocaron o en líneas que no
  se tocaron de `admin/propuestas/[id]/imprimir`.
- **Julio Serrano (40):**
  - la lista completa con sus estados y los paneles de introducción, cronograma firmado, carta y actividades;
  - los requisitos y el botón apagado;
  - al guardar agradecimientos de prueba la lista pasó a «Completo»; después se dejaron en blanco otra vez;
  - la dirección antigua redirige y el botón de «Ejecución del trabajo» lleva a la pestaña.
- **Ana (117, finalizada):** «3 de 3 elementos obligatorios listos», el aviso del proceso finalizado, el cronograma
  verificado; el Gantt con el encabezado corregido.

**Capturas:** `ps3-01` a `ps3-07` en `specs/capturas/pasantia-pestanas/`.

## 8. PS4 hecha (11-dic-2026): recorrido con la 117

**Recorrido completo de la pasantía de Ana Recinos (117), con los scripts de demostración de siempre:**

1. `sembrar_pasantias_prueba.ts ana` la deja a la mitad del período 4.
   - **Plan de trabajo:** el cronograma aprobado, el período 4 abierto como «Período actual» y las actividades con su
     estado («Enviada»); 48 de 80 aprobadas.
   - **Informe final:** en borrador, «0 de 3 elementos obligatorios listos» y la introducción abierta. En «Actividades
     realizadas», los informes 1 a 3 están aprobados y el 4 y el final, en redacción.
2. `sembrar_pasantias_prueba.ts ana --cierre` la deja con los 5 períodos aprobados y el informe final enviado.
   - **Ana ve:** «Informe final en revisión», «3 de 3 elementos obligatorios listos» y el envío a tiempo.
3. **Asesor** (ases.emp.conf):
   - verifica el cronograma final firmado («Verificado por el asesor»);
   - guarda los comentarios para el decanato y aprueba el informe final.
4. **Administración** (como decanato, porque la cohorte de demostración no tiene coordinador): escribe el dictamen y
   autoriza la impresión. La propuesta queda «Proceso finalizado con éxito».
   - **Ana ve:** «Proceso finalizado con éxito: la impresión está autorizada» y el plan dice que es el cronograma con el
     que se ejecutó (capturas de PS3).

**Corrección en el script:** al volver la 117 a ejecución, `ana` y `ana --cierre` dejaban puesta la autorización de
impresión del cierre anterior, así que el documento salía sin marca de agua en plena ejecución. Ahora `prepararExistente`
borra la autorización, quién la dio y el dictamen.

**Estado final:** la 117 queda finalizada, como antes de la demostración.

**Capturas:** `ps4-01` a `ps4-05` en `specs/capturas/pasantia-pestanas/`.

**Bloque completo:** PS1–PS4 hechas, sin commit.
