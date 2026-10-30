# Plan de auditoría de pantallas pendientes

- **Creado:** 2026-10-30
- **Criterios:** los de `CLAUDE.md` (Metodología de Auditoría: clics y pasos, linealidad y errores, divulgación progresiva, resiliencia y feedback) más sus reglas (estados, responsive, iconografía, i18n, seguridad).
- **Formato de cada auditoría:** Diagnóstico General, Puntos de Fricción Detectados y Propuesta de Mejora (Accionable).
- **Convención de commit:** `feat(<área>): auditoria de <pantalla>`. Verificar con `npm run typecheck && npm run lint && npm test`.
- Las decisiones se registran solo en `docs/decisiones.md` (o `docs/backend/decisiones.md`). Este archivo es solo el seguimiento del avance.

## NOTA PARA OTRA IA: dónde voy

> **En curso:** reparto de trabajo entre Claude y OpenCode (sección «Reparto de trabajo»). Sprint A integrado (C1, C2, O1–O3). Sprint B integrado (C3, O4, O5); Mi tienda pasa a OpenCode (O8, antes C5). Verificación a 6 anchos del panel (`e2e/responsive-panel.spec.ts`) en verde sobre el HEAD integrado.
> **Última actualización:** 2026-10-30. Rama base `feat/iconografia-funcional`.
> **Hecho:** pantalla 1 (`Subscription`), commit `feat(billing): auditoria de suscripcion`. Detalle en `docs/sesiones/27.md` y `docs/decisiones.md`.
> **Siguiente paso:** O8 (Mi tienda, `cdb9515`) y O6 (landing, `84ba1d3`) hechas por OpenCode, a revisión de Claude. Claude hace C7 (muestras del Design System, antes O7) e integra cuando OpenCode avise. C1–C4 hechas. Abiertas: textos legales con «14 días» (los aporta la gente) y ruta de `OfflinePage` (decidir). OpenCode debe rebasar/mergear la rama base antes de seguir. Pendiente transversal de la pantalla 1: verificar en navegador a 6 anchos.
> **Desvío ya cerrado (2026-10-30):** herramientas de desarrollo. Ruta `/ui` solo con `isDevelopmentMode`, «Banco de pruebas» (ancho 360–1536 px por iframe y estado deshabilitado) y tema registrado. Sirve para verificar cada pantalla de los componentes compartidos a 6 anchos. No hay que rehacerlo.
> Si retomas el trabajo: actualiza esta nota al empezar y al cerrar cada pantalla, y no dupliques una pantalla marcada «Hecha».

## Reparto de trabajo (Claude y OpenCode)

Los dos agentes trabajan **en paralelo, en ramas y carpetas distintas** (git worktree), con archivos que no se cruzan. Claude integra.

### Reglas de convivencia

1. **Ramas.** Claude: `feat/iconografia-funcional` (esta carpeta). OpenCode: rama `audit/opencode` en `../salepilot-oc` (`git worktree add ../salepilot-oc -b audit/opencode feat/iconografia-funcional`). Nadie hace push a `main`.
2. **Propiedad de archivos.** Solo Claude edita `src/shared/ui/**`, `src/shared/navigation/**`, `src/mocks/**`, `api/openapi.yaml`, `CLAUDE.md`, `docs/decisiones.md` y este plan. OpenCode edita solo los archivos de sus tareas (tabla de abajo) y los textos de `src/shared/i18n/locales/es-CO.ts` dentro del bloque de su feature.
3. **Si OpenCode necesita un componente compartido o un cambio de contrato:** lo anota en «Peticiones para Claude» (abajo) y sigue con otra pantalla. No copia ni crea componentes compartidos.
4. **Decisiones.** OpenCode no escribe en `decisiones.md`: las deja en «Decisiones nuevas» de su nota `docs/sesiones/OC<N>.md` (una línea: fecha, decisión, motivo). Claude las copia al integrar (regla de `docs/sesiones/README.md` para ramas paralelas).
5. **Una pantalla = un commit** `feat(<área>): auditoria de <pantalla>`, tras `npm run typecheck && npm run lint && npm test` en verde (mostrar solo errores). Antes de cambiar código: plan de 5 líneas y decisiones abiertas, en la nota de sesión.
6. **Integración.** Al cerrar cada sprint OpenCode avisa; Claude hace `git merge --no-ff audit/opencode`, resuelve conflictos (los esperables: `es-CO.ts`), corre la suite completa y actualiza la tabla de abajo. Después OpenCode hace `git rebase`/`merge` de la rama base antes de seguir.
7. **Subagentes.** Solo para lectura y barridos (un agente por pantalla que devuelve el diagnóstico de los 4 criterios). Quien edita es el agente principal. Nunca dos agentes editan el mismo archivo.
8. **Cada pantalla se entrega con el formato de `CLAUDE.md`:** Diagnóstico General, Puntos de Fricción Detectados y Propuesta de Mejora, más verificación a 360, 640, 768, 1024, 1280 y 1536 px con el script de la tarea O1 (cuando exista) o con el «Banco de pruebas» (`/ui`).

### Tareas

| ID | Responsable | Sprint | Pantalla o tarea | Archivos |
|---|---|---|---|---|
| C1 | Claude | A | **Hecha (sesión 28).** Catálogo (+ `ProductModal`, importar y exportar) | `features/orders/pages/Catalog.tsx` y componentes |
| C2 | Claude | A | **Hecha (sesión 29).** Bots y configuración del bot | `features/bot/**` |
| O1 | OpenCode | A | **Primero:** script Playwright que recorre las pantallas a 6 anchos y falla si hay scroll horizontal; entra al panel con el usuario del mock | `e2e/responsive-*.spec.ts` (nuevo) |
| O2 | OpenCode | A | Equipo y permisos; Salud de la app. Antes, revisar qué ya cambió en `features/team` | `features/team/**`, `features/health/**` |
| O3 | OpenCode | A | Registro, bienvenida y onboarding (resolver los dos `OnboardingPage`) | `features/onboarding/**`, `app/pages/SignupPage.tsx`, `app/pages/OnboardingPage.tsx` |
| C3 | Claude | B | **Hecha (sesión 30).** Carrito, checkout, resultado y confirmación; ficha de producto (dinero, legal, idempotencia) | `features/storefront/pages/{Cart,Checkout,CheckoutResult,OrderConfirmation,ProductDetail}Page.tsx` |
| O8 (antes C5) | OpenCode | B | **Hecha (auditoría de OpenCode, `cdb9515`; a revisión de Claude).** Mi tienda (requisitos legales para publicar). Reasignada el 2026-10-30 | `features/store-settings/**` |
| O4 | OpenCode | B | Inicio, categoría, búsqueda y políticas de la tienda | `features/storefront/pages/{StorefrontHome,CategoryPage,SearchPage,LegalPolicyPage}.tsx` |
| O5 | OpenCode | B | Legal, 403, 404 y sin conexión | `app/pages/{LegalDocumentPage,ForbiddenPage,NotFoundPage,OfflinePage}.tsx` |
| C4 | Claude | C | **Hecha (sesión 31).** Acceso: login, registro, olvido, reinicio, métodos y retorno (token en memoria, seguridad) | `features/auth/**` |
| O6 | OpenCode | C | **Hecha (`84ba1d3`).** Landing de marketing (10 secciones) y sus rejillas propias del trinquete | `app/pages/landing/**`, `MarketingLandingPage.tsx` |
| C7 (antes O7) | Claude | C | Muestras en vivo de los organismos del catálogo | `app/pages/designSystem/**` |
| C6 | Claude | siempre | Integración, `shared/ui`, decisiones, documentos y revisión de lo que entregue OpenCode | — |

### Peticiones para Claude

_(OpenCode: añade aquí una línea por petición: pantalla, qué falta en `shared/ui` o en el contrato, y qué hiciste mientras tanto.)_

- ~~Integración (sprint A)~~: integrada el 2026-10-30 (suite 819 en verde).
- **O8 (Mi tienda, sprint B):** auditoría hecha por OpenCode (`cdb9515`), a revisión de Claude. Los requisitos `delivery_method`, `payment_method` y `visible_product` son banderas del servidor sin formulario en esta pantalla; falta decidir dónde se configuran.
- **Landing (O6):** los CTA a otro host usan `<a>` estilizado porque `LinkButton` no acepta `href` absoluto; valorar un `LinkButton` externo. Las cifras de métricas/ROI quedan como ilustrativas y las debe validar negocio.
- ~~Integración (sprint B)~~: integrada (suite 822). Original: rama `audit/opencode` lista para `git merge --no-ff` (O4 `48fbea3`, `fc29955`, `8abb7fd`, `28afe60`; O5 `0cb8205`, `8fc1b34`, `8e44eda`, `705fedc`). 821 tests y e2e 6/6 (panel y tienda). Conflicto esperado en `es-CO.ts` y este plan.
- ~~Catálogo a 1024 px~~: resuelto por la auditoría C1 (script en verde).
- ~~Iconos inexistentes~~: no se reproduce en el HEAD integrado (typecheck y lint en cero). **En esta copia con `npm install` sí: 13 errores (`Trash2`/`History`/`Fingerprint`) en contactos, conversaciones, canales, Catálogo, bot y `shared/ui/CartLines`; revisar la versión de `lucide-react` del entorno.**
- ~~Filtros de la tienda (O4)~~: atendido (chips con nombre y etiqueta, botones del DS). Original: `FiltersPanel` muestra los chips como `clave: valor` sin traducir y usa un `<button>` crudo para «Limpiar todo»; necesita el nombre de la faceta y la etiqueta de la opción, y un botón del DS. No lo edito (`shared/ui`).
- ~~Contador de listados (O4)~~: atendido («Mostrando N»). Original: `CatalogListingLayout` dice «N productos encontrados» con la página cargada; con cursor debería ser «Mostrando N». No lo edito (`shared/ui`).
- ~~SearchBox (O4)~~: atendido (`initialValue`, usado en `/search`). Original: no acepta valor inicial; en `/search` se usa vacío como «buscar de nuevo». Para precargar `q` hace falta la prop.
- **Textos legales (O5):** los Términos dicen prueba de 14 días y la decisión vigente es 3; no los edito (los aporta la gente).
- **Sin conexión (O5):** `OfflinePage` no está montada en el router y no existe una ruta en `shared/navigation`; falta decidir si se muestra como ruta o desde el banner. Se mejoró el componente mientras tanto.

## Ya auditadas (según commits `audit*`/`feat(...)`)

Canales y ajustes (`Settings`), Conversaciones, Dashboard, Pedidos (lista y detalle), Contactos y Ayuda.

## Pendientes

Estado: `Pendiente` · `En curso` · `Hecha` (con el commit).

| Fase | # | Pantalla | Archivos principales | Estado |
|---|---|---|---|---|
| 1 | 1 | Suscripción y plan | `features/billing/pages/Subscription.tsx` | Hecha (`feat(billing)`; falta verificar en navegador) |
| 1 | 2 | Catálogo (+ `ProductModal`, importar y exportar) | `features/orders/pages/Catalog.tsx` | Hecha (`feat(catalog)`, sesión 28; falta navegador y `ProductModal`) |
| 1 | 3 | Bots y configuración del bot | `features/bot/pages/Bots.tsx`, `BotConfigDetail.tsx` | Hecha (`feat(bot)`, sesión 29; falta navegador, bloqueo al salir y 2.ª pasada de `BotSimulator`) |
| 2 | 4 | Inicio, categoría y búsqueda de la tienda | `features/storefront/pages/StorefrontHome.tsx`, `CategoryPage.tsx`, `SearchPage.tsx` | Hecha (`feat(storefront)` `48fbea3`, `fc29955`, `8abb7fd`) |
| 2 | 5 | Ficha de producto | `ProductDetailPage.tsx` | Hecha (`feat(storefront)`, sesión 30) |
| 2 | 6 | Carrito, checkout y confirmación | `CartPage.tsx`, `CheckoutPage.tsx`, `CheckoutResultPage.tsx`, `OrderConfirmationPage.tsx` | Hecha (`feat(storefront)`, sesión 30) |
| 2 | 7 | Políticas de la tienda | `LegalPolicyPage.tsx` | Hecha (`feat(storefront)` `28afe60`) |
| 3 | 8 | Acceso | `features/auth/pages/*` (6 pantallas) | Hecha (`feat(auth)`, sesión 31; registro ya auditado por OpenCode) |
| 3 | 9 | Registro y onboarding (duplicación resuelta: se eliminaron los wrappers de `app/pages`) | `features/auth/pages/Register.tsx`, `features/onboarding/pages/*` | Hecha (`feat(onboarding)` `620078f`) |
| 4 | 10 | Mi tienda | `features/store-settings/**` | Hecha (`feat(store-settings)` `cdb9515`; OpenCode, por indicación) |
| 4 | 11 | Equipo y permisos | `features/team/pages/TeamManagement.tsx` | Hecha (`feat(team)` `b369736`) |
| 4 | 12 | Salud de la app | `features/health/pages/AppHealth.tsx` | Hecha (`feat(health)` `00aee3c`) |
| 5 | 13 | Landing de marketing | `app/pages/MarketingLandingPage.tsx`, `landing/*` | Hecha (`feat(landing)` `84ba1d3`) |
| 5 | 14 | Legal, sin permiso, 404 y sin conexión | `LegalDocumentPage.tsx`, `ForbiddenPage.tsx`, `NotFoundPage.tsx`, `OfflinePage.tsx` | Hecha (`feat(legal)` `0cb8205`, `feat(apoyo)` `8fc1b34`, `8e44eda`, `705fedc`) |
| 5 | 15 | Design System (muestras en vivo de organismos) | `app/pages/DesignSystemShowcase.tsx` | Pendiente |

## Deuda transversal (en paralelo)

- 18 archivos con rejillas propias en el trinquete de `src/test/design-system-guard.test.ts`.
- `src/mocks/panel/DevPanel.tsx` importa `lucide-react` (declarar la excepción o migrar a `Icon`).
- Verificar en navegador a 360, 640, 768, 1024, 1280 y 1536 px (pendiente desde la sesión 26).
