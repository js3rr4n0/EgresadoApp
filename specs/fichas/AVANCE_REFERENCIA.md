# Porcentaje de referencia del avance (notas del 3-dic-2026)

## Lo que se pidió

- Los avances parciales se resuelven con las fechas del registro: el egresado indica cuándo trabajó cada actividad
  (por ejemplo, 2 días en una y 3 en otra) y el avance de cada una.
- El sistema da un **porcentaje de referencia**, solo como estimado, según el tiempo planificado de la actividad en el
  plan de trabajo:
  - planificada en 2 semanas y registrada 1 → 50 %; planificada en 1 semana → 100 %;
  - planificada en 3 subperíodos → 33.33 %, 33.33 % y el último compensa hasta 100 %;
  - planificada en 1 semana y registrados 3 días → también da referencia (la parte proporcional).
- **Validación extra:** el porcentaje que ingresa el egresado no debe superar el de 2 subperíodos de la actividad.

## Cómo quedó

- `src/lib/fichas/avanceReferencia.ts` (puro):
  - `diasPorColumna`: días de cada columna del cronograma (subperíodo con `diasSubperiodos`, o el período entero; los
    meses cuentan 30 días).
  - `referenciaAvance`: días planificados = suma de las columnas marcadas. La referencia acumulada = días cubiertos por
    los registros enviados anteriores más las fechas del registro (sin contar dos veces los días traslapados) entre los
    días planificados; 100 % cuando se cubre todo el tiempo (así el último compensa el redondeo).
  - Se sugiere `avance anterior + lo que suman las fechas` (entero), o 100 si ya se cubrió el tiempo.
  - **Tope:** en un registro se suma como máximo `max(2 × 100/unidades, lo que suman las fechas)` sobre el avance
    anterior, nunca más de 100. Decisión propia: si las fechas cubren más de 2 subperíodos, el tope es lo que cubren
    (si no, la propia referencia quedaría prohibida).
  - `referenciaRegistro`: arma la referencia de un registro con los de la ejecución (cuentan los enviados de períodos
    anteriores; los borradores no). Las subactividades (nivel 5, terminada o no) no llevan referencia.
- Días calendario: 3 días de una semana de 7 → 42.86 %, igual que los subperíodos de la ficha (30 / 4 = 7, 7, 7, 9).
- `getEjecucionProyecto` devuelve `diasColumna`; `guardarRegistroPlan` rechaza el avance que pasa del tope (también
  en borrador). De paso se corrigió `registrable`, que no se esperaba (`await`) y por eso nunca bloqueaba.
- `RegistroActividadProyecto`: caja «Porcentaje de referencia» en «Avance de la actividad», con los subperíodos
  planificados, los días que suman las fechas, la referencia, el tope y el botón «Usar N %»; el input lleva `max` y un
  aviso en rojo si se pasa del tope.
- Pruebas: sección 58 de `scripts/fichas/verificar_fichas.ts` (10 comprobaciones).
