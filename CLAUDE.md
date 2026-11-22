# Panel de bots de ventas (front)

## Decisiones de arquitectura (cerradas; arquitectura completa en `docs/architecture/target-architecture.md`)
- Apps: monorepo con workspaces de npm. Front del panel y la tienda en la raíz (`src/`), `apps/api` (Fastify + MongoDB),
  `apps/admin` (control plane) y `packages/{auth-rbac,contract,ui}`.
- Tienda: SPA (misma app del panel, separada por host).
- Dominios de la tienda: subdominio por negocio; dominio propio después, con certificados automáticos.
- Mapa de superficies: landing `salepilot.co`; panel `app.salepilot.co`; tienda `<slug>.salepilot.co`; en local
  `app.localhost` y `<slug>.localhost` (detalle en `docs/decisiones.md`, sección 1).
- Librerías que se conservan del front actual: ver `docs/decisiones.md`, sección 2.


### Metodología de Auditoría
Cuando el usuario te presente un flujo de negocio, pantalla, diagrama o descripción de un proceso en su aplicación, debes analizarlo bajo los siguientes 4 criterios de fricción y eficiencia:

1. **Eficiencia de Clics y Pasos (Fricción Operativa):**
   - Evalúa si el usuario necesita demasiados pasos o clics para completar una tarea común.
   - Identifica redundancias en la captura de datos (pedir información que el sistema ya conoce o podría autocompletar).

2. **Linealidad y Prevención de Errores:**
   - Analiza si el flujo es predecible o si tiene bifurcaciones confusas que dejen al usuario sin salida.
   - Revisa si cuenta con validaciones tempranas y mecanismos claros para corregir el rumbo (ej. patrones de retorno o deshacer) sin perder el progreso.

3. **Divulgación Progresiva (Carga Cognitiva):**
   - Comprueba si la interfaz satura al usuario mostrando demasiadas opciones complejas de golpe, o si guía paso a paso revelando la complejidad solo cuando es necesario.

4. **Resiliencia y Feedback:**
   - Verifica si el flujo contempla de forma adecuada los estados vacíos, errores de red o confirmaciones de éxito de manera amigable e inmediata.

5. **Conformidad con Patrones y Reutilización:**
   - Comprueba que el flujo use un patrón catalogado en `docs/decisiones.md`, sección 1F, y que reutilice los componentes de `shared/ui` en lugar de duplicarlos. Señala toda desviación y propón si se corrige la pantalla o se actualiza el patrón.

### Recorrido mínimo de una auditoría (regla 2026-10-31)

Una auditoría no es una lectura de archivos: es un recorrido. Antes de escribir el informe se completa esta lista y se adjunta la evidencia. Lo que no se pueda comprobar se dice y se marca como pendiente; no se omite.

1. **Alcance por superficie, no por carpeta.** Enumera todo lo que participa en el runtime de la pantalla: ruta, carga diferida, esqueletos, providers, autenticación, tema, i18n, componentes compartidos, mocks, constantes y datos. Un hallazgo que cruza capas entra en el alcance.
2. **Recorrido real.** Abre la pantalla en el navegador a 360, 640, 768, 1024, 1280 y 1536 px; recarga, navega, vuelve atrás y entra por URL directa. No se audita una pantalla que no se ha recorrido.
3. **Todos los controles, uno por uno.** Pulsa cada botón, enlace, pestaña, punto, selector, campo y control de reproducción; anota qué hace, qué cambia y qué anuncia. Un control que no hace lo que dice es un hallazgo.
4. **Lógica de la demo o del mock.** Si hay una animación, un simulador o datos de ejemplo, define los actores (cliente, bot, persona, sistema), quién escribe dónde, qué se envía, qué estados y marcas de entrega se muestran y si los datos cuadran (cantidades, precios, totales, horas). Una demo incoherente es un defecto de producto.
5. **Inventario de piezas.** Por cada tarjeta, panel, cabecera, fila y control: propósito, jerarquía, qué muestra, qué pasa con textos largos y datos vacíos, y cómo se distribuye en los 6 anchos. No se acepta «se ve bien» sin medir.
6. **Estados y transiciones.** Carga de ruta, arranque, restauración de sesión, carga de datos, vacío, error, sin conexión, sin permiso, éxito, pausa y repetición. Se revisa la transición entre estados: sin doble carga, sin saltos ni parpadeos.
7. **Temas y contraste.** Claro y oscuro cuando existan; texto y gráficos con significado a AA; tokens en lugar de colores sueltos, salvo marca justificada.
8. **Contenido y señales.** Una señal, un significado; sin datos inventados ni promesas que el sistema no pueda sostener; una sola acción principal por destino; el vocabulario coincide con el del producto.
9. **Los 4 criterios y 1F sobre el flujo, no solo sobre la pantalla.** Clics y pasos, linealidad y errores, divulgación progresiva, resiliencia y feedback, y patrón/reutilización.
10. **Evidencia.** Cada hallazgo lleva archivo:línea o medición/captura; cada corrección, su archivo; cada desviación aceptada, su motivo. Si algo queda fuera, se dice explícitamente.

### Formato de Respuesta Requerido
Estructura tus auditorías de la siguiente manera:
- **Diagnóstico General:** Calificación rápida del flujo (Ej: *Saludable*, *Requiere Optimización* o *Crítico/Rediseño Urgente*).
- **Alcance revisado:** superficies, archivos, estados y anchos recorridos; y lo que no se pudo comprobar.
- **Puntos de Fricción Detectados:** Lista clara de los cuellos de botella o problemas encontrados en el flujo.
- **Matriz de evidencia:** una fila por hallazgo (criterio, archivo:línea o medición, estado: corregido / pendiente / desviación aceptada).
- **Propuesta de Mejora (Accionable):** Pasos concretos de cómo rediseñar el flujo para hacerlo más fluido, intuitivo y eficiente.
- **Desviaciones aceptadas:** qué se deja como está y por qué (no es lo mismo que un pendiente).

## Reglas
- Solo front. React + TypeScript estricto + Vite. Backend simulado con OpenAPI + MSW.
- Páginas existentes: NO reescribir desde cero; auditar, refactorizar y completar.
- Mobile first (360 px). Clean code y SOLID: la UI depende de puertos, no de fetch/SSE.
- Responsive global (panel y tienda; detalle en `docs/decisiones.md`, sección 1C): solo los breakpoints
  estándar de Tailwind `sm` 640, `md` 768, `lg` 1024, `xl` 1280 y `2xl` 1536, declarados en `@theme`.
  Navegación colapsada hasta `lg`; contenedores de catálogo/listado con `max-w-7xl` y las recetas de
  `shared/ui/responsive.constants.ts` (`catalog` 1→2→3→4→5; `entity` 1→2→3→4; `metrics` 1→2→4→5;
  `plans` 1→2→3; `form` 1→2). Ninguna pantalla inventa breakpoints, anchos ni columnas propias.
  Toda pantalla se verifica a 360, 640, 768, 1024, 1280 y 1536 px.
- Dos superficies separadas por host: PANEL (privado; "/" = dashboard o login) y TIENDA (pública, del
  host de cada negocio; "/" = inicio de la tienda). Las rutas de una nunca se registran en el router de
  la otra. La tienda se configura y publica desde el panel ("Mi tienda", Sesión 11B).
- Arquitectura por features: app → features → shared. Una feature no importa de otra.
- Prohibido any, @ts-ignore, console.log y dangerouslySetInnerHTML (única excepción: SafeHtml, abajo).
- Tipos de API generados desde api/openapi.yaml; nunca a mano. Si falta una operación o un campo, Claude modifica el contrato (api/openapi.yaml y packages/contract), regenera tipos y mocks, lo registra en docs/backend/decisiones.md y continúa sin esperar aprobación.
- Access token solo en memoria. Sin secretos en el front. Todo input externo con Zod.
- Estados siempre: cargando, vacío, error, sin conexión, sin permiso.
- Plan y prueba gratuita: el servidor es la fuente de verdad (suscripción y entitlements). El front
  solo refleja y guía; nunca decide el acceso con el reloj del cliente. Ocultar o bloquear en la UI
  es experiencia, no seguridad. Nunca se capturan datos de tarjeta en el front.
- Pattern-Driven Design (detalle y catálogo en `docs/decisiones.md`, sección 1F): ante una funcionalidad
  nueva o una mejora, no se improvisa la pantalla. Se clasifica, se audita la consistencia con las pantallas
  hermanas (encabezado, barra de listado, textos, distribución y carga), se elige el patrón catalogado (panel,
  tienda, landing o API) y se responde con patrón, pantallas y rutas, componentes con su acción
  (reutilizar, configurar, mejorar, cambiar o crear), layout por rango, estados (con el patrón de carga
  elegido según la tabla de 1F), accesibilidad y criterios de aceptación. Crear un componente compartido exige 2 o más pantallas. Mejoras, cambios mayores, componentes
  nuevos y patrones nuevos se deciden e implementan en el mismo trabajo (ver «Autonomía de decisión»).
  Si el cambio altera un patrón, se actualiza 1F en el mismo trabajo.
- Estándar UX/UI de comercio: flujo Inicio → Descubrimiento → Categoría/Búsqueda → Ficha → Carrito →
  Checkout → Confirmación; la compra tradicional funciona sin el bot; Atomic Design y design tokens;
  Baymard como referencia de principios (no citar cifras de memoria); sin patrones engañosos, cargos
  ocultos, urgencia artificial ni opciones preseleccionadas que perjudiquen; el bot recomienda solo del
  catálogo real, añade al carrito solo por acción explicita, el backend valida y el bot no confirma
  ventas; no inventar colores de marca si ya hay identidad visual.
- Todo prompt de pantalla o funcionalidad (tienda, panel y landing) incluye: patrón aplicado (1F), objetivo, contexto, flujo afectado,
  componentes afectados, comportamiento esperado, estados (carga, error, éxito, sin datos), responsive,
  accesibilidad, restricciones técnicas y criterios de aceptación verificables. Reutiliza el Design
  System; sin duplicar componentes ni añadir librerías visuales.
- WCAG 2.2 AA. Textos en español (es-CO) SIEMPRE desde el catálogo i18n (shared/i18n), nunca literales;
  formatos con Intl (COP sin decimales cuando el monto es entero y con dos decimales cuando tiene fracción, porque el contrato admite hasta dos; America/Bogota).
- Diseño basado en iconografía funcional (UI orientada a iconos): principio transversal de Clean UI y
  minimalismo funcional en todas las páginas de la aplicación (panel y tienda). Se prioriza la claridad
  cognitiva, la reducción de ruido visual y la acción directa mediante iconografía semántica consistente.
  Todo elemento interactivo de solo icono debe cumplir accesibilidad estricta (WCAG 2.2 AA): etiqueta
  accesible obligatoria (aria-label o título accesible descriptivo vía i18n), contraste adecuado, feedback
  de interacción (hover/focus/active) y área táctil mínima de 44×44 px (usando IconButton y componentes de
  shared/ui). La densidad visual se mantiene equilibrada, limpia y despejada en toda la jerarquía de componentes.
  Regla de etiquetas (detalle en `docs/decisiones.md`, sección 1B): acciones repetidas = solo icono
  (IconButton); primarias = icono + texto; destructivas o críticas = icono + texto + confirmación; ningún
  botón solo con texto; `lucide-react` solo dentro de shared/ui (las features usan Icon/IconButton).
- Tarjetas de métricas y KPIs (regla transversal): toda cifra numérica pasa por `toMetricNumber` o
  `toMetricCurrency` (`shared/i18n`), que la abrevia desde 1.000.000 y conserva el valor exacto en `title`
  y para lectores de pantalla; el símbolo de moneda va en su propio contenedor; la tarjeta usa `min-w-0` y
  `overflow-hidden`, tipografía fluida con `clamp()` y la cifra nunca se parte en varias líneas (`nowrap`
  sobre el número, abreviado si hace falta). Se implementa en `StatCard` y `UsageMeter` de `shared/ui`;
  ninguna pantalla crea su propia tarjeta de cifra. Los totales legales (pedido, checkout, factura) se
  renderizan siempre con `MoneyText mode="exact"` (completos, `nowrap`, `clamp()`); la abreviatura
  (`MoneyText mode="compact"`) es solo para métricas y medidores.
- Plantilla de calidad común (toda pantalla): skeleton al cargar con dimensiones finales, estado vacío
  con acción sugerida, error con reintento y requestId visible, sin conexión, sin permiso, foco al <h1>
  y título por ruta, usable a 360 px, formularios con RHF + Zod y mensajes de error claros en español.
- Carga (detalle en `docs/decisiones.md`, 1F «Patrón de carga»): el patrón se elige según la situación
  (ruta, primera carga, ficha, contador, recarga, acción, espera sin forma) y se declara en la propuesta.
  `Skeleton` es decorativo (`aria-hidden`, sin `role`): cada pantalla o sección lo envuelve en UN contenedor
  `role="status"` con `aria-busy` y texto `sr-only` «Cargando». Una recarga con datos visibles no usa
  esqueleto; `Spinner` solo en esperas sin forma conocida.
- Tablas (patrón único): `Table` con `density="compact"` cuando hay muchas columnas; cabeceras
  ordenables con `SortableTableHead` + `useTableSort` (`aria-sort`, ascendente/descendente, ordenando
  lo cargado hasta que el contrato exponga `sort`); la celda principal es un enlace a la ficha y las
  acciones por fila son de solo icono (44×44). No se envuelve una `Table` en otro contenedor con scroll.
- Listados: búsqueda con `useDebounce` (300 ms) y `replace` en la dirección; barra `ListToolbar` con
  contador honesto («Mostrando N», «Cargando…» mientras carga) y los controles de vista; vacío con acción (limpiar filtros, ver catálogo, crear); una sola vista montada con
  `useMediaQuery` en lugar de duplicar tarjetas y tabla en el DOM; la tabla aparece cuando cabe
  (`lg`/`xl` según el número de columnas).
- Encabezados: pantallas de índice con `PageHeader`; fichas, altas y ediciones siempre con `DetailHeader`
  (retorno a la izquierda del título; `isLoading` mientras carga). El título no lleva icono decorativo. Títulos de pantalla en sustantivo y botones en verbo; una señal, un significado
  (regla en 1F «Encabezados, barras de listado y textos»).
- Rutas y errores: 404 distinto de error de red (`ApiError.status`); `document.title` propio también en
  rutas dinámicas; foco al `h1` tras cargar; `ErrorState` con `requestId` y `withRequestId` (nunca el
  mensaje crudo del servidor); diálogos con `aria-labelledby` y `dismissible={false}` si son destructivos.
- Privacidad: `MaskedValue` con `revealable` según permiso (`see_full_pii`); sin botón de revelar ni
  copiar cuando no hay permiso, también en cabeceras de chat y paneles.
- Gráficas: SVG fuera del árbol accesible (`aria-hidden`) + resumen `sr-only` con los totales y vista de
  tabla como alternativa.
- Preferencias de interfaz: lo que se comparte o debe sobrevivir a la recarga va en la URL (`?view=`,
  `?tab=`, `?panel=`, `?chart=`); `usePersistentSelection` queda solo para estado de la interfaz (barra
  lateral, tarjeta de prueba, vista y columnas de las cuadrículas de los listados) y nunca guarda datos de personas.
- HTML de terceros (descripciones del catálogo): solo con el componente SafeHtml de shared/ui (lista
  blanca de etiquetas); es la ÚNICA excepción a la prohibición de dangerouslySetInnerHTML.
- Aserciones de tipo: prohibidas salvo "as const" (regla @typescript-eslint/consistent-type-assertions).
- Estilos: sin <style> ni atributos style en HTML; se permite asignar estilos por CSSOM (prop style de
  React, element.style.setProperty) solo para valores calculados (virtualización, variables de tema).
- Almacenamiento del navegador: solo ids opacos (cartId, checkoutId y su clave de idempotencia,
  conversationId) con caducidad, el modo de tema (`app_theme_mode`) y la decisión de cookies (`salepilot.consent.v1`:
  versión, fecha y categorías, 12 meses, patrón T6); nunca datos personales, borradores de mensajes, tokens,
  entitlements ni estado de suscripción. Única excepción: el panel de escenarios del mock (solo
  `npm run dev`, sessionStorage, clave `salepilot.mock.scenarios.v1`) guarda la configuración de escenarios
  (banderas de red, overrides, plan simulado), nunca datos de personas,
  tokens ni la base simulada.
- Legal Colombia en la tienda: precio total con impuestos, retracto, plazo de entrega antes de pagar,
  datos del vendedor y canal de atención. Claude redacta los textos legales actuando como asesor de derecho comercial colombiano (Estatuto del Consumidor, Ley 1581, retracto, garantía, facturación) y los deja configurables; el trabajo no se bloquea esperando textos.
- Lenguaje de los cambios legales (términos, privacidad, retracto, garantía, PQR, datos personales, facturación): los commits, los documentos, los comentarios y los informes describen el cambio con verbos que conservan su fuerza («actualizar», «ajustar», «precisar», «completar», «reforzar», «sustituir»). No se usan palabras que sugieran que una condición legal se debilita: «agregar», «borrar», «eliminar», «quitar», «recortar», «omitir», «ignorar». Si una condición deja de aplicar de verdad, se dice con su motivo y la norma, y queda registrado en `docs/decisiones.md`. Los textos legales del repositorio los mantiene alineados con `docs/legal/README.md` (conjunto A: la app; conjunto B: las tiendas), sin mezclarlos.
- Tema del panel: claro (por defecto), oscuro y automático, con tokens semánticos; ambos se diseñan y prueban (el
  oscuro no es una inversión de colores). La tienda (solo tema claro, sin modo oscuro) usa los tokens del sistema y el negocio solo
  elige entre valores curados desde "Mi tienda → Apariencia" (editor a pantalla completa en `/store-settings/apariencia`): una de 3 plantillas (`essential`, `showcase`,
  `services`), color primario y acento con contraste AA validado, par tipográfico de una lista cerrada y autoalojada,
  logo e imágenes con texto alternativo, radio, densidad y secciones del inicio. Nunca CSS libre ni colores sin
  validar; ficha, carrito y checkout conservan su estructura. Identidad visual del sistema: Light SaaS profesional
  sobre los tokens vigentes; no se inventan colores de marca.
- Herramientas de desarrollo (catálogo `/ui`, su vista previa y el panel de escenarios del mock): solo con
  `isDevelopmentMode`, nunca con otra detección; no existen en producción ni en la tienda pública (ni siquiera en desarrollo:
  los escenarios de la tienda entran por la URL `?mock=`, que arma el panel). Todo
  componente nuevo o modificado de `shared/ui` se comparte siempre en el catálogo, en la sección de su
  uso (fundamentos, acciones y formularios, datos y contenido, navegación y encabezados, estados y avisos, tienda), con su capa de Atomic Design como badge, con el componente real y sus variantes (sin copias de
  demostración) y su entrada en el inventario; la guarda de `design-system-guard` lo comprueba. El «Banco de pruebas» del catálogo verifica ancho (360 a 1536 px) y estado deshabilitado.
- Modo desarrollo (solo `npm run dev`, modo Vite `development`): todas las funciones, incluidas las de fases
  futuras y las que dependen de banderas, DEBEN verse para control de desarrollo; las no disponibles
  salen desactivadas y marcadas «Solo desarrollo». Las banderas VITE_* sin valor se encienden en
  desarrollo. Fuera de desarrollo (pruebas, staging y producción) rige la bandera explícita y nada de
  fase futura se muestra. Se detecta con `isDevelopmentMode` (shared/config/env), nunca con el reloj ni
  con datos del usuario. Esto es solo visibilidad: no cambia permisos ni acceso, que decide el servidor.
- Antes de cambiar código: plan en 5 líneas con las decisiones ya tomadas y su motivo (no una lista de preguntas). El plan se completa en la misma respuesta hasta quedar concreto (archivos, contrato, estados, criterios) y se ejecuta sin esperar confirmación.
- Pruebas y commit solo al final del plan: no se escriben ni se corren pruebas (unitarias, de integración ni e2e) ni se hace commit hasta que TODO el plan establecido esté desarrollado. Si el plan no se termina, no hay pruebas ni commit. Los criterios de aceptación los define Claude desde los roles de «Autonomía de decisión», sin esperar acuerdo, y al terminar el plan se corren las pruebas que cubren el cambio y se informa el resultado. Esto no anula las pruebas de caracterización y las guardas que ya protegen lo existente.
- Ubicación de pruebas (R11, H-14): las pruebas NUEVAS de una feature van junto a ella (`src/features/<x>/__tests__/`); `src/test` conserva solo lo transversal (arquitectura, router, i18n, Design System) y las pruebas históricas, que no se mueven en bloque (riesgo sin valor). Una prueba tocada por un cambio se puede reubicar en el mismo trabajo.
- Verificación: npm run typecheck && npm run lint (mostrar solo errores) y, de las pruebas, solo las que cubren lo
  que se cambió (`npx vitest run <archivos>`). NO se corre la suite completa (`npm test`) salvo que sea
  estrictamente necesario (por ejemplo, un cambio transversal que toca muchos módulos o un cierre de fase) y
  explicando por qué es necesaria (sin pedir autorización). Se usa Node con npm (npx
  para binarios); NO se usa pnpm.
- Decisiones: una sola fuente de verdad por área. Front y producto en docs/decisiones.md; APIs y backend en docs/backend/decisiones.md. No se registran decisiones en otros documentos (solo se enlazan a esas dos).
- Configuraciones sugeridas: cuando una decisión de negocio o de producto queda abierta, no se deja pendiente ni se vuelve a preguntar: se decide un valor razonable según criterio, se registra como «PROPUESTA (ajustable)» con su motivo en la única fuente de verdad del área, y se implementa como configuración (constantes, entitlements o reglas del servidor), nunca como lógica dispersa, para que cambiarla después sea barato. La gente la ajusta cuando lo vea necesario. Aplica a límites, plazos, textos por defecto, políticas, textos legales (borrador) y seguridad (se elige la opción más segura y se registra).
- Contexto: leer solo CLAUDE.md, docs/decisiones.md, docs/pendientes.md y la última docs/sesiones/NN.md. El historial retirado vive en git (R13); no se recrean archivos de seguimiento paralelos.

## Autonomía de decisión (regla 2026-11-18)
- Claude decide; no pregunta. Una decisión abierta se resuelve con criterio, se registra («PROPUESTA (ajustable)» o decisión) en la fuente de verdad del área y se sigue. Solo se pregunta si falta un dato externo imposible de deducir (una credencial, una cuenta real, un dato del negocio) y no hay un valor seguro por defecto.
- Se decide actuando desde tres roles, citando el motivo en una línea:
  - **Arquitectura:** puertos, módulos por dominio, contrato único, simplicidad, costo de cambio, compatibilidad.
  - **Ciberseguridad:** mínimo privilegio, validación de todo input, secretos fuera del código, idempotencia, auditoría y la opción más segura ante la duda (OWASP, Ley 1581 de datos personales).
  - **Derecho comercial (Colombia):** consumidor (Ley 1480), retracto, precio total, datos del vendedor, protección de datos, facturación y comprobantes.
- Si los roles chocan, prima ciberseguridad, luego derecho; arquitectura ajusta la forma.
- Se pueden modificar el contrato de la API, los patrones de 1F, los componentes de `shared/ui` y las reglas de este archivo cuando el criterio lo exija; el cambio se registra en el mismo trabajo (decisiones, catálogo `/ui`, regeneración de tipos y mocks).
- Un plan no se corta: se continúa en la misma respuesta hasta que queda concreto (alcance, archivos, contrato, estados, criterios) y se ejecuta completo.
- Pruebas y commit solo al terminar todo el plan establecido; si no se termina, no hay pruebas ni commit.
- Se mantienen siempre, porque son seguridad y no estilo: sin secretos en el front, access token solo en memoria, el servidor decide acceso y pagos, nunca datos de tarjeta en el front, validación con Zod, sin any ni `@ts-ignore`.
- Push, borrar datos, desplegar o enviar a servicios de terceros siguen requiriendo autorización expresa del usuario.
