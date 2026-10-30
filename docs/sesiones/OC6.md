# OC6: Categoría de la tienda (O4, sprint B)

## Auditoría
- **Diagnóstico general:** Saludable con una salida confusa cuando la categoría está vacía.
- **Puntos de fricción:** el vacío sin filtros ofrecía «Limpiar filtros», que no hacía nada; el botón de categoría inexistente iba solo con texto; orden y filtros creaban una entrada de historial por clic; «Limpiar filtros» descartaba `q`, `sort` y los flags `?mock=`.
- **Propuesta de mejora (implementada):** vacío real (ir al inicio) separado del vacío por filtros; icono en el botón; `replace` en sort/filtros; limpiar conserva búsqueda, orden, categoría y flags.

## Qué se hizo
- Se mantienen carga, error con reintento, facets, paginación y foco del `h1`; el hook de URL es compartido con búsqueda.

## Archivos clave
- `src/features/storefront/pages/CategoryPage.tsx`, `src/features/storefront/hooks/useListingSearchParams.ts`.

## Deuda pendiente
- `FiltersPanel` muestra los chips como `clave: valor` sin traducir y usa un botón crudo (petición a Claude, `shared/ui`).

## Comandos para verificar
- `npx vitest run src/test/storefront-medium-priority.test.tsx src/test/session12c-storefront.test.tsx`.
- `$env:PORT='3210'; npx playwright test e2e/storefront-pages-responsive.spec.ts --project=chromium-desktop` (6/6).

## Decisiones nuevas
- 2026-10-30, un filtro no es una pantalla nueva: se actualiza la URL con `replace` y se conservan los flags de desarrollo.
