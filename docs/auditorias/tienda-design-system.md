# Auditoría del Design System — Tienda pública

- **Fecha:** 2026-10-29
- **Alcance:** solo la superficie TIENDA (`src/features/storefront/**`, `src/shared/ui/commerce/**` y los átomos/moléculas de `src/shared/ui/**` que consume).
- **Fuentes de contexto:** `CLAUDE.md` y `docs/decisiones.md`.
- **Objetivo:** verificar si cada pantalla de la tienda consume átomos y moléculas globales; crear los que faltaban en su carpeta global y registrarlos en la página del Design System con vista en vivo.
- **Fuera de alcance:** panel, contrato OpenAPI, reglas de negocio y backend.

## 1. Resumen ejecutivo

La tienda **consumía parcialmente** el Design System. Los organismos de comercio (`ProductCard`, `ProductGrid`, `CartLines`, `CartSummary`, `FiltersPanel`, `StoreFooter`, `ProductGallery`…) sí usaban átomos, pero **las páginas envolvían esos organismos con bloques escritos a mano**: hero, tarjetas de categoría, badges de disponibilidad, tabla de especificaciones, estado vacío de búsqueda, aviso de conflicto del carrito y formulario de opciones del checkout. También había componentes globales **placeholder** que no cumplían accesibilidad (`CartIndicator` sin interacción, `Breadcrumbs` con `<a>` que recargaba la SPA, `DeliveryMethodOption`/`PaymentMethodOption` con `div onClick`, `Header` con `console.log`).

Tras esta auditoría, las 6 pantallas del recorrido de compra (inicio, categoría, búsqueda, ficha, carrito y checkout) consumen átomos/moléculas globales para toda pieza visual repetible. La tienda ya no compone pantallas completas dentro de la feature: el listado y el estado no disponible viven en `shared/ui/commerce`. La página del Design System también quedó migrada al catálogo i18n; no quedan fases pendientes del plan.

## 2. Hallazgos y resolución

| # | Hallazgo (antes) | Ubicación | Impacto | Resolución |
|---|---|---|---|---|
| 1 | Hero con `<section>` y `<button>` propios; grid de categorías con `<button>` propio; políticas en tres bloques repetidos | `pages/StorefrontHome.tsx` | Estilos y estructura duplicados; no reutilizable | `HeroBanner` (organismo), `CategoryCard` y `PolicyHighlight` (moléculas), `Button` y `Card` (átomos) |
| 2 | Badge de disponibilidad dibujado a mano (dos variantes de `<span>`) | `pages/ProductDetailPage.tsx` | Dos fuentes de verdad para el mismo estado | `AvailabilityBadge` (átomo) con variantes y punto de color |
| 3 | Tabla de especificaciones HTML propia | `pages/ProductDetailPage.tsx` | No usa la tabla accesible del DS | `ProductSpecifications` (molécula) sobre `Table`/`TableBody`/`TableCell` |
| 4 | Extractos de políticas repetidos en la ficha | `pages/ProductDetailPage.tsx` | Duplicado del bloque del inicio | `PolicyHighlight` con variante `inline` |
| 5 | Estado vacío de búsqueda completo escrito en la página | `pages/SearchPage.tsx` | Duplicado y difícil de mantener | `SearchEmptyState` (molécula), conserva el enlace «¿Quisiste decir…?» |
| 6 | Aviso 409 del carrito con estructura y colores propios | `pages/CartPage.tsx` | Sin patrón común de alertas | `AlertBanner` (molécula base) con `role="alert"` y acciones |
| 7 | `OptionCardGroup` duplicado dentro de la feature; `DeliveryMethodOption` y `PaymentMethodOption` globales eran `div onClick` sin radio | `features/storefront/components/OptionCardGroup.tsx`, `shared/ui/commerce/molecules/` | Dos implementaciones y una inaccesible | `OptionCardGroup` global con radios nativos, `fieldset`/`legend`, carga, vacío y error. Se retiraron los dos placeholders |
| 8 | `Header` global era un placeholder con `console.log` y no se usaba; la cabecera real estaba escrita en `StorefrontRoot` | `shared/ui/commerce/organisms/Header.tsx`, `components/StorefrontRoot.tsx` | Viola la prohibición de `console.log`; duplica `SearchBox`, `CartIndicator` y `CategoryMenu` | `StoreHeader` (organismo) compuesto con `StoreLogo`, `IconButton`, `CartIndicator`, `SearchBox` y `CategoryMenu` |
| 9 | `CartIndicator` solo mostraba texto, sin botón ni foco | `shared/ui/commerce/molecules/CartIndicator.tsx` | No navegable por teclado | Ahora es un botón de 44 px con contador y estado `aria-live` |
| 10 | `Breadcrumbs` usaba `<a href>` | `shared/ui/commerce/molecules/Breadcrumbs.tsx` | Recarga completa de la SPA; sin `aria-current` | Usa `Link`, envuelve en varias líneas y marca la página actual |
| 11 | `StoreLogo` vivía en la feature | `features/storefront/components/StoreLogo.tsx` | Componente de marca no reutilizable | `StoreLogo` (átomo) en `shared/ui/commerce/atoms` |
| 12 | `<img>` y botones propios en carrito y mini-carrito | `CartLines.tsx`, `components/MiniCartDrawer.tsx` | Sin fallback de imagen ni área táctil garantizada | `ProductImage`, `IconButton` y `Button` |
| 13 | Checkbox de términos escrito a mano | `pages/CheckoutPage.tsx` | Sin el estado visual ni el foco del DS | `Checkbox` (átomo) con `register` de RHF |
| 14 | Tarjeta de producto con `article` clicable y un `<button>` interno | `shared/ui/commerce/organisms/ProductCard.tsx` | Interacción solo con ratón; dos destinos en el mismo elemento | Imagen y título son `Link`; «Ver opciones» es `Button` |
| 15 | Estado vacío del carrito dibujado a mano (icono, `h1` y botón) | `pages/CartPage.tsx` | Duplicaba el patrón de estado vacío | `EmptyState` con `headingLevel="h1"` y `headingRef` para el foco de ruta |

### Hallazgos no resueltos (organismos y pantallas)

No quedan pantallas compuestas dentro de la feature. `StoreUnavailable` se conserva solo como envoltorio de la tienda para conectar el título y el foco de la ruta con el organismo global `StoreUnavailableState`; el listado se movió a la plantilla global `CatalogListingLayout`.

## 3. Componentes globales creados o actualizados

| Componente | Capa | Archivo | Registrado en el DS |
|---|---|---|---|
| `AvailabilityBadge` (reescrito) | Átomo | `shared/ui/commerce/atoms/AvailabilityBadge.tsx` | Sí |
| `StoreLogo` (movido a global) | Átomo | `shared/ui/commerce/atoms/StoreLogo.tsx` | Sí |
| `ProductImage` (nueva proporción `free`) | Átomo | `shared/ui/commerce/atoms/ProductImage.tsx` | Sí |
| `IconButton` (ahora `forwardRef`) | Molécula | `shared/ui/molecules/IconButton.tsx` | Ya existía |
| `OptionCardGroup` (nuevo) | Molécula | `shared/ui/commerce/molecules/OptionCardGroup.tsx` | Sí |
| `SearchEmptyState` (nuevo) | Molécula | `shared/ui/commerce/molecules/SearchEmptyState.tsx` | Sí |
| `CategoryCard` (nuevo) | Molécula | `shared/ui/commerce/molecules/CategoryCard.tsx` | Sí |
| `PolicyHighlight` (nuevo) | Molécula | `shared/ui/commerce/molecules/PolicyHighlight.tsx` | Sí |
| `ProductSpecifications` (nuevo) | Molécula | `shared/ui/commerce/molecules/ProductSpecifications.tsx` | Sí |
| `AlertBanner` (nuevo) | Molécula | `shared/ui/molecules/AlertBanner.tsx` | Sí |
| `EmptyState` (nivel de título y foco configurables) | Molécula | `shared/ui/molecules/EmptyState.tsx` | Sí |
| `Breadcrumbs` (corregido) | Molécula | `shared/ui/commerce/molecules/Breadcrumbs.tsx` | Sí |
| `CartIndicator` (corregido) | Molécula | `shared/ui/commerce/molecules/CartIndicator.tsx` | Sí |
| `StoreHeader` (nuevo, sustituye el placeholder) | Organismo | `shared/ui/commerce/organisms/StoreHeader.tsx` | Referenciado en el inventario |
| `HeroBanner` (nuevo) | Organismo | `shared/ui/commerce/organisms/HeroBanner.tsx` | Referenciado en el inventario |
| `CheckoutSummary` (movido a global; sin sumas en el front) | Organismo | `shared/ui/commerce/organisms/CheckoutSummary.tsx` | Sí (estados en vivo) |
| `MiniCartDrawer` (movido a global; sobre `Sheet`) | Organismo | `shared/ui/commerce/organisms/MiniCartDrawer.tsx` | Sí (demostración) |
| `OrderSummary` (nuevo) | Organismo | `shared/ui/commerce/organisms/OrderSummary.tsx` | Sí (demostración) |
| `StoreUnavailableState` (nuevo) | Organismo | `shared/ui/commerce/organisms/StoreUnavailableState.tsx` | Sí (en línea) |
| `CatalogListingLayout` (nuevo) | Plantilla | `shared/ui/commerce/templates/CatalogListingLayout.tsx` | Sí (estado vacío) |
| `Sheet` (nombre accesible opcional) | Organismo base | `shared/ui/organisms/Sheet.tsx` | Ya existía |

Se retiraron los placeholders sin uso: `Header.tsx` (con `console.log`), `DeliveryMethodOption.tsx`, `PaymentMethodOption.tsx` y la copia local de `OptionCardGroup`/`StoreLogo`.

## 4. Estado por pantalla después de la migración

| Pantalla | Átomos y moléculas que consume | Pendiente |
|---|---|---|
| Inicio | `HeroBanner`, `StoreLogo`, `CategoryCard`, `PolicyHighlight`, `ProductGrid`/`ProductCard`, `ResultStates`, `Skeleton` | — |
| Categoría | `CatalogListingLayout`, `Breadcrumbs`, `ResultStates`, `Skeleton` | — |
| Búsqueda | `CatalogListingLayout`, `SearchEmptyState`, `Skeleton` | — |
| Ficha | `Breadcrumbs`, `ProductGallery`, `PriceBlock`, `AvailabilityBadge`, `VariantSelector`, `QuantityStepper`, `AddToCartButton`, `PolicyHighlight`, `LegalNotice`, `MiniCartDrawer`, `SafeHtml`, `JsonLd` | — |
| Carrito | `CartLines`, `CartSummary`, `AlertBanner`, `EmptyState`, `LegalNotice`, `Button`, `Skeleton` | — |
| Checkout | `FormField`, `Input`, `Select`, `Checkbox`, `OptionCardGroup`, `CheckoutSummary`, `EmptyState`, `ErrorState`, `Skeleton`, `Button` | — |
| Confirmación | `OrderSummary`, `ErrorState`, `Skeleton`, `CheckoutLayout` | — |
| Políticas | `EmptyState`, `ErrorState`, `Skeleton` | — |
| Cabecera / pie | `StoreHeader`, `StoreLogo`, `SearchBox`, `CartIndicator`, `CategoryMenu`, `StoreFooter` | — |
| Tienda no disponible | `StoreUnavailableState` | — |

## 5. Página del Design System

Se agregó la pestaña **«Tienda (Commerce)»** en `src/app/pages/DesignSystemShowcase.tsx` con:

1. **Inventario de monitoreo**: componente, capa, dónde se usa y estado.
2. **Átomos en vivo**: `Price`, `AvailabilityBadge` (todos los estados), `ProductImage` (con fallback), `FilterChip` y `StoreLogo`.
3. **Moléculas en vivo**: `PriceBlock`, `QuantityStepper`, `AddToCartButton` (todos los estados), `Breadcrumbs`, `CartIndicator` (contador interactivo), `CategoryCard`, `OptionCardGroup`, `SearchEmptyState`, `PolicyHighlight`, `ProductSpecifications` y `AlertBanner`.
4. **Organismos y plantillas en vivo**: `CheckoutSummary` con tres estados conmutables, `OrderSummary`, `MiniCartDrawer` sobre `Sheet`, `CatalogListingLayout` en estado vacío y `StoreUnavailableState` en línea.
5. Todo el bloque se envuelve en `StoreThemeProvider` con el color, logo y tipografía del panel: **al cambiar la personalización del tenant, la vista se actualiza en tiempo real**.
6. **Textos internacionalizados**: toda la copy de la página sale de `t('designSystem...')` en `shared/i18n`. Los nombres técnicos, precios y datos de ejemplo viven en `src/app/pages/designSystemShowcase.constants.ts`. Se retiró la excepción de `i18next/no-literal-string` para esta página.

## 6. Plan de migración

Todas las fases están completadas (el inventario completo de `shared/ui`, panel incluido, está en la pestaña «Inventario» de la página del Design System):

| Fase | Tarea | Estado |
|---|---|---|
| 1 | `CheckoutSummary` como organismo global y totales solo del servidor | Completada |
| 2 | `MiniCartDrawer` como organismo global sobre `Sheet` | Completada |
| 3 | `OrderSummary` para la confirmación del pedido | Completada |
| 4 | `CatalogListingLayout` y `StoreUnavailableState` globales | Completada |
| 5 | i18n de la página del Design System | Completada |

## 7. Verificación ejecutada

```
npx eslint DesignSystemShowcase.tsx designSystemShowcase.constants.ts → sin errores
suite de tienda     → 10 archivos, 69 pruebas aprobadas
npm run build       → compila correctamente
```

La suite de tienda incluye `session12c`, `session12d`, `session12e`, prioridad alta/media, búsqueda, tienda en borrador, componentes de comercio, accesibilidad y arquitectura.

Nota: `npm run typecheck` y `npm run lint` globales reportan errores en archivos de facturación, entitlements y mocks que están en edición por el trabajo previo (fuera de esta auditoría). Los archivos de esta fase no tienen errores de tipos ni de lint; la página del Design System pasa ESLint con la regla de i18n activa y la compilación de producción termina correctamente.

No se modificó el contrato OpenAPI ni las reglas de servidor.
