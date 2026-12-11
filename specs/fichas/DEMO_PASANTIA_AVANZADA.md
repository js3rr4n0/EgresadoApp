# Pasantía avanzada para revisar las pantallas del egresado (10-dic-2026)

Para revisar las páginas que usa un egresado de pasantía, la pasantía de Ana quedó a mitad de la ejecución.

- **Egresada:** `ana.recinos@catolica.edu.sv`, cuenta de prueba que creó el usuario.
- **Propuesta:** la 117, de pasantía.

Solo en la base de desarrollo.

## 1. Cómo se preparó

```
npx tsx --conditions=react-server --env-file=.env.local scripts/sembrar_pasantias_prueba.ts ana
```

- **Desde el 10-dic** el script necesita `--conditions=react-server`. Con `ana --cierre` la deja al final del proceso,
  lista para el cierre (CF6, specs/CIERRE_PROCESO.md §11).

- **Qué hace el script:** es el mismo que siembra las pasantías A y B (`andrea.martinez@…`, `kevin.rivas@…`). La opción
  `ana` no crea un usuario: avanza la propuesta 117 en su lugar.
- **Respaldo:** antes de cambiar nada, guarda cómo estaba la propuesta en `scripts/respaldos/pasantia_ana_117.json`.
- **Se puede volver a correr:** borra lo que agregó la vez anterior y lo vuelve a crear.
- **Para dejarla como estaba:**
  ```
  npx tsx --conditions=react-server --env-file=.env.local scripts/sembrar_pasantias_prueba.ts ana --restaurar
  ```
  Restaura el estado, la cohorte, las fechas de la carta y demás datos de la propuesta, y borra lo agregado. La cohorte
  de demostración también se borra si nadie más la usa.
- **Imagen de evidencia:** el script pedía `images/2.png`, que no está en el repositorio. Ahora, si no la encuentra,
  usa la imagen neutra `scripts/datos/imagen_prueba.png`.

## 2. Cómo quedó (hoy, 10-dic-2026)

| Qué | Estado |
|---|---|
| Cohorte | `DEMO-PASANTIA-2026` (nueva, con fechas pasadas), configurada para Ciencias Empresariales como su cohorte real: administración central, sin coordinación. Su cohorte anterior era C1-2027, que recién abre la recepción y no permite una ejecución avanzada. |
| Propuesta | En ejecución. Enviada el 6-ago, aprobada el 13-ago, primer contacto el 15-ago e inicio de la ejecución el 17-ago. Asesor: «Asesoría Empresariales (prueba)», de su facultad. Título: «Sistema de seguimiento de solicitudes de servicio al cliente para AES CLESA». |
| Carta | La suya, con nuevas fechas: emitida el 11-ago-2026, del 1-sep-2026 al 28-ene-2027. |
| Cronograma | 80 actividades en 5 períodos: Septiembre · Octubre · Octubre – Noviembre · Noviembre – Diciembre · Diciembre 2026 – Enero 2027. |
| Períodos 1 a 3 | Todas las semanas aprobadas, con notas del asesor; los informes 1, 2 y 3 aprobados. |
| Visita del asesor | Hecha el 2-dic. |
| Período 4 (actual) | Subperíodo 4.1 enviado, devuelto con observaciones en 4.1.2 y 4.1.3, y reenviado: espera la revisión. Subperíodo 4.2 adelantado en borrador: una actividad completa y otra a medias. Una solicitud de cambio pendiente (agregar una actividad en 4.4). |
| Informes 4 y final | En redacción. |

**El contenido de las actividades no corresponde a su carrera:** Ana es de Mercadeo, pero los marcos, descripciones y
conclusiones son los de la pasantía A (desarrollo de software). Basta para revisar las pantallas.

Otra propuesta de Ana, la 96 (investigación), sigue en redacción y no se tocó.

## 3. Páginas recorridas

- Panel (`/egresado`) y historial del proceso.
- Plan de trabajo, ejecución del trabajo e informe final: en pasantía no tienen contenido (ver §4).
- Reportes de actividades:
  - el subperíodo actual, próximas y completadas;
  - una actividad en revisión;
  - los informes 3 y final, y el documento del informe 3;
  - la bitácora.
- Preferencias de notificaciones.
- La propuesta (`/egresado/redactar?id=117`) y su impresión: los períodos ya salen con los meses que abarcan.

No hubo errores en la consola. Capturas en `specs/capturas/demo-pasantia/`.

## 4. Lo que encontré para corregir

Son cosas de contenido o de funcionamiento. Lo visual lo revisa el usuario.

1. **Panel: mensaje desactualizado.** Durante la ejecución sigue diciendo «Su propuesta ha sido enviada a revisión…».
2. **Panel: coordinación en una cohorte sin coordinador.**
   - En Empresariales, donde la cohorte no tiene coordinación, el panel muestra «Coordinador: Sin asignar».
   - El seguimiento incluye el paso «Revisión de requisitos y asignación de coordinador», y el inicio de la ejecución
     dice «La coordinación dio inicio a la ejecución».
   - Debería decir «Administración» o no mostrar esos pasos.
3. **Panel: tabla de propuestas.**
   - Su título es «Propuesta en Evaluación», aunque lista todas las propuestas.
   - La investigación en redacción aparece como «En espera» en el panel y como «Redactando» en el historial.
4. **Historial: nombres de documentos.** Las propuestas revisadas aparecen con su clave interna
   («pdf_revisado_1786033800014»).
   - La causa: `nombreDoc` (`src/app/egresado/historial/page.tsx`) solo conoce los cuatro documentos obligatorios.
   - Deberían decir, por ejemplo, «Propuesta revisada (versión 1)».
5. **Menú: pestañas vacías en pasantía.**
   - «Plan de trabajo», «Ejecución del trabajo» e «Informe final» solo muestran un aviso como «La ficha de esta
     propuesta no tiene plan de trabajo» o «En pasantía, tus actividades están en Reportes de actividades».
   - Conviene ocultarlas en pasantía o llevar a Reportes.
6. **La propuesta en ejecución muestra el estado crudo:**
   - el recuadro «Estado actual» de `/egresado/redactar` dice «en_ejecucion»;
   - la causa: a `estadosLabel` (`src/app/egresado/redactar/page.tsx`) le faltan los estados de ejecución;
   - además, ese recuadro es ámbar con un punto que late, contra el sistema de diseño.
7. **Reportes: «Extensión: 27 de 20 páginas».** Se lee raro; quiere decir 27 páginas con un mínimo de 20.
8. **Reportes: fecha de entrega.**
   - La lista dice que la entrega es el día 30 del período (informe 1: 30-sep).
   - El detalle del informe muestra además el límite de la cohorte (informe 1: 10-oct).
   - Falta decidir cuál vale para «a tiempo», y decirlo igual en las dos pantallas.
9. **Preferencias de notificaciones:** se ven textos de demostración («Notificación 1» a «Notificación 5»,
   «Notificación de demostración…»).
10. **La impresión de la propuesta tarda más de 10 segundos** con las 80 actividades (`/egresado/redactar/imprimir`).
11. **Diseño anterior al sistema de diseño:** panel, historial, reportes, actividad, informes, bitácora y
    notificaciones. Es lo que el usuario va a revisar.

## 5. Ajustes al script de siembra

- **Opción `ana`** con respaldo y `--restaurar`.
- **Cohorte con fechas propias:** las cohortes nuevas pueden tener sus fechas y su configuración por facultad.
- **Solicitud de cambio pendiente:**
  - ahora cae en el período en curso, como piden las reglas (antes caía en el último período);
  - su justificación ya no menciona al «director médico», que era de la pasantía del hospital.
- **Imagen de reserva** en `scripts/datos/imagen_prueba.png`.

## 6. Correcciones (10-dic-2026)

| # | Hallazgo | Qué se hizo |
|---|---|---|
| 1 | Mensaje del panel | El subtítulo depende del momento: en ejecución (con un texto propio para pasantía), aprobada o enviada (`subtituloPanel` en `src/app/egresado/page.tsx`). |
| 2 | Coordinación sin coordinador | El panel dice «Coordinación: A cargo de la administración» cuando la cohorte no tiene coordinación en la facultad (`ResumenPropuestaEnviada`, prop `sinCoordinador`). El paso de ejecución dice «Se dio inicio a la ejecución.» si no hay coordinador. El paso «Revisión de requisitos y asignación de coordinador» ya se adaptaba solo; lo mostraba porque el script había escrito un evento «coordinador asignado». Ahora, en la pasantía de Ana, la administración solicita el asesor directamente, como en el flujo real. |
| 3 | Tabla de propuestas | El botón bloqueado decía «Propuesta en Evaluación»; ahora dice «Propuesta en proceso». El historial usa el mismo estado que la tabla del panel (`estadoFila`): «En espera» si otra propuesta está en proceso. |
| 4 | Nombres de documentos | Las propuestas reenviadas se llaman «Propuesta reenviada con ajustes (reenvío N)». |
| 5 | Pestañas vacías | El menú oculta «Plan de trabajo», «Ejecución del trabajo» e «Informe final» si el proceso en curso es una pasantía, y «Reportes de actividades» si es un proyecto o una investigación (propio o del equipo). Sin proceso en curso se ven todas, como antes. Las direcciones siguen funcionando. |
| 6 | Estado crudo | El recuadro «Estado actual» usa la misma etiqueta que la tabla del panel cuando el estado no está en su lista («En ejecución»). |
| 7 | Extensión | «27 páginas (mínimo 20)», «7 páginas · mínimo 20» y «87 páginas en total · mínimo 100»; también en el encabezado de cada informe. |
| 8 | Fecha de entrega | El sistema ya tenía una regla: «a tiempo» se cuenta hasta el último día del período, y el límite de la cohorte es el plazo máximo (al vencer, el período se cierra). Ahora la lista lo explica y muestra el límite de la cohorte también en los informes pendientes, no solo en los atrasados. |
| 9 | Notificaciones de demostración | **Pestaña oculta** en el menú del egresado (decisión del usuario, 10-dic-2026); también el enlace del asesor; las páginas siguen en `/egresado/notificaciones` y `/asesor/notificaciones`. Motivo: Toda la función de preferencias de correo es de demostración: el envío no está conectado y las cinco notificaciones son ejemplos (`NOTIFICACIONES_DEMO` en `src/lib/notificacionesCorreo.ts`). Hay que decidir qué notificaciones reales se listan, o si se oculta la pestaña mientras tanto. |
| 10 | Impresión lenta | **No era un problema.** Los 11 segundos eran la primera compilación del servidor de desarrollo; ya compilada tarda unos 2 segundos. En desarrollo, el panel y los reportes tardan unos 5 segundos. |

Probado con la cuenta de Ana: panel, menú, historial, «Estado actual» de la propuesta, reportes e informe 3.
- Al volver a correr el script, los informes cambian de número (ahora 152 a 156).
- `tsc` limpio y sin errores nuevos de lint.
- Captura: `11-panel-corregido.jpg`.
