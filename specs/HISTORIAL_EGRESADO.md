# Historial del egresado (8-dic-2026)

## Lo que pidió el usuario

La pestaña «Historial de propuesta» del egresado estaba desactualizada: solo mostraba lo de la propuesta. Debe mostrar el
historial más allá de la propuesta y usar el sistema de diseño (specs/SISTEMA_DISENO.md §7).

## Cómo estaba

- `src/app/egresado/historial/page.tsx` leía solo `historial_estados` (los cambios de estado de la propuesta) y los
  documentos de la propuesta.
- No mostraba la ejecución (registros, productos, informes de período o mensuales), el plan de trabajo, el informe final
  ni los recordatorios.
- Solo veía las propuestas que encabeza; los integrantes del equipo no veían nada.
- Diseño viejo: emojis, insignias de colores sueltos, el código del estado en crudo («en_ejecucion») y dos botones rojos.

## Hecho (sin commit)

- **Todo el proceso:** usa la misma línea de tiempo que la pestaña Histórico del «Ver proceso» del coordinador
  (`historicoDelProceso`). Incluye los cambios de estado, la bitácora (lo que envía el egresado y lo que revisa el
  asesor en el plan, la ejecución y el informe final) y los recordatorios de la coordinación. Va de lo más reciente a lo
  más antiguo, con filtros (Todo, Estados, Actividad, Recordatorios) y 30 por página.
- **Lo que no ve el egresado:** `historicoDelProceso(id, { paraEgresado: true })` quita los comentarios del asesor
  para el decanato, las notas de seguimiento, los avances del informe de visita sin completar y los recordatorios que la
  coordinación manda al asesor (`BITACORA_SOLO_PERSONAL` en `procesoCoordinadorServidor.ts`).
- **Equipos:** también lo ven los integrantes (aceptados o concluidos), con «Eres integrante del equipo».
- **Varias propuestas** (por ejemplo, una anulada y la actual): botones para elegir cuál ver. Sin elegir, muestra la más
  reciente que no esté anulada.
- **Documentos oficiales:** la propuesta enviada (fecha y hora) y los documentos que sube el asesor, con su nombre
  («Plan de Trabajo Firmado»…) y «Abrir». Si todavía no hay, una nota dice que los sube el asesor.
- **Diseño:** neutros, el estado con su nombre y su tono (`Etiqueta`), un solo botón principal («Ver la propuesta
  enviada (PDF)»), sin emojis.
- **Menú:** «Historial Propuesta» pasa a «Historial del proceso».
- **Línea de tiempo compartida:** `src/components/historial/LineaTiempo.tsx`, que ahora usan el coordinador y el
  egresado. En el egresado el filtro «Bitácora» se llama «Actividad».

## Prueba

- Como `inv.apartados@prueba.test` (propuesta 73, investigación en ejecución): antes, 3 cambios de estado; ahora, 32
  movimientos (3 estados y 29 de actividad: registros, productos del objetivo, capítulos del informe final, con lo que
  observó el asesor en «Ver el detalle»). «Estados» filtra a los 3.
- El Histórico del coordinador de la 73 sigue igual: 32 movimientos, 30 por página.
- `tsc` sin errores; lint sin errores en los archivos tocados.

Captura: `specs/capturas/historial-egresado/historial-73.jpg`.
