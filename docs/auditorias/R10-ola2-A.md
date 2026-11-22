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
