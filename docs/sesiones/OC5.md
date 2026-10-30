# OC5: Inicio de la tienda (O4, sprint B)

## Auditoría
- **Diagnóstico general:** Requiere optimización. La portada tenía toda la información, pero con rejillas propias y tarjetas que podían salir vacías.
- **Puntos de fricción:** categorías 2→3→4→6 y políticas 1→2→3 fuera de las recetas; `PolicyHighlight` con título y cuerpo vacío si el negocio no escribió la política; no había acceso directo a todo el catálogo desde destacados; «N artículos» podía leerse como total con paginación.
- **Propuesta de mejora (implementada):** `RESPONSIVE_GRID.catalog` y `plans`; tarjetas de política solo con texto; «Ver todos los productos» a `/search` y contador «Mostrando N».

## Qué se hizo
- Portada con hero, categorías, destacados, políticas, vacío y error con reintento; sin consultas nuevas.

## Archivos clave
- `src/features/storefront/pages/StorefrontHome.tsx`, `e2e/storefront-pages-responsive.spec.ts`.

## Deuda pendiente
- «Ver todos» recae en `/search` sin `q` (catálogo completo); no hay ruta propia de catálogo.
- El contador de `CatalogListingLayout` sigue sin distinguir páginas cargadas (petición a Claude).

## Comandos para verificar
- `npx vitest run src/test/session12c-storefront.test.tsx src/test/storefront-medium-priority.test.tsx src/test/storefront-high-priority.test.tsx`.
- `$env:PORT='3210'; npx playwright test e2e/storefront-pages-responsive.spec.ts --project=chromium-desktop` (6/6).

## Decisiones nuevas
- 2026-10-30, la portada no inventa rejillas ni muestra políticas vacías; «Ver todos» usa la búsqueda sin consulta como catálogo completo.
