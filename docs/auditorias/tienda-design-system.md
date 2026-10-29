# Auditoría del Design System — Tienda pública

- **Fecha:** 2026-10-29
- **Alcance:** solo la superficie TIENDA (`src/features/storefront/**`, `src/shared/ui/commerce/**` y los átomos/moléculas de `src/shared/ui/**` que consume).
- **Fuentes de contexto:** `CLAUDE.md` y `docs/decisiones.md`.
- **Objetivo:** verificar si cada pantalla de la tienda consume átomos y moléculas globales; crear los que faltaban en su carpeta global y registrarlos en la página del Design System con vista en vivo.
- **Fuera de alcance:** panel, contrato OpenAPI, reglas de negocio y backend.

## 1. Resumen ejecutivo

La tienda **consumía parcialmente** el Design System. Los organismos de comercio (`ProductCard`, `ProductGrid`, `CartLines`, `CartSummary`, `FiltersPanel`, `StoreFooter`, `ProductGallery`…) sí usaban átomos, pero **las páginas envolvían esos organismos con bloques escritos a mano**: hero, tarjetas de categoría, badges de disponibilidad, tabla de especificaciones, estado vacío de búsqueda, aviso de conflicto del carrito y formulario de opciones del checkout. También había componentes globales **placeholder** que no cumplían accesibilidad (`CartIndicator` sin interacción, `Breadcrumbs` con `<a>` que recargaba la SPA, `DeliveryMethodOption`/`PaymentMethodOption` con `div onClick`, `Header` con `console.log`).

Tras esta auditoría, las 6 pantallas del recorrido de compra (inicio, categoría, búsqueda, ficha, carrito y checkout) consumen átomos/moléculas globales para toda pieza visual repetible. Queda deuda **de organismos**, no de átomos: el resumen de la confirmación del pedido y el estado no disponible de la tienda siguen viviendo en la feature.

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

| Hallazgo | Ubicación | Riesgo | Plan |
|---|---|---|---|
| Confirmación del pedido dibuja listas y totales a mano | `pages/OrderConfirmationPage.tsx` | Duplicación del resumen | Crear organismo `OrderSummary` y reutilizar `CheckoutLayout` |
| `StoreUnavailable` es una pantalla de la feature | `components/StoreUnavailable.tsx` | Estado global no reutilizable | Evaluar organismo `StoreUnavailableState` |

## 3. Componentes globales creados o actualizados

| Componente | Capa | Archivo | Registrado en el DS |
|---|---|---|---|
| `AvailabilityBadge` (reescrito) | Átomo | `shared/ui/commerce/atoms/AvailabilityBadge.tsx` | Sí |
| `StoreLogo` (movido a global) | Átomo | `shared/ui/commerce/atoms/StoreLogo.tsx` | Sí |
| `ProductImage` (nueva proporción `free`) | Átomo | `shared/ui/commerce/atoms/ProductImage.tsx` | Sí |
| `IconButton` (ahora `forwardRef`) | Átomo | `shared/ui/atoms/IconButton.tsx` | Ya existía |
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
| `Sheet` (nombre accesible opcional) | Organismo base | `shared/ui/organisms/Sheet.tsx` | Ya existía |

Se retiraron los placeholders sin uso: `Header.tsx` (con `console.log`), `DeliveryMethodOption.tsx`, `PaymentMethodOption.tsx` y la copia local de `OptionCardGroup`/`StoreLogo`.

## 4. Estado por pantalla después de la migración

| Pantalla | Átomos y moléculas que consume | Pendiente |
|---|---|---|
| Inicio | `HeroBanner`, `StoreLogo`, `CategoryCard`, `PolicyHighlight`, `ProductGrid`/`ProductCard`, `ResultStates`, `Skeleton` | — |
| Categoría | `Breadcrumbs`, `Button`, `FiltersPanel`, `SortSelect`, `ProductGrid`, `ResultStates`, `Skeleton` | — |
| Búsqueda | `SearchEmptyState`, `FiltersPanel`, `SortSelect`, `ProductGrid`, `ResultStates`, `Skeleton` | — |
| Ficha | `Breadcrumbs`, `ProductGallery`, `PriceBlock`, `AvailabilityBadge`, `VariantSelector`, `QuantityStepper`, `AddToCartButton`, `PolicyHighlight`, `LegalNotice`, `MiniCartDrawer`, `SafeHtml`, `JsonLd` | — |
| Carrito | `CartLines`, `CartSummary`, `AlertBanner`, `EmptyState`, `LegalNotice`, `Button`, `Skeleton` | — |
| Checkout | `FormField`, `Input`, `Select`, `Checkbox`, `OptionCardGroup`, `CheckoutSummary`, `EmptyState`, `ErrorState`, `Skeleton`, `Button` | — |
| Confirmación | `ErrorState`, `Skeleton`, `CheckoutLayout` | `OrderSummary` (organismo) |
| Políticas | `EmptyState`, `ErrorState`, `Skeleton` | — |
| Cabecera / pie | `StoreHeader`, `StoreLogo`, `SearchBox`, `CartIndicator`, `CategoryMenu`, `StoreFooter` | — |

## 5. Página del Design System

Se agregó la pestaña **«Tienda (Commerce)»** en `src/app/pages/DesignSystemShowcase.tsx` con:

1. **Inventario de monitoreo**: componente, capa, dónde se usa y estado.
2. **Átomos en vivo**: `Price`, `AvailabilityBadge` (todos los estados), `ProductImage` (con fallback), `FilterChip` y `StoreLogo`.
3. **Moléculas en vivo**: `PriceBlock`, `QuantityStepper`, `AddToCartButton` (todos los estados), `Breadcrumbs`, `CartIndicator` (contador interactivo), `CategoryCard`, `OptionCardGroup`, `SearchEmptyState`, `PolicyHighlight`, `ProductSpecifications` y `AlertBanner`.
4. **Organismos en vivo**: `CheckoutSummary` con tres estados conmutables (sin envío, esperando el total del servidor y total confirmado) para comprobar que el front no suma totales, y `MiniCartDrawer` sobre `Sheet` nativo para comprobar el panel lateral.
5. Todo el bloque se envuelve en `StoreThemeProvider` con el color, logo y tipografía del panel: **al cambiar la personalización del tenant, la vista se actualiza en tiempo real**.

## 6. Plan de migración restante (deuda de organismos)

| Fase | Tarea | Criterio de aceptación |
|---|---|---|
| 1 | Crear `OrderSummary` y usarlo en la confirmación | La confirmación no dibuja listas/totales a mano |
| 2 | Evaluar `StoreUnavailableState` y `CatalogListingView` como template | La tienda deja de tener pantallas compuestas dentro de la feature |
| 3 | Traducir los textos de la página del Design System al catálogo i18n | `i18next/no-literal-string` activo también para esa página |

## 7. Verificación ejecutada

```
npm run typecheck   → sin errores
npm run lint        → sin errores (solo avisos preexistentes de boundaries)
npm test            → 76 archivos, 599 pruebas aprobadas
npm run build       → compila correctamente
```

Nota: en una repetición intermedia de la suite completa, `contacts-page.test.tsx` (fuera del alcance de la tienda) agotó el tiempo de espera; al ejecutarlo solo pasó (16/16) y la siguiente ejecución completa volvió a pasar (599/599). Es un fallo intermitente del entorno, no de esta auditoría.

No se modificó el contrato OpenAPI ni las reglas de servidor.
