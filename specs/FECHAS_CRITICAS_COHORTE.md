# Fechas críticas de la cohorte (notas del 6-dic-2026)

Origen: notas del usuario del 6-dic-2026. Las fechas críticas se configuran en la cohorte («+ Nuevo ciclo», en Fechas y
períodos del administrador) y nunca en la ficha. De la ficha solo dependen las fechas de los informes.

Este documento tiene cinco partes:
- §1 Las fechas que se piden.
- §2 Diagnóstico: qué existe y dónde se usa.
- §3 Respuestas a las preguntas del usuario, incluidos los conflictos con el constructor de la ficha.
- §4 Entregas.
- §5 Avisos pendientes, porque el módulo de notificaciones todavía no existe.
- §6 Decisiones que debe tomar el usuario antes de implementar.

## 1. Las fechas que se piden

| # | Fecha | Qué hace |
|---|-------|----------|
| 1 | Inicio de recepción de propuestas | Antes de esta fecha no se reciben propuestas. |
| 2 | Fin de recepción de propuestas | Después de esta fecha no se reciben propuestas. |
| 3 | Fecha límite para aprobar propuestas | Pasada esta fecha no se aprueba ninguna propuesta, salvo un caso especial que autorice el administrador. |
| 4 | Fecha mínima para iniciar la ejecución | Antes de esta fecha ningún trabajo pasa a «ejecución», aunque cumpla los 21 días y todos los requisitos. |
| 5 | Finalización del período técnico | Fecha máxima para terminar el período técnico de cada trabajo; cada trabajo tiene su propio inicio y fin. Pasarla es «retraso técnico»: el trabajo puede seguir hasta el fin del período administrativo, con autorización del administrador. Sirve para pagos a asesores y para medir retrasos y sus causas. Normalmente cae 10 a 15 días antes de la fecha 6. |
| 6 | Finalización del período administrativo | Una sola fecha para toda la cohorte, que marca su cierre. Al llegar, todo trabajo activo queda «fuera de proceso» («retraso administrativo»). Solo sigue si el administrador lo autoriza, después del aval de la universidad. |
| 7 | Fechas máximas de aprobación de los informes | Las calcula el sistema a partir de la fecha 5: informes de los períodos 1 a 4 y el informe final consolidado, que debe quedar aprobado antes de la fecha 5. Sirven para prever retrasos. |

**Regla del cierre** (ejemplo del usuario): un lugar cierra a las 6 p. m. A quien llega a esa hora ya no lo dejan
entrar, pero a quien ya estaba adentro lo atienden hasta terminar. El sistema sigue funcionando para los casos que ya
estaban dentro de la cohorte.

## 2. Diagnóstico

### 2.1 Qué guarda hoy la cohorte (`periodos` en `src/lib/schema.ts`)

| Campo en la base | Dice el formulario | Fecha de las notas | Observación |
|------------------|--------------------|--------------------|-------------|
| `inicio_recepcion` | Inicio de recepción | 1 | Existe. |
| `fin_recepcion` | Fin de recepción | 2 | Existe. |
| `max_aprobacion_propuesta` | Aprobación de propuestas | 3 | Existe, pero **no bloquea nada**: solo se muestra como etapa en el seguimiento del coordinador. |
| `max_inicio_proceso` | Inicio de ejecución | 4 | Existe. El nombre dice «máximo», pero las notas la piden como **mínimo**. Hoy **no bloquea nada**: se usa para la fase del seguimiento y como base de los informes de una pasantía especial. |
| `max_aprobacion_final` | Finalización del periodo técnico | 5 | Existe, pero el sistema la lee de dos formas distintas (ver §2.3). |
| — | — | 6 | **No existe.** No hay ningún campo para el período administrativo. |
| `max_primer_informe` … `max_cuarto_informe`, `max_informe_final` | Sección «3. Pasantía» | 7 | Se escriben a mano o con «Calcular fechas automáticamente», que cuenta **hacia adelante** desde el fin de recepción (+21 días, luego +1 a +5 meses). Las notas piden calcularlas **hacia atrás** desde la fecha 5. |
| `visita_asesor_inicio`, `visita_asesor_fin` | Sección «3. Pasantía» | — | No está entre las fechas de las notas (ver §6, D5). |

El formulario (`src/components/PeriodosManager.tsx`) dice: «**Proyecto e investigación** toman sus períodos, informes y
plazos de su ficha», y llama a la sección de informes «3. Pasantía… Solo las usa la pasantía». Las notas piden que esas
fechas apliquen a las tres modalidades.

El formulario además:
- Usa clases sueltas (`emerald`, `amber`, `blue`, `red`), un botón verde con emoji («✨ Calcular…») y tarjetas con
  cintas de color que no informan nada. Eso va contra el sistema de diseño (`specs/SISTEMA_DISENO.md` §7).
- Solo valida que el fin de recepción sea posterior al inicio. No revisa el orden de las demás fechas.

### 2.2 Dónde se usan hoy las fechas

| Regla de las notas | Qué hace el sistema hoy | Dónde |
|--------------------|-------------------------|-------|
| 1. Inicio de recepción | **No se revisa.** Se puede iniciar una propuesta antes de la fecha. | `initPropuesta` en `actions/propuestas.ts` |
| 2. Fin de recepción | Se revisa al **iniciar** la propuesta. Al **enviarla** no se revisa: una propuesta iniciada a tiempo se puede enviar por primera vez después del cierre. | `initPropuesta` y `enviarPropuesta` |
| 3. Límite de aprobación | **No se revisa.** La propuesta pasa a `aprobada` por tres caminos distintos y ninguno mira la fecha: el administrador cambia el estado, el coordinador acepta la asignación y el asesor aprueba. | `adminPropuestas.ts`, `responderAsignacionCoordinador`, `aprobarPropuestaAsesor` |
| 4. Inicio mínimo de la ejecución | **No se revisa.** `darInicioPlanTrabajo` exige el plan aprobado y los documentos, pero no los 21 días (pendiente P1 de `SEGUIMIENTO_COHORTES.md`), ni el primer contacto, ni la fecha 4. | `coordinador.ts` |
| 5. Retraso técnico | Solo se **muestra**. El seguimiento del coordinador marca «fuera de proceso» si el fin estimado pasa del período técnico, pero toma como fin técnico `max_informe_final`, no la fecha 5. Nada se bloquea y no hay autorización para continuar. | `fechasPeriodos()` en `lib/seguimientoCoordinacion.ts` |
| 6. Retraso administrativo | No existe. El seguimiento de cohortes llama «cierre administrativo» a `max_aprobacion_final` (la fecha 5) y calcula «riesgo de baja» contra ella. | `lib/seguimientoCohortes.ts` |
| 7. Fechas de informes | **Pasantía con forma de la fase 1** (5 períodos de 30 días): usa las 5 fechas de la cohorte. **Pasantía especial**: `max_inicio_proceso` + k × días del período. **Proyecto e investigación**: sus informes de período (`informes_plan`) no tienen fecha límite propia. Para el seguimiento se toman las 5 de la cohorte, y si la ficha tiene más de 5 períodos, del 6 en adelante repiten la fecha del informe final (error). | `informesMensuales.ts`, `registrosActividad.ts`, `seguimientoCoordinacionServidor.ts`, `seguimientoCohortes.ts` |

### 2.3 El conflicto de nombres que hay que resolver primero

Hoy hay dos lecturas de los mismos campos:

| Campo | Formulario de la cohorte | Seguimiento del coordinador (SC, respuesta «por confirmar») | Seguimiento de cohortes (K) |
|-------|--------------------------|-------------------------------|------------------------------|
| `max_informe_final` | Informe final de la pasantía | **Fin del período técnico** | Fin de «Último mes» |
| `max_aprobacion_final` | **Finalización del periodo técnico** | **Fin del período administrativo** | «Cierre administrativo» |

Las notas del 6-dic confirman lo que dice el formulario:
- `max_aprobacion_final` es la **fecha 5** (fin del período técnico);
- `max_informe_final` pasa a ser la fecha máxima de aprobación del informe final consolidado, calculada (fecha 7);
- hace falta un campo nuevo para la **fecha 6**.

`SEGUIMIENTO_COORDINADOR_AJUSTES.md` dejó `fechasPeriodos()` como el único lugar que hay que cambiar cuando esto se
confirmara.

### 2.4 Informe de cierre de la cohorte

Ya existe, con estas limitaciones:
- **Dónde está:** «Resumen del cierre administrativo» (K3), en Seguimiento de cohortes.
- **Qué incluye:** egresados que finalizaron, empresas, egresados por asesor y asesor por empresa.
- **Cuándo se ve:**
  - no tiene una ventana de 10 días: se ve siempre, mientras la cohorte esté activa;
  - la cohorte desaparece de la lista en cuanto el administrador la cierra a mano («Cerrar ciclo»);
  - la fase «finalizada» se muestra con «—».
- **Qué le falta:**
  - no incluye **casos especiales** (aprobaciones tardías autorizadas, retrasos técnicos, trabajos fuera de proceso,
    continuaciones autorizadas), porque esos registros todavía no existen;
  - su fecha de cierre es la fecha 5, no la 6.

## 3. Respuestas a las preguntas del usuario

### 3.1 «Las fechas máximas del período funcionan solo para pasantía»

Es cierto, y el formulario lo dice así (§2.1). Proyecto e investigación calculan sus períodos desde la fecha de la carta
con la duración de su ficha, pero sus informes no tienen una fecha máxima de la cohorte. Con este spec, las fechas
máximas (fecha 7) se calculan para las tres modalidades con la misma regla (§3.3). Lo único que cambia entre fichas es
**cuántos** informes hay y **cada cuánto**.

### 3.2 ¿El problema es que la ficha también configura fechas?

Sí. La pestaña Ejecución del constructor define:
- el número de períodos;
- la duración de cada período, en días o meses;
- de dónde sale el inicio (carta o etapa anterior);
- hitos con ventanas de días;
- el plazo del primer contacto.

Con eso, un trabajo puede necesitar más tiempo del que la cohorte tiene entre la fecha 4 y la 5, o tener informes que no
coinciden con las 5 fechas de la cohorte. La regla que propongo:

> **La cohorte pone los límites; la ficha pone el ritmo.** La cohorte fija las fechas 1 a 6. La ficha solo dice cuántos
> informes hay y cada cuánto. Las fechas máximas de esos informes se calculan **hacia atrás desde la fecha 5**. Si la
> ficha no cabe en la cohorte, el sistema lo avisa al habilitar la ficha para esa cohorte.

### 3.3 Cálculo de las fechas máximas (fecha 7)

Para una ficha con N períodos de D días:
- **Informe final consolidado:** debe quedar aprobado a más tardar en la fecha 5.
- **En las tres modalidades el informe N es el informe final** (D3, aclarado el 6-dic). En la pasantía es el
  consolidado; en proyecto e investigación es el documento final, más completo, que ya incluye lo hecho en el último
  período. Por eso el último período no tiene informe propio. Entonces:
  - informe N (final) = fecha 5;
  - informe k = fecha 5 − (N − k) × D.
  - Con la forma común (5 × 30): P1 = F5 − 120, P2 = F5 − 90, P3 = F5 − 60, P4 = F5 − 30, final = F5.
- No hay ventana aparte para el informe final: la fórmula es la misma con o sin etapa «Informe final».

En pantalla, el formulario muestra una vista previa con la forma más común (5 informes de 30 días). En la cohorte se
guardan las 5 fechas de esa forma, para no romper lo que ya las lee. Para otra ficha, el cálculo se hace en el momento con
`src/lib/fechasCohorte.ts`, un módulo puro y probado.

**Previsión de retrasos:** cada trabajo tiene su propio calendario, contado desde su inicio y con la duración de su
ficha. Si el informe k se aprueba X días después de su fecha máxima, se suman X días a los informes que faltan y al
final. Si el final proyectado pasa de la fecha 5, hay **retraso técnico previsto**: se marca en el seguimiento del
coordinador y en el de cohortes, y se registra el aviso pendiente (§5).

### 3.4 Opciones del constructor que pueden chocar, y qué hacer con cada una

| Opción de la ficha | Conflicto con la cohorte | Decisión que propongo |
|--------------------|--------------------------|-----------------------|
| **Número de períodos ≠ 5** | Las 5 fechas de la cohorte no alcanzan o sobran. Hoy, del período 6 en adelante se repite la fecha del final. | Las fechas se calculan con la fórmula de §3.3, con el N de la ficha. Las 5 de la cohorte quedan solo como vista previa y para la pasantía de la fase 1. |
| **Duración del período ≠ 30 días** | La separación entre informes no es de 30 días. | Se usa la D de la ficha en la fórmula. |
| **Unidad «meses»** | Proyecto e investigación no calculan fechas en meses (`ejecucionProyecto.ts` deja las fechas vacías). La pasantía cuenta 30 días por mes. | 1 mes = 30 días en todas las modalidades, igual que la pasantía. Así todas tienen fechas. |
| **Duración total N × D mayor que (fecha 5 − fecha 4)** | El trabajo no cabe en la cohorte aunque empiece el primer día posible. | Aviso al habilitar la ficha para la cohorte: «Esta ficha dura 180 días y la cohorte deja 150 entre el inicio mínimo y el fin técnico». Ver D4 para decidir si es aviso o bloqueo. |
| **Varias etapas de ejecución** (la segunda inicia «al terminar la etapa anterior») | Hoy solo se lee la primera etapa. | Hecho en F2: solo un aviso al habilitar («las fechas de los informes se calculan solo con la primera»). Hoy ninguna ficha usa varias etapas; sumarlas queda para cuando alguna las use. |
| **Inicio «con la fecha de la carta»** | La carta puede tener una fecha anterior a la fecha 4. | El inicio real del trabajo es la fecha más tardía entre la carta, el inicio oficial que da coordinación y la fecha 4. La fecha 4 no se puede saltar. |
| **Hitos con ventana de días** (visita, personalizados) | Una ventana muy tardía puede caer después de la fecha 5. | Las ventanas siguen contándose desde el inicio de cada trabajo. Se avisa al habilitar la ficha si el último día del hito pasa de la duración total. |
| **Visita del asesor de la pasantía** | Hoy la pasantía usa la ventana fija de la cohorte (`visita_asesor_*`); proyecto e investigación usan el hito de la ficha. | Ver D5. |
| **Plazo del primer contacto** y **dictámenes** (hitos «antes») | Ninguno: son requisitos para iniciar, junto con los 21 días y la fecha 4. | Sin cambio. |
| **Días de revisión del asesor y límite de revisión** | Ninguno: son plazos internos del trabajo. | Sin cambio. |
| **Etapa «Informe final» con días de revisión** | Debe terminar antes de la fecha 5. | El informe final vence en la fecha 5 y ocupa el lugar del informe del último período (D3). Sus días de revisión son plazos internos. |

## 4. Entregas

Cada entrega lleva pruebas en `scripts/fichas/verificar_fichas.ts`, verificación en el navegador y su nota de «Hecha».

### F1. Modelo de fechas y formulario de la cohorte
- **Base de datos:** columna nueva `fin_periodo_administrativo` en `periodos`, con un script
  `scripts/crear_fin_periodo_administrativo.ts` que se corre solo en desarrollo (`exigirBaseDesarrollo`). Las cohortes
  que ya existen se llenan con la regla de D1.
- **Lectura unificada:** `fechasPeriodos()` pasa a leer fin técnico = `max_aprobacion_final` y fin administrativo = la
  columna nueva. El seguimiento de cohortes cambia sus fases:
  - «Cierre técnico» hasta la fecha 5;
  - «Cierre administrativo» hasta la fecha 6;
  - «Informe de cierre» durante los 10 días siguientes;
  - «Finalizada» después.
- **Módulo puro `src/lib/fechasCohorte.ts`:**
  - fechas máximas de los informes por ficha (§3.3);
  - validación del orden de las fechas: 1 < 2 ≤ 3 ≤ 4 < informes < 5 < 6;
  - aviso si la distancia entre la 5 y la 6 no está entre 10 y 15 días (es un aviso, no un error).
- **Formulario rediseñado** con el sistema de diseño:
  - Cuatro secciones:
    1. Recepción (fechas 1 y 2).
    2. Aprobación e inicio (fechas 3 y 4).
    3. Cierre de la cohorte (fechas 5 y 6).
    4. Fechas máximas de los informes: calculadas, de solo lectura, con un botón «Recalcular» y la vista previa de 5
       informes de 30 días, más la nota de que la ficha puede tener otra forma.
  - Las etiquetas dicen el número de la fecha y qué bloquea.
  - Se quita el texto «solo para pasantía».
  - Un solo botón granate («Guardar cohorte»).
  - Errores en tono «vencido» y avisos en «por vencer», con `Aviso`, `Etiqueta` y `Boton`.
  - Sin emojis ni colores sueltos.
- **Tarjetas de la lista:**
  - la fase actual como `Etiqueta` en tono neutro o de estado (recepción abierta = te toca, cierre próximo = por vencer);
  - las fechas 2, 4, 5 y 6;
  - sin cintas de color.
- **Cambios después del inicio de la recepción:** piden justificación y quedan en la bitácora de la configuración
  (igual que en C1).
- Capturas de antes y después en `specs/capturas/fechas-cohorte/`.

**Hecha (6-dic-2026).**
- **Base:** `periodos.fin_periodo_administrativo` con `npx tsx --env-file=.env.local scripts/crear_fin_periodo_administrativo.ts`
  (ya corrido en desarrollo: 9 cohortes con fin técnico + 15 días, respuesta D1). Falta correrlo en la base principal.
  Los scripts de siembra (`seed.ts`, `sembrar_pasantias_prueba.ts`, `sembrar_prueba_configuracion.ts`) y
  `apply_schema.ts` ya incluyen la columna.
- **`src/lib/fechasCohorte.ts`:** `fechasMaximasInformes` (§3.3), `fechasInformesCohorte` (las 5 fechas de la forma común
  y la visita entre los informes 2 y 3), `revisarFechasCohorte` (errores de orden y avisos) y `cambiosDeFechas` (bitácora).
- **Lectura unificada:**
  - `fechasPeriodos()`: fin técnico = fecha 5 y fin administrativo = fecha 6.
  - `faseCohorte()`: «Último mes del período técnico» hasta la fecha 5, «Cierre administrativo» hasta la 6,
    «Informe de cierre» los 10 días siguientes y «Finalizada» después.
  - `calcularPreEjecucion()`: nuevo `retrasoTecnico` (fin estimado después de la fecha 5); `riesgoBaja` ahora compara
    con la fecha 6.
- **Servidor (`actions/periodos.ts`):**
  - crear, editar, abrir, cerrar y eliminar exigen superadministrador (antes no revisaban la sesión);
  - las fechas máximas de los informes las calcula siempre el servidor desde la fecha 5;
  - desde el inicio de la recepción, editar pide justificación y queda en la bitácora de la cohorte
    (`cohorte_config_bitacora` sin facultad, que se muestra como «Fechas de la cohorte» en Configurar participantes).
- **Pantalla (`PeriodosManager.tsx`):**
  - formulario por secciones con las fechas 1 a 6 numeradas y qué bloquea cada una;
  - las fechas 7, calculadas y de solo lectura;
  - la visita de la pasantía aparte, mientras se decide D5;
  - «Sugerir fechas desde el fin de recepción» (+21, +180 y +15 días);
  - errores y avisos en vivo; un solo botón granate;
  - tarjetas con la fase como `Etiqueta` y las fechas 2 a 6, sin cintas de color.
  - Se corrigió de paso que una cohorte que todavía no abre su recepción decía «Recepción abierta».
- **Pruebas:** grupo 62 de `verificar_fichas.ts` (11 comprobaciones). Se ajustaron los grupos 44 y 45 a las fases nuevas.
  Todas pasan y `tsc` no da errores.
- **Probado en el navegador con admin@uni.test:**
  - se creó PRUEBA-FECHAS-2027 con «Sugerir fechas»;
  - el error en vivo apareció con el cierre administrativo antes del técnico;
  - al guardar con 31 días entre los cierres salió el aviso;
  - al editarla se pidió justificación, y la justificación quedó en la bitácora;
  - después se borró la cohorte de prueba;
  - Seguimiento de cohortes carga sin errores en la consola.
- **Capturas** en `specs/capturas/fechas-cohorte/`: `antes-lista`, `antes-formulario`, `despues-lista`,
  `despues-formulario` y `despues-bitacora`.
- **Para revisar:**
  - **Fechas sin recalcular:** las cohortes que ya existen conservan sus fechas de informes, calculadas hacia
    adelante, hasta que se guarden otra vez. Al guardarlas, se recalculan hacia atrás desde la fecha 5.
  - **Datos que no pasan la validación:** PRUEBA-PRO-2026 y PRUEBA-INV-2026 tienen la fecha límite de aprobación
    (10 sept 2026) antes del fin de recepción (15 dic 2026). No se podrán guardar sin corregirla.
  - **Seguimiento de cohortes:** la tarjeta todavía muestra «Informe final» y no los dos cierres (entra en F5).

### F2. Fechas de informes en las tres modalidades
- `informesMensuales.ts`, `registrosActividad.ts`, el seguimiento del coordinador y el seguimiento de cohortes leen las
  fechas máximas de `fechasCohorte.ts`, con la forma de la ficha de cada trabajo. Se quitan `calendarioFase1` y el tope
  `Math.min(i - 1, 4)`.
- Proyecto e investigación: cada informe de período y el informe final tienen fecha máxima de aprobación (se calcula, no
  se guarda una columna nueva).
- Unidad «meses» = 30 días en `ejecucionProyecto.ts`.
- Previsión: retraso arrastrado (§3.3) y estado «Retraso técnico previsto» en los dos seguimientos.
- Validación al habilitar una ficha para una cohorte (`cohortesFicha.ts` y el constructor): avisos de duración, hitos y
  varias etapas (§3.4).

**Hecha (6-dic-2026), sin commit.**
- `src/lib/fechasCohorte.ts`:
  - `fechasMaximasInformes(F5, forma)`: el último es el final; `formaDeEjecucion` (1 mes = 30 días); `limiteInforme`;
  - `avisosFichaEnCohorte`: la ejecución no cabe entre las fechas 4 y 5, un hito termina después de la ejecución, o hay
    varias etapas de ejecución.
- Pasantía:
  - `informesMensuales.ts` y `registrosActividad.ts` calculan las fechas con la forma de la ficha (se quitó el uso de
    `calendarioFase1`);
  - D5: la ventana de la visita sale del hito «Visita» de la ficha (`reglasPasantia.visita`), contada desde el inicio de
    la pasantía, en `informeVisita.ts`, la cuenta regresiva y el seguimiento; sin hito, la de la fase 1 (días 90 a 100);
  - se quitó la sección de la visita del formulario de la cohorte.
- Proyecto e investigación (`ejecucionProyecto.ts` y `EjecucionProyecto.tsx`):
  - la unidad «meses» cuenta 30 días y ya tiene fechas;
  - con etapa de informe final, el último período no tiene informe propio: la tarjeta lo dice y el envío se rechaza.
- Seguimientos:
  - el de cohortes y el del coordinador usan la forma de la ficha de cada trabajo;
  - `finProyectado` corre el final por el mayor retraso de los informes sin enviar;
  - `estadoTrabajo` marca «Retraso técnico previsto» (atrasado) si el final proyectado pasa de la fecha 5, y «fuera»
    si pasa de la fecha 6.
- D4: aviso (tono atención, «Se puede habilitar») en el diálogo «Habilitar…» y en «Cambiar cohortes».
- Pruebas: grupo 62 de `verificar_fichas.ts`, y la prueba SC2 del fin estimado actualizada a la regla nueva.
- Capturas: `specs/capturas/fechas-cohorte/despues-aviso-ficha.jpg` y `despues-periodo-en-final.jpg`.
- **Para revisar:**
  - las columnas `max_*_informe` y `visita_asesor_*` de la cohorte quedan solo como vista previa de la forma común: ya
    nada las usa para calcular;
  - en desarrollo ningún trabajo cae hoy en «Retraso técnico previsto» (los atrasados ya pasan del cierre
    administrativo); el caso está cubierto por las pruebas.

### F3. Reglas de entrada: recepción, aprobación e inicio
- **Recepción (fechas 1 y 2):**
  - `initPropuesta` rechaza antes de la fecha 1 y después de la 2;
  - `enviarPropuesta` rechaza el **primer** envío después de la fecha 2;
  - los reenvíos con ajustes siguen permitidos hasta la fecha 3 (D2).
- **Límite de aprobación (fecha 3):**
  - los tres caminos que aprueban (§2.2) pasan por una sola función `puedeAprobarse(propuesta)`;
  - después de la fecha 3 rechaza, salvo que exista una autorización «aprobación fuera de fecha».
- **Autorizaciones del administrador:**
  - tabla nueva `autorizaciones_cohorte`: propuesta, tipo (`aprobacion_tardia`, `continuar_retraso_tecnico`,
    `continuar_fuera_proceso`), motivo, referencia del aval de la universidad (para el último tipo), quién y cuándo, y si
    está vigente;
  - en la propuesta, un botón «Autorizar caso especial» solo para el superadministrador (D6), con motivo obligatorio.
- **Inicio de la ejecución (fecha 4):**
  - `darInicioPlanTrabajo` rechaza antes de la fecha 4;
  - de paso cierra el pendiente P1: exige los 21 días y el primer contacto (D7);
  - el botón de coordinación dice «Disponible desde el [fecha 4]» en lugar de quedar activo.

**Hecha (6-dic-2026), sin commit, salvo P1.**
- Reglas puras en `src/lib/fechasCohorte.ts`: `reglaRecepcion` (iniciar, primer envío, reenvío), `reglaAprobacion`,
  `reglaInicio`, `fechaTexto` y los tipos de autorización (`TIPOS_AUTORIZACION`, `NOMBRE_AUTORIZACION`, `PIDE_AVAL`).
- Lectura de la base en `src/lib/reglasCohorteServidor.ts`: `cohorteDePropuesta`, `autorizacionVigente`,
  `reglaEnvioPropuesta`, `puedeAprobarse`, `puedeIniciarEjecucion` y `autorizacionesDePropuesta`. Todo con la fecha de
  El Salvador (`hoyISOElSalvador`).
- Recepción (D2):
  - `initPropuesta` rechaza antes de la fecha 1 y después de la 2 (antes solo revisaba la 2, con la hora del servidor);
  - `enviarPropuesta` distingue el primer envío del reenvío por el historial (si la propuesta ya pasó por «enviada»,
    por ejemplo después de un rechazo, es un reenvío);
  - `reenviarPropuestaAjustada` sigue hasta la fecha 3, o después con una aprobación fuera de fecha.
- Aprobación: `puedeAprobarse` en los tres caminos (`aprobarPropuestaAsesor`, `responderAsignacionCoordinador` y
  `reviewPropuesta` de la administración).
- Inicio: `darInicioPlanTrabajo` rechaza antes de la fecha 4. En la pantalla de coordinación el botón queda
  deshabilitado y dice «Disponible desde el …» (`DocumentosPropuestaSection`, prop `inicioDesde`).
- Casos especiales:
  - tabla `autorizaciones_cohorte`; correr `scripts/crear_autorizaciones_cohorte.ts` en la base principal;
  - acciones `otorgarAutorizacion` y `revocarAutorizacion` (`src/app/actions/autorizacionesCohorte.ts`), solo para el
    superadministrador, con motivo de al menos 15 caracteres; seguir después del cierre pide la referencia del aval;
  - tarjeta «Casos especiales de la cohorte» en la propuesta de la administración: todos la ven, solo el
    superadministrador autoriza o revoca. Captura: `specs/capturas/fechas-cohorte/despues-casos-especiales.jpg`.
- Pruebas: grupo 62 de `verificar_fichas.ts` (reglas puras). En desarrollo se probaron las reglas con datos reales
  (82 no inicia antes del 21-feb-2027; 49 no se aprueba después del 22-oct-2026 y sí con la autorización) y en el
  navegador se autorizó y revocó un caso en la 49. El caso de prueba se borró.
- **P1:** resuelto en F3b (inicio automático con los 21 días y los requisitos).
- **Hallazgo, anterior a F3:** desde SC4, una propuesta con asesor se abre siempre en «Ver proceso» (siete pestañas), que
  no tiene el botón «Dar inicio al plan de trabajo». Ese botón vive en `CoordinadorProgresoClient`, al que ya no se llega
  en ese caso, así que hoy la coordinación no tiene desde dónde dar inicio. Por eso el «Disponible desde» no se pudo
  ver en pantalla.

### F3b. Inicio automático de la ejecución (notas del 6-dic-2026)

El usuario decidió que **no haya botón** para dar inicio al plan de trabajo: la ejecución inicia sola cuando se cumplen
los requisitos. Esto cierra P1 y reemplaza el botón «Dar inicio» de coordinación (que desde SC4 ya no se veía).

**Cuándo inicia.** La ejecución inicia el día en que se cumple lo último de esto:
1. los **21 días** desde la presentación de la propuesta (D7; `preEjecucionServidor.ts`);
2. los **documentos y dictámenes**: plan de trabajo (en proyecto e investigación, aprobado por el asesor y firmado),
   dictamen de propuesta, dictamen de plan de trabajo y, por confirmar (I-b), la propuesta aceptada o modificada;
3. el **informe de primer contacto** enviado (no aplica sin supervisor, como hoy);
4. la **fecha 4** de la cohorte (fecha mínima para iniciar la ejecución, F3).

Si todo está listo antes del día 21, la ejecución espera al día 21 (por confirmar, I-a). Si algo llega después del día
21, inicia el día en que llega, y esos días ya cuentan como retraso (como hoy en el seguimiento).

**Cómo se dispara** (decisión técnica):
- una función pura `fechaInicioPrevista(requisitos, presentación, fecha 4)` devuelve la fecha en que inicia, o qué
  falta;
- una guardia `iniciarSiCorresponde(propuestaId)` pasa la propuesta a «en ejecución» si esa fecha ya llegó. Se llama:
  - al cumplirse un requisito (subir un documento o dictamen, aprobar el plan, enviar el primer contacto);
  - al abrir los paneles del egresado, del asesor y del coordinador, para las propuestas que se muestran (así inicia
    aunque el día 21 llegue sin que nadie haga nada);
- el historial registra el paso con el usuario «Sistema» y la fecha en que correspondía iniciar, y se notifica al
  equipo y al asesor, como hacía el botón;
- `darInicioPlanTrabajo` y el botón se quitan.

**Qué se ve** (componente compartido «Inicio de la ejecución», con el sistema de diseño):
- contador «Día X de 21» con barra, y la fecha prevista de inicio («La ejecución inicia el 21 de febrero de 2027»);
- la lista de lo que falta, con quién lo debe hacer (egresado, asesor o coordinación) y lo que ya está;
- si la fecha 4 es la que manda: «Los 21 días se cumplen el …, pero la cohorte inicia la ejecución el …»;
- pasado el día 21 con requisitos pendientes: aviso en tono «vencido» con los días de retraso;
- se muestra en el panel del egresado, en la propuesta del asesor (en lugar de «Pendiente de inicio (coordinador)») y
  en «Ver proceso» del coordinador.

**Datos de desarrollo:** las propuestas aprobadas que ya cumplen todo (por ejemplo 41, 42, 72 y 77) pasarían a «en
ejecución» la primera vez que se abra su panel. Las pruebas DEMO se ajustan si dependen del botón.

**Preguntas (6-dic-2026):**
- **I-a.** Con todo listo antes del día 21, ¿la ejecución espera al día 21 (propuesto) o inicia en cuanto esté todo?
- **I-b.** ¿La «propuesta aceptada o modificada» (el cuarto documento que pedía el botón) también es requisito para
  iniciar?
- **I-c.** ¿Está bien que las propuestas de prueba que ya cumplen todo pasen solas a «en ejecución»?

**Respuestas (6-dic-2026):** I-a, espera al día 21; I-b, sí, los cuatro documentos; I-c, sí, que inicien solas.

**Hecha (6-dic-2026), sin commit.**
- `inicioPrevisto` (pura, en `seguimientoCohortes.ts`): día 21, fecha mínima (día 21 o fecha 4), lo que falta, la fecha
  de inicio y si ya corresponde.
- Requisito nuevo de los 21 días: «Propuesta aceptada o modificada» (`ClaveRequisito` `propuesta_aceptada`, le toca al
  asesor). Aparece también en el informe de pre-ejecución del administrador, en el panel del asesor y en el seguimiento
  del coordinador.
- `src/lib/inicioEjecucionServidor.ts`:
  - `iniciarSiCorresponde(ids?)` pasa a «en ejecución» las que ya cumplen (solo si siguen esperando), deja el historial
    sin usuario («Sistema») con la fecha en que correspondía y notifica al equipo y al asesor;
  - `iniciarEjecucionesPendientes()` revisa todas, como mucho cada 5 minutos por servidor;
  - `detalleInicio(id)` da los datos del contador.
- Dónde se dispara:
  - al subir un documento, al aprobar el plan y al enviar el primer contacto (para esa propuesta);
  - al abrir el panel del egresado, el del asesor, el seguimiento del coordinador y el seguimiento de cohortes (todas);
  - al abrir la propuesta del asesor y «Ver proceso» del coordinador (esa propuesta).
- Se quitaron `darInicioPlanTrabajo`, el botón «Dar inicio al plan de trabajo», el recuadro «Pendiente de inicio
  (coordinador)» y la regla `reglaInicio`/`puedeIniciarEjecucion` de F3 (la fecha 4 ahora entra en la fecha prevista).
- Componente `InicioEjecucion` (sistema de diseño): «Día X de 21», la fecha en que inicia, la fecha 4 si manda, y cada
  requisito con a quién le toca. Tono «en espera», «por vencer» en la última semana y «vencido» con los días de retraso.
  Está en el panel del egresado, en la propuesta del asesor y en «Ver proceso» del coordinador.
- Pruebas: grupo 62 de `verificar_fichas.ts` (cinco casos de `inicioPrevisto`); las de S1 y K1 ajustadas al requisito
  nuevo.
- En el navegador: 82 (día 13; manda la fecha 4, 21-feb-2027) y 72 (3 días de retraso), como coordinador y como asesor.
  Capturas `despues-inicio-ejecucion.jpg` y `despues-inicio-atrasado.jpg`.
- **Sin probar en pantalla:** el paso automático en sí (en desarrollo ninguna propuesta cumple todo: a todas les faltan
  documentos) y la vista del egresado (no hay contraseña conocida de esos egresados). El paso está cubierto por las
  pruebas de `inicioPrevisto` y se revisó el código.
- Nota: «Días desde la aprobación» en la tarjeta del coordinador en realidad cuenta desde la presentación (como el
  contador nuevo); solo es el texto de la barra.

### F4. Retraso técnico y retraso administrativo
- **Estados calculados** (no son estados nuevos de la propuesta):
  - «Retraso técnico»: pasó la fecha 5 y el informe final no está aprobado;
  - «Fuera de proceso»: pasó la fecha 6 y el trabajo no terminó.
- **Qué se bloquea:**
  - en retraso técnico sin autorización, el egresado no puede enviar registros, informes ni el informe final; puede
    consultar todo;
  - fuera de proceso sin autorización, nadie puede modificar el trabajo y queda de solo lectura;
  - con autorización vigente, el trabajo sigue normal (es «quien ya estaba adentro»; ver D8);
  - la guardia es una sola función, `trabajoHabilitado(propuestaId)`, que usan las acciones de envío.
- **Pantallas:**
  - aviso en el panel del egresado, del asesor y del coordinador, con `Aviso` en tono «vencido»;
  - en el administrador, una lista «Casos especiales» de la cohorte para autorizar o revocar.
- Pagos a asesores y causas del retraso: se registra la fecha en que cada trabajo cerró su período técnico y si fue
  dentro de la fecha 5. El cálculo de pagos queda fuera de este spec.

**Preguntas y respuestas (6-dic-2026):**
- ¿Qué pasa si el informe final se envió antes de la fecha 5 y el asesor no lo aprobó a tiempo? **El asesor puede
  revisarlo** (y el egresado corregirlo); no cuenta como retraso del egresado. Lo demás queda en consulta.
- ¿Una propuesta que a la fecha 5 sigue en pre-ejecución también queda en retraso técnico? **Sí**: misma regla para
  todas, y se bloquean también los envíos de la pre-ejecución (primer contacto, plan, documentos).

**Hecha (6-dic-2026), sin commit.**
- Reglas puras en `src/lib/fechasCohorte.ts`:
  - `situacionCierre` da la situación (en plazo, terminado, retraso técnico, fuera de proceso) y el permiso: todo, solo
    el informe final o nada;
  - `reglaTrabajo` da el motivo del bloqueo.
  - Las dos autorizaciones de continuar valen en retraso técnico; después de la fecha 6 solo vale la del aval (D8).
- Lectura de la base en `src/lib/reglasCohorteServidor.ts`:
  - `estadoInformeFinal`: en la pasantía, el último informe mensual; en proyecto e investigación, la etapa «Informe
    final» o, sin ella, el informe general del último período;
  - `cierreDePropuesta`;
  - la guardia `trabajoHabilitado(propuestaId, ámbito)` y sus variantes por actividad, informe mensual, primer contacto
    y solicitud de cambio.
  - Aplica a las propuestas aprobadas, con primer contacto o en ejecución.
- «Informe final enviado» se calcula sin historial: está enviado u observado y sin aprobar. Sin autorización no se pudo
  enviar después de la fecha 5, así que solo pudo enviarse a tiempo. Excepción: si una autorización se revoca después
  de un envío tardío, ese envío cuenta como a tiempo.
- La guardia está en 63 acciones del egresado, el asesor y la coordinación:
  - registros, informes y revisiones de la pasantía y de la ejecución de proyecto e investigación;
  - el informe final (los dos tipos);
  - productos por objetivo y evidencias;
  - plan de trabajo, primer contacto, visita, documentos de la propuesta y solicitudes de cambio.
- Cuentan como «informe final»:
  - el informe final y sus capítulos;
  - el último informe mensual (pasantía) o el informe del último período (sin etapa de informe final);
  - los productos por objetivo, porque sin ellos no se ratifica la entrega;
  - las casillas de revisión de informes.
- No llevan guardia: los borradores de revisión del asesor (`revisionFicha`) y sus notas de seguimiento, porque no
  modifican el trabajo.
- Pantallas:
  - aviso `AvisoCierre`, en tono «vencido», o «por vencer» si hay autorización. Está en el panel del egresado, la
    propuesta del asesor, «Ver proceso» del coordinador y la propuesta de la administración.
  - pestaña «Casos especiales» en Seguimiento de cohortes (grupo Cierre), con:
    - resumen: terminaron dentro y después de la fecha 5, en retraso, fuera de proceso, con autorización;
    - por trabajo: situación y días, informe final, cierre técnico (fecha de aprobación y si fue dentro de la fecha 5)
      y autorizaciones con motivo, aval, quién y cuándo;
    - CSV, impresión y enlace «Autorizar o revocar» a la propuesta (`#casos-especiales`).
- Pruebas: grupo 62 de `verificar_fichas.ts`, ocho casos de `situacionCierre` y `reglaTrabajo`.
- En el navegador se movieron por un momento las fechas 5 y 6 de PRUEBA-PRO-2026 y PRUEBA-INV-2026, y después se
  restauraron. Se vio:
  - la lista de casos especiales;
  - el aviso de retraso técnico en la 74, que con una autorización de prueba pasó a «autorizado» (la autorización se
    borró después);
  - «Fuera de proceso» en la 70;
  - el asesor bloqueado al revisar registros de la 73, que solo puede seguir con el informe final. El registro no
    cambió.
- Capturas: `despues-casos-cohorte.jpg`, `despues-aviso-retraso.jpg`, `despues-fuera-proceso.jpg`,
  `despues-bloqueo-asesor.jpg`.
- **Sin probar en pantalla:** la vista del egresado (no hay contraseña conocida de esos egresados) y el bloqueo de las
  acciones del egresado. Se probó la guardia directamente en el servidor.

### F5. Informe de cierre de la cohorte
- El «Resumen del cierre administrativo» (K3):
  - toma la fecha 6 como cierre;
  - está disponible durante los 10 días corridos siguientes (fase «Informe de cierre», con su `Etiqueta`);
  - después queda en el histórico, sin que desaparezca al cerrar el ciclo a mano.
- **Sección nueva «Casos especiales para el decanato»:**
  - aprobaciones fuera de fecha;
  - trabajos con retraso técnico (autorizados o no) y sus días;
  - trabajos fuera de proceso;
  - continuaciones autorizadas con el aval;
  - todo con su motivo, quién autorizó y cuándo, y en CSV y versión para imprimir, como los demás informes.

**Hecha (6-dic-2026), sin commit.**
- `estadoInformeCierre` (pura, en `seguimientoCohortes.ts`):
  - hasta la fecha 6 el resumen es «Preliminar», al día de hoy;
  - los 10 días corridos siguientes es «Informe de cierre», con los días que quedan;
  - después pasa a «Histórico»;
  - en las dos últimas, el corte automático es la fecha 6.
- Las etiquetas salen en el encabezado del resumen. La tarjeta de la cohorte en fase de informe de cierre lleva la
  etiqueta «Informe de cierre disponible».
- Histórico:
  - `getOpcionesSeguimiento` lee todas las cohortes;
  - las activas son las que están activas y no han finalizado;
  - el histórico son las finalizadas o cerradas a mano que recibieron propuestas o pasaron su cierre administrativo;
  - en la pantalla, una sección «Histórico» bajo las activas: de esas cohortes solo se muestran «Resumen del cierre
    administrativo» y «Casos especiales».
  - Cerrar el ciclo a mano (desactivar la cohorte) ya no hace desaparecer su informe.
- Sección «Casos especiales para el decanato» al final del resumen (`getResumenCierre` incluye los casos de
  `getCasosEspeciales`, con el mismo alcance). Tiene cuatro tablas:
  - aprobaciones fuera de fecha;
  - trabajos con retraso técnico y sus días: hasta la aprobación del informe final si terminó tarde; si no, hasta hoy,
    o hasta la fecha 6 si quedó fuera de proceso sin autorización;
  - trabajos fuera de proceso;
  - continuaciones autorizadas con el aval.
  - Cada fila lleva el motivo, quién autorizó y cuándo (día de El Salvador).
  - Va en el CSV del resumen y en la impresión, en una página aparte.
- Pruebas: grupo 62 de `verificar_fichas.ts`, cuatro casos de `estadoInformeCierre`.
- En el navegador se movieron por un momento todas las fechas de PRUEBA-INV-2026 (en informe de cierre) y de
  PRUEBA-PRO-2026 (finalizada), con dos autorizaciones de prueba. Todo se restauró y se borró. Se vio:
  - la etiqueta en la tarjeta;
  - «Informe de cierre · 4 días más» con corte 30/11/2026;
  - las cuatro tablas del decanato;
  - el histórico con solo las pestañas de cierre y la etiqueta «Histórico».
- Capturas: `despues-casos-decanato.jpg`, `despues-historico-cierre.jpg`.
- **Sin probar:** la descarga del CSV, porque el navegador de pruebas no descarga archivos; se revisó el código.
- **Revisado (6-dic-2026), no era un error:** en PRUEBA-INV-2026 el resumen decía «3 de 5 egresados finalizaron» y solo
  la 71 tiene el informe final aprobado. «Finalizaron» cuenta personas (líder e integrantes): la 71 es un equipo de 3 y
  la 73 y la 74 son individuales, así que 3 de 5 es correcto y coincide con F4.

## 5. Avisos pendientes (no se implementan ahora)

El módulo de notificaciones todavía no existe. Estos avisos quedan registrados para cuando se construya:

| Aviso | Cuándo | A quién | Contenido |
|-------|--------|---------|-----------|
| Retraso técnico previsto | Cuando el final proyectado de un trabajo pasa de la fecha 5 (§3.3), y cada vez que la proyección empeora. | Todos los involucrados: egresado o equipo, asesor, coordinador, administrador de facultad y superadministrador. | El informe que se atrasó, los días, el final proyectado y la fecha 5. |
| Retraso técnico | Al pasar la fecha 5 sin informe final aprobado. | Los mismos. | Que el trabajo necesita autorización del administrador para seguir hasta la fecha 6. |
| Notificación de baja por cierre administrativo (correo) | Al llegar la fecha 6, a cada trabajo activo sin autorización. | Egresado o equipo, con copia al asesor y al coordinador. | Que el trabajo queda fuera de proceso y cómo pedir el aval. |
| Informe al administrador | Cada día durante los 10 días corridos después de la fecha 6. | Superadministrador y administradores de facultad. | Enlace al informe de cierre (F5) y número de casos especiales. |

Relacionados con pendientes anteriores (`SEGUIMIENTO_COHORTES.md`): avisos de retraso de la pre-ejecución y de la
ejecución, que hoy son de ejemplo.

## 6. Decisiones que debe tomar el usuario

- **D1. Fecha 6 en las cohortes que ya existen.** Propongo llenarla con la fecha 5 + 15 días, para que nada quede «fuera
  de proceso» de golpe en desarrollo. ¿O prefieres revisarlas una por una?
- **D2. Recepción.** Después de la fecha 2 no se puede iniciar ni enviar por primera vez una propuesta. ¿Los reenvíos
  con ajustes siguen hasta la fecha 3 (propuesto)?
- **D3. Ventana del informe final** (proyecto e investigación con etapa de informe final). Propongo V = 15 días, fija en
  el sistema: el último informe de período vence 15 días antes de la fecha 5. ¿O la configura la ficha (en sus días de
  revisión)?
- **D4. Ficha que no cabe en la cohorte.** ¿Solo un aviso al habilitarla (propuesto), o no se puede habilitar?
- **D5. Visita del asesor de la pasantía.** La ventana `visita_asesor_*` de la cohorte no está entre las fechas 1 a 6.
  Propongo que salga del hito «Visita» de la ficha (igual que proyecto e investigación), contado desde el inicio de cada
  pasantía, y quitarla del formulario. ¿De acuerdo?
- **D6. Quién autoriza los casos especiales.** ¿Solo el superadministrador (propuesto), o también el administrador de
  facultad en su facultad?
- **D7. Pendiente P1.** ¿Aprovecho F3 para exigir también los 21 días y el primer contacto antes de iniciar? Afecta las
  pruebas DEMO, que habría que ajustar. Además, hoy los 21 días cuentan desde la **presentación** de la propuesta
  (respuesta del 23-nov). Las notas de hoy dicen «21 días desde la aceptación». ¿Cuál vale?
- **D8. Quién «ya estaba adentro»** al llegar la fecha 6. Propongo: solo los trabajos con una autorización vigente para
  continuar (otorgada después del aval de la universidad). Los demás quedan fuera de proceso, de solo lectura. ¿Es así,
  o todo trabajo que ya estaba en ejecución sigue funcionando y solo se bloquea lo nuevo?
- **D9. Qué se bloquea en retraso técnico sin autorización.** Propongo bloquear los envíos del egresado (registros e
  informes) y dejar la consulta. ¿También se bloquean las revisiones del asesor?

## 7. Respuestas del usuario (6-dic-2026)

- **D1. Aceptada.** En las cohortes que ya existen, la fecha 6 = fecha 5 + 15 días.
- **D7.** Los 21 días cuentan **desde la presentación** de la propuesta, como hoy. Las notas decían «desde la
  aceptación» por error. Queda pendiente si F3 exige también los 21 días y el primer contacto antes de iniciar.
- **D8. Aceptada.** Al llegar la fecha 6 solo siguen los trabajos con una autorización vigente para continuar (otorgada
  después del aval de la universidad). Los demás quedan fuera de proceso, de solo lectura.
- **Sin responder todavía:** D2, D3, D4, D5, D6 y D9. Ninguna bloquea F1. Mientras no se decida D5, la ventana de la
  visita del asesor sigue en el formulario, en una sección aparte para la pasantía.

### Respuestas del 6-dic-2026 (segunda ronda)

- **D2. Correcto.** Después de la fecha 2 no se puede iniciar ni enviar por primera vez una propuesta. Los reenvíos con
  ajustes siguen permitidos hasta la fecha 3.
- **D3. Aclarada por el usuario (ya no hay ventana).** En las tres modalidades hay informes 1 a 4 y el 5 es el informe
  final. En la pasantía es un consolidado; en investigación es un documento más completo. En proyecto e investigación
  ese informe final ya incluye lo hecho en el último período, así que no se hace un informe de período aparte. La fecha
  límite se calcula igual que en la pasantía (§3.3).
- **D4. Aceptada.** Si una ficha no cabe en la cohorte, solo se muestra un aviso al habilitarla.
- **D5. Aceptada.** La visita del asesor de la pasantía sale del hito «Visita» de la ficha, contada desde el inicio de
  cada pasantía, y se quita del formulario de la cohorte.
- **D6.** Los casos especiales solo los autoriza el superadministrador.
- **D8. Confirmada.**
- **D9. Aceptada, con un agregado.** En retraso técnico sin autorización:
  - se bloquean los envíos del egresado;
  - se bloquean también las revisiones del asesor;
  - todo se puede seguir consultando.
