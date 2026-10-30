# Plan de auditoría de pantallas pendientes

- **Creado:** 2026-10-30
- **Criterios:** los de `CLAUDE.md` (Metodología de Auditoría: clics y pasos, linealidad y errores, divulgación progresiva, resiliencia y feedback) más sus reglas (estados, responsive, iconografía, i18n, seguridad).
- **Formato de cada auditoría:** Diagnóstico General, Puntos de Fricción Detectados y Propuesta de Mejora (Accionable).
- **Convención de commit:** `feat(<área>): auditoria de <pantalla>`. Verificar con `npm run typecheck && npm run lint && npm test`.
- Las decisiones se registran solo en `docs/decisiones.md` (o `docs/backend/decisiones.md`). Este archivo es solo el seguimiento del avance.

## NOTA PARA OTRA IA: dónde voy

> **En curso:** Fase 1, pantalla 2 (`Catalog`, `src/features/orders/pages/Catalog.tsx`). Antes, confirmar si ya se auditó.
> **Última actualización:** 2026-10-30. Rama `feat/iconografia-funcional`.
> **Hecho:** pantalla 1 (`Subscription`), commit `feat(billing): auditoria de suscripcion`. Detalle en `docs/sesiones/27.md` y `docs/decisiones.md`.
> **Siguiente paso:** auditar `Catalog`, luego `Bots` y `BotConfigDetail`. Pendiente transversal de la pantalla 1: verificar en navegador a 6 anchos.
> **Desvío ya cerrado (2026-10-30):** herramientas de desarrollo. Ruta `/ui` solo con `isDevelopmentMode`, «Banco de pruebas» (ancho 360–1536 px por iframe y estado deshabilitado) y tema registrado. Sirve para verificar cada pantalla de los componentes compartidos a 6 anchos. No hay que rehacerlo.
> Si retomas el trabajo: actualiza esta nota al empezar y al cerrar cada pantalla, y no dupliques una pantalla marcada «Hecha».

## Ya auditadas (según commits `audit*`/`feat(...)`)

Canales y ajustes (`Settings`), Conversaciones, Dashboard, Pedidos (lista y detalle), Contactos y Ayuda.

## Pendientes

Estado: `Pendiente` · `En curso` · `Hecha` (con el commit).

| Fase | # | Pantalla | Archivos principales | Estado |
|---|---|---|---|---|
| 1 | 1 | Suscripción y plan | `features/billing/pages/Subscription.tsx` | Hecha (`feat(billing)`; falta verificar en navegador) |
| 1 | 2 | Catálogo (+ `ProductModal`, importar y exportar) | `features/orders/pages/Catalog.tsx` | En curso (confirmar si ya se auditó) |
| 1 | 3 | Bots y configuración del bot | `features/bot/pages/Bots.tsx`, `BotConfigDetail.tsx` | Pendiente |
| 2 | 4 | Inicio, categoría y búsqueda de la tienda | `features/storefront/pages/StorefrontHome.tsx`, `CategoryPage.tsx`, `SearchPage.tsx` | Pendiente |
| 2 | 5 | Ficha de producto | `ProductDetailPage.tsx` | Pendiente |
| 2 | 6 | Carrito, checkout y confirmación | `CartPage.tsx`, `CheckoutPage.tsx`, `CheckoutResultPage.tsx`, `OrderConfirmationPage.tsx` | Pendiente |
| 2 | 7 | Políticas de la tienda | `LegalPolicyPage.tsx` | Pendiente |
| 3 | 8 | Acceso | `features/auth/pages/*` (6 pantallas) | Pendiente |
| 3 | 9 | Registro y onboarding (hay dos `OnboardingPage`: revisar duplicación) | `app/pages/SignupPage.tsx`, `OnboardingPage.tsx`, `features/onboarding/pages/*` | Pendiente |
| 4 | 10 | Mi tienda | `features/store-settings/**` | Pendiente |
| 4 | 11 | Equipo y permisos | `features/team/pages/TeamManagement.tsx` | Pendiente |
| 4 | 12 | Salud de la app | `features/health/pages/AppHealth.tsx` | Pendiente |
| 5 | 13 | Landing de marketing | `app/pages/MarketingLandingPage.tsx`, `landing/*` | Pendiente |
| 5 | 14 | Legal, sin permiso, 404 y sin conexión | `LegalDocumentPage.tsx`, `ForbiddenPage.tsx`, `NotFoundPage.tsx`, `OfflinePage.tsx` | Pendiente |
| 5 | 15 | Design System (muestras en vivo de organismos) | `app/pages/DesignSystemShowcase.tsx` | Pendiente |

## Deuda transversal (en paralelo)

- 18 archivos con rejillas propias en el trinquete de `src/test/design-system-guard.test.ts`.
- `src/mocks/panel/DevPanel.tsx` importa `lucide-react` (declarar la excepción o migrar a `Icon`).
- Verificar en navegador a 360, 640, 768, 1024, 1280 y 1536 px (pendiente desde la sesión 26).
