# Elementos del catálogo y sus formularios en la redacción de propuesta (EL3, 10-dic-2026)

Qué componente pinta cada elemento del catálogo (`lib/fichas/catalogo.ts`) en la etapa de propuesta. Sirve al armar
una ficha para saber qué ve el egresado. Regla: **un elemento, un componente**. Si dos modalidades usan el mismo
elemento, usan el mismo formulario; las diferencias van como parámetros del elemento o como datos (el equipo, la
duración de la ejecución), nunca como un segundo componente.

El paso lo elige `tipoPasoProyecto` en `app/egresado/redactar/page.tsx`. Todos los pasos tienen el mismo marco: la
tarjeta con el título y la descripción de la ficha (`redaccion/TarjetaPaso`) y, en los formularios ya revisados, el pie
común (`redaccion/PieRedaccion`).

| Elemento | Modalidades | Componente | Parámetros que lee | Diseño |
|---|---|---|---|---|
| Portada | las tres | `redaccion/PortadaElemento` | — (con equipo, muestra a los integrantes) | Revisado (EL1) |
| Datos empresariales | las tres | `DatosEmpresarialesForm` | — | Revisado (EL3) |
| Supervisor (retirado) | — | `DatosSupervisorForm`, solo si una versión publicada lo tiene | — | Sin revisar: el elemento ya no se pide |
| Carta de aceptación | las tres | `redaccion/CartaElemento` | `diasAnticipacion`, `duracionDias` (o la duración de la ejecución), `pedirFirmaEmisor` | Revisado (EL2) |
| Cronograma de pasantía | pasantía | `ActividadesForm` | La forma de la primera etapa de ejecución | Revisado (RP3) |
| Texto | las tres | Según su origen: `PartesElementoForm` (problema, justificación y alcance del proyecto), `JustificacionForm` (justificación de la pasantía, solo versiones anteriores) o `TextoEspacioForm` | `minPalabras`, `maxPalabras` | Revisado (EL4) |
| Actores intervinientes | proyecto, investigación | `ActoresIntervinientesForm` | — | Revisado (EL4) |
| Objetivos | proyecto, investigación | `ObjetivosProyectoForm` | Rango de objetivos de la ficha | Revisado (EL4) |
| Documentos del estudiante | las tres | `DocumentosEstudianteForm` | — | Revisado (EL4) |
| Imagen, archivo, enlace, lista | las tres | `RecursoEspacioForm` | Los de cada recurso | Revisado (EL4) |
| Propio | las tres | `PropioEspacioForm` | Los de su copia en la ficha | Revisado (EL4) |
| Tabla, apartado y los del informe | protocolo e informe final | No se usan en la propuesta; en el protocolo, `ApartadoAcademicoForm` y `RecursosPresupuestoForm` | — | Revisado (EL5) |

Pasos que no son elementos del catálogo: «Equipo de trabajo» (`EquipoTrabajoForm`) y «Revisión y envío»
(`RevisionEnvio`), los dos solo con equipo. Revisados en EL4.

Desde EL4 todos los formularios de la propuesta usan el mismo marco, el mismo pie y los tonos del sistema de diseño
(`specs/SISTEMA_DISENO.md` §7). Solo queda sin revisar `DatosSupervisorForm`, porque el elemento está retirado.
