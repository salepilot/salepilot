# R10 ola 2-A: app, rutas, roles y sistema

Fecha: 2026-11-21. Agente 5 (Arquitecto Frontend) con apoyo del Agente 3 (SaaS/permisos). Sin commit.

## Tabla de hallazgos y transversales

| Id | Estado | Archivos | Motivo |
|---|---|---|---|
| Transversal: guardas por permiso | corregido | `src/app/router/access.ts` (nuevo), `ProtectedRoute.tsx` (`RequireAccess`), `App.tsx`, `layouts/navigation.ts`, `useVisibleNavItems.ts`, `DesktopSidebar.tsx`, `Layout.tsx` | Una sola tabla `ROUTE_ACCESS` alimenta rutas y menú. bot `bot:read`; channels `channels:read` (conectar: `channels:write`); team `team:read` (invitar: `team:manage`); billing `billing:read`; incidentes de pago `payments:refund`; catálogo nuevo/editar `edit_catalog`; reserva nueva `manage_bookings`. Mi tienda, bienvenida y estado conservan lista de roles (no existe permiso propio). |
| Reservas | corregido | `shared/entitlements/types.ts`, `entitlementsContext.tsx` (`manage_bookings`, `manage_booking_setup`, `canRole`), `features/bookings/pages/Bookings.tsx`, `BookingDetail.tsx`, constantes retiradas | `BOOKING_WRITE_ROLES` y `SETUP_WRITE_ROLES` retirados. Claves nuevas `entitlements.reasons.bookingsViewer/bookingSetupRole` en es-CO y en-US (la paridad no crece). |
| Título dinámico | corregido | `shared/navigation/usePageTitle.ts`, `useRouteFocusAndTitle.ts`, `NotFoundPage`, `ForbiddenPage` | `usePageTitle(titulo)` declara el título; el hook de marco lo respeta (orden: parámetro, declarado, base de ruta). LS-12 parcial: las ~20 asignaciones `document.title` de features y `PageShell` (shared/ui) siguen pendientes. |
| Conector PC-02 | corregido | `app/pages/ConversationDetailRoute.tsx`, `features/conversations` (`ConversationDetail`, `ChatView`: prop `quickReplies`), `features/bot/index.ts` (exporta `useBotConfig`) | La ruta lee la configuración del bot y pasa las respuestas rápidas; sin permiso o sin datos la conversación funciona igual. |
| LS-01, LS-03, LS-08 (altas) | corregido | `PlatformPreview.tsx`, `PlatformPreviewParts.tsx`, `demo.constants.ts`, `AiTrustSection.tsx`, locales | Actores: cliente Sofía Gómez (izquierda), «Asistente de IA» (tono info, se identifica como IA), Ana Ríos · Asesora (tono marca), Sistema (aviso central del panel, tercera persona). Se añade el paso de pago (enlace de la asesora, cliente paga, el sistema confirma). Pedido #3049, 1 unidad, total = precio. Estado único «Pagado · en preparación». Bento con la misma cliente. Usa `ChatBubble`, `ChatTypingIndicator`, `ChatComposer`, `ChatSurface`. Horas fijadas al montar, monótonas. |
| LS-02 (alta) | corregido | `errors/ErrorBoundary.tsx`, `errors/RouteErrorBoundary.tsx`, `Layout.tsx`, `App.tsx` | Boundary dentro de `AppLayout` y `AuthLayout` (conserva navegación), reinicio por `location.key`, h1 con foco, «Intentar de nuevo», «Ir al inicio», «Recargar», gancho `onError`. Reporte a servicio externo sigue sin existir. |
| LS-04, LS-05, LS-06, LS-07 | corregido | `PlatformPreview.tsx`, `PlatformPreviewOverlays.tsx`, `PlatformPreviewPlayerBar.tsx` | Overlay de éxito solo cuando se muestra y `aria-hidden`; animación `aria-hidden` con transcripción `sr-only`; compositor `aria-hidden` e `inert`; puntos de 44 px; con movimiento reducido el hilo se ve completo y quieto, escucha cambios de la consulta. |
| LS-09 / LS-18 | corregido | `shared/config/surface.schema.ts` (Zod), `shared/api/client.ts` | Sin `any`; tiempo máximo de 4 s; `App` resuelve la superficie una sola vez (esqueleto de arranque, sin cambio de router posterior). |
| LS-10 | corregido | `App.tsx` | Un 503 aislado es un aviso superior con «Reintentar» y se retira por `Retry-After` (PROPUESTA ajustable: 30 s). La página completa queda para `maintenance.active`. |
| LS-11 | corregido (parcial) | `AccountNotOperationalPage.tsx`, `App.tsx` | Añade «Cerrar sesión». El control duplicado a soporte se conserva: la prueba existente exige el botón y el enlace (desviación aceptada). |
| LS-13 | corregido | `App.tsx` | Ruta `*` en marketing con `NotFoundPage`. |
| LS-14 | desviación aceptada | `App.tsx` (`PanelEntryRoute`) | Decisión 2026-10-31 (landing también en `/` y `/landing` del host del panel, necesaria en local donde `localhost` es el panel y la prueba la protege). Se actualiza la redacción del mapa de superficies (ver entrada). |
| LS-15 | corregido | `Layout.tsx`, `Conversations.tsx`, `ConversationDetail.tsx` | `useRealtimeSync` solo en el puente de providers. |
| LS-16 | corregido | `router/access.ts` | `roleSatisfies` y `isAccessAllowed` únicos; `RequireRole` los reutiliza. |
| LS-17 | corregido | `LandingHeader.tsx`, `PageSkeletons.tsx` | Sin `max-[419px]`: «Crear cuenta» en el encabezado desde `sm`, y en el menú en anchos menores. |
| LS-20 | corregido | `LandingHeader.tsx` | Escape cierra y devuelve el foco, `aria-controls`, cierra al llegar a `lg`. |
| LS-23 | corregido | `ForbiddenPage.tsx` | Título propio y sin `role="alert"` duplicado. |
| LS-26, LS-27 | corregido | `landing/landingAuthUrl.ts`, Hero, FinalCta, Roi, Header, `getDemoBotSource` | URLs de acceso con `authPath`; producto de la fuente desde i18n. |
| LS-28 (parcial) | corregido en demo | Parts, Overlays, PlayerBar | Textos de 9-11 px a `text-xs` en la demo; Bento pendiente. |
| LS-18 (token 12 px), LS-21, LS-22, LS-24, LS-25, LS-29 a LS-33, LS-19 | pendiente | `packages/ui` (token), `shared/ui` (ErrorState, TrialStatus), resto de landing | Fuera de alcance de archivos o de tamaño; sin cambios. En el drawer se sustituyó `touch-target` por `min-h-11` para no depender del token. |
| LS-12 (resto) | pendiente | `shared/ui/templates/PageShell.tsx`, features | Migrar a `usePageTitle`. |

## Entrada de decisión propuesta para `docs/decisiones.md`

| 2026-11-21 | R10 ola 2-A / Rutas, roles y sistema | **PROPUESTA (ajustable).** El acceso por ruta y por enlace del menú vive en una sola tabla (`src/app/router/access.ts`) derivada de permisos (`shared/permissions` y `shared/entitlements`); desaparecen las listas de roles por pantalla. Consecuencia: Canales, Equipo y Plan son visibles para agent y viewer (la matriz les da `*:read`); las pantallas conservan solo lectura o su ErrorState y el servidor decide. `manage_bookings` y `manage_booking_setup` se declaran en `PermissionAction`. `usePageTitle` es el único escritor de `document.title` de pantallas. `ErrorBoundary` por marco (reinicia al navegar). 503 aislado = aviso, no reemplazo de la app. `/config.json` se valida con Zod y la superficie se resuelve una vez. Desviación aceptada: el host del panel muestra la landing en `/` y `/landing` a anónimos (decisión 2026-10-31; imprescindible en local). | Una sola fuente de verdad, menos deriva entre menú y rutas, resiliencia sin perder navegación. |

## Verificación

Typecheck sin errores. ESLint sobre `src` sin errores. Pruebas ejecutadas (todas en verde tras ajustes): router-guards (actualizada: guarda por permiso), restricted-nav, route-focus-hook, marketing-landing (incluye axe), desktop-sidebar, navegación, legal/master-detail routes, onboarding-layout, restricted-access, tenant-suspension, plans-entitlements, architecture, store-paths, design-system-guard, paridad de i18n, roi, skeletons, conversaciones, reservas, catálogo, equipo y facturación. No se corrió la suite completa. Recorrido en navegador a 6 anchos: NO COMPROBADO.

## LS-12 (resto): migración a `usePageTitle`

Estado: corregido. Orden de efectos intacto (`useRouteFocusAndTitle.ts:77`: parámetro, declarado por la pantalla, genérico de la ruta); el foco al h1 sigue en los efectos propios de cada pantalla. Los detalles dinámicos declaran `null` mientras carga (queda el título de la ruta o el de la sección) y el nombre de la entidad al cargar.

| Archivo:línea | Cambio |
|---|---|
| `src/shared/ui/templates/PageShell.tsx:29` | `usePageTitle` con la plantilla `routeTitles.template`. |
| `src/app/pages/AccountNotOperationalPage.tsx`, `src/app/pages/MarketingLandingPage.tsx` | Título fijo declarado. |
| `src/features/bookings/pages/BookingDetail.tsx`, `BookingNew.tsx` | Detalle: número de reserva (null al cargar). |
| `src/features/channels/pages/ChannelsConnectPage.tsx`, `DevProviderPage.tsx` | Título fijo; el foco al h1 queda aparte. |
| `src/features/contacts/pages/ContactDetail.tsx`, `CreateContactPage.tsx` | Detalle: nombre (null al cargar). |
| `src/features/conversations/pages/ConversationDetail.tsx`, `NewLeadPage.tsx` | Nombre del contacto; mientras carga o en error, título de la sección. |
| `src/features/orders/pages/CatalogProductDetail.tsx`, `CatalogProductFormPage.tsx`, `OrderDetail.tsx` | Nombre del producto o número del pedido (null al cargar). |
| `src/features/storefront/pages/{BookingPage,LegalPoliciesPage,LegalPolicyPage,SearchPage,StorefrontHome,WaitlistPage}.tsx`, `templates/{CatalogGridTemplate,MonoproductHeroTemplate}.tsx` | Título con nombre del negocio; `SearchPage` separa la analítica del título. |
| `src/features/team/pages/TeamInvitePage.tsx` | Título fijo. |
| `src/test/architecture.test.ts:80` | Prueba nueva: ningún archivo de `src` fuera de `usePageTitle.ts` y `useRouteFocusAndTitle.ts` asigna `document.title` (ignora comentarios, pruebas). Sin regla de lint (no es barata: `eslint.config.js` fuera de alcance). |

Verificación: typecheck sin errores propios (quedan errores ajenos en `src/features/auth/api/authApi.ts`, `apps/admin tenantsApi.ts` y `src/test/csrf-header.test.ts`, de otro agente). ESLint sin errores en los archivos tocados. Vitest: architecture, route-focus-hook, router-guards, tenant-suspension, catalog, contacts, conversations, monoproduct, reservas, equipo y design-system en verde.

## Resultado LS-21 (colores sueltos)

Estado: corregido, con desviaciones aceptadas. Se añaden los tokens `--color-success-solid`/`--color-on-success-solid` y `--color-warning-solid`/`--color-on-warning-solid` (claro 5,0:1 con blanco; oscuro >=8:1) en `packages/ui/src/tokens.css:187-194` (claro), `:291-298` (oscuro) y `:342-349` (automático).

| Archivo:línea | Cambio |
|---|---|
| `packages/ui/src/molecules/tooltip.styles.ts:13` | `bg-gray-900 text-white dark:bg-gray-800` pasa a `--color-text` / `--color-text-inverse` (invierte solo en ambos temas) |
| `src/app/layouts/NavBadge.tsx:13-14` | píldoras `warning`/`success` con tokens `*-solid`; puntos con `--color-warning`/`--color-success` |
| `src/app/layouts/OnboardingLayout.tsx:47-48` | banner sin conexión con `--color-warning-solid` y `--color-on-warning-solid` |
| `src/app/components/PageSkeletons.tsx:329` | `border-amber-300` pasa a `--color-warning` |
| `src/shared/ui/commerce/molecules/OptionCardGroup.tsx:78` | `text-white` pasa a `--color-primary-contrast` |
| `src/mocks/panel/DevPanel.tsx:339` | `text-white` pasa a `--color-text-inverse` |

Desviaciones aceptadas: `BentoGridFeatures.tsx:49-51` (marca de WhatsApp, Instagram y Messenger, escala 700 con 4,5:1); `designSystemShowcase.constants.ts:371-378` y `homeTemplateSamples.constants.ts` (muestras de colores del negocio); `storefront-theme/*` y `mocks/**` (colores del negocio calculados y fixtures); `auth/MethodIcon.tsx` (logo de Google, marca; fuera de alcance); `Switch.tsx:46` (mando blanco); `backdrop:bg-black/50` (Sheet, Dialog; velo neutro); `HeroBanner.tsx:105,154`, `PromoBanner.tsx:61` (degradado negro sobre imagen para texto sobre foto); `AssistantLauncher.tsx:14` (sombra); `DevPanel.tsx:264` y `mocks/panel/controls.tsx:89` (solo desarrollo). `TrialStatus.tsx` ya no tiene colores sueltos.
