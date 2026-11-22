# Validación de la refactorización (Fase 6)

Fecha: 2026-11-21 · Rama: `feat/plantillas-paginas-sistema` · Estado de las tareas: `docs/architecture/refactoring-roadmap.md`.

Este documento solo recoge lo que se ejecutó y su resultado. Lo que no se pudo ejecutar está en «No verificado», sin mezclarlo con lo verificado.

## 1. Resultado por comprobación

| Comprobación | Resultado | Cuándo / cómo |
|---|---|---|
| `npm run typecheck` (front, admin, api, auth-rbac, ui) | Sin errores | Tras cada tarea y tras la ola 2 |
| `npm run lint` (`--max-warnings 0`, 5 paquetes) | Sin errores ni advertencias | Tras la ola 2 (se retiró una directiva `eslint-disable` sin uso) |
| Fronteras de `apps/api` (R3) | 15 violaciones reales corregidas; un archivo con 5 violaciones a propósito las disparó todas | `eslint-plugin-boundaries` + `apps/api/eslint-resolver.cjs` |
| Aislamiento por tenant (R1), `tenantIsolation.test.ts` | 56 de 56 | Contra Atlas, base temporal |
| Suite completa de la API tras R8 | **39 archivos, 646 pruebas en verde** | `npx vitest run --coverage` en `apps/api` |
| Suite completa de la API sobre el árbol final (tras la ola 2) | **41 archivos, 663 pruebas**: 661 pasan en la última corrida; las 2 restantes (`charges.test.ts`, webhook) agotan el tiempo (120 s) por la latencia de Atlas bajo 2 workers y **pasan en serie** (69 de 69 con `orders`, `charges` y `refunds` a `--maxWorkers=1`) | `npx vitest run --coverage` |
| Cobertura de `apps/api` | tras R8: 88,55 / 77,23 / 92,12 / 90,25; **árbol final: 88,71 / 77,35 / 92,28 / 90,42** (umbral 88/77/92/90, cumplido) | `--coverage --coverage.reportOnFailure=true` |
| Pruebas de `orders`, `plans`, `team`, `cart`, `conversations` (R4) | 10 archivos, 161 pruebas (40 nuevas de aislamiento, permisos, plan e idempotencia) | Contra Atlas |
| `apps/admin` | 88 pruebas; cobertura 85,33 / 71,54 / 78,54 / 90,14 (umbral 83/70/77/88) | `npx vitest run --coverage` |
| `packages/auth-rbac` | 13 pruebas; cobertura 94,73 / 95 / 83,33 / 97,22 (umbral 94/95/83/97) | `npx vitest run --coverage` |
| Anti-CSRF del control plane (lógica) | 6 de 6, sin base de datos (`csrf.unit.test.ts`) | Fastify mínimo con el guard compuesto |
| Front, ola 1 de R10 | 132 de 133 archivos; el fallo (paridad de `en-US`) se corrigió traduciendo las 39 claves nuevas | `vitest` por filtros de área |
| Front, ola 2 de R10 | **141 archivos, 1.532 pruebas en verde** (incluye guarda del Design System, paridad de i18n, router, axe en la landing) | `vitest` por filtros de área |
| `npm audit --omit=dev --audit-level=high` | 0 vulnerabilidades | Local y paso de CI |
| `npm run build` y `npm run build:admin` | Correctos; `dist` del front sin `msw` ni `mockServiceWorker` | Local |
| Contrato sin deriva (`npm run gen:api`) | Sin deriva tras R7 y la ola 2 | Comparación de `schema.d.ts` |

## 2. Cobertura de las propiedades pedidas en el criterio de aceptación

| Propiedad | Evidencia |
|---|---|
| Tenants aislados | R1: envoltorio `tenantCollection` + lint que impide `db.collection` directo + prueba de aislamiento por módulo (28 colecciones) + pruebas HTTP de aislamiento en 5 módulos (R4) |
| Entitlements centralizados, sin `plan ===` por literal | R7: `Subscription.capabilities` del servidor; 0 coincidencias de `plan ===`/`!==` en `src`; rutas y menú desde una sola tabla de permisos (`src/app/router/access.ts`, ola 2) |
| Módulos con responsabilidades claras | R3 (fronteras por lint) y R8 (`payments/useCases` 796→7 líneas en 6 archivos ≤246; `compose.ts` 669→69 más `src/compose/`; 6 componentes del front <400 líneas) |
| Integraciones desacopladas | Sin cambios de esta fase: ya estaban tras puertos/adaptadores; `controlplane` declara sus propios puertos (R3) |
| Permisos | RBAC con `can()` y tabla única de acceso (ola 2); pruebas de roles en 5 módulos (R4) |
| CI | R2 (cobertura de `apps/*` y `packages/*`), R9 (`npm audit`, `build:admin`) |
| Funcionalidad existente operativa | Suite de la API completa en verde tras R8; 1.532 pruebas del front de las áreas tocadas en verde |

## 3. No verificado (con motivo)

1. **Pruebas de la API contra Atlas bajo carga.** Con 3 workers, Atlas M0 (red remota) agota el tiempo de algunas pruebas largas o con ventana de tiempo (`orders` anonimización, `refunds` 30/hora, `charges` 300 eventos/minuto y webhook); en serie pasan todas. Se corrigieron dos pruebas reales de la ola 2: el límite de `verify-code` (desfase de uno) y el día de las métricas en `tenants.test.ts` (UTC en vez de Bogotá: fallaba entre las 7 pm y la medianoche). Para una validación sin ruido: `mongod` local (instalar `vc_redist.x64`) o `--maxWorkers=1`. El 2026-11-21 se borraron, con tu autorización, 14 bases `pagos_<hex>` huérfanas que llenaban el cupo de 500 colecciones.
2. **Suite completa del front (`npm test`).** No se ejecutó: según las reglas del proyecto solo se corre con autorización expresa. Se ejecutaron por filtros las pruebas de todas las áreas tocadas (141 archivos).
3. **Recorrido real en navegador** (6 anchos, cada control, contraste, temas, lector de pantalla, orden de foco): no hubo Chrome conectado. Cada informe `docs/auditorias/R10-*.md` marca lo no comprobado.
4. **E2E (Playwright) y Lighthouse:** no se ejecutaron. Lighthouse no está en el CI (falta `@lhci/cli` y pasar `upload` a `filesystem`).
5. **Despliegue y entornos:** no existen; no se automatiza sin autorización expresa. Las plantillas de cabeceras de producción del admin se generan pero no se aplican a ningún hosting.
6. **Rendimiento:** sin mediciones nuevas.

## 4. Riesgos conocidos y deuda aceptada

- `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`: 86 errores cada uno; por fases (R12).
- `en-US`: faltan 4.691 de 5.513 claves; la prueba de paridad impide que crezca (toda clave nueva de es-CO se traduce en el mismo trabajo).
- Control plane: alta y recuperación de MFA (servidor), duplicados `apps/admin` ↔ `src/shared` (a `packages/ui`, tamaño L) y la cabecera anti-CSRF aún no declarada en `api/openapi.yaml`.
- TI-31: alinear `legal.ts` con `docs/legal/README.md` (conjunto B) es una decisión legal sin tomar.
- Cambios de comportamiento a tener presentes: `canCancel`/`canReactivate` (R7); agent y viewer ven Canales, Equipo y Plan en el menú (coherente con `x-roles` del servidor); un 503 aislado ya no reemplaza toda la app.

## 5. Para repetir la validación

```
npm run typecheck && npm run lint
cd apps/api && npx vitest run --coverage          # requiere TEST_MONGODB_URI (o MONGODB_URI del .env) con colecciones libres
cd apps/admin && npx vitest run --coverage
npm audit --omit=dev --audit-level=high
npm run build && npm run build:admin
```
