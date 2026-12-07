# Guía para probar los ajustes del 3-dic-2026

Los datos los prepara `scripts/fichas/demo_ajustes_3dic.ts` (solo en la base de desarrollo). Ya se corrió el
3-dic-2026. Para dejar todo como estaba:

```
npx tsx --env-file=.env.local scripts/fichas/demo_ajustes_3dic.ts --restaurar
```

Todas las cuentas usan la contraseña `Test123!`.

| Cuenta | Rol | Trabajo |
|---|---|---|
| inv.apartados@prueba.test | Egresado | Propuesta 73, investigación individual en ejecución (período 2) |
| inv.solo@prueba.test | Egresado | Propuesta 72, investigación individual con el plan enviado al asesor |
| prueba.empresa@uni.test | Egresado | Propuesta 85, pasantía con ficha (20 actividades) en revisión del asesor |
| Marco.solis@catolica.edu.sv | Asesor | Asesor de las tres propuestas |
| auditor@uni.test | Auditor | Solo lectura: expedientes de trabajos concluidos (specs/ROL_AUDITOR.md). Creado el 7-dic-2026 desde /admin/usuarios |

## 1. Porcentaje de referencia (egresado, propuesta 73)

1. Entra como **inv.apartados**. Ve a *Ejecución del trabajo* y abre la actividad **1.4.1.1** del período 2
   («Registrar»). Está planificada en 3 subperíodos (P2·S1, S2 y S3, 7 días cada uno).
2. En «¿Cuándo se realizó?» pon **14 al 20 de noviembre**. Abajo, en «Avance de la actividad», la caja
   «Porcentaje de referencia» dice:
   - 3 subperíodos, cada uno de unos 33.33 %;
   - 7 días, que suman +33.33 %;
   - referencia 33 % y un máximo de 67 % en este registro.
3. Prueba otros rangos:
   - 14 al 16 de noviembre (3 días) → 14 %;
   - 14 al 27 de noviembre (2 semanas) → 67 %;
   - 14 de noviembre al 4 de diciembre (las 3 semanas) → 100 %. El 4 de diciembre todavía no se puede elegir:
     se puede probar desde ese día.
4. Escribe lo que se hizo y el resultado, y adjunta una evidencia (por ejemplo, un enlace). Se habilita el avance y
   el botón «Usar 33 %».
5. Prueba el tope:
   - con una semana, escribe **80** y sale el aviso en rojo; tampoco se puede enviar ni guardar;
   - con **67** sí se puede.
6. Si la envías al 33 %, en el período siguiente la referencia parte de ese avance y de esos días.

## 2. Entrega de productos de un objetivo (egresado, propuesta 73)

1. Sigue como **inv.apartados**. En *Ejecución del trabajo*, sección «Productos por objetivo», el objetivo
   **1.3 Relacionar ambas variables** aparece «Lista para entregar», porque su actividad 1.3.1.1 está aprobada al 100 %.
2. Pulsa «Entregar»:
   - adjunta el producto «Documento de relación entre variables»;
   - escribe la conclusión del objetivo (en pasado y en tercera persona, de 30 a 300 palabras);
   - envíala al asesor.

## 3. Revisión del asesor en la ejecución (asesor, propuesta 73)

1. Entra como **Marco Solis** y abre la pestaña *En ejecución*. En «Prueba Investigación Apartados» hay pendientes:
   - Registros de actividades: **1.1.1.1** (período 1), **1.2.1.1** y **1.4.1.2** (período 2), con textos de ejemplo
     y una evidencia cada uno.
   - Productos del objetivo **1.2 Medir el rendimiento**, con su conclusión y su archivo.
   - Si hiciste el paso 2, también los del objetivo **1.3**, y la actividad 1.4.1.1 si la enviaste en el paso 1.
2. En cada «Revisar» se puede:
   - seleccionar una frase para comentarla;
   - usar «Agregar comentario» por apartado;
   - aprobar o devolver cada actividad del lote;
   - registrar la revisión del lote.
3. Lo devuelto le aparece al egresado como «Correcciones solicitadas», con los comentarios por apartado.

## 4. Correcciones al plan de trabajo (asesor y egresado, propuesta 72)

1. Como **Marco Solis**, en la pestaña *Antes de la ejecución*, el proceso de *inv.solo* muestra el plan resaltado
   en rojo, con «Listo para revisar» y «Revisar plan →».
2. En *Plan de trabajo (cronograma)*:
   - los objetivos específicos se ven en azul y el objetivo general en gris;
   - haz clic en el **ID** de un objetivo específico (por ejemplo **1.1**) y de una actividad: la fila se marca y
     debajo escribes la corrección;
   - la barra fija de abajo cuenta los elementos con corrección y lleva a la decisión;
   - en «Solicitar ajustes» se listan los elementos con su texto.
   - En *Protocolo de investigación* también se puede comentar cada capítulo.
3. Entra como **inv.solo**. En *Plan de trabajo*:
   - arriba aparece «N elementos requieren ajustes», con enlaces a cada fila;
   - cada fila marcada dice «Requiere ajustes» y muestra el comentario;
   - en el objetivo observado aparece **«✏️ Editar objetivo»**: cámbialo y guarda, y el cambio pasa también a la
     propuesta;
   - reenvía el plan.
4. Vuelve como **Marco Solis**:
   - el aviso ahora dice **«Ajustes recibidos»**;
   - en el plan, los elementos cambiados se marcan y se ve «Tu corrección anterior».

Al terminar, `--restaurar` deja la propuesta 72 otra vez en ejecución con el plan aprobado. Los objetivos que hayas
editado se quedan como los dejaste.

## 5. Cronograma de pasantía por actividad (asesor y egresado, propuesta 85)

Estado actual (4-dic-2026): ya se hizo una ronda. Marco pidió corregir la 1.2.2 y la 2.2.2, y el egresado reenvió con
la 2.2.2 renombrada («Módulo de préstamos: registro de solicitudes»).

1. Entra como Marco: en el panel, la pasantía aparece resaltada con «Ajustes recibidos». Pulsa «Revisar propuesta».
2. En «Visualizar plan de trabajo», el cronograma va por meses. La 2.2.2 dice «Cambió desde tu revisión» y debajo «Tu
   corrección anterior».
3. Haz clic en un código para marcarlo y escribe la corrección (se guarda sola). La barra de abajo lleva a la decisión;
   ahí pulsa «Solicitar ajustes».
4. Entra como prueba.empresa@uni.test y abre la propuesta: en «Descripción de actividades» aparece «N actividad(es)
   requieren ajustes». Cada código lleva a su fila, marcada con la corrección debajo.
5. Corrige, guarda y pulsa «Reenviar Propuesta Ajustada».

Para empezar desde la primera revisión, correr el script sin `--restaurar` (esto también vuelve a preparar la 72 y la 73).
`--restaurar` deja la 85 en redacción y sin asesor. Los títulos de actividades que cambies se quedan como los dejaste.

## No incluido

La revisión por paso de la propuesta (R7) necesita una propuesta en revisión del asesor, antes del plan. Ninguno de
los trabajos de prueba de Marco Solis está en ese estado.
