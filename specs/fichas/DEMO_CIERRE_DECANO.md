# Demostración del cierre con el Decano y Asistencia Académica (CR9)

Recorrido del flujo nuevo de `specs/CIERRE_DECANO_ASISTENCIA.md` con la propuesta 76 (proyecto, Ingeniería y
Arquitectura). Solo en la base de desarrollo.

## Antes de empezar

La 76 debe estar como la deja el cierre de CF6: en ejecución, con los capítulos del informe final aprobados y
ratificados, sin entregar. Si no lo está, correr antes `scripts/fichas/demo_cierre_fichas.ts`.

Preparar (sube un cronograma firmado de demostración y entrega la versión final, como lo haría el líder):

```
npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_decano.ts
```

Restaurar al terminar (la 76 vuelve a estar sin entregar; se borra lo hecho en la demostración en 75, 76 y 117, y las
solicitudes que el Decano abrió solo por entrar a su bandeja):

```
npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_decano.ts --restaurar
```

## Cuentas

| Quién | Cuenta |
|---|---|
| Asesor de la 76 | `asesor.demo@demo.test` (contraseña de prueba) |
| Decano de Ingeniería y Arquitectura | `decano.ingenieria.y.arquitectura@uni.test` (contraseña de prueba) |
| Asistencia Académica | `asistencia@uni.test` (contraseña de prueba) |
| Líder de la 76 | `pro.lider.demo@demo.test` (la contraseña la cambió el usuario) |
| Coordinación | `coord.demo@demo.test` (contraseña de prueba) |

## Recorrido

1. **Asesor** → Ejecución del trabajo → Informe final. En «Cronograma final firmado», «Verificar: está completo y
   firmado». Escribir el dictamen y «Aprobar informe final».
   - La solicitud de la presentación de revisión llega a la bandeja del Decano.
2. **Decano** → Bandeja → Revisiones → «Atender» en la 76. Programar fecha, hora, modalidad y lugar, elegir participantes
   y «Enviar convocatoria».
3. **Líder** (y quien se quiera mostrar) confirma su asistencia desde su panel. Si no se usa la cuenta del líder, el
   Decano puede «Confirmar sin todas las respuestas» con una nota.
4. **Asesor** → Informe final → Presentación de resultados → «Registrar evidencias»: fecha, al menos una imagen y
   observaciones. «Enviar para autorizar».
5. **Decano** → la misma solicitud → «Aprobar» (o «Rechazar» con justificación: el asesor pide una nueva fecha y se abre
   otro intento).
6. **Asesor** sube el dictamen de finalización y programa la presentación pública con su público objetivo.
7. **Líder** llena el registro de la presentación pública (fotos, preguntas, asistencia) y lo envía al asesor.
8. **Asesor** aprueba la presentación pública: la 76 llega a la **finalización académica** y el documento final sale
   sin marca de agua.
9. **Asistencia Académica** → Expedientes: la 76 aparece junto a la 75 y la 117 en «Pendientes de entrega». «Marcar como
   entregado» → se abre la **constancia de recepción**, y el proceso queda «Finalizado exitosamente».

Para mostrar la 75 o la 117 basta el paso 9: ya están en finalización académica con el flujo anterior.

## Base principal

Las tablas, columnas y roles de CR1–CR8 se crean con un solo comando, que corre los scripts en orden (cada uno se puede
volver a correr sin daño):

```
npx tsx --env-file=.env.local scripts/migrar_cierre_decano.ts --confirmo-base-principal
```

Después, crear los Decanos (uno por facultad) y la cuenta de Asistencia Académica desde «Usuarios».
