# R10 – Auditoría estática: landing y sistema (Agente 5, Arquitecto Frontend)

Fecha: 2026-11-21. Área: `landing-y-sistema` (src/app, src/shared/ui, shared/navigation, shared/i18n, shared/config). Auditoría de solo lectura: no se modificó código ni configuración, no se corrieron pruebas, no se hizo commit.

## Diagnóstico General

**Requiere Optimización.** La base es sólida: tokens y breakpoints declarados en `@theme`, `lucide-react` confinado a `shared/ui` por ESLint, `IconButton` de 44×44 con `aria-label` obligatorio, guarda `design-system-guard` con trinquetes, `isDevelopmentMode` como única detección, textos de la landing 100 % desde el catálogo i18n (sin claves muertas en `marketing`) y regla global de `prefers-reduced-motion`. Los defectos reales están en tres frentes: (1) la demo de la landing tiene actores y datos incoherentes y reimplementa a mano componentes que ya existen en `shared/ui`; (2) la resiliencia del marco (ErrorBoundary, 503 global, cuenta no operativa, 404 de marketing) deja al usuario sin salida salvo recargar; (3) hay reglas de CLAUDE.md incumplidas de forma puntual (breakpoint inventado, `any` sin Zod en `/config.json`, objetivo táctil de 24 px y un token `--touch-target-min: 12px`).

Hallazgos: 2 altos, 19 medios, 12 bajos (33 en total).

## Alcance revisado

Leído línea a línea:
- Landing: `MarketingLandingPage.tsx`, `landing/*` (Hero, PlatformPreview + Parts + PlayerBar + Overlays, demo.constants, Bento, AiTrust, Metrics, RoiCalculator + modelo y constantes, Faq, FinalCta, Header, Footer, secciones).
- Router y marco: `App.tsx` (rutas, Suspense, superficies, mantenimiento), `router/ProtectedRoute.tsx`, `router/paths.ts`, `surface.ts`, `hooks/useRouteFocusAndTitle.ts`, `layouts/Layout.tsx` (AppLayout y AuthLayout), `OnboardingLayout`, `PublicDocumentLayout`, `MobileBottomNav`, `navigation.ts`, `providers/index.tsx`, `errors/ErrorBoundary.tsx`.
- Páginas de sistema: `NotFoundPage`, `ForbiddenPage`, `MaintenancePage`, `AccountNotOperationalPage`, `LegalDocumentPage` (cabecera), `Help.tsx` (cabecera), `DesignSystemShowcase.tsx`.
- Design System: `design-system-guard.test.ts`, `designSystemShowcase.constants.ts` (inventario, secciones, `DS_PREVIEW_WIDTHS`), `DsBlock.tsx`, `packages/ui/src/tokens.css`, `atoms.styles.ts`, `IconButton.tsx`, `index.css`, `eslint.config.*` (restricciones).
- Barridos con grep: colores de paleta sueltos, hex/rgb, `style=`, `<style>`, breakpoints arbitrarios, literales fuera de i18n, `lucide-react`, `any`/`@ts-ignore`/`console.log`, `<button>`/`<input>` crudos en `app/`, `document.title` repartido, `useRealtimeSync`, rutas de acceso escritas a mano, duplicados de componentes entre features (nombres exportados repetidos: ninguno).

**NO COMPROBADO (no hay navegador conectado):**
- Recorrido a 360, 640, 768, 1024, 1280 y 1536 px; recarga, vuelta atrás y entrada por URL directa.
- Pulsar cada control (puntos del reproductor, pausa, repetir, canales del Bento, menú móvil, sliders, acordeón) y ver qué anuncian.
- La animación de la demo en ejecución (tiempos reales, saltos, parpadeos, orden de efectos, posible carrera de timers).
- Contraste AA medido (en claro y oscuro) de `--color-text-muted`/`--color-text-subtle` en textos de 9 a 11 px, del texto sobre `--color-primary` con `opacity-90` y de los colores de canal 700.
- Anuncios reales a lectores de pantalla (NVDA/VoiceOver).
- Esqueletos frente a contenido final (saltos de diseño) y la transición esqueleto a contenido.
- Orden real de efectos del título del documento (R10-LS-12) y el cambio de superficie tras cargar `/config.json` (R10-LS-09).
- Cualquier afirmación sobre dark mode se basa solo en la lectura de tokens (`[data-theme="dark"]`, clase `.dark`).

Fuera de alcance de este agente (otros agentes de R10): features del panel y de la tienda. Nota cruzada: `docs/decisiones.md:319` dice prueba de 3 días, mientras `env.ts` (`VITE_TRIAL_DAYS` = 14) y `freeTrialNote` dicen 14; no se audita aquí.

## Puntos de Fricción Detectados

**Demo de la landing (PlatformPreview).**
1. Actores. Hay cliente (Sofía Gómez), bot, asesora (Ana Ríos) y sistema. El bot se llama «SalePilot Bot / Asesor» (`es-CO.ts:290`), una etiqueta que mezcla IA y persona, justo en la landing que promete «Una IA que no inventa» y en `AiTrustSection` repite la misma etiqueta. Los términos (`aiBody`, `es-CO.ts:320`) dicen que el asistente se identifica como IA.
2. Datos que no cuadran. El mensaje final dice «Preparamos la guía de despacho» (`es-CO.ts:238`) pero el adjunto del pedido dice «Pagado y despachado» (`:270`). No existe un paso de pago: tras «Confirmo el pedido» el «Sistema» escribe «Pago confirmado». El mismo producto aparece con la cliente Sofía en la demo y con «Camila Torres» en el Bento (`:258`). El mensaje «del sistema» se dirige en segunda persona a la cliente («tu pedido») dentro de una vista que es el panel del negocio, y el overlay dice «¡Compra exitosa!» (perspectiva de la cliente).
3. Controles. El reproductor sí hace lo que dice (pausa, reanudar, repetir, ir al paso), pero los 7 puntos de paso miden 24×24 px (`PlatformPreviewPlayerBar.tsx:30`), por debajo de los 44×44 exigidos para controles de solo icono. Con `prefers-reduced-motion` la demo arranca pausada con el hilo vacío bajo el overlay (`PlatformPreview.tsx:30-31,278`). Solo se evalúa al montar (no hay listener).
4. Accesibilidad. El overlay de éxito siempre está en el DOM con `opacity-0` (`PlatformPreviewOverlays.tsx:16-33`): opacidad no oculta al lector de pantalla, que lee «¡Compra exitosa!» desde el primer segundo. El compositor simulado es un `<input readOnly>` enfocable y un botón «Enviar» deshabilitado expuestos como controles reales (`PlatformPreview.tsx:341-365`). El hilo no tiene `role="log"` ni alternativa estática.
5. Reutilización. Burbuja, indicador de escritura y compositor están hechos a mano en vez de `ChatBubble`, `ChatTypingIndicator` y `ChatComposer` de `shared/ui` (que el panel sí usa). Resultado: en la demo todos los mensajes van a la izquierda, a diferencia de la bandeja real (saliente a la derecha), y los colores `slate-950`, `red/yellow/green-400` y `text-white` quedan sueltos.

**Landing (resto).**
6. Promesas sin sustento en el sistema: «Configuración en 5 minutos» (`es-CO.ts:248`) y FAQ «Solo conectas tus canales sociales… y listo» (`:166`); los términos dicen «no garantiza ventas ni conversiones» y la calculadora muestra «Ventas adicionales al mes» sin ese aviso.
7. Cabecera: «Iniciar sesión» desaparece entre 1024 y 1279 px (`LandingHeader.tsx:75`) y el esqueleto lo dibuja (`PageSkeletons.tsx`, salto). Breakpoint inventado `max-[419px]` (`LandingHeader.tsx:84`, `PageSkeletons.tsx:128`). El menú móvil no cierra con Escape ni gestiona el foco. El enlace del drawer usa `touch-target`, cuyo token vale 12 px (`tokens.css:256`).
8. Rutas de acceso escritas a mano (`${appUrl}/signup`, `/login`) en 8 sitios, existiendo `authPath.signup()` y `authPath.login()`.
9. Cifras de «Impacto» como literales i18n (`'$145,4 B'`, `es-CO.ts:133`) duplicadas respecto de `MARKET_2025`, y sin pasar por `toMetricCurrency`/`toMetricNumber` (regla transversal de métricas).

**Marco, router y sistema.**
10. El `ErrorBoundary` raíz envuelve el `Outlet` completo: un error de render en una pantalla elimina la barra lateral y no se restablece al navegar; solo ofrece recargar, y no reporta nada (`ErrorBoundary.tsx:22-30,36-45`, `App.tsx:172`).
11. Cualquier 503 (salvo tienda suspendida) emite `maintenance` y reemplaza toda la app hasta recargar (`client.ts:302-309`, `App.tsx:368,413-419`). Lo mismo con `account_not_operational`, sin salida de «Cerrar sesión» ni cambio de negocio (`AccountNotOperationalPage.tsx:118-130`), y con dos controles iguales para escribir a soporte.
12. El host de marketing no tiene ruta `*`: una URL desconocida en `salepilot.co` cae en la pantalla de error por defecto de React Router (`App.tsx:307-324`), mientras que panel y tienda sí tienen 404.
13. En el host del panel, `/` y `/landing` muestran la landing a anónimos (`App.tsx:155-165,186-187`), pero la decisión cerrada dice «"/" = dashboard o login» (`docs/decisiones.md`, sección 1, mapa de superficies; también CLAUDE.md).
14. `loadSurfaceConfig` devuelve `any` sin Zod (`client.ts:326`, con `eslint-disable` de todo el archivo en la línea 1), y `App.tsx:350-378` calcula la superficie con la configuración por defecto y puede cambiar de router tras cargar `/config.json`.
15. Título y foco repartidos en tres mecanismos (`useRouteFocusAndTitle`, `PageShell.tsx:31` y unos 20 `document.title =` en features) y el mapa de rutas solo cubre rutas estáticas (`useRouteFocusAndTitle.ts:9-39`).
16. `useRealtimeSync` se monta hasta 4 veces a la vez (`providers/index.tsx:15`, `Layout.tsx:56`, `Conversations.tsx:32`, `ConversationDetail.tsx:37`): cada evento invalida las mismas consultas varias veces.
17. Lógica de roles duplicada: `AppLayout.isRoleAllowed` (`Layout.tsx:91-97`) frente a `RequireRole` (`ProtectedRoute.tsx:168-177`) frente a los `roles` literales de `NAV_ITEMS` frente a las constantes de `App.tsx:103-111`.

**Design System.**
18. `--touch-target-min: 12px` (`tokens.css:256`), con la clase `.touch-target` (`:416`), contradice «44 px» y se usa en 2 sitios.
19. Colores de paleta Tailwind sueltos en lugar de tokens: `NavBadge.tsx:13-14`, `OnboardingLayout.tsx:47`, `ErrorState.tsx:51`, `TrialStatus.tsx:72,198`, `tooltip.styles.ts:12`.
20. La guarda cubre inventario y muestra en vivo, pero no verifica la capa de Atomic Design por componente ni que la muestra no sea una copia; `RESPONSIVE_GRID_BASELINE` aún tiene 3 archivos.

## Matriz de evidencia

| ID | Criterio | Archivo:línea | Severidad | Corrección propuesta | Tamaño | Estado |
|---|---|---|---|---|---|---|
| R10-LS-01 | Demo (actores) / honestidad IA | `src/shared/i18n/locales/es-CO.ts:290`; `landing/PlatformPreview.tsx:61`; `landing/PlatformPreviewParts.tsx:58`; `landing/AiTrustSection.tsx:64` | alta | Separar actores: «Asistente de IA» (marca + etiqueta «IA») y «Ana Ríos · Asesora». Quitar «/ Asesor» de `previewBotSender` y usar la misma etiqueta en demo, indicador de escritura y AiTrust | S | pendiente |
| R10-LS-02 | Resiliencia (4) | `src/app/errors/ErrorBoundary.tsx:22-47`; `src/app/App.tsx:172,301,331` | alta | Un boundary por layout (dentro de `AppLayout`, conservando navegación), `resetKeys` por `location.key`, fallback con `ErrorState` (h1 con foco, «Volver al inicio» además de «Recargar») y gancho de reporte | M | pendiente |
| R10-LS-03 | Demo (datos) | `es-CO.ts:238,258,269-270,288`; `PlatformPreviewParts.tsx:105-126`; `BentoGridFeatures.tsx:121,182` | media | Un solo estado de pedido en toda la landing («Pago confirmado · guía en preparación»); mismo cliente en demo y Bento; añadir un paso de pago/enlace (la venta la valida el sistema) o quitar «Pago confirmado»; mensaje de sistema en tercera persona con la perspectiva del panel | M | pendiente |
| R10-LS-04 | Demo (a11y) | `landing/PlatformPreviewOverlays.tsx:16-33`; `PlatformPreview.tsx:276` | media | Renderizar el overlay de éxito solo cuando `showSuccessOverlay`; hilo como `role="log"` o animación `aria-hidden` con transcripción estática `sr-only`; `figure` con descripción | S | pendiente |
| R10-LS-05 | Demo (a11y/foco) | `PlatformPreview.tsx:341-365` | media | Compositor simulado `aria-hidden` e `inert` (sin `readOnly` enfocable ni botón «Enviar» deshabilitado en el árbol accesible) | S | pendiente |
| R10-LS-06 | Controles (44×44) | `PlatformPreviewPlayerBar.tsx:25-33` | media | Puntos con área táctil de 44 px (`IconButton` o padding con el punto visual de 10 px dentro); `Tooltip` conservado | S | pendiente |
| R10-LS-07 | Demo / movimiento reducido | `PlatformPreview.tsx:17-31,206,278` | media | Con movimiento reducido mostrar el hilo completo estático (sin overlay sobre un hilo vacío) y escuchar cambios de la consulta; `scrollTo` con `behavior` según preferencia | S | pendiente |
| R10-LS-08 | 5. Reutilización | `PlatformPreview.tsx:296-325,339-366`; `PlatformPreviewParts.tsx:51-69` frente a `shared/ui/molecules/ChatBubble.tsx`, `ChatTypingIndicator.tsx`, `ChatComposer.tsx` | media | Componer la demo con `ChatBubble` (`side`, `tone`, `status`), `ChatTypingIndicator` y `ChatComposer` (el catálogo `/ui` ya los muestra); sale el CSS suelto y la demo se parece a la bandeja real | M | pendiente |
| R10-LS-09 | Seguridad / Zod / estados | `src/shared/api/client.ts:1,326-340`; `src/app/App.tsx:350-378,388-395` | media | Esquema Zod para `/config.json` (`panelHosts`, `marketingHosts`, `storeHostPatterns`, `maintenance`); tipar el retorno, quitar `any`; resolver la superficie antes del primer render o con la configuración por defecto sin cambiar de router | M | pendiente |
| R10-LS-10 | Resiliencia (4) | `src/shared/api/client.ts:302-309`; `src/app/App.tsx:368,413-419`; `MaintenancePage.tsx:27-79` | media | Limitar el reemplazo total a respuestas de la ruta de arranque o a `maintenance.active`; para un 503 aislado, `NoticeBar` + reintento; auto-reintento con `retryAfterSeconds`; `role="status"` en la página | M | pendiente |
| R10-LS-11 | Resiliencia / salida | `src/app/pages/AccountNotOperationalPage.tsx:95-130`; `App.tsx:369,406-412` | media | Añadir «Cerrar sesión»; un solo control a soporte (`LinkButton` mailto, no `Button` + `TextLink` duplicados); `document.title` por el hook común | S | pendiente |
| R10-LS-12 | Foco y título por ruta | `src/app/hooks/useRouteFocusAndTitle.ts:9-39,73-109`; `shared/ui/templates/PageShell.tsx:31`; ~20 asignaciones `document.title =` en `features/*/pages` | media | Un `usePageTitle(title)` único (y que `PageShell` lo use); el hook de layout solo pone el título base si la pantalla no declaró uno; verificar el orden de efectos hijo/padre (el efecto del layout corre después del de la página en la misma confirmación) | M | pendiente (orden no comprobado) |
| R10-LS-13 | Router (404) | `src/app/App.tsx:307-324` | media | Añadir `<Route path="*">` a `marketingRoutes` con una pantalla de «No encontrado» (la de `NotFoundPage` con salida a `/`) | S | pendiente |
| R10-LS-14 | Conformidad con decisiones | `src/app/App.tsx:155-165,186-187` frente a `docs/decisiones.md` sección 1 (mapa de superficies) y CLAUDE.md | media | Elegir: o el panel redirige `/` anónimo a `/login`, o se actualiza la decisión (el host del panel acepta `/` y `/landing` públicos). Registrar en `docs/decisiones.md` | S | pendiente |
| R10-LS-15 | Eficiencia | `src/app/providers/index.tsx:14-17`; `layouts/Layout.tsx:56`; `features/conversations/pages/Conversations.tsx:32`; `ConversationDetail.tsx:37`; `shared/realtime/hooks.ts:7-32` | media | Dejar `useRealtimeSync` solo en el puente de providers y borrar las otras tres llamadas | S | pendiente |
| R10-LS-16 | Arquitectura (roles) | `layouts/Layout.tsx:91-97`; `router/ProtectedRoute.tsx:158-177`; `layouts/navigation.ts:33-43`; `App.tsx:103-111` | media | Una función `roleSatisfies` en `shared/entitlements` y una tabla única ruta → roles que alimente router y navegación (el servidor sigue decidiendo) | M | pendiente |
| R10-LS-17 | Responsive (breakpoints) | `landing/LandingHeader.tsx:84`; `app/components/PageSkeletons.tsx:128` | media | Sustituir `max-[419px]`/`min-[420px]` por `sm` o mover «Crear cuenta» al drawer en todos los anchos < `sm`; regla de CLAUDE.md prohíbe breakpoints propios | S | pendiente |
| R10-LS-18 | Accesibilidad (token) | `packages/ui/src/tokens.css:256,415-418`; usos `landing/LandingHeader.tsx:112` y 1 más | media | `--touch-target-min: 44px` (o retirar la clase y usar `touch-target-lg`) | S | pendiente |
| R10-LS-19 | Contenido (promesas) | `es-CO.ts:166,248,148-162`; `landing/RoiCalculator.tsx:61-65,123-135` | media | «Configuración en 5 minutos» solo si se mide en el onboarding; FAQ sin «y listo»; aviso «Estimación, no garantía de ventas» junto a la calculadora, alineado con los términos | S | pendiente |
| R10-LS-20 | 3. Divulgación / a11y | `landing/LandingHeader.tsx:92-118,104` | media | Menú móvil: cerrar con Escape, `aria-controls`, devolver el foco al botón, cerrar al cambiar de ancho a `lg` | S | pendiente |
| R10-LS-21 | Tokens (colores sueltos) | `layouts/NavBadge.tsx:13-14`; `layouts/OnboardingLayout.tsx:47-48`; `shared/ui/molecules/ErrorState.tsx:51`; `shared/ui/organisms/TrialStatus.tsx:72,198`; `packages/ui/src/molecules/tooltip.styles.ts:12`; `landing/PlatformPreview.tsx:224-226`; `PlatformPreviewOverlays.tsx:16,43` | media | Pasar a `--color-warning*`, `--color-success*`, `--color-danger*`, `--color-surface*`; el aviso sin conexión de `OnboardingLayout` debe usar `NoticeBar` como `AppLayout` | M | pendiente |
| R10-LS-22 | Foco / saltar al contenido | `layouts/Layout.tsx:263` (AuthLayout); `pages/MarketingLandingPage.tsx:34` | baja | `AuthLayout`: `id="main-content"` y enlace de salto; `main` de la landing con `tabIndex={-1}` para que el enlace de salto mueva el foco | S | pendiente |
| R10-LS-23 | Título en 403 | `src/app/pages/ForbiddenPage.tsx:63-70` | baja | Pasar el título a `useRouteFocusAndTitle(t('errorPages.forbidden.title'), h1Ref)`; hoy el título es el de la ruta bloqueada. Quitar `role="alert"` + foco doble sobre el mismo bloque | S | pendiente |
| R10-LS-24 | Esqueleto (patrón de carga) | `app/components/PageSkeletons.tsx:13,82,89,115,322,353,386`; `features/auth/model/AuthContext.tsx:278-281` | baja | Seguir la regla de 1F: un `role="status"` con texto `sr-only` «Cargando» (hoy `aria-label`, que no se anuncia como contenido en vivo); el restaurar sesión usa un spinner a medida fuera de la guarda `SPINNER_ALLOWED` | S | pendiente |
| R10-LS-25 | Navegación / rutas | `landing/landingSections.constants.ts:21-27` | baja | `trust` («Una IA que no inventa») es la sección diferencial y no está en `LANDING_NAV_ITEMS` | S | pendiente |
| R10-LS-26 | Reutilización (rutas) | `landing/HeroSection.tsx:46,50`; `FinalCtaBanner.tsx:26`; `LandingHeader.tsx:73,82,119,122`; `RoiCalculator.tsx:172` | baja | Un `landingAuthUrl.signup()/login()` que combine `panelOrigin()` con `authPath.signup()/login()` | S | pendiente |
| R10-LS-27 | Contenido (fuente única) | `es-CO.ts:133-144`; `landing/metrics.constants.ts:9-12`; `landing/MetricsGrid.tsx:155-184`; `demo.constants.ts:17-21` frente a `es-CO.ts:264` | baja | Derivar el texto de las métricas de `MARKET_2025` con `toMetricCurrency`/`toMetricNumber`; el nombre del producto de `DEMO_BOT_SOURCE.label` desde `previewProductName` | S | pendiente |
| R10-LS-28 | Densidad / legibilidad | `landing/BentoGridFeatures.tsx:189-205` (9–10 px, 9 usos de `text-[9px]`/`text-[10px]`); `PlatformPreview.tsx` (2 usos); `PlatformPreviewParts.tsx` (5 usos) | baja | Mínimo 12 px para texto con significado; medir contraste de `--color-text-muted` a ese tamaño (NO COMPROBADO) | S | pendiente |
| R10-LS-29 | Controles (objetivo táctil) | `landing/BentoGridFeatures.tsx:100-110` (`min-h-6`) | baja | Alto mínimo 44 px en los selectores de canal (`SegmentedControl` de `shared/ui` con `semantics="pressed"`, ya existe) | S | pendiente |
| R10-LS-30 | Formularios (Zod/a11y) | `landing/RoiCalculator.tsx:35-44,112-121` | baja | Zod para `ticketCop` (vacío, negativo); `aria-valuetext` en los rangos (hoy solo el número); alto del control de 12 px (`h-3`) | S | pendiente |
| R10-LS-31 | Responsive (baseline) | `src/test/design-system-guard.test.ts:25-29`; `landing/HeroSection.tsx:38`; `PlatformPreview.tsx:231`; `PageSkeletons.tsx:132` | baja | Migrar las 3 pantallas restantes a `RESPONSIVE_GRID` o registrar las columnas del hero como receta (`hero`) y vaciar la lista | M | pendiente |
| R10-LS-32 | DS (guarda) | `src/test/design-system-guard.test.ts:35-186`; `app/pages/designSystem/DsBlock.tsx` | baja | Añadir una comprobación de que cada `DsBlock` declara `layers` y de que las muestras no usan clases a mano que imiten un componente (hoy solo se verifica que el componente aparezca en alguna muestra) | M | pendiente |
| R10-LS-33 | Landing (nombres) | `src/app/pages/landing/LandingHeader.tsx:23` (cinta `marketing.announcement`) frente a `pageTitle` y `heroTitle` | baja | La cinta repite el eslogan del título de la página sin acción; una señal, un significado: o lleva un destino (p. ej. «Ver cómo funciona») o se retira | S | pendiente |

## Propuesta de Mejora (Accionable)

Orden sugerido (cada paso se decide e implementa en el mismo trabajo; pruebas y commit solo al terminar el plan):

1. **Demo coherente (LS-01, 03, 04, 05, 06, 07, 08).** Patrón: landing; carga: no aplica (estática con animación). Reescribir `PlatformPreview` sobre `ChatBubble`/`ChatTypingIndicator`/`ChatComposer`, con actores fijos (Cliente, Asistente de IA, Asesora, Sistema), una sola línea de tiempo de datos (`demo.constants.ts`: cliente, producto, precio, estado del pedido, horas relativas monótonas y fijadas al montar, no recalculadas cada 30 s) y un paso de pago explícito. Movimiento reducido: hilo estático completo. Accesibilidad: demo `aria-hidden` con transcripción `sr-only`, controles del reproductor de 44 px. Criterios de aceptación: ningún texto del pedido contradice a otro; la cliente es la misma en demo y Bento; el lector de pantalla no anuncia el overlay de éxito antes de tiempo.
2. **Marco resiliente (LS-02, 10, 11, 13).** `ErrorBoundary` por layout con reinicio al navegar y salida; 503 aislado como aviso, no como reemplazo total; cuenta no operativa con «Cerrar sesión»; 404 en marketing.
3. **Configuración y superficies (LS-09, 14).** Esquema Zod de `/config.json`, superficie resuelta una sola vez y decisión de `/` del panel registrada en `docs/decisiones.md`.
4. **Una sola fuente de verdad (LS-12, 15, 16, 26, 27).** `usePageTitle`, `useRealtimeSync` único, tabla de acceso por ruta y un helper de URLs de acceso de la landing.
5. **Design System (LS-17, 18, 21, 28, 29, 31, 32).** Token táctil a 44 px, tokens en lugar de paleta suelta, sin breakpoints arbitrarios y la guarda ampliada (capa por bloque y breakpoints arbitrarios).
6. **Contenido (LS-19, 33).** Textos de promesas y de la cinta de anuncio.

Estados por pantalla (patrón de carga elegido): landing (ruta) con `MarketingLandingSkeleton` y su cabecera alineada con la real (LS-17); sistema: sin datos, sin carga; error con `ErrorState` y `requestId`.

## Desviaciones aceptadas

- **Colores de marca de canal** (`BentoGridFeatures.tsx:44-52`: emerald/pink/blue 700): marca de terceros con contraste 4,5:1 documentado en el comentario; aceptado hasta medir (NO COMPROBADO).
- **Paridad en-US** (`locale-parity.test.ts`, tope 4704): trinquete R9 ya registrado; no se vuelve a reportar.
- **Búsqueda del Centro de ayuda sin `useDebounce` ni URL** (`Help.tsx:41,53-67`): es un filtro local sobre un catálogo estático y pequeño, no un listado con servidor; la categoría y el artículo sí van en la URL.
- **Catálogo `/ui`: sección con botones propios** (`DesignSystemShowcase.tsx:96-109`): herramienta de desarrollo, no se publica; si se quiere coherencia, usar `Tabs` (el `aria-current="page"` en pestañas internas debería ser `aria-pressed`, baja).
- **`style=` calculado** (`HeroBanner`, `PromoBanner`, `StoryBlock`, `UsageMeter`, `EditorTour`, `DesignSystemShowcase.tsx:137`): valores calculados, permitidos por CLAUDE.md. No hay `<style>` ni `dangerouslySetInnerHTML` fuera de `SafeHtml` en el área.
- **`events.ts:29` con `any`** (`GenericCallback`): fuera de este alcance (capa de API); se anota para el agente de API.
- **`lucide-react` en pruebas** (`src/test/icon-atom.test.tsx` y otras 2): pruebas, exentas por la regla ESLint.
- **Alineación de `en-US`/dark mode en landing**: sin comprobar visualmente; ver NO COMPROBADO.

## Ola 2 (2026-11-21)
Los transversales y hallazgos que esta ola dejó pendientes se trataron en: R10-ola2-A.md (LS-01, 02, 03, 04, 05, 06, 07, 09/18, 10, 11, 13, 15, 16, 17, 20, 23, 26, 27; LS-14 desviación aceptada) y R10-ola2-B.md (LS-21 parte de shared/ui; token `--touch-target-min` a 44 px). Las filas de la matriz de arriba cuyo id aparece allí cambian a «corregido (ola 2)»; el estado detallado de cada una está en esos informes.
