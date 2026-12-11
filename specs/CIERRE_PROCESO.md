# Concluir los procesos (notas del 10-dic-2026)

Objetivo, en palabras del usuario: «Producir el documento final y revisar que se imprima bien y con los elementos
adecuados y que el proceso con cada rol se pueda concluir».

Se avanza con la información que hay. Lo que no está claro va en §4 con la opción que se tomará mientras tanto, para
mostrarlo en la reunión y ajustarlo después.

## 1. Lo que pidió el usuario

**1. Documentos obligatorios del informe final.** Son elementos del informe final, como «Agradecimientos». Sin ellos no
se habilita el envío ni se puede aprobar el informe.

- **Cronograma final firmado.** El sistema le permite descargar el cronograma final y después subirlo firmado. Si hay
  una opción mejor, se propone (ver §4, pregunta 1).
- **Carta de finalización satisfactoria.** El egresado sube la carta de finalización exitosa que le dio la empresa. Es
  el mismo proceso que cuando subió la carta de aceptación en la propuesta.

**2. Lo que pasa después de enviar el informe final.** Al final, el sistema le permite imprimir el informe final para
entregarlo como expediente en la universidad.

- **Marca de agua** (tarea pendiente desde hace tiempo). Solo se puede imprimir el documento final cuando todo está
  completo. Antes, cada página muestra una marca de agua que dice que el documento no está apto para impresión.

**3. Proyecto e investigación: presentación de resultados.** Hay dos fechas: la presentación de revisión y la
presentación pública.

1. El egresado envía el informe final y el asesor lo aprueba.
2. **Agenda.** La administración fija la fecha de la presentación de revisión y la pone en el sistema; queda en el
   expediente.
3. El asesor sube el **dictamen aprobado de finalización** y programa la fecha de la **presentación pública**.
4. Hasta aquí todavía no se puede imprimir.
5. Con la presentación programada, el egresado llena el apartado **Presentación pública**:
   - fecha, hora y lugar;
   - público;
   - descripción de la presentación;
   - 3 a 5 fotos;
   - preguntas y respuestas (las que hizo el público);
   - foto de la lista de asistencia (el público firma su presencia).
6. Todo esto entra en los **anexos del documento final** como apartado «Presentación pública».
7. El egresado envía la presentación pública y la administración da la **autorización de impresión**. El proceso queda
   **finalizado con éxito**.

**4. Pasantía.** El decanato revisa los elementos del informe final, el asesor los valida, y se autoriza la impresión
y el dictamen final.

## 2. Lo que ya existe (revisado en el código)

| Pieza | Pasantía | Proyecto e investigación |
|---|---|---|
| Informe final | Informe 5, con agradecimientos, introducción, glosario y anexos (`informesMensuales.ts`, `informeFinal.ts`) | Por capítulos; el equipo ratifica, el líder lo entrega y el asesor lo aprueba con su dictamen escrito (`informeFinalFicha.ts`) |
| Carta de finalización | **Ya existe:** el egresado la sube y el asesor la verifica antes de aprobar (`subirCartaFinalizacion`, `verificarCartaFinalizacion`) | **Ya existe** como capítulo del informe final en la ficha («Carta de finalización satisfactoria», PDF obligatorio que aprueba el asesor) |
| Presentación pública | — | **Ya existe en parte:** el capítulo «Evidencia de presentación pública» del informe final (fecha, lugar, público y fotografías), que se redacta antes de entregar el informe (ver CF4) |
| Cronograma final | Anexo «Cronograma real de desarrollo», que ya se imprimía con las firmas del pasante, el supervisor y el asesor, pero no se pedía subirlo firmado | Capítulo «Cronograma original y ejecutado», generado y sin firmas |
| Comentarios para el decanato | El asesor los llena en cada informe | Igual |
| Dictamen del informe final | El texto del asesor al aprobar | El texto del asesor al aprobar; aparece en el expediente del coordinador y del auditor |
| Impresión | `/informes/[id]/imprimir`, sin restricción | `/egresado/informe-final/imprimir`, sin restricción |
| Marca de agua | No existe | No existe |
| Presentación de revisión | — | No existe |
| Autorización de impresión | No existe | No existe |
| Proceso «finalizado» | El estado `finalizada` existe, pero nada lo asigna | Igual |

## 3. Entregas

### CF1. Documentos obligatorios del informe final (las tres modalidades)

- **Cronograma final firmado:**
  - el egresado descarga el cronograma final que el sistema ya genera (PDF para imprimir, con espacios de firma);
  - lo firman las personas que indique §4, pregunta 2;
  - lo sube escaneado (imagen o PDF);
  - el asesor lo verifica, como hoy verifica la carta.
  - En el documento final, el anexo «Cronograma final ejecutado» muestra la imagen firmada en lugar de la tabla
    generada.
- **Carta de finalización satisfactoria:**
  - en pasantía ya existe: solo se revisa que el texto y el bloqueo coincidan con lo pedido;
  - en proyecto e investigación se agrega con el mismo proceso, solo cuando el trabajo tiene institución (ver §4,
    pregunta 3).
- Los dos documentos aparecen como elementos del informe final, junto a «Agradecimientos», con su estado: «Falta
  subir», «Por verificar» o «Verificado».
- Bloqueos:
  - **Enviar:** pasantía no envía el informe 5, y en proyecto e investigación el líder no entrega la versión final, si
    falta alguno de los dos documentos.
  - **Aprobar:** el asesor no aprueba mientras no los haya verificado.

### CF2. Marca de agua (las tres modalidades)

- Mientras la impresión no esté autorizada, cada página impresa o guardada en PDF lleva en diagonal: «DOCUMENTO NO APTO
  PARA IMPRESIÓN · Pendiente de autorización».
- La vista en pantalla muestra un aviso con lo que falta para la autorización.
- La descarga en Word también lleva la marca de agua (ver §4, pregunta 6).
- Con la impresión autorizada, la marca desaparece y el botón dice «Imprimir documento final».
- Se aplica a los documentos finales, no a los informes de período.

### CF3. Agenda de presentaciones (proyecto e investigación)

Se habilita cuando el asesor aprobó el informe final.

1. **Coordinador.** En «Ver proceso» fija la fecha, la hora y el lugar de la **presentación de revisión**. Queda en el
   expediente y en la línea de tiempo, y se avisa al equipo y al asesor.
2. **Asesor.** Sube el **dictamen aprobado de finalización** (documento firmado) y programa la **presentación pública**
   (fecha, hora y lugar).
3. **Egresado.** Ve una tarjeta «Presentación de resultados» con las dos fechas y lo que sigue.

### CF4. Presentación pública (proyecto e investigación)

- Se habilita cuando la presentación pública está programada. El líder llena la sección, o la egresada si el trabajo
  es individual:
  - fecha, hora y lugar, precargados de lo que programó el asesor y editables;
  - público;
  - descripción de la presentación;
  - entre 3 y 5 fotos;
  - preguntas y respuestas;
  - foto de la lista de asistencia.
- Se valida que todo esté completo antes de enviarla. Al enviarla se avisa al coordinador.
- Entra en los anexos del documento final como «Presentación pública»: los datos, las fotos, la tabla de preguntas y
  respuestas, y la lista de asistencia.

### CF5. Autorización de impresión y fin del proceso (las tres modalidades)

- **Proyecto e investigación.** El coordinador revisa la presentación pública y da la **autorización de impresión**. Si
  le falta algo, la devuelve con observaciones.
- **Pasantía.** Después de que el asesor aprueba el informe final, el coordinador, en nombre del decanato (ver §4,
  pregunta 4), revisa los elementos del informe final y autoriza la impresión. El dictamen final queda en el expediente.
- Al autorizar:
  - la propuesta pasa a `finalizada` y los integrantes a `concluido`;
  - el documento final se imprime sin marca de agua;
  - el egresado ve «Proceso finalizado con éxito»;
  - el seguimiento del coordinador, el historial y el expediente del auditor muestran el cierre.

### CF6. Demostración para la reunión

Llevar hasta el final un trabajo de cada modalidad con datos de prueba, con un script que se pueda restaurar:

- pasantía: Ana, propuesta 117;
- investigación: propuesta 75;
- proyecto: propuesta 76.

Se toman capturas de cada paso para mostrarlas en la reunión.

## 4. Dudas para la reunión, con lo que se hará mientras tanto

| # | Duda | Mientras tanto |
|---|---|---|
| 1 | ¿Hay una opción mejor que descargar el cronograma y subirlo firmado? Una alternativa es la firma electrónica de los integrantes y el asesor, como la ratificación que ya existe, pero no sirve si firma alguien de fuera (el supervisor). | Descargar y subir firmado: funciona con cualquier firmante. |
| 2 | ¿Quién firma el cronograma final? | Pasantía: egresado, supervisor y asesor. Proyecto e investigación: integrantes y asesor. |
| 3 | ¿La carta de finalización aplica a proyecto e investigación? | Ya la piden sus fichas como capítulo del informe final; CF1 no la vuelve a pedir. |
| 10 | En proyecto e investigación, la «Evidencia de presentación pública» es hoy un capítulo del informe final, que se llena **antes** de entregarlo. En las notas, la presentación pública ocurre **después** de que el asesor aprueba el informe. ¿Se saca de los capítulos y pasa a CF4? | En CF4 se saca de los capítulos del informe final y se llena después, en la fase de presentación; en el documento va en los anexos. |
| 4 | ¿Quién es «la administración» y «el decanato» en el sistema? | El coordinador de la carrera hace las dos cosas: la agenda de la presentación de revisión y la autorización de impresión. |
| 5 | ¿El dictamen de finalización es un archivo firmado o el texto que el asesor ya escribe al aprobar? | El asesor sube el documento firmado. El texto que escribió al aprobar se ofrece descargado en Word como base. |
| 6 | ¿La descarga en Word se permite antes de la autorización? | Sí, con marca de agua. |
| 7 | ¿Cuánto tiempo hay para la presentación y la autorización? ¿Cuenta para «fuera de proceso»? | Sin plazo nuevo: rige el fin del período administrativo de la cohorte, que ya existe. |
| 8 | ¿La presentación de revisión también necesita datos o evidencias del egresado? | No: solo la fecha, la hora y el lugar en el expediente. |
| 9 | En pasantía, ¿hay presentación pública? | No: la pasantía termina con la autorización del decanato. |

## 5. Estado

| Entrega | Estado |
|---|---|
| CF1 | Hecha (10-dic-2026), sin commit; detalle en §6 |
| CF2 | Hecha (10-dic-2026), sin commit; detalle en §7 |
| CF3 | Hecha (10-dic-2026), sin commit; detalle en §8 |
| CF4 | Hecha (10-dic-2026), sin commit; detalle en §9 |
| CF5 | Hecha (10-dic-2026), sin commit; detalle en §10 |
| CF6 | Hecha (10-dic-2026), sin commit; detalle en §11 |

## 6. CF1 hecha (10-dic-2026)

**Qué se hizo:**
- **Cronograma final firmado, en las tres modalidades.** Es un elemento obligatorio del informe final, en la sección «Documentos firmados»:
  - el egresado lo descarga con «Descargar para firmar», lo firma y lo sube (PNG o JPG, de 1 a 4 páginas);
  - el asesor lo verifica con «Verificar: está completo y firmado»;
  - al reemplazarlo, la verificación se reinicia.
- **Qué se descarga para firmar:**
  - **Pasantía:** el «Cronograma real de desarrollo», que ya llevaba las firmas del pasante, el supervisor y el asesor (`/informes/[id]/imprimir?solo=cronograma`).
  - **Proyecto e investigación:** el cronograma original y ejecutado, con firmas de cada integrante y del asesor (`/egresado/informe-final/cronograma?id=`).
- **Bloqueos:**
  - pasantía: el informe final no se envía sin el cronograma subido (aparece en «Requisitos para el envío») y no se aprueba sin verificarlo;
  - proyecto e investigación: el líder no entrega la versión final sin el cronograma subido, y el asesor no la aprueba sin verificarlo.
- **En el documento final:**
  - pasantía: el anexo «Cronograma real de desarrollo» muestra las páginas firmadas en lugar de la tabla, también en Word;
  - proyecto e investigación: las páginas firmadas van como último anexo, «Cronograma final firmado».
- **Carta de finalización:**
  - en pasantía ya existía y no se tocó;
  - en proyecto e investigación ya es un capítulo del informe final de la ficha, así que no se pide dos veces.

**Archivos:**
- módulos: `src/lib/documentosCierre.ts` (puro) y `src/lib/documentosCierreServidor.ts`;
- acciones: `src/app/actions/documentosCierre.ts`;
- componente: `src/components/cierre/DocumentosCierre.tsx`, con el sistema de diseño;
- columnas `documentos_cierre` en `informes_mensuales` e `informes_finales_ficha`. **Script para la base principal:** `scripts/fichas/crear_documentos_cierre.ts`.

**Pruebas:**
- `verificar_fichas.ts`: 799 comprobaciones, todo en orden (3 nuevas de CF1).
- **Navegador:**
  - investigación 75 (inv.solo.demo y asesor.demo): subir, ver el anexo en el documento y verificar;
  - pasantía 40 (julio.serrano): subir, ver el requisito de envío, la descarga para firmar, el anexo en la impresión y el Word;
  - pasantía 116 (asesor Marco Solís): el requisito «Verifique el cronograma final firmado». La verificación quedó bloqueada porque el trabajo está fuera de proceso (regla F4), que es lo correcto.
  - Los datos de prueba se quitaron.
- Capturas en `specs/capturas/cierre/`.

**Notas:**
- En pasantía, el documento se llama «Cronograma final firmado» en la pantalla, pero lo que se firma es el «Cronograma real de desarrollo» (así se llama el anexo).
- La aprobación de la pasantía 116 de prueba ya no se podría hacer, porque está fuera de proceso. No es un problema de CF1.

## 7. CF2 hecha (10-dic-2026)

**Qué se hizo:**
- **Campo nuevo:** `propuestas.impresion_autorizada_en` (y `_por`). Lo llenará la autorización de CF5. Mientras esté vacío, el documento final lleva marca de agua.
- **Marca de agua en pantalla y al imprimir o guardar en PDF.** En diagonal, gris al 13 %: «NO APTO PARA IMPRESIÓN · Pendiente de autorización». Es una capa fija que el navegador repite en cada hoja impresa.
  - Va en la impresión del informe final de pasantía (`/informes/[id]/imprimir`) y del informe final de proyecto e investigación (egresado, asesor y coordinador).
- **Aviso en pantalla** (no se imprime): «Documento no apto para impresión», con los pasos que faltan:
  - pasantía: el asesor aprueba y el decanato autoriza;
  - proyecto e investigación: aprobación, presentación de revisión, dictamen y presentación programada, presentación pública y autorización.
  - Con la impresión autorizada dice «Impresión autorizada» y no hay marca.
- **Marca de agua en Word.** Es una imagen en diagonal detrás del texto, en el encabezado de cada sección, así que aparece en cada página. Va en la descarga del egresado, del asesor y del coordinador, y en el expediente del auditor.
- **Sin marca:**
  - los informes de período;
  - el protocolo y el plan;
  - el cronograma para firmar (CF1), porque ese sí se imprime para firmarlo.

**Archivos:**
- `src/lib/impresionFinal.ts` (puro: textos y pasos);
- `src/lib/impresionFinalServidor.ts` (`estadoImpresion`);
- `src/lib/marcaAguaWord.ts`;
- `src/components/cierre/MarcaAgua.tsx`.
- **Script para la base principal:** el mismo `scripts/fichas/crear_documentos_cierre.ts`, que ahora también agrega las columnas de la autorización.

**Pruebas:**
- `verificar_fichas.ts`: 800 comprobaciones, todo en orden.
- **Navegador:**
  - pasantía 116 (informe final): marca y aviso. El Word del informe final lleva la marca y el de un período no. Al marcar 116 como autorizada por un momento, la marca desapareció de la pantalla y del Word; después se dejó como estaba.
  - investigación 75 (asesor.demo): marca y aviso en el informe final. El protocolo, en pantalla y en Word, no lleva marca.
- Capturas `cf2-*` en `specs/capturas/cierre/`.

**Pendiente para CF3–CF5:** marcar los pasos de la presentación y llenar la autorización. Hoy solo se sabe si el informe está aprobado.

## 8. CF3 hecha (10-dic-2026)

**Qué se hizo:** una tarjeta «Presentación de resultados» en proyecto e investigación. Aparece cuando el asesor aprueba el informe final, con tres pasos numerados:
1. **Presentación de revisión.** El coordinador la fija en «Ver proceso», arriba de las pestañas: fecha, hora y lugar.
   - La fecha no puede ser anterior a hoy.
   - Se puede cambiar mientras la presentación pública no esté programada.
   - Se avisa al equipo y al asesor.
2. **Dictamen aprobado de finalización.** El asesor lo sube firmado (PDF, PNG o JPG, hasta 5 MB) en su pantalla del informe final.
   - «Descargar base en Word» trae el texto con que aprobó el informe y la línea de firma (§4, pregunta 5).
   - El dictamen se puede reemplazar. Se puede quitar mientras la pública no esté programada.
3. **Presentación pública.** El asesor la programa cuando ya subió el dictamen.
   - No puede ser antes de la presentación de revisión.
   - Se avisa al equipo y al coordinador.
   - Al equipo se le recuerda que después de presentar llena la sección «Presentación pública» (CF4).

**Las tres vistas:**
- el coordinador fija la revisión;
- el asesor sube el dictamen y programa la pública;
- el equipo ve las dos fechas, el dictamen y lo que sigue (pantalla del informe final).

Cada paso muestra una etiqueta de estado, con el tono según a quién le toca.

**Dónde queda registrado:**
- **Línea de tiempo:** eventos «Presentación de revisión fijada», «Dictamen de finalización subido» y «Presentación pública programada».
- **Expediente** (pestaña Documentos del coordinador, en Cierre): Presentación de revisión, Dictamen aprobado de finalización (se abre) y Presentación pública.
- **Marca de agua de CF2:** su aviso ya marca como hechos los pasos de revisión y de presentación programada.

**Datos y archivos:**
- `informes_finales_ficha.presentaciones` (jsonb), agregada por el mismo `scripts/fichas/crear_documentos_cierre.ts`.
- `src/lib/presentaciones.ts` (puro), `src/lib/presentacionesServidor.ts`, `src/app/actions/presentaciones.ts`.
- `src/components/cierre/PresentacionesCierre.tsx` y `PresentacionesCierreServidor.tsx`.
- Rutas `/api/informe-final/[id]/dictamen` (ver el dictamen) y `/api/informe-final/[id]/dictamen-base` (Word, solo el asesor).

**Pruebas:**
- `verificar_fichas.ts`: 803 comprobaciones, todo en orden.
- **Navegador, propuesta 71** (informe final ya aprobado; Jose.luis como coordinador, Marco.solis como asesor, inv.lider como egresado). El recorrido completo funciona:
  - fijar la revisión;
  - descargar la base en Word;
  - subir el dictamen;
  - programar la pública;
  - la vista del equipo y los pasos del aviso de impresión.
- **Avisos:** salieron al equipo (3), al asesor y al coordinador.
- **Datos restaurados:** la 71 quedó como estaba. Se borraron los 3 eventos y los 8 avisos de la prueba.
- **Sobre la 75:** no se usó por un fallo al iniciar sesión con coord.demo. En CF4 se comprobó que la cuenta sí entra.
- **Capturas:** `cf3-*` en `specs/capturas/cierre/`.

## 9. CF4 hecha (10-dic-2026)

**Qué se hizo:** una sección «Presentación pública» debajo de «Presentación de resultados». Aparece cuando la presentación pública está programada.

**El líder** (o quien trabaja solo) la llena en su pantalla del informe final:
- fecha, hora y lugar, precargados de lo que programó el asesor y editables;
- público;
- descripción (al menos 80 caracteres);
- preguntas y respuestas, en filas que se agregan y se quitan;
- de 3 a 5 fotografías y la lista de asistencia (hasta 3 páginas), en PNG o JPG de hasta 5 MB.

**Cómo se guarda y se envía:**
- Los textos se guardan con «Guardar cambios»; las imágenes se guardan al subirlas.
- Antes de enviar, una lista dice lo que falta. Entre otras cosas, que la fecha no sea posterior a hoy, porque la presentación ya debe haber ocurrido.
- «Enviar a la coordinación» solo se habilita sin faltantes y sin cambios por guardar.
- Al enviarla ya no se edita. Se avisa al coordinador, al asesor y al equipo.
- Después de enviarla, el asesor ya no cambia el dictamen ni la presentación pública.

**Quién más la ve, de solo lectura:**
- los integrantes;
- el asesor;
- el coordinador, con la etiqueta «Revise y autorice la impresión» una vez enviada.

**En el documento final:**
- En los anexos, antes de los documentos firmados del cierre, van:
  - «Presentación pública»: los datos, la descripción y la tabla de preguntas y respuestas;
  - un anexo por fotografía;
  - la lista de asistencia.
- Sale igual en la vista para imprimir y en el Word, con un tipo nuevo de anexo «contenido» (texto y tablas).
- El aviso de la marca de agua marca «Se registra la presentación pública» al enviarla.

**Pregunta 10 de §4 (sacar el capítulo):**
- El capítulo «Evidencia de presentación pública» ya no se muestra en el informe final ni se pide para entregarlo.
- Se filtra al leer la ficha (`sinCapitulosFuera` en `informeFinalFicha.ts`), así que vale para las fichas que ya existen sin volver a sembrarlas.
- La huella de la versión se sigue calculando con todos los capítulos, para no anular ratificaciones ya firmadas.
- Las plantillas y el editor de fichas todavía lo listan; se puede quitar de las plantillas cuando se confirme la respuesta.

**Expediente:** en la pestaña Documentos del coordinador, en Cierre, aparece «Registro de la presentación pública», que abre el informe final con sus anexos.

**Datos y archivos:**
- `informes_finales_ficha.presentaciones.registro`; no hace falta script nuevo.
- `src/lib/presentacionPublica.ts` (puro);
- las acciones al final de `src/app/actions/presentaciones.ts`;
- `src/components/cierre/RegistroPresentacionPublica.tsx`.
- Eventos nuevos: `presentacion_publica_borrador` (agrupa los guardados de una hora) y `presentacion_publica_enviada`.

**Pruebas:**
- `verificar_fichas.ts`: 807 comprobaciones, todo en orden.
- Un Word generado con el anexo trae la tabla de preguntas y los datos.
- **Navegador, propuesta 71** (con la agenda puesta directo en la base y la pública programada para hoy):
  - el líder (inv.lider) llenó los textos, subió 3 fotos y la lista, y la vio «Lista para enviar»;
  - el documento muestra los anexos 2 a 6 con la marca de agua;
  - la envió, y quedó de solo lectura;
  - el coordinador (Jose.luis) la ve con la etiqueta de revisar;
  - llegaron 5 avisos.
- **Datos restaurados:** la 71 quedó como estaba. Se borraron los 2 eventos y los 5 avisos de la prueba.
- **Capturas:** `cf4-*` en `specs/capturas/cierre/`.

**Para CF5:**
- El coordinador revisa el registro y autoriza la impresión, o lo devuelve con observaciones.
- El campo `observacion` ya existe y se muestra al líder. Al devolverlo hay que vaciar `enviadoEn`.

## 10. CF5 hecha (10-dic-2026)

**Qué se hizo:** una sección «Autorización de impresión» en «Ver proceso» del coordinador, debajo de «Presentación de resultados». Aparece cuando el asesor aprueba el informe final.

**Lo que ve el coordinador antes de autorizar:**
- La lista de pasos, con los que ya están hechos:
  - pasantía: el asesor aprueba el informe final;
  - proyecto e investigación: además la presentación de revisión, el dictamen de finalización con la pública programada y el registro enviado.
- La etiqueta «Lista para autorizar» cuando todo lo anterior está hecho; si no, «Faltan pasos» y el botón queda apagado.
- Un enlace al documento final, todavía con marca de agua.
- En pasantía la sección se llama «Revisión del decanato y autorización de impresión» y pide el **dictamen final** (al menos 30 caracteres), en nombre del decanato.
- En proyecto e investigación el comentario es opcional.

**Autorizar** (con un diálogo de confirmación):
- La propuesta pasa a `finalizada` y se anota en el historial de estados.
- Se guardan quién, cuándo y el dictamen (`impresion_autorizada_en`, `_por`, `impresion_dictamen`).
- El documento final sale sin marca de agua en pantalla y en Word.
- El trabajo queda de solo lectura: la regla `trabajoHabilitado` lo bloquea con «El proceso finalizó con éxito».
- Se avisa al equipo y al asesor. Queda el evento `impresion_autorizada` en la bitácora.

**Devolver la presentación pública** (solo proyecto e investigación):
- Pide qué debe corregir el equipo (al menos 15 caracteres).
- El registro vuelve a «En preparación por el equipo», el líder ve la observación y lo puede reenviar.
- Se avisa al equipo y queda el evento `presentacion_publica_devuelta`.

**Después de autorizar:**
- **Coordinador:** la sección dice «Proceso finalizado con éxito», con quién autorizó, el dictamen y «Ver documento final».
- **Lista del seguimiento:** el proceso sale del semáforo y aparece al final, en «Procesos finalizados», con la fecha y «Ver proceso».
- **Expediente:** en Documentos, «Dictamen final y autorización de impresión» (pasantía) o «Autorización de impresión».
- **Egresado:** en su inicio, el aviso «Proceso finalizado con éxito» con «Imprimir documento final». El estado de la propuesta dice «Finalizado con éxito».
- Las pantallas del egresado (informe final, ejecución, reportes y bitácora), el plan de trabajo y el expediente del auditor siguen abriendo con el estado `finalizada`.

**Diferencia con lo planeado: los integrantes no pasan a `concluido`.**
- 21 consultas filtran a los integrantes con `estado = "aceptado"`: la portada, los permisos de acceso y los avisos, entre otras.
- Cambiarlos haría que los integrantes desaparecieran de la portada del documento final y perdieran acceso a su propio trabajo.
- El fin del proceso se lee de la propuesta (`finalizada`), que basta para todo lo pedido. Se puede revisar en la reunión si hace falta un estado propio por integrante.

**Hallazgos corregidos al probar:**
- «Ver proceso» de un proceso finalizado caía a la vista antigua, porque el seguimiento solo arma procesos en etapas activas. Ahora el detalle incluye los finalizados como su ejecución.
- La tarjeta de la pasantía finalizada decía «Pasó el cierre administrativo sin informe final aprobado». Ahora un proceso finalizado cuenta como terminado.

**Base de datos:**
- La restricción `estado_propuesta_check` no tenía `finalizada`. El script `scripts/fichas/crear_documentos_cierre.ts` la vuelve a crear con ese estado y agrega la columna `impresion_dictamen`.
- **Hay que correrlo en la base principal** antes de publicar.

**Archivos:**
- `src/app/actions/autorizacionImpresion.ts` (autorizar y devolver);
- `src/components/cierre/AutorizacionImpresion.tsx` y `AutorizacionImpresionServidor.tsx`;
- `src/components/cierre/AvisoFinalizado.tsx` (egresado);
- `src/components/cierre/ProcesosFinalizados.tsx` (lista del seguimiento);
- `listaParaAutorizar` y los mínimos en `src/lib/impresionFinal.ts`.

**Pruebas:**
- `verificar_fichas.ts`: todo en orden, con dos comprobaciones nuevas de CF5.
- **Navegador, investigación 71** (Jose.luis, con la agenda y el registro puestos directo en la base):
  - la devolvió con observaciones y quedó «Faltan pasos»;
  - con el registro reenviado, la autorizó;
  - el informe final quedó sin marca de agua;
  - apareció en «Procesos finalizados»;
  - el líder (inv.lider) vio el aviso en su inicio y su informe final siguió abriendo.
- **Navegador, pasantía 66:** se autorizó con dictamen. El documento final (informe 76) sale sin marca en pantalla y en Word, y el dictamen queda en el expediente.
- **Datos restaurados:** la 66 y la 71 volvieron a `en_ejecucion` sin autorización. Se borraron las 2 filas del historial, los 3 eventos y los 9 avisos de la prueba.
- **Capturas:** `cf5-*` en `specs/capturas/cierre/`.

## 11. CF6 hecha (10-dic-2026)

Solo en la base de desarrollo. Las tres modalidades se llevan hasta el cierre con scripts que se pueden restaurar.

**Pasantía de Ana (117):**
```
npx tsx --conditions=react-server --env-file=.env.local scripts/sembrar_pasantias_prueba.ts ana --cierre
npx tsx --conditions=react-server --env-file=.env.local scripts/sembrar_pasantias_prueba.ts ana
npx tsx --conditions=react-server --env-file=.env.local scripts/sembrar_pasantias_prueba.ts ana --restaurar
```
- `--cierre` deja los 5 períodos terminados: 80 actividades y 4 informes aprobados, y el informe final (5) enviado, con
  la carta de finalización verificada y el cronograma firmado por verificar.
- Sin `--cierre` vuelve a la mitad del período 4. `--restaurar` la deja como estaba antes de toda la demostración.
- El script ahora necesita `--conditions=react-server`, porque importa módulos de servidor.

**Investigación 75 y proyecto 76** (encima de la ejecución avanzada):
```
npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_fichas.ts
npx tsx --conditions=react-server --env-file=.env.local scripts/fichas/demo_cierre_fichas.ts --restaurar
```
- Antes hay que haber corrido `demo_ejecucion_avanzada.ts`.
- Corre 49 días hacia atrás las fechas de las dos propuestas, su carta y su cohorte: el período 5 termina hoy (10-dic).
  Ninguna fecha queda en el futuro.
- Aprueba lo pendiente de la ejecución, escribe el informe final (precarga, objetivos del plan, mínimos de palabras),
  aprueba todos los capítulos y lo ratifica cada integrante.
- Queda **sin cronograma firmado y sin entregar**: lo demás se hace en pantalla.
- El respaldo va a `scripts/respaldos/cierre_75_76.json`. `--restaurar` vuelve a la mitad del período 4.

**Recorrido en el navegador:**
- **Pasantía 117:**
  - el asesor (ases.emp.conf) verificó el cronograma y aprobó el informe final;
  - la administración (admin) escribió el dictamen y autorizó, porque la cohorte de Ana no tiene coordinación;
  - el documento final salió sin marca de agua, con el cronograma real.
- **Investigación 75:**
  - la egresada (inv.solo.demo) subió el cronograma firmado y entregó;
  - el asesor (asesor.demo) lo verificó, escribió el dictamen y aprobó, con la rúbrica «Enviado dentro del plazo»;
  - la coordinación (coord.demo) fijó la presentación de revisión;
  - el asesor subió el dictamen firmado y programó la presentación pública;
  - la egresada llenó y envió el registro (3 fotografías y la lista de asistencia);
  - la coordinación autorizó;
  - la egresada vio «Proceso finalizado con éxito».
- **Proyecto 76:** no se recorrió. La cuenta del líder (`pro.lider.demo`) tiene la contraseña que cambió el usuario.
  Queda listo para hacerlo en vivo en la reunión, con los mismos pasos que la 75.

**Estado en que quedan para la reunión:**
- 117 y 75 están finalizadas.
- 76 tiene el informe aprobado por capítulos y ratificado, y le falta subir el cronograma y entregar.
- Para repetir la demostración, se corren otra vez los comandos de arriba.

**Hallazgos corregidos:**
- **Tarjeta del seguimiento:** un proceso finalizado salía «A tiempo» o con avisos de cronograma, y con el botón de
  recordatorio.
  - Ahora dice «Finalizado con éxito», con el motivo «Impresión del documento final autorizada», y no ofrece
    recordatorios.
  - `getSeguimientoCoordinador` también lee las propuestas `finalizada`.
- **Panel de administración** (`/admin/propuestas/[id]`): ahora muestra las presentaciones y la autorización, para
  las cohortes sin coordinación.
- **Diálogo de autorización:** en pasantía o en un trabajo individual nombra al egresado; antes decía «el equipo».
- **Objetivos del informe final de un equipo:** el servidor aceptaba como máximo 4 objetivos específicos, aunque la
  pantalla ya usaba el rango del equipo (9 a 12 en la 76). Ahora `problemasInformeFinal` recibe el rango del plan.
- **«A tiempo» de la entrega final:** la fecha de entrega se tomaba en UTC, así que lo entregado después de las 6 p. m.
  contaba como del día siguiente. Ahora se toma en la hora de El Salvador (`fechaISOElSalvador` en
  `periodosPasantia.ts`).
- **Revisado sin corregir:** tras «Verificar: está completo y firmado», la página del asesor sí se actualiza sola. En
  el servidor de desarrollo tarda unos 20 segundos.

**Verificación (11-dic-2026):**
- `verificar_flujo.ts` decía que la 75 entregó sin aprobar «Evidencia de presentación pública». Desde CF4 ese apartado no es capítulo. `sinCapitulosFuera` pasó a `src/lib/fichas/informeFinalFicha.ts` y la usan la acción y el verificador.
- El verificador también acepta el estado `finalizada` como posterior a la ejecución.
- Lint: se quitó el `any` de `filas` en `sembrar_pasantias_prueba.ts`.
- `tsc`, lint, `verificar_fichas` y `verificar_flujo` 75 y 76: sin errores ni avisos.

**Capturas** (`specs/capturas/cierre/`):
- `cf6-01` a `cf6-06`: pasantía 117;
- `cf6-07` a `cf6-11`: investigación 75, desde la aprobación del asesor hasta la vista de la egresada finalizada.

## 12. Documentos firmados dentro de la lista de elementos (11-dic-2026)

**Pedido del usuario:** el «Cronograma final firmado» debe estar en la lista de elementos del informe final, junto a la «Carta de finalización satisfactoria», y no en un recuadro aparte abajo. También es obligatorio para enviar el informe.

**Proyecto e investigación** (`src/components/proyecto/InformeFinalEquipo.tsx`, vista del equipo y del asesor):
- La lista de la izquierda mezcla capítulos y documentos firmados.
- El cronograma va justo antes de la carta (`if_carta`, o el capítulo cuyo título dice «Carta de finalización»). Si la ficha no tiene carta, va al final.
- Su etiqueta muestra el estado: «Falta subir», «Por verificar» o «Verificado por el asesor».
- Al abrirlo se sube o se verifica el documento, con el enlace «Siguiente elemento».
- Se quitó el recuadro «Documentos firmados» de «Entrega de la versión final».
- Se mantienen las líneas «Para entregar falta» (equipo) y «Para aprobar falta verificar» (asesor), y el botón de entrega sigue bloqueado sin el documento.
- `cap=N` cuenta ahora los elementos de la lista, documentos incluidos.

**Pasantía:**
- Egresado: el cronograma va dentro de «Elementos del informe final», antes de la carta. El texto de esa sección dice que los elementos obligatorios se necesitan para enviar.
- Asesor: el recuadro del cronograma pasa a estar antes del de la carta, en el mismo orden.

**Verificación:**
- `tsc` y lint, sin errores.
- 76 como asesor: el cronograma queda en el número 12, antes de la carta, con «Falta subir».
- 117 como egresada y como asesor: el cronograma queda antes de la carta.

**Capturas:** `cf7-01` a `cf7-04`.

## 13. La ejecución de un proceso finalizado (11-dic-2026)

**El problema:** en la cuenta inv.solo.demo (75), «Ejecución del trabajo» dejó de mostrarse cuando la 75 pasó a
«finalizada» con la autorización de impresión (CF5). `getEjecucionProyecto` solo aceptaba propuestas «en_ejecucion» y
mostraba «La ejecución inicia sola…». Al asesor le pasaba lo mismo con la 75.

**La corrección** (`src/app/actions/ejecucionProyecto.ts`):
- `getEjecucionProyecto(id, { lectura: true })`, la que usan las pantallas del egresado y del asesor (ejecución,
  actividad, objetivo y revisión), también acepta un proceso finalizado. En ese caso marca `soloLectura`.
- Sin `lectura`, que es como la llaman las acciones de registrar, revisar, entregar productos y enviar informes, un
  proceso finalizado responde «El proceso finalizó con éxito: el trabajo es de solo lectura».
- En la pantalla:
  - el aviso «Proceso finalizado con éxito»;
  - sin los botones de enviar informes;
  - el registro de actividad y la entrega de productos quedan sin editar.

**Pruebas:**
- `tsc` y lint sin errores.
- inv.solo.demo: la ejecución de la 75 se ve con el aviso y su avance al 100 %. La actividad 1.1.1 se abre sin botones
  para guardar.

**Captura:** `cf8-01-ejecucion-finalizada-75.jpg`.
