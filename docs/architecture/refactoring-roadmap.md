# Hoja de ruta de refactorización (Fase 4)

Ids `H-n` = hallazgos de `audit-report.md`. Cada tarea es incremental y compatible; las pruebas se corren al final del plan (regla del proyecto). Orden = orden de ejecución.

| ID | Pri. | Tarea | Módulo / archivos | Patrón | Riesgo | Pruebas | Criterio de aceptación |
|---|---|---|---|---|---|---|---|
| R1 | P0 | Envoltorio `tenantCollection` y migración de repositorios de negocio | `apps/api/src/infrastructure/mongo/`, `modules/*/infrastructure/mongo*Store.ts` (H-1) | Tenant-aware data access | Medio: ~315 consultas; migrar módulo a módulo | Aislamiento por módulo; las pruebas existentes de cada módulo | Ningún `modules/*/infrastructure` usa `Collection` sin el envoltorio salvo colecciones globales declaradas; regla de lint lo impide |
| R2 | P0 | Cobertura de CI para `apps/*` y `packages/*` | `vitest.config.ts`, `.github/workflows/ci.yml` (H-2) | Regression testing | Bajo | CI en verde | Informe de cobertura incluye backend; umbral inicial = valor medido (propuesta ajustable) |
| R3 | P1 | Fronteras por lint en `apps/api` | `apps/api/eslint.config.js` (H-3) | Modular monolith | Bajo | `npm -w apps/api run lint` | domain/application/infrastructure/http y módulos aislados por regla; `controlplane/application/guard.ts` sin Fastify |
| R4 | P1 | Pruebas de `orders`, `plans`, `team`, `cart`, `conversations` | `modules/*/` (H-4) | Permission / entitlement / tenant tests | Bajo | Las propias | Cada módulo: aislamiento, permisos, guardas de plan e idempotencia donde aplique |
| R5 | P1 | Carrito por tienda con lectura del formato antiguo | `src/shared/commerce/hooks.ts` (H-10) | Tenant-aware client storage | Bajo: expand-and-contract | `cart-first-add` y afines | Clave `store_cart_id:<slug>`; si existe la antigua se migra y se borra |
| R6 | P1 | `google.ts` y lectura de imágenes por puerto tipado | `features/auth/model/google.ts`, `features/store-settings/model/appearancePreviewImages.ts` (H-11) | Ports & adapters | Bajo | Pruebas de acceso y de vista previa | Sin `fetch` directo en features fuera de `shared/api` |
| R7 | P2 | Capacidad en el contrato en lugar de `plan !== 'free'`; tipar `PlanFeatures` | `Subscription.tsx:75`, `shared/entitlements/types.ts`, `api/openapi.yaml` (H-8, H-9) | Entitlements | Medio: cambio de contrato aditivo | `billing`, entitlements | Ningún componente compara plan por literal |
| R8 | P2 | Dividir `payments/useCases.ts`, `compose.ts` y los 6 componentes >480 líneas | (H-5, H-12) | Single responsibility | Medio | Pruebas del módulo/pantalla | Archivos <400 líneas sin cambio de comportamiento |
| R9 | P3 | `npm audit`, Lighthouse, entornos y despliegue en CI; limpieza de `reports/`; `en-US`; `noUncheckedIndexedAccess` | (H-15 a H-20) | CI/CD | Bajo | CI | Pipeline con las comprobaciones activas |
| R10 | P1 | Auditoría de patrones de pantalla (1F y `shared/ui`) y correcciones | Panel, tienda, landing y control plane (`src/features/**`, `src/app/**`, `apps/admin/src`) | Pattern-Driven Design (`docs/decisiones.md` 1F) | Medio: cambios de UI; por área y con pruebas de la pantalla | Pruebas de cada pantalla tocada | Un informe por área en `docs/auditorias/R10-<area>.md` con la matriz de evidencia; cada desviación corregida, o aceptada con motivo |
| R11 | P2 | Higiene de documentación y pruebas (H-6, H-7, H-14, H-16) | `CLAUDE.md`, `apps/admin/CLAUDE.md`, `src/test/` | Documentation as code | Bajo | Guarda de ubicación de pruebas nuevas | H-6 y H-7 cerradas; pruebas nuevas junto a su feature; `src/test` solo conserva lo transversal |
| R12 | P3 | Cierre de lo parcial de R9: tsconfig estricto por fases, `en-US` por secciones, Lighthouse en CI | `tsconfig.json`, `src/shared/i18n/locales/en-US`, `.github/workflows/ci.yml` | CI/CD, i18n | Medio | `typecheck`, paridad, CI | Ver «Pendiente» de R9 |

## Cambios que requieren migración o cambio incompatible
- R5: `localStorage` (expand-and-contract, sin pérdida de carritos).
- R7: campo nuevo y aditivo en el contrato; no se elimina el existente hasta migrar el front.
- Ninguna tarea toca el esquema de Mongo ni borra datos.

## Fases posteriores
Fase 5 = R1…R9 en ese orden, un commit por tarea al cerrar su plan. Fase 6 = `refactoring-validation.md` con typecheck, lint, pruebas por módulo y la suite completa (con autorización).

## Estado de la Fase 5
| ID | Estado | Nota |
|---|---|---|
| R1 | Hecho (2026-11-21), commits `a5d0272`, `d8b94fb` y `91944c7` | `tenantIsolation.test.ts` 56/56 y la suite completa de la API (34 archivos, 605 pruebas) en verde contra Atlas tras corregir el filtro de los upserts. Las pruebas usan `TEST_MONGODB_URI` (o `MONGODB_URI` del `.env`) y, si el binario nativo de argon2 no carga, un sustituto de `node:crypto` solo en pruebas. Decisión: `docs/backend/decisiones.md`, «R1». |
| R2 | Hecho (2026-11-21) | `apps/admin` (83/70/77/88), `packages/auth-rbac` (94/95/83/97) y `apps/api` (88/77/92/90, medido con la suite completa) con umbral = valor medido. Decisión: `docs/backend/decisiones.md`, «R2». |
| R3 | Hecho (2026-11-21) | 15 violaciones reales corregidas; reglas y excepción aceptada en `docs/backend/decisiones.md`, «R3». Pruebas de los módulos tocados en verde (188). |
| R4 | Hecho (2026-11-21) | 40 pruebas nuevas en 5 archivos `isolation.test.ts`; 161 pruebas de los módulos en verde. Dos comportamientos sin guarda de plan (equipo y tienda pública) quedaron como decisiones fijadas por prueba. |
| R5 | Hecho (2026-11-21), `f0ba821` | Clave `store_cart_id:<slug>` con migración; retirar la lectura antigua ~7 días tras desplegar (PROPUESTA ajustable). |
| R6 | Hecho (2026-11-21), `103ab1b` | Puertos `requestMockGoogleStart` y `readLocalBlob` en `shared/api`; sin `fetch` en `src/features`. |
| R7 | Hecho (2026-11-21) | `Subscription.capabilities` (aditivo) y `PlanFeatures`/`PlanLimits` tipados desde el contrato; 0 comparaciones `plan ===`/`!==` por literal en `src`. Cambio de comportamiento: `canCancel` también con `past_due` (el servidor ya lo aceptaba) y `canReactivate` solo con plan de pago y cancelación programada (antes se mostraba también con `canceled` y el servidor respondía 409). Pendiente menor: `REQUIRED_PLAN.pro` en `isFeatureGated` y `PlanGateModal.tsx:20` deducen el plan requerido por texto; leer `requiredPlan` del 402 del servidor. |
| R8 | Hecho (2026-11-21), `2cec430` (front) y el de `payments`/`compose` (API) | 6 componentes del front (de 494-587 a 270-389 líneas) y `payments/useCases.ts` (796→7, repartido en 6 archivos ≤246) y `compose.ts` (669→69, más `src/compose/`). Quedan >400 líneas, fuera de alcance: `testing/harness.ts` (784), `conversations/application/useCases.ts` (497), `catalog/application/useCases.ts` (493), `shared/errors.ts` (480) y 5 archivos de prueba. |
| R9 | Hecho en parte (2026-11-21) | Hecho: `msw` a `devDependencies` (dist sin msw), `npm audit --omit=dev --audit-level=high` en CI (0 vulnerabilidades), `TODO_PANEL.md` apunta a `docs/pendientes.md`, `docs/pendientes.md` actualizado y prueba de paridad `en-US` con tope. **Pendiente, con motivo:** `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` (86 errores cada uno, sobre el umbral de 80; por fases, lista en `docs/decisiones.md`); `en-US` (faltan 4.704 de 5.513 claves, no se carga en ejecución; por secciones); Lighthouse en CI (falta `@lhci/cli` y subir a `filesystem`); entornos y despliegue (no existe despliegue; no se automatiza sin autorización expresa); `reports/` se queda versionado (son informes escritos a mano, no salida generada). |
| R10 | Auditoría estática hecha por área; recorrido en navegador **pendiente** | El recorrido real (6 anchos, cada control, temas) exige Chrome conectado (`mcp__claude-in-chrome__*`): no había ninguno conectado al cerrar la sesión. Lo que no se pudo comprobar queda marcado en cada informe. |
| R11 | H-6 y H-7 ya estaban resueltas en esta rama (sin placeholders en `CLAUDE.md`; existe `apps/admin/CLAUDE.md`). H-14: pendiente (208 pruebas en `src/test`, 0 junto a las features). | |
| R12 | Pendiente | Detalle en R9. |
