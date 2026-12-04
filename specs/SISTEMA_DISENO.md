# Sistema de diseño: color de identidad y colores de estado (4-dic-2026)

Origen: el usuario notó que el rojo cumple dos papeles que compiten entre sí: es el color de la universidad y también
el de las advertencias. Pidió:
- un pequeño sistema de diseño con una paleta de identidad y una paleta funcional, partiendo de la idea de que
  «pendiente no siempre significa urgente»;
- aplicarlo primero al panel del asesor, en sus pestañas «Antes de la ejecución» y «En ejecución»;
- quitar el banner «Mis procesos de graduación»;
- dejar en «Por revisar» solo lo esencial.

## 1. Diagnóstico

- **El rojo está en todas partes.**
  - En `src`, las clases rojas aparecen así: `brand-red` 978 veces, `red-*` 816, `rose-*` 113 y `unicaes` 231.
  - Solo en el panel del asesor (`AsesorDashboardClient.tsx` y `ProcesosAsesor.tsx`) hay 64 usos de rojo, contra 20 de
    verde y 17 de ámbar.
- **En el panel del asesor, el mismo rojo dice cosas distintas:**

  | Elemento | Qué significa | Color hoy |
  |---|---|---|
  | Banner del encabezado | Identidad | Degradado rojo |
  | Pestaña activa | Navegación | Rojo |
  | Contador «N pendientes» | Hay trabajo, no urgencia | Rojo sólido |
  | Borde de la tarjeta con pendientes | Te toca | Rojo |
  | «Lista para revisar» | Te toca, sin retraso | Rojo con punto que late |
  | «Pendiente · te toca» | Te toca | Rojo sólido |
  | «Pendiente · le toca al equipo» | Espera a otro | Rojo claro |
  | Botones «Revisar», «Ver progreso» | Acción | Rojo sólido, varios por tarjeta |
  | Barra de avance del cronograma | Progreso | Rojo |
  | «N días de retraso» | Urgente de verdad | Rojo |

  Como casi todo es rojo, el retraso real (lo único urgente) no se distingue.
- **Demasiados elementos compiten por la atención:**
  - un banner grande que no informa nada nuevo;
  - varias tarjetas con su punto que late;
  - varios botones primarios en la misma tarjeta;
  - en «Por revisar», cada tarjeta repite datos que ya están en la lista de procesos: carnet, carrera, empresa, avance,
    «Ver progreso» y «Seguimiento».

## 2. Propuesta: una función para cada color

### 2.1 Paleta de identidad (la universidad)
- **Granate institucional** (`--unicaes`, #800000, y su variante `--brand-red`).
- **Solo para:**
  - el encabezado y la barra de navegación;
  - el logo;
  - la pestaña o el elemento seleccionado;
  - el botón principal de cada tarjeta o sección (uno solo).
- **Nunca para** comunicar un estado.
- **Neutros (pizarra):** fondos, bordes, texto y todo lo estructural. La interfaz es neutra por defecto, y el color
  aparece solo cuando significa algo.

### 2.2 Paleta funcional (estados)
Cinco tonos, cada uno con un solo significado:

| Tono | Color | Significa | Ejemplos |
|---|---|---|---|
| **Te toca** | Azul | Hay algo para ti, dentro del plazo | Propuesta lista para revisar, entregas por revisar, «Pendiente · te toca» |
| **Por vencer** | Ámbar | Se acerca el límite | Quedan 5 días o menos de los 21, entrega que llega al plazo recomendado |
| **Vencido** | Rojo de alerta | Pasó el plazo o algo bloquea | Días de retraso, entregas fuera de plazo, rechazado |
| **En espera** | Gris | Le toca a otro | «Le toca al equipo», «Pediste ajustes» |
| **Hecho** | Verde | Completado | «Hecho · fecha», «Al día» |

### 2.3 Reglas
1. **Lo urgente sube por tiempo, no por existir.** Un pendiente empieza azul, pasa a ámbar cerca del límite y a rojo
   solo cuando vence.
2. **El rojo de alerta es escaso.** Si una pantalla tiene muchos elementos rojos, algo está mal clasificado.
3. **Un solo botón principal (granate) por tarjeta.** Las demás acciones van como botones secundarios (con borde) o
   como enlaces.
4. **Solo lo vencido se mueve** (ajuste del 4-dic-2026, pedido al usuario): la etiqueta roja tiene un halo que late y
   la franja roja «respira», lento (2 s), sin parpadeo brusco y apagado si el sistema pide menos movimiento. Ningún otro
   tono se anima.
5. **El color nunca va solo:** siempre con texto o ícono («Vencido», «Te toca»), para quien no distingue colores.
6. **Los contadores son neutros o azules.** Solo se ponen rojos si cuentan cosas vencidas.
7. **El progreso no es una alerta:** la barra de avance va en gris oscuro, y en verde al completarse.

### 2.4 Cómo queda en el código
- **Tokens en `src/app/globals.css`:** para cada tono (`--estado-accion`, `--estado-atencion`, `--estado-urgente`,
  `--estado-espera`, `--estado-hecho`) un color de texto, uno de fondo y uno de borde, con sus clases de Tailwind
  (`bg-estado-accion-fondo`, `text-estado-urgente`…).
- **Componentes base en `src/components/ui/`:**
  - `Etiqueta` (tono y texto);
  - `Aviso` (franja con tono, título y acción);
  - `Boton` (principal, secundario y enlace).
- **Una función pura** `tonoPorPlazo(diasEsperando, plazo)` que decide azul, ámbar o rojo.
- **Este documento como guía:** las funciones nuevas usan estos componentes, y las pantallas viejas se pasan poco a
  poco.

## 3. Panel del asesor

### «Antes de la ejecución»
- **Sin el banner rojo «Mis procesos de graduación».** Queda una fila sencilla con el título de la página y el botón
  «Solicitudes de propuesta» (con su número). El aviso de solicitudes pendientes queda en tono azul.
- **Pestañas:** la activa se marca con el granate de identidad. Los contadores son neutros, «N te tocan» va en azul y
  solo en rojo si hay algo vencido.
- **Tarjeta:**
  - borde neutro, con una franja izquierda del tono de su estado más fuerte;
  - «Lista para revisar» o «Ajustes recibidos» como `Aviso` azul, con un solo botón granate «Revisar propuesta», y sin
    animación.
- **Contador de los 21 días:** neutro, ámbar con 5 días o menos, y rojo solo con retraso.
- **Requisitos:**
  - «Pendiente · te toca» en azul (rojo si ya pasaron los 21 días);
  - «Le toca al equipo» en gris;
  - «Hecho» en verde;
  - «No aplica» en gris claro.
- **Línea de pasos:** el paso actual en granate, porque es navegación; los hechos en verde y los que faltan en gris.

### «En ejecución»
- **Resumen:** neutro. «N entregas por revisar» en azul, y en rojo solo «N fuera de plazo».
- **«Por revisar»:** sirve solo para ver tus tareas. Cada tarjeta muestra únicamente:
  1. modalidad y cohorte;
  2. el nombre del egresado o del equipo;
  3. el título del trabajo;
  4. las entregas pendientes, agrupadas por tipo, con los días que llevan esperando en el tono que les toca y el enlace
     «Revisar».

  Se quitan el carnet, la carrera, la empresa, la línea «N por revisar · la más antigua», la barra de avance, «Ver
  progreso» y «Seguimiento».
- **Abajo, «Mis procesos en ejecución»:** todos los procesos en ejecución, también los que tienen entregas por revisar,
  por modalidad. Cada tarjeta tiene su información, su avance y sus accesos («Ver progreso» y «Seguimiento» o
  «Ejecución del equipo»). Hoy esa parte solo muestra los que están al día, así que sin este cambio los demás se
  quedarían sin sus accesos.
- **Barra de avance:** gris oscuro en lugar de roja.

## 4. Entregas
- **SD1. Base del sistema:** tokens, componentes `Etiqueta`, `Aviso` y `Boton`, la función `tonoPorPlazo` y esta guía.
- **SD2. «Antes de la ejecución»:** quitar el banner, y ajustar las pestañas, las tarjetas, el contador y los requisitos
  con los tonos.
- **SD3. «En ejecución»:** «Por revisar» compacto, todos los procesos abajo, resumen y barra de avance.
- **SD4. Revisión visual en el navegador** con una cuenta de asesor (ver la pregunta 5) y una captura de antes y
  después.

## 5. Preguntas
1. **Botón principal:** ¿granate de identidad, uno por tarjeta? La alternativa es pizarra oscura y dejar el granate solo
   para la navegación. Recomendación: granate, uno por tarjeta.
2. **Tono de «te toca»:** ¿azul? Recomendación: sí. El ámbar se reserva para «por vencer».
3. **El punto que late:** ¿se quita? Recomendación: quitarlo en todas partes. Lo vencido ya resalta por ser el único
   rojo.
4. **«Mis procesos en ejecución»:** ¿muestra todos los procesos, también los de «Por revisar»? Recomendación: sí, para
   que «Por revisar» sea solo la lista de tareas.
5. **Cuenta para probar:** la única cuenta de asesor con procesos en desarrollo es `Marco.solis@catolica.edu.sv`, y
   `asesor@uni.test` no existe en esa base. ¿Pruebo con esa cuenta? ¿O prefieres que cree una cuenta de prueba de
   asesor y le asigne algunos procesos DEMO?

**Respuestas (4-dic-2026):** el usuario aceptó las 5 recomendaciones. Para probar se usa `Marco.solis@catolica.edu.sv`
con la contraseña de prueba, con su autorización.

## 6. Hechas

### SD1. Base del sistema. **Hecha (4-dic-2026).**
- **Tokens en `src/app/globals.css`:**
  - identidad: `--identidad` (#800000), `--identidad-hover` y `--identidad-suave`;
  - cinco tonos de estado (`accion`, `atencion`, `urgente`, `espera`, `hecho`), cada uno con texto, `-fondo`, `-borde`
    y `-solido`;
  - todos expuestos a Tailwind: `bg-identidad`, `text-estado-urgente`, `bg-estado-accion-fondo`,
    `border-l-estado-atencion-solido`…
  - El rojo de alerta (#dc2626 sólido, #b91c1c texto) es más vivo que el granate, para que no se confundan.
- **`src/lib/tonos.ts`** (módulo puro):
  - `Tono`, `NOMBRE_TONO` y `CLASES_TONO`;
  - `tonoMasFuerte` (para la franja de una tarjeta);
  - `tonoPorEspera(dias, plazo)`: con plazo de 3 días, de 0 a 2 «te toca», 3 «por vencer» y 4 o más «vencido»;
  - `tonoPorRestantes(restantes, retraso, umbral = 5)`: para los 21 días.
- **Componentes en `src/components/ui/`:**
  - `Etiqueta` (tono y texto; la de «vencido» lleva un ícono de alerta);
  - `Aviso` (franja izquierda del tono, título, etiqueta, acción y texto, sin animaciones);
  - `Boton` y `clasesBoton` (principal granate, secundario con borde, enlace).
- **Probado:** las reglas de `tonos.ts` (9 casos) pasan y `tsc` no da errores. Todavía no se ve en pantalla: lo usan
  SD2 y SD3.
- **Capturas de antes (panel de Marco.solis), lo que se ve hoy:**
  - el banner rojo;
  - el aviso de «Valoraciones pendientes», también rojo;
  - las pestañas con contadores rojos;
  - en «Antes de la ejecución», tarjetas con «Pendiente · te toca» en rojo sólido y «95 días de retraso»;
  - en «En ejecución», tarjetas de «Por revisar» con carnet, empresa, avance y dos botones, y «Revisar» en rojo en cada
    entrega.
- **Nota para SD2:**
  - Los procesos de prueba antes de la ejecución tienen de verdad 94 y 95 días de retraso, así que ahí el rojo seguirá
    apareciendo porque es correcto.
  - El aviso de «Valoraciones pendientes» (`AvisoValoraciones`) también se pasa al tono «te toca».

### SD2. «Antes de la ejecución». **Hecha (4-dic-2026).**
- **Sin el banner rojo «Mis procesos de graduación»:** queda un `h1` solo para lectores de pantalla, porque el menú ya
  dice dónde está el asesor.
  - El botón «Solicitudes de propuesta» ya no se muestra cuando no hay ninguna.
  - Cuando hay solicitudes, aparece un `Aviso` «te toca» (azul) con un solo botón principal, «Atender solicitudes», en
    lugar del recuadro ámbar.
- **«Valoraciones pendientes»** (`AvisoValoraciones`, en el panel del asesor y del egresado): franja «te toca» y botón
  «Valorar» granate, en lugar del encabezado rojo.
- **Pestañas:**
  - la activa en granate (`identidad`);
  - el número de procesos en neutro;
  - las etiquetas «N vencidos» (rojo, con ícono) y «N te tocan» (azul) por separado;
  - los encabezados por modalidad cuentan igual.
- **Tarjeta (`TarjetaProceso`):**
  - borde neutro; solo si espera algo del asesor lleva una franja izquierda con el tono que le toca
    (`tonoProcesoAntes`): azul, ámbar con 5 días o menos, rojo con retraso;
  - «Ver progreso» pasa a botón secundario.
- **Línea de pasos:** el paso actual en granate, los hechos en verde.
- **Contador de los 21 días:** neutro, ámbar con 5 días o menos y rojo solo con retraso (`tonoPorRestantes`).
- **Propuesta por revisar y plan enviado:** un `Aviso` con el tono que toca, sin el punto que parpadea, con un solo botón
  principal, «Revisar propuesta» o «Revisar plan».
- **Requisitos con `Etiqueta`:**
  - «Pendiente · te toca» en azul, o en rojo si ya pasaron los 21 días;
  - «Le toca al equipo» y «No aplica» en gris;
  - «Hecho · fecha» en verde.
- **Probado con Marco.solis:**
  - las pestañas muestran «4 vencidos» y «1 te toca»;
  - Pasantía muestra «2 vencidos» y «1 te toca»;
  - las dos pasantías con 94 y 95 días de retraso conservan el rojo (es correcto);
  - la pasantía con «Ajustes recibidos» se ve en azul con «Día 0 de 21» neutro;
  - sin errores en la consola. `tsc` sin errores.
- **Falta (SD3):** la pestaña «En ejecución» y la barra de avance (todavía roja).

### SD3. «En ejecución». **Hecha (4-dic-2026).**
- **Resumen (`ResumenRevision`):** neutro, con «N entregas por revisar» en azul y «N fuera de plazo» en rojo. Cuando no
  hay nada, «Estás al día» en verde.
- **«Por revisar» (`TarjetaRevisionEgresado`):** solo muestra:
  1. modalidad y cohorte;
  2. egresado o equipo;
  3. título;
  4. las entregas agrupadas por tipo.

  Se quitaron el número, el carnet, la carrera, la empresa, «N por revisar · la más antigua», el avance y los botones.
  La franja izquierda toma el tono de la entrega más atrasada.
- **Entregas (`PendientesProceso`):**
  - los días de espera son una `Etiqueta` con `tonoPorEspera`: azul dentro del plazo de 3 días, ámbar el día 3 y rojo
    «N días · fuera de plazo» después;
  - «Revisar» pasa a enlace granate (acción repetida), en lugar de un botón rojo por entrega;
  - el número de cada grupo va en gris.
- **«Mis procesos en ejecución»:**
  - muestra todos los procesos en ejecución por modalidad, también los de «Por revisar», con su información, su avance y
    sus accesos («Ver progreso» y «Seguimiento de actividades» o «Ejecución del equipo», ahora como botones
    secundarios);
  - los encabezados de modalidad cuentan «vencidos» y «te tocan»;
  - se quitó la sección «Al día».
- **Avance de la pasantía:**
  - la barra va en gris oscuro, y en verde al llegar al 100 %;
  - los estatus son `Etiqueta`: por revisar → azul, en corrección → gris, atrasado → rojo, al día → verde.
- **Probado con Marco.solis:**
  - pestaña «3 vencidos · 1 te toca»;
  - resumen «8 entregas por revisar · 7 fuera de plazo»;
  - el proyecto con una entrega de 2 días se ve en azul y las demás en rojo, como corresponde;
  - abajo aparecen los 8 procesos (Pasantía 4, Proyecto 1, Investigación 3) con sus accesos;
  - la barra al 100 % se ve en verde;
  - sin errores en la consola. `tsc` sin errores.
- **Queda SD4:** guardar capturas de antes y después como archivos para comparar, y una pasada visual final.

### SD4. Revisión visual y capturas. **Hecha (4-dic-2026).**
- **Pasada final en los modales del panel** (solicitudes de propuesta y detalle), que todavía tenían rojo, ámbar y
  verde sueltos:
  - las solicitudes, en «te toca» (azul);
  - «Aceptar» como botón principal granate y «Ver propuesta» como secundario;
  - «Rechazar» como secundario con texto de alerta. En la confirmación, «Rechazar» es el único botón rojo sólido,
    porque es una acción destructiva;
  - el encabezado del detalle en granate de identidad, y sus pestañas en granate;
  - los errores con el tono «vencido».
  - `AsesorDashboardClient.tsx` y `ProcesosAsesor.tsx` ya no usan clases sueltas `red-*`, `rose-*`, `amber-*`,
    `emerald-*` ni `brand-red`: todo pasa por los tonos y el granate.
- **Capturas en `specs/capturas/sistema-diseno/`:** cuatro de antes y cuatro de después, con la misma cuenta, posición
  y tamaño (1280 × 900). `comparacion.html` las muestra lado a lado.
- **No probado en pantalla:** los modales, porque Marco.solis no tiene solicitudes de propuesta pendientes. Solo se
  cambiaron clases de color, y `tsc` no da errores.
- **Bloque del panel del asesor completo (SD1–SD4).** Siguiente paso posible: aplicar el sistema a otras pantallas
  (coordinador, administración, egresado), empezando por el encabezado rojo `EncabezadoCoordinacion`.

### Latido de lo vencido. **Hecho (4-dic-2026).**
- **Pedido:** que lo que de verdad es aviso (el rojo) llame un poco más la atención.
- **La opción elegida:** un latido suave en lugar de un parpadeo. Un parpadeo de encendido y apagado cansa, distrae de
  todo lo demás y, si es rápido, puede molestar a personas con sensibilidad a destellos. Un halo lento atrae la mirada
  sin esconder el texto.
- **En `globals.css`:**
  - `@keyframes latido-urgente`: un halo rojo que se expande y se desvanece alrededor de la etiqueta;
  - `@keyframes latido-franja`: la franja izquierda pasa de rojo fuerte a rojo claro y vuelve;
  - las clases `.latido-urgente` y `.latido-franja` duran 2 s y se repiten, solo con
    `prefers-reduced-motion: no-preference`.
- **Se aplica solo:**
  - `Etiqueta` con tono «urgente» lleva `latido-urgente`;
  - `CLASES_TONO.urgente.franja` incluye `latido-franja`, así que lo usan `Aviso` y las tarjetas con franja roja.
  - Ningún otro tono se anima.
- **Probado con Marco.solis en «En ejecución»:**
  - 13 etiquetas y 3 franjas rojas con la animación activa;
  - las azules sin animación (verificado con el estilo calculado).
  - El servidor de desarrollo del usuario siguió entregando el CSS anterior aun después de tocar `globals.css`. Se
    comprobó que Tailwind sí genera las reglas (compilación con `@tailwindcss/postcss`) y se probaron en la página
    inyectándolas. **Hay que reiniciar `npm run dev`** para verlo sin esa inyección.

## 7. Uso de aquí en adelante
Esta es la configuración aprobada por el usuario (4-dic-2026). En pantallas nuevas, y cuando pida aplicarla a una que
ya existe:
- **Granate (`identidad`):** solo para navegación, selección y un botón principal por tarjeta o sección. Nunca para
  estados.
- **Estados con `Tono`** (`src/lib/tonos.ts`): `accion` (te toca), `atencion` (por vencer), `urgente` (vencido, el único
  que late), `espera` (le toca a otro) y `hecho`. Lo urgente sube por tiempo: `tonoPorEspera` y `tonoPorRestantes`.
- **Componentes:** `Etiqueta`, `Aviso` y `Boton` / `clasesBoton` de `src/components/ui/`. No usar clases sueltas
  `red-*`, `rose-*`, `amber-*`, `emerald-*` ni `brand-red` para estados.
- **Sin banners de color que no informen nada.** Las tarjetas que solo listan tareas muestran lo mínimo (quién, qué y
  las tareas); la información completa y los accesos van en otra sección.
- **Antes de aplicarla a una pantalla existente:** contar sus usos de rojo, clasificar cada uno (identidad, te toca,
  por vencer, vencido, en espera, hecho) y tomar capturas de antes y después.
