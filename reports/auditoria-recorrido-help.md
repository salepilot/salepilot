# Auditoría visual del recorrido de ayuda (P11/P12)

Fecha: 2026-11-10 · Superficies: editor de apariencia (`/store-settings/apariencia`) y editor del bot (`/bots/config`) · Método: recorrido real en Chromium, capturas y mediciones propias.

## Diagnóstico general

**Requiere optimización.** El recorrido existe, está bien integrado y no bloquea la pantalla, pero hoy tiene tres defectos que rompen su promesa: en el bot, el paso «Prueba en vivo» no señala nada por debajo de 1024 px; con texto al 200 % la tarjeta se sale del viewport y no se puede avanzar; y el velo invita a no tocar la página, pero la página sigue siendo interactiva y la mira se queda anclada a un destino que ya cambió. En apariencia la secuencia funciona, aunque los pasos de grupos y de vista previa resaltan bloques demasiado grandes y el primer paso repite el texto del propio destino.

> **Estado tras P0 y P1 (2026-11-10):** corregidos el destino móvil del bot, la tarjeta con texto al 200 %, la mira huérfana, el tooltip, la cabecera a 640/768, los destinos gigantes, el texto repetido, las señales de guardar/publicar, el velo oscuro, el teclado y el paso de IA sin permiso. Quedan abiertos el doble descarte de la banda (hallazgo 12) y la decisión de bloquear clics fuera de la mira. Ver «Verificación» al final.

## Alcance revisado

- **Rutas y estados:** primera visita con recorrido automático (guía sin completar), recorrido reabierto desde «Ayuda» con guía ya completada, cierre con Esc/Omitir, tema claro y oscuro, editor cargando y cargado, bot en estado «Publicado».
- **Anchos:** 360, 640, 768, 1024, 1280 y 1536 px con alto 900 px; además 360 px con texto al 200 % y capturas de tema oscuro a 1280 px.
- **Pasos medidos:** 7 de apariencia y 5 del bot en cada ancho (72 pasos en total), con caja de la tarjeta, caja de la mira, solapamiento tarjeta/mira y desbordamiento.
- **Piezas en el radar:** `EditorTour` (`src/shared/ui/organisms/EditorTour.tsx`), `AppearanceTour`, `appearanceTour.constants.ts`, `AppearanceEditorPage`, `AppearanceEditorSidebar`, `AppearanceTaskList`, `AppearanceStarterBand`, `AppearanceEditorToolbar`, `BotEditorPage`, `EditorShell`, `EditorWorkspace`, `Tooltip`, catálogo i18n y pruebas e2e de apariencia.
- **Evidencia:** `reports/audit-recorrido/` (18 capturas y `metricas.json` con los 72 pasos).
- **No comprobado:** Firefox/WebKit, lector de pantalla real, rol `viewer`/`agent` en vivo y zoom de navegador al 200 % (se simuló con `html { font-size: 32px }`, que es el caso de texto ampliado). Queda pendiente para una segunda pasada.

## Puntos de fricción detectados

### P0 · Defectos que rompen el recorrido

1. **El paso «Prueba en vivo» del bot no tiene destino por debajo de 1024 px.** El destino es el lienzo de `EditorWorkspace`, que solo se renderiza desde `lg`; por debajo, la vista previa vive en una hoja cerrada. El paso no es opcional, así que la tarjeta sale centrada sobre un velo completo, sin señalar nada (360, 640 y 768 px). Apariencia ya resolvió el mismo caso señalando el botón «Vista previa».
   - Evidencia: `360/bot-paso-2.png`, `768/bot-paso-2.png`; `metricas.json` (paso 2 del bot: `hasSpotlight: false` en 360/640/768 y `true` en 1024+).

2. **Con texto al 200 % la tarjeta no cabe y no se puede avanzar.** A 360×800 px la tarjeta del paso 1 mide 328×746 px y empieza en y=409: termina 355 px por debajo del viewport. El botón «Siguiente» queda fuera de pantalla y, al ser `fixed`, no hay scroll que lo alcance.
   - Causa: la colocación usa una altura estimada fija (`ESTIMATED_HEIGHT_PX = 220`) y la tarjeta no tiene `max-height` ni cuerpo con scroll.
   - Evidencia: `360/apariencia-texto-200.png`; `EditorTour.tsx:47` y `:79-83`.

3. **El velo parece modal pero la página sigue viva, y la mira se queda obsoleta.** El contenedor del recorrido es `pointer-events-none` (`EditorTour.tsx:134`), así que los clics atraviesan el velo. Durante el paso 1 se puede abrir «Logo» con la página oscurecida: la tarea se abre y la tarjeta sigue hablando de la lista. Lo mismo ocurre al cerrar la banda de ideas: la mira queda dibujada sobre «Cómo se ve», que ocupó su lugar, mientras la tarjeta sigue explicando «Empieza con una idea».
   - La posición solo se recalcula con `resize` y `scroll` (`EditorTour.tsx:101-109`); no observa cambios de layout ni la desaparición del destino. El estado `starterDismissed` vive dentro de la barra lateral (`AppearanceEditorSidebar.tsx:148`), así que el recorrido ni siquiera se vuelve a dibujar.
   - Evidencia: `360/apariencia-clic-detras.png`, `1280/apariencia-banda-cerrada.png`.

4. **La cabecera de los editores se rompe entre 640 y 768 px.** El título se comprime hasta desaparecer, el estado largo se dibuja debajo de la insignia y los botones de la barra lo pisan. Es la superficie donde viven los pasos «Guardar» y «Publicar», así que el recorrido resalta controles dentro de una cabecera ya ilegible.
   - Evidencia: `640/apariencia-paso-1.png` (no se lee el título; «Vista previa» cae sobre el texto de estado) y `768/apariencia-paso-1.png` («Apariencia ...»).
   - Causa: `EditorShell.tsx:50-61` deja la identidad como `flex-1 min-w-0` sin ancho mínimo y las acciones como un bloque único; el estado no se recorta.

5. **El tooltip de «Ayuda» queda encima del recorrido y se corta en 360 px.** Al pulsar el icono, el tooltip se muestra por foco (y sigue visible porque el puntero queda encima) justo cuando aparece la tarjeta; el texto «Ayuda: recorrido del editor…» se sale del viewport y tapa la línea «Paso 1 de 7».
   - Evidencia: `360/apariencia-reapertura.png`; `Tooltip.tsx:87` y `:99` (sin recorte horizontal).

### P1 · Fricción visual y de contenido

6. **Los destinos grandes no se leen como destinos.** En escritorio, el paso «Vista previa en vivo» resalta todo el lienzo (684–1164 px de ancho por 823–843 px de alto): el borde azul se ve como una línea suelta en el borde superior e izquierdo, el resto queda fuera de pantalla y la tarjeta se sienta dentro de la propia mira (46.112–52.448 px² de solapamiento). En móvil, los grupos «Cómo se ve / Qué dice / Cómo se compra» resaltan bloques de 230–422 px de alto, con la tarjeta encima de grupos vecinos.
   - Evidencia: `1024/apariencia-paso-5.png`, `1280/apariencia-paso-5.png`, `360/apariencia-paso-3.png`; métricas de solapamiento en `metricas.json`.

7. **El paso 1 de apariencia repite el destino.** El título «Empieza con una idea» y el cuerpo son casi el mismo texto de la banda, que además ya está visible debajo de la mira. El recorrido no añade información; solo tapa lo que explica.
   - Evidencia: `360/apariencia-paso-1.png`; i18n `es-CO.ts:1451-1454` frente a `:1470-1471`.

8. **Se resaltan controles deshabilitados sin explicar por qué.** En la primera visita, «Guardar borrador» y «Publicar» están deshabilitados (no hay cambios), pero los pasos 6 y 7 los señalan y hablan como si se pudieran usar. En el bot, además, el borrador se autoguarda (`BotEditorPage.tsx:211`), así que «Guardar conserva tus cambios como borrador» no describe el flujo real: guardar ya ocurrió solo; el botón valida y confirma.

9. **En tema oscuro el velo no oscurece.** Es negro al 45 % sobre una interfaz casi negra; la página fuera de la mira queda prácticamente igual y solo se distingue el borde de la mira. La tarjeta también pierde separación respecto al fondo.
   - Evidencia: `1280/apariencia-oscuro-paso-1.png`.

10. **Teclado y orientación limitados.** Solo Esc funciona; las flechas no cambian de paso. Al tabular desde el último botón el foco sale al `body` (probado: Omitir → Siguiente → body), no vuelve a la tarjeta. No hay puntos o barra de progreso clicable ni anuncio `aria-live` del cambio de paso; el foco en la tarjeta lo suple en parte, pero se pierde al salir.

11. **Lectores con permisos de solo lectura reciben pasos sin destino.** El icono de sugerencias IA del bot solo existe si `canEdit` (`BotEditorPage.tsx:436-445`), pero «Ayuda» se muestra a todos y el recorrido siempre incluye el paso IA; para un `viewer` la tarjeta sale centrada sobre un velo, hablando de un control que no está.

12. **Dos descartes con significados distintos.** El aspa de la banda (oculta las ideas de arranque) queda dentro del paso 1, al lado del «Omitir» del recorrido. Son dos «cerrar» distintos a un clic de distancia y el de la banda destruye el destino del paso.

13. **Etiqueta final distinta entre editores.** Apariencia termina con «Entendido» y el bot con «Terminar» para el mismo patrón (`es-CO.ts:1469` y `:4470`).

## Matriz de evidencia

| # | Criterio | Evidencia (archivo:línea o medición) | Estado |
|---|---|---|---|
| 1 | Linealidad / cobertura | `BotEditorPage.tsx:412` (botón móvil con `data-tour`) + `EditorWorkspace.tsx:106-127` (lienzo solo desde `lg`) + 360/640/768 con mira | Corregido |
| 2 | Resiliencia / WCAG 1.4.4 | Tarjeta medida y acotada a `100dvh - 32px` con cuerpo desplazable; `EditorTour.tsx` (medición y `maxHeight`) | Corregido |
| 3 | Prevención de errores | Seguidor `requestAnimationFrame` del destino; paso opcional ausente avanza y obligatorio cae a tarjeta centrada (`EditorTour.tsx`) | Corregido (la mira); clics detrás se mantienen por decisión P12 |
| 4 | Distribución / responsive | `EditorShell.tsx:60`: acciones a ancho completo por debajo de `lg`; títulos visibles a 640/768/1024 | Corregido |
| 5 | Feedback / contenido | `Tooltip.tsx` se oculta al pulsar y se recorta al viewport; `360/apariencia-reapertura.png` deja de reproducirse | Corregido |
| 6 | Divulgación progresiva | Mira del grupo en su cabecera (24–26 px) y del lienzo en su cabecera (<80 px); `AppearanceTaskList.tsx`, `EditorShell.tsx:115` | Corregido |
| 7 | Una señal, un significado | Paso 1: «La banda de ideas» con texto propio; `es-CO.ts:1470-1471` | Corregido |
| 8 | Señales y estados | Copy de guardar/publicar con el motivo del deshabilitado y autoguardado del bot; `es-CO.ts:1481-1483,4477-4480` | Corregido |
| 9 | Temas y contraste | Token `--color-scrim` (claro 45 %, oscuro 72 %); `index.css` y `EditorTour.tsx:211` | Corregido |
| 10 | Accesibilidad / teclado | Flechas izquierda/derecha, foco contenido con Tab, puntos de progreso y `aria-keyshortcuts` | Corregido |
| 11 | Permisos / estados | Paso IA marcado `optional` y omitido sin permiso; `botEditorTour.constants.ts:27` | Corregido |
| 12 | Prevención de errores | El aspa de la banda sigue dentro de la mira; el auto-avance evita la mira huérfana, pero el doble descarte permanece | Pendiente |
| 13 | Consistencia | «Entendido» en los dos editores; `es-CO.ts:4470` | Corregido |
| 14 | Reutilización / patrón | `EditorTour` compartido, `data-tour` en ambos editores y e2e de apariencia: sin desviación | Aceptado |

## Propuesta de mejora (accionable)

### A. `EditorTour` (una corrección sirve a las dos superficies)

1. **Medir de verdad y acotar la tarjeta.** Leer la altura real con `ref` + `ResizeObserver`; colocar con esa altura; `max-height: min(70dvh, 32rem)` y cuerpo con `overflow-y-auto`; recalcular también con el tamaño del destino y no solo con `resize`/`scroll`.
2. **Resolver el destino desaparecido.** Observar el destino (`ResizeObserver`/`MutationObserver`) y la mutación de la lista: si el paso es opcional y su destino desaparece, avanzar; si no, cerrar con un aviso breve («Este elemento ya no está disponible») en lugar de dejar una mira huérfana. Con esto, cerrar la banda durante el paso 1 avanza al paso 2.
3. **Elegir un modelo claro de interacción.** Recomendado: cutout con `clip-path` en el velo y `pointer-events: auto` solo fuera del recorte; así el destino se puede probar pero el resto no se toca, sin convertirlo en modal ni romper «no es modal». Si se prefiere dejar todo interactivo, bajar el velo a ~25 % y quitar la lectura de modalidad.
4. **Destinos grandes.** No dibujar la mira sobre un bloque mayor que ~55 % del viewport: para el lienzo, apuntar a su cabecera («VISTA PREVIA EN VIVO» + selector de dispositivo) con un `data-tour` propio; para los grupos de la lista, apuntar a la fila del título del grupo, no a la `<section>` completa.
5. **Flecha/contacto visual.** Añadir un triángulo de 6–8 px que una la tarjeta con la mira y alinear el borde de la tarjeta al del destino; hoy la relación se adivina.
6. **Progreso y cierre.** Sustituir «Paso X de N» por puntos/segmentos clicables (con texto `sr-only`) y un aspa de cierre arriba a la derecha; «Omitir» como acción secundaria. Unificar «Terminar».
7. **Teclado.** Flecha izquierda/derecha para pasos; trampa de foco dentro de la tarjeta mientras esté abierta; `aria-live="polite"` con «Paso X de N: título»; Esc ya funciona.
8. **Velo por tema.** Token `--color-scrim` (claro `rgb(0 0 0 / .45)`, oscuro `rgb(2 6 23 / .72)` + borde de tarjeta más marcado). Añadir una entrada de 120 ms con `motion-reduce` en la tarjeta (hoy el único `transition` es la mira).
9. **Tooltip.** Pasar `disabled` al `Tooltip` mientras el recorrido está abierto (o cerrarlo al pulsar) y recortar su posición horizontal al viewport en `Tooltip.tsx`.

### B. Apariencia de la tienda

1. **Reescribir el paso 1** para que no repita la banda: explicar que es opcional, que solo propone y que desaparece al primer cambio; si se prefiere, absorberlo en el paso 2 y dejar 6 pasos.
2. **Destinos más finos:** `data-tour` en la cabecera de cada grupo (título + chevrón) y en la cabecera del lienzo; mantener el botón móvil actual.
3. **Pasos de guardar/publicar honestos:** copy que diga que están desactivados porque no hay cambios, o agrupar los dos botones en un solo destino «Publicación» y explicar el ciclo en una tarjeta.
4. **Corregir la cabecera** (`EditorShell`): debajo de `lg`, dos filas (identidad + acciones), estado en una línea con `truncate` o solo insignia con `aria-describedby`; ancho mínimo para el título; acciones secundarias en un menú «Más» por debajo de `xl`. En el bot, acortar el estado («En vivo: configuración publicada»).
5. **Quitar el doble descarte:** ocultar el aspa de la banda mientras el recorrido está en el paso 1, o mover la tarjeta para que no quede junto al aspa; con el cutout del punto A.3, el aspa deja de ser pulsable durante el recorrido.

### C. Configuración del bot

1. **Anclar el paso «Prueba en vivo» al botón móvil** (`BotEditorPage.tsx:412`): añadir `{...botTourTarget(BOT_TOUR_TARGETS.preview)}` al `Button` `lg:hidden`, igual que apariencia. Es el arreglo de una línea que elimina el P0.
2. **Filtrar por permiso:** pasar al recorrido solo los pasos con destino posible (`canEdit ? BOT_TOUR_STEPS : BOT_TOUR_STEPS.filter(step => step.id !== 'ai')`), o marcar el paso IA como `optional` y dejar que el mecanismo de destinos ausentes lo omita.
3. **Copy de guardado fiel al autoguardado:** «Tu borrador se guarda solo; «Guardar» valida y corrige errores. Publicar es un paso aparte y es lo que ve el cliente». Y en el estado de la cabecera, distinguir «Guardado automático» de «Publicado».
4. **Unificar el cierre** con apariencia y valorar un sexto paso para «Versiones» (hoy el recorrido explica cinco zonas y deja fuera historial y versiones, que son acciones visibles en la misma barra).

### D. Pruebas que deben proteger lo acordado

- Extender `appearance-editor-responsive.spec.ts`: por paso, la mira existe y coincide con el destino (±6 px), la tarjeta no tapa el destino y cabe con texto al 200 %.
- Nuevo e2e del bot a 360/768/1024: el paso «Prueba en vivo» tiene mira en los tres anchos y el paso IA desaparece para un rol sin edición.
- Caso de regresión del destino desaparecido: cerrar la banda en el paso 1 avanza o cierra el recorrido, sin mira huérfana.

**Criterios de aceptación verificables:** (a) ningún paso queda sin mira salvo los que declaren ausencia de destino; (b) la tarjeta y sus botones son alcanzables a 200 % de texto en 360×800; (c) un clic fuera de la mira no cambia el editor; (d) cerrar un destino durante el recorrido no deja una mira sobre otra cosa; (e) el velo oscuro oscurece y la tarjeta mantiene contraste AA; (f) flechas y Tab no sacan el foco de la tarjeta.

## Verificación del paquete P0 (2026-11-10)

**Cambios:**

- `src/features/bot/pages/BotEditorPage.tsx:412`: el botón «Vista previa» (`lg:hidden`) suma `data-tour="preview"`, igual que apariencia; en escritorio sigue señalando el lienzo.
- `src/shared/ui/organisms/EditorTour.tsx`: mide la tarjeta con `ResizeObserver`, coloca con la altura real, la acota a `100dvh - 32px` con cuerpo desplazable y pie fijo; sigue el rect del destino con `requestAnimationFrame`; un paso opcional cuyo destino sale del DOM avanza y uno obligatorio cae a la tarjeta centrada sin mira; la mira lleva `data-tour-spotlight` para poder verificarla.
- `src/shared/ui/molecules/Tooltip.tsx`: se oculta al pulsar el disparador (`onClickCapture`) y recorta su posición al viewport, así el tooltip de «Ayuda» no tapa ni se sale de la tarjeta.

**Resultados del recorrido:**

- Bot a 360 y 768 px: el paso 2 («Prueba en vivo») tiene mira y coincide con el botón «Vista previa» (±6 px).
- Apariencia a 360 px con texto al 200 %: la tarjeta mide como máximo 768 px, queda entre y=16 y y=784, el cuerpo hace scroll y «Siguiente» es visible y pulsable en los 7 pasos.
- Cerrar la banda de ideas durante el paso 1 avanza a «Paso 2 de 7: Cómo se ve» y la mira queda sobre el grupo correcto.
- Tooltip de «Ayuda»: oculto al abrir el recorrido y, antes de pulsar, recortado dentro de 360 px.
- Recorridos completos a 360 y 1280 px: las 7 tarjetas de apariencia y las 5 del bot caben en el viewport; las 5 del bot tienen mira a ambos anchos.

**Evidencia:** `reports/audit-recorrido/verificacion/` (`bot-360-paso-2.png`, `bot-768-paso-2.png`, `texto-200-paso-1.png`, `apariencia-banda-cerrada.png`, `apariencia-tooltip.png`).

**Comprobaciones:** `npm run typecheck` sin errores; `npm run lint` sin errores; `npx vitest run src/test/store-settings-appearance-tasks.test.tsx src/test/bot-editor.test.tsx src/test/desktop-sidebar.test.tsx` (42 pruebas); `npx playwright test appearance-editor-responsive --project=chromium-desktop` (6/6, 360–1536 px); recorrido Playwright temporal de 5 casos, eliminado después (no se añadieron pruebas nuevas: primero se acuerdan los criterios).

## Verificación de las mejoras P1 (2026-11-10)

**Cambios:**

- `src/shared/ui/templates/EditorShell.tsx:60`: las acciones ocupan una fila propia por debajo de `lg` (`lg:w-auto` desde 1024), así el título y el estado dejan de comprimirse a 640/768. Los `data-tour` del lienzo pasan de la sección completa a su cabecera (línea 115).
- `src/features/store-settings/components/appearance/editor/AppearanceTaskList.tsx`: el destino de cada grupo es su cabecera, no las 3–8 filas.
- `src/shared/ui/organisms/EditorTour.tsx`: puntos de progreso, flechas izquierda/derecha, foco contenido con Tab, `aria-keyshortcuts`, velo con `--color-scrim` y borde reforzado en tema oscuro.
- `src/index.css`: token `--color-scrim` en claro (`rgb(0 0 0 / 0.45)`) y en los dos bloques oscuros (`rgb(2 6 23 / 0.72)`).
- `src/shared/i18n/locales/es-CO.ts`: paso 1 «La banda de ideas» con texto propio; guardar explica que se activa con cambios; el bot explica el autoguardado y el motivo del deshabilitado al publicar; «Entendido» unificado.
- `src/features/bot/model/botEditorTour.constants.ts`: el paso de sugerencias con IA es `optional` y se omite si el control no existe (lector sin edición).
- `src/test/store-settings-appearance-tasks.test.tsx`: se actualiza el título esperado del paso 1 (cambio de copy acordado).

**Resultados del recorrido:**

- Cabecera a 640, 768 y 1024 px en apariencia y bot: título visible (más de 60 px de ancho), sin solaparse con la barra de acciones; a 640/768 las acciones van en una segunda fila.
- Grupo «Cómo se ve»: mira de 24–26 px sobre el título del grupo. Lienzo: mira de menos de 80 px sobre la cabecera «VISTA PREVIA EN VIVO».
- Teclado: ArrowRight/ArrowLeft cambian de paso; Tab desde «Siguiente» vuelve a «Omitir» y Shift+Tab desde «Omitir» va a «Siguiente».
- Oscuro: el velo usa `rgb(2 6 23 / 0.72)` y la página de fondo se oscurece.
- Bot como `viewer`: 4 pasos (sin IA) y títulos «Las tareas del bot», «Prueba en vivo», «Guardar el borrador», «Publicar».

**Evidencia:** `reports/audit-recorrido/verificacion-p1/` (`cabecera-apariencia-640.png`, `cabecera-bot-768.png`, `cabecera-apariencia-1024.png`, `apariencia-grupo.png`, `apariencia-lienzo.png`, `apariencia-oscuro.png`).

**Comprobaciones:** `npm run typecheck` y `npm run lint` sin errores; 42 pruebas de las tres suites del recorrido; `appearance-editor-responsive` 6/6; recorrido Playwright temporal de 5 casos, eliminado después.

**Abierto:** el doble descarte de la banda (su aspa y «Omitir» conviven dentro del paso 1) y la decisión de bloquear o no los clics fuera de la mira. Ambas se dejan para una decisión de producto; el auto-avance ya evita que el aspa deje una mira huérfana.

## Desviaciones aceptadas

- **No es modal por decisión de producto** (P12, `docs/decisiones.md`). La propuesta mantiene esa decisión y solo evita cambios accidentales con el cutout; si se quiere un recorrido plenamente modal, habría que cambiar el patrón y la documentación.
- **El recorrido se abre solo la primera vez y también se marca visto al omitir.** Se conserva: «Ayuda» siempre permite relanzarlo.
- **El paso de la banda es opcional y se omite si ya no está.** Se conserva; lo que se corrige es la falta de reacción cuando desaparece con el recorrido ya abierto.
- **Prioridad de la vista previa en móvil:** se mantiene el botón de la barra como destino (no se abre la hoja automáticamente), porque abrir una hoja durante un recorrido taparía la tarjeta.
