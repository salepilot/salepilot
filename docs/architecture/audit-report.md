# Informe de auditoría arquitectónica (Fase 1)

> **Estado: cerrado (R12, 2026-11-22).** Documento de referencia histórica de la refactorización; no es trabajo abierto. El seguimiento vigente está en `docs/pendientes.md`.

Fecha: 2026-11-21 · Base auditada: `origin/main` (`13c3d0e`, merge del PR #5) mediante worktree `../salepilot-main-audit` · Rama de trabajo: `feat/plantillas-paginas-sistema` (2 commits por delante, 83 por detrás de main).
Alcance de la fase: diagnóstico. No se modificó código funcional ni documentos de instrucciones.

## 0. Alcance y límites

| Superficie | Estado |
|---|---|
| Front del panel/tienda (`src/`, ~995 archivos TS/TSX) | Inspección estática y búsquedas dirigidas; `typecheck` y `lint` ejecutados sobre la rama de trabajo |
| Backend `apps/api` en main (182 archivos fuente, 33 de prueba, 13 módulos) | Estructura, dependencias entre módulos, pureza del dominio, aislamiento por tenant (muestreo), CI. Sin ejecutar pruebas |
| Control plane `apps/admin` (119 archivos) | Solo inventario; revisión detallada pendiente |
| Paquetes `packages/{auth-rbac,contract,ui}` | Solo inventario |
| Contrato `api/openapi.yaml` (~11 k líneas) | Revisión parcial |
| Recorrido en navegador a 6 anchos, e2e, rendimiento, cobertura real | **No realizado** |
| `typecheck`/`lint`/pruebas sobre main y `apps/api` | **No ejecutados** (no hay `node_modules` en el worktree; la suite completa requiere autorización) |

Estado de PR en GitHub (`gh pr list --state all`): 5 PR, **todos fusionados**, ninguno abierto. El backend y `apps/admin` entraron con los PR #4 y #5 (18 y 19-nov). La rama de trabajo no los tiene todavía.

## 1. Arquitectura actual

- Monorepo con workspaces de npm: front en la raíz (`src/`), `apps/api`, `apps/admin`, `packages/auth-rbac`, `packages/contract`, `packages/ui`.
- Front: SPA React 19 + TypeScript estricto + Vite 8, Tailwind 4, TanStack Query, RHF + Zod, i18next. Capas `app → features → shared` aplicadas por ESLint (`boundaries`) y por `src/test/architecture.test.ts`. Cada feature tiene su capa `api/` de acceso a datos (código de cliente).
- Backend: Fastify 5 + driver oficial de MongoDB + Zod + Ajv, validación compilada desde `api/openapi.yaml`. Módulos por dominio (`auth, bot, cart, catalog, channels, contacts, controlplane, conversations, orders, payments, plans, store, team`), cada uno con `domain / application / infrastructure / http`. Raíz de composición única (`src/compose.ts`, 669 líneas). Infraestructura transversal en `src/infrastructure` (crypto, files, http, jobs, mongo, rateLimit).
- Contrato único `api/openapi.yaml` → tipos generados en `packages/contract`; el CI comprueba que no haya deriva.
- CI (`.github/workflows/ci.yml`): detecta cambios por parte del monorepo; typecheck, lint, vitest con cobertura y Playwright; job de contrato. Workflows adicionales de Claude. Sin despliegue, IaC ni observabilidad visibles en el repo (hosting declarado: Railway).

## 2. Patrones

### Correctamente implementados
- **Modularidad del backend**: ninguna importación entre módulos (`modules/A → modules/B`) en el análisis; el dominio solo usa `node:crypto` (sin Mongo, Fastify ni infraestructura); la capa de aplicación solo importa Fastify en un punto (`controlplane/application/guard.ts`).
- **Arquitectura por capas del front** con doble guarda (lint + prueba).
- **Contrato y tipos**: tipos generados, sin deriva comprobada en CI; backend y front prohíben `any`, `@ts-ignore` y `console.log` (el análisis solo encontró 1 `any` en `shared/api/events.ts:27`; el backend no tiene ninguno).
- **Entitlements y guardas de plan en servidor**: `plans/application/service.ts` expone guardas (402 `trial_expired`, `feature_not_in_plan`, `plan_limit_reached`) para el resto de módulos; sin comparaciones de plan por literal en el backend. En el front, entitlements centralizados en `shared/entitlements`.
- **Multi-tenant en datos**: 46 de 94 índices creados empiezan por `tenantId` (el resto son colecciones globales o claves únicas); las consultas de catálogo, carrito, bot y checkout revisadas filtran por `tenantId` o usan `_id: tenantId`.
- **Seguridad de pagos y webhooks**: `timingSafeEqual` y firma en `payments` y `channels`; idempotencia en checkout y en `outbound`; limitador de tasa persistente en Mongo (`mongoRateLimiter`).
- **Trabajos programados** con bloqueo y estado (`infrastructure/jobs`), expuestos por `POST /internal/jobs/:name`.
- **Almacenamiento del navegador** acotado a ids opacos con caducidad; i18n obligatorio por lint.

### Parcialmente implementados
- **Aislamiento por tenant**: depende de que cada repositorio añada el filtro a mano (315 llamadas a colecciones). No hay un envoltorio de colección con alcance de tenant que lo imponga ni una prueba de aislamiento por módulo; solo se encontró una prueba explícita (`catalog.test.ts:359`, aislamiento por host).
- **Frontera de módulos**: se cumple, pero solo por convención. El `eslint.config.js` de `apps/api` únicamente prohíbe importar del front; no declara fronteras entre módulos ni entre capas (no usa `boundaries`).
- **Pruebas del backend**: 33 archivos para 13 módulos; módulos sensibles con 1 prueba (`orders`, `plans`, `team`, `conversations`, `bot`, `cart`). La cobertura de `vitest` del CI solo incluye `src/features/**` y `src/shared/lib/**`: **no mide `apps/api`**.
- **Facturación**: el módulo `plans` y `payments` existen, pero dunning, prorrateo y reconciliación no se han verificado.
- **Observabilidad**: existe la feature `health` y el requestId en errores; sin tracing ni registro centralizado visibles.

### Ausentes o no verificados
- IaC, despliegue automatizado, entornos separados en CI, backup y recuperación ante desastres.
- Pruebas de contrato servidor↔OpenAPI más allá del CI de deriva de tipos.
- Unit of Work explícito (se usan transacciones "solo donde la consistencia lo exige"; no auditado).

## 3. Hallazgos

| ID | Sev. | Hallazgo | Evidencia |
|---|---|---|---|
| H-1 | Alto | El aislamiento por tenant en el backend se apoya en disciplina manual: ~315 consultas sin envoltorio que obligue a incluir `tenantId`, y una sola prueba de aislamiento. Una consulta olvidada filtraría datos entre empresas. | `apps/api/src/modules/*/infrastructure/mongo*Store.ts`; `catalog/http/catalog.test.ts:359` |
| H-2 | Alto | La cobertura de CI no incluye `apps/api` ni `apps/admin`; los umbrales del 80 % aplican solo a `src/features/**` y `src/shared/lib/**` (y el PR #4 bajó `shared/lib` al 70 %). | `vitest.config.ts:12-19`; PR #4 |
| H-3 | Medio | Sin fronteras de arquitectura aplicadas en el backend: nada impide que un módulo importe los internos de otro o que `domain` importe `infrastructure`. Hoy se cumple, pero sin guarda. | `apps/api/eslint.config.js:21-34` |
| H-4 | Medio | Módulos con poca cobertura de pruebas en áreas de riesgo: `orders` (8 archivos, 1 prueba), `plans` (7, 1), `team` (8, 1), `cart` (9, 1), `conversations` (9, 1). | conteo por módulo |
| H-5 | Medio | Archivos con muchas responsabilidades: `payments/application/useCases.ts` (796 líneas), `compose.ts` (669), `conversations/application/useCases.ts` (497), `catalog/application/useCases.ts` (493), `shared/errors.ts` (480). | `wc -l` |
| H-6 | Medio | Instrucciones principales con placeholders: el `CLAUDE.md` raíz de main conserva 6 líneas de marcador (`<una app \| monorepo…>`, `<SPA \| SSR…>`, dominios, mapa de superficies, librerías). La decisión ya está tomada de hecho (monorepo, SPA) y `apps/api/CLAUDE.md` sí está completo. | `CLAUDE.md:4-8` en main |
| H-7 | Medio | No hay `CLAUDE.md` en `apps/admin` y su documentación de decisiones no se auditó; el control plane (superadministración) concentra permisos sensibles. | `apps/admin/` |
| H-8 | Medio | Verificación de plan por literal en el front: `subscription.plan !== 'free'`. Es UX, no acceso, pero es el patrón que la regla 5.2 prohíbe. | `src/features/billing/pages/Subscription.tsx:75` |
| H-9 | Medio | Tipado débil de capacidades en el front: `PlanFeatures`/`PlanLimits` con firma de índice y `plan: PlanId \| string`. | `src/shared/entitlements/types.ts` |
| H-10 | Medio | Carrito de la tienda con clave global `store_cart_id`, sin tienda. Riesgo bajo con un origen por tienda; relevante con dominios propios o puertos compartidos en local. | `src/shared/commerce/hooks.ts:11,196` |
| H-11 | Medio | `fetch` directo en features, fuera del cliente tipado (Google OAuth y lectura de imágenes del editor). | `features/auth/model/google.ts:39`; `features/store-settings/model/appearancePreviewImages.ts:8` |
| H-12 | Medio | Componentes grandes en el front: `BotEditorPage` 584, `PlatformPreview` 582, `ProductDetailPage` 566, `CheckoutPage` 508, `AppearanceEditorSidebar` 504, `Layout` 488. | `wc -l` |
| H-13 | Medio | Rama de trabajo desfasada: 83 commits por detrás de main; `docs/decisiones.md` de la rama tiene las secciones 1 a 1F duplicadas y una fila P14 truncada (artefacto de fusión). **En main no ocurre** (una sola sección 1F). Se corrige al actualizar la rama. | `docs/decisiones.md` en la rama |
| H-14 | Bajo | Pruebas del front centralizadas en `src/test` (169 de 177 archivos), no junto a cada feature. | `src/test/` |
| H-15 | Bajo | `tsconfig` del front con `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes` apagados. | `tsconfig.json:27-28` |
| H-16 | Bajo | `reports/` y `research_notes/` versionados junto al código; `TODO_PANEL.md` y `docs/pendientes.md` duplican seguimiento. | `git ls-files` |
| H-17 | Bajo | `msw` en `dependencies` (se excluye del build por plugin; verificar bundle). | `package.json` |
| H-18 | Bajo | CI sin `npm audit`, sin Lighthouse ni despliegue, sin entornos. | `.github/workflows/ci.yml` |
| H-19 | Bajo | `en-US` incompleto frente a `es-CO`. | `src/shared/i18n/locales/` |
| H-20 | Bajo | `docs/pendientes.md` cita `@ts-nocheck` en `mocks/validator.ts` y `any` en `mocks/browser.ts`: ya no se encuentran en la rama. Actualizar. | `docs/pendientes.md` |

### Resueltos respecto a la primera lectura
- Placeholders y `pnpm` en `apps/api/CLAUDE.md`: resueltos en main (npm workspaces, Fastify, MongoDB, Railway).
- Ausencia de backend: era un error de alcance (rama desfasada); el backend existe en main.

### Riesgos
1. Fuga entre tenants por una consulta sin filtro, sin red de seguridad estructural (H-1).
2. Regresiones silenciosas en backend por cobertura no medida en CI (H-2, H-4).
3. Trabajar sobre una rama desfasada genera conflictos y decisiones sobre documentos ya corregidos (H-13).

## 4. Instrucciones y documentación

- Coherentes con la arquitectura objetivo: reglas de capas, servidor como fuente de verdad del plan, `tenantId` desde token o dominio, idempotencia, firma de webhooks, errores uniformes.
- A corregir (Fase 3, tras confirmación): placeholders del `CLAUDE.md` raíz (H-6); falta de `CLAUDE.md` en `apps/admin` (H-7); la regla «leer solo CLAUDE.md, decisiones y la última sesión» limita auditorías de arquitectura; añadir en `apps/api/CLAUDE.md` la regla de repositorios con alcance de tenant (H-1) y fronteras de módulos por lint (H-3).
- No se modificó ningún documento en esta fase.

## 5. Orden de refactorización propuesto

| Prioridad | Acción | Migración / cambio incompatible |
|---|---|---|
| P0 | Actualizar la rama con `origin/main` (resuelve H-13) o rebasar el trabajo propio sobre main | No |
| P0 | Envoltorio de colección con alcance de tenant + prueba de aislamiento por módulo (H-1) | No; adopción gradual módulo a módulo |
| P0 | Incluir `apps/api` y `apps/admin` en cobertura y CI (H-2) | No |
| P1 | Fronteras de módulos y capas por lint en `apps/api` (H-3) | No |
| P1 | Reforzar pruebas de `orders`, `plans`, `team`, `cart`, `conversations` (H-4) | No |
| P1 | Resolver placeholders y crear `CLAUDE.md` de `apps/admin` (H-6, H-7) | No |
| P1 | Carrito por tienda (H-10) y `fetch` directo por puerto tipado (H-11) | Sí en `localStorage`: expand-and-contract |
| P2 | Sustituir comparación de plan por capacidad del contrato (H-8, H-9) | Posible cambio de contrato |
| P2 | Dividir `payments/useCases.ts`, `compose.ts` y componentes grandes (H-5, H-12) | No |
| P3 | `npm audit`, Lighthouse, entornos y despliegue en CI; limpieza de `reports/`; `en-US`; tsconfig estricto (H-15 a H-19) | No |

## 6. Pendiente de comprobar

- Ejecución de typecheck, lint y pruebas de `apps/api`, `apps/admin` y `packages/*` en main.
- Revisión de `apps/admin` y `packages/auth-rbac` (RBAC y control plane).
- Transacciones y Unit of Work, dunning, prorrateo y reconciliación de pagos.
- Todas las consultas de Mongo (solo se revisó una muestra de 8 más el conteo global).
- Recorrido en navegador a 360–1536 px, e2e y rendimiento.
