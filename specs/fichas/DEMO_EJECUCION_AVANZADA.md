# Investigación y proyecto avanzados (10-dic-2026)

Igual que la pasantía de Ana (specs/fichas/DEMO_PASANTIA_AVANZADA.md): dos trabajos con ficha a la mitad del período 4,
para revisar las pantallas con datos realistas. Solo base de desarrollo.

```
npx tsx --env-file=.env.local scripts/fichas/demo_ejecucion_avanzada.ts
npx tsx --env-file=.env.local scripts/fichas/demo_ejecucion_avanzada.ts --restaurar
```

El respaldo queda en `scripts/respaldos/ejecucion_avanzada_75_76.json`. `--restaurar` lo usa para dejar todo como estaba.
`verificar_flujo.ts 75` y `76` dan «Flujo coherente».

Para llevarlas al cierre (CF6) se corre después `scripts/fichas/demo_cierre_fichas.ts`; ver specs/CIERRE_PROCESO.md §11.

## 1. Cuentas

Las cuentas de demostración `@demo.test` usaban la contraseña del recorrido integral. El 10-dic-2026 el usuario cambió la de las cuentas de esta tabla.

| Cuenta | Rol | Trabajo |
|---|---|---|
| inv.solo.demo@demo.test | Egresada | Propuesta 75, investigación individual (INV-ING-002-SOFT v4) |
| pro.lider.demo@demo.test | Líder | Propuesta 76, proyecto en equipo (PRO-ING-002-SOFT v4) |
| pro.int1.demo@demo.test | Integrante | Propuesta 76: objetivos 1.4 a 1.6 |
| pro.int2.demo@demo.test | Integrante | Propuesta 76: objetivos 1.7 a 1.9; tiene un registro observado |
| coord.demo@demo.test | Coordinador | Seguimiento de las dos |
| asesor.demo@demo.test | Asesor | Asesor de las dos (reactivada el 10-dic, ver §6) |

## 2. Qué deja el script

- **Cohorte nueva DEMO-EJECUCION-2026**, con las mismas fechas que DEMO-PASANTIA-2026.
  - La ejecución inicia el 1-sep-2026 (fecha de inicio de la carta).
  - Hoy (10-dic) es el día 11 del período 4 (30-nov al 29-dic).
- **Fechas anteriores:** lo que las propuestas ya tenían se corrió 80 días hacia atrás. Así la propuesta y el plan quedan antes del inicio.
- **Investigación 75:**
  - Períodos 1 a 3: los 4 elementos de cada objetivo están aprobados al 100 %, y los informes de los tres períodos también.
  - Bitácora: un ajuste a la metodología (período 2) y un hallazgo (período 3).
  - Período 4: la metodología del objetivo 1.4 está aprobada y el desarrollo, enviado al 60 %.
- **Proyecto 76:**
  - Las 9 actividades se repartieron en los 5 períodos; antes estaban todas en el período 1.
  - Algunas actividades pasan de un período al siguiente, por ejemplo 1.4.1.1 (40 %, luego 100 %).
  - Hay un retraso en la bitácora.
  - Informes 1 a 3 aprobados.
  - Productos aprobados de los objetivos 1.1, 1.2 y 1.7. Los del objetivo 1.4 están enviados y esperan revisión.
  - Período 4: 1.3.1.1 enviada, 1.5.1.1 en borrador y 1.8.1.1 observada.

## 3. Hallazgos

| # | Dónde | Hallazgo |
|---|---|---|
| 1 | Panel, investigación | Muestra «Supervisor empresarial: Ingeniera María López Demo» junto a «Empresa o institución: No aplica». La etiqueta es de pasantía. |
| 2 | Informe del período, investigación individual | Dice «Informe general de avances» e «Integrantes:» aunque hay una sola persona. |
| 3 | Informe final, investigación individual | Dice «Todo el equipo redacta cualquier capítulo» y «el líder la entrega». |
| 4 | Historial, investigación | Un documento aparece con su clave interna, «pdf_oficial_enviado». Es el mismo caso que «pdf_revisado» en la pasantía. |
| 5 | Plan de trabajo › Protocolo, investigación en ejecución | Con el protocolo ya aprobado, sigue mostrando «!» en «Objetivos general y específicos», el texto «Pendientes del protocolo: falta completar Objetivos específicos» y la sección «Envío al asesor». Viene de los datos del 20-nov, no del script; hay que revisar si es un dato viejo o la comprobación de objetivos por integrante. |
| 6 | Ejecución › Informes del período (las dos) | Las tarjetas de informes aprobados no dicen cuándo se enviaron ni si fue a tiempo. En pasantía sí se dice. |
| 7 | Ejecución › Productos por objetivo, proyecto | Cada producto lleva un emoji «📦». |
| 8 | Seguimiento del coordinador | En la misma cohorte, el límite del informe 4 cambia según la modalidad: el 5-feb-2027 en proyecto e investigación y el 8-ene-2027 en pasantía. Proyecto e investigación cuentan hacia atrás desde la aprobación final; pasantía, desde el fin técnico. Además, ninguna de las dos fechas coincide con el fin del período 4 (29-dic). Hay que decidir cuál vale. |
| 9 | Seguimiento del coordinador, proyecto | La tarjeta dice a la vez que el asesor tiene «1 entrega sin revisar fuera de plazo (hace 8 días)» y «1 entrega por revisar, dentro del plazo (hace 1 día)». El botón dice «Ver entregas por revisar (2)». Es correcto, porque son dos entregas, pero cuesta leerlo. |
| 10 | Asesor de demostración | asesor.demo@demo.test está desactivada y sigue asignada a las propuestas 75, 76 y 77. El seguimiento no avisa que el asesor no puede entrar. No sé si se desactivó a propósito en una prueba. |

**No revisado:**
- La vista del asesor (por el hallazgo 10).
- Las vistas de los integrantes del proyecto, como el registro observado de pro.int2.
- El decanato.

**Errores del script ya corregidos al probar:**
- El plan del proyecto no se guardaba, porque `numerar()` devuelve una copia del árbol.
- Los registros del proyecto quedaban a nombre del líder.
- Los egresados seguían en la cohorte anterior.

Capturas en `specs/capturas/demo-ejecucion/`.

## 4. Correcciones (10-dic-2026)

**Decisión del usuario: un solo informe por período.**
- Ya no hay informes individuales con un informe general aparte.
- Antes servían para comprobar que todos los integrantes trabajaban por igual. Ahora el sistema muestra el avance de cada integrante, y revisar tres informes individuales más el general era trabajo de más para el asesor.
- `opcionesRegistro` siempre devuelve `"unico"`.
  - Cinco versiones habilitadas pedían «cada integrante + general»: PRO-ING-001-SIST v2 e INV-ING-001-SIST v1 a v4. Ahora se leen como un solo informe que envía el líder.
  - Los tres informes individuales que ya tenía la propuesta 70 siguen en la base, pero ya no se muestran.
- En el constructor (EditorEjecucion), «Quién redacta» ya no es una lista: es un texto fijo.
- Los textos dicen «Informe de avances del período N», «Informe del período» y «Enviar informe», sin «general».

| # | Qué se hizo |
|---|---|
| 1 | El panel muestra «Supervisor empresarial» solo en pasantía. En proyecto e investigación aparece «Contacto en la institución», y solo si el trabajo tiene institución. |
| 2 | El documento del informe dice «Informe de avances del período N». Con una sola persona dice «Presenta:»; con varias, «Integrantes:». |
| 3 | En el informe final individual ya no aparecen «todo el equipo» ni «el líder»: dice «la entregas». |
| 4 | El historial ya no lista «pdf_oficial_enviado», porque era la misma «Propuesta enviada» de la primera fila. |
| 5 | Con el protocolo enviado o aprobado ya no se marcan pendientes, y la sección «Envío al asesor» se reemplaza por «El protocolo y el plan de trabajo están aprobados por el asesor» o «están en revisión». No se averiguó por qué marcaba los objetivos: con el protocolo aprobado ya no importa. |
| 6 | Las tarjetas de informes dicen «Enviado: fecha» y «Entregado a tiempo» o «fuera de tiempo» (a tiempo = hasta el último día del período). |
| 7 | Sin emoji: dice «Productos: …». |
| 9 | Cuando también hay entregas vencidas, «Le toca» dice «Asesor: además, 1 entrega todavía dentro del plazo». |

**Pendientes de decisión:** 8 (límite del informe 4 según la modalidad) y 10 (asesor.demo desactivada).

**Hallazgo nuevo (11):**
- Con «exigir actividades aprobadas», el informe solo se puede enviar cuando el asesor aprobó la última actividad del período.
- Esa actividad termina el día 30, así que su aprobación siempre llega después del fin del período. Por eso el informe queda «fuera de tiempo» casi siempre.
- En los datos de prueba, los tres informes salen fuera de tiempo, enviados entre 2 y 3 días tarde.
- Conviene decidir un margen, por ejemplo unos días después del cierre del período, o contar desde la última aprobación.

**Pruebas:**
- `verificar_fichas.ts`: 795 comprobaciones, todo en orden.
- Se actualizaron cuatro comprobaciones viejas que ya fallaban antes de este cambio. Venían de quitar la justificación de la pasantía y de mover las cartas a `reglasCarta.ts`.
- Se agregó una comprobación del texto «además».
- Probado en el navegador con inv.solo.demo, pro.lider.demo y coord.demo.

## 5. Margen de entrega del informe (decisión del usuario, 10-dic-2026, hallazgo 11)

- El informe del período cuenta como entregado a tiempo hasta **5 días después del cierre del período**.
  - Son los 3 días que tiene el asesor para revisar la última actividad, más 2 para enviar.
  - Está en `src/lib/entregaInforme.ts` (`MARGEN_ENTREGA_INFORME`). Si se quiere otro margen, se cambia ahí.
- Vale para las tres modalidades:
  - **Pasantía:** fecha de entrega, aviso de «faltan N días», cumplimiento al enviar, «Reportes de actividades» y el encabezado de cada informe.
  - **Proyecto e investigación:** las tarjetas de los informes y la rúbrica del asesor.
- El límite de la cohorte sigue siendo el máximo: el margen nunca lo pasa.
- Los informes ya enviados conservan su cumplimiento guardado. En pasantía se guarda al enviar; en proyecto e investigación se calcula al mostrarlo, así que ahí se recalcula con el margen.
- **Comprobado:**
  - Propuesta 76: los informes 1 a 3 (enviados 2 o 3 días después del cierre) quedan «Entregado a tiempo», y el 4 vence el 3-ene-2027.
  - `verificar_fichas.ts`: 796 comprobaciones, todo en orden.
- **No probado en el navegador:** las pantallas de pasantía; solo pasaron `tsc` y las pruebas.

## 6. Puntos 8 y 10 (10-dic-2026)

**8, no era un problema de la app.** El usuario lo aclaró así: la fecha de entrega de cada persona depende de cuándo inició su ejecución, pero el límite de la cohorte es uno solo y sale de su configuración.
- La app ya funciona así en las tres modalidades. El límite de cada informe se calcula hacia atrás desde la aprobación final de la cohorte (`fechasMaximasInformes`, F2), y la pantalla de cohortes guarda sus fechas de informes con esa misma regla (`fechasInformesCohorte`).
- El 8 de enero salió de mi script `sembrar_pasantias_prueba.ts`. Llenaba los informes con las fechas `maxPrimerInforme…` de la cohorte, y esas cohortes demo tenían fechas escritas a mano que no cuadraban con su aprobación final.
- **Corregido:**
  - el script ahora usa la regla de la app;
  - los informes de Ana (117) quedaron con 7-nov, 7-dic, 6-ene, 5-feb y 7-mar;
  - las cohortes DEMO-PASANTIA-2026 y DEMO-EJECUCION-2026 tienen sus fechas de informes derivadas de la aprobación final, igual en los dos scripts.
- **Sin tocar:** otras 7 pasantías de prueba (propuestas 40, 47, 65, 66, 112, 113 y 116) guardaron sus límites con la regla anterior a F2. Si se quieren al día, hay que recalcularlos.

**10. Reactivada.** asesor.demo@demo.test vuelve a estar activa (el usuario la había desactivado en una prueba).
- Comprobado: entra y ve en «En ejecución» las propuestas 75 y 76, con 3 entregas por revisar.

**12 (nuevo, corregido).** En el panel del asesor y en «Ver progreso», el botón de proyecto e investigación decía «Ejecución del equipo», también para un trabajo individual. Ahora dice «Ejecución del trabajo».

**Límites recalculados (10-dic-2026).** A pedido del usuario se recalcularon los límites de las 7 pasantías de prueba restantes (40, 47, 65, 66, 112, 113 y 116) con la regla de la app. Son 35 informes, y en todos el límite quedó igual o más tarde que antes. El respaldo con las fechas anteriores está en `scripts/respaldos/limites_informes_pasantia_antes.json`. Ya no queda ningún informe de pasantía con un límite distinto al de la regla.
