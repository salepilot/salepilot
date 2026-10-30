# OC7: Búsqueda de la tienda (O4, sprint B)

## Auditoría
- **Diagnóstico general:** Requiere optimización. La búsqueda funcionaba con consulta, pero la entrada sin consulta quedaba rota.
- **Puntos de fricción:** `/search` sin `q` mostraba «Resultados para ""»; no había buscador dentro de la página para corregir o repetir; el vacío sin consulta hablaba de resultados de una búsqueda inexistente.
- **Propuesta de mejora (implementada):** título «Todos los productos» cuando no hay `q`; buscador visible que lleva a la consulta; vacío de catálogo propio; se conservan «¿Quisiste decir…?», filtros, orden y paginación.

## Qué se hizo
- El listado sin consulta sigue mostrando el catálogo completo; no se añadió una ruta nueva.

## Archivos clave
- `src/features/storefront/pages/SearchPage.tsx`.

## Deuda pendiente
- `SearchBox` no acepta valor inicial: el buscador de la página aparece vacío (petición a Claude).
- El contador de `CatalogListingLayout` no refleja el cursor (petición a Claude).

## Comandos para verificar
- `npx vitest run src/test/search-did-you-mean.test.tsx src/test/session12c-storefront.test.tsx`.
- `$env:PORT='3210'; npx playwright test e2e/storefront-pages-responsive.spec.ts --project=chromium-desktop` (6/6).

## Decisiones nuevas
- 2026-10-30, `/search` sin consulta es el catálogo completo, no un estado de error ni una búsqueda vacía.
