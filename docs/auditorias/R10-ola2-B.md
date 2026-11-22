# R10 ola 2-B: Design System (shared/ui) y componentes compartidos de la tienda

Fecha: 2026-11-21. Agente 5 con apoyo del Agente 6. Sin commit. Sin recorrido en navegador (pendiente, como en las auditorías).

## Tabla de hallazgos

| Id | Estado | Archivo(s) | Motivo |
|---|---|---|---|
| TI-01 (alta) | corregido | `shared/ui/commerce/organisms/ProductCard.tsx`, `shared/commerce/hooks.ts` | `useProductPrefetch` en hover, foco y toque; `useProduct` ya no expone `prefetchProduct` (sin un `useQuery` por tarjeta) |
| TI-02 (alta) | corregido | `shared/ui/commerce/templates/CatalogListingLayout.tsx`, `CategoryPage.tsx`, `SearchPage.tsx`, `CatalogGridTemplate.tsx` | prop `isRefreshing`: rejilla atenuada con `aria-busy`, sin esqueleto; foco al h1 solo si cambia el título |
| TI-16 | desviación aceptada | `CatalogListingLayout.tsx` | contador propio del patrón T2 de tienda (anunciado, honesto); `ListToolbar` es del panel |
| TI-17 | pendiente | `StoreHeader` (no tocado) | comprobar que la caja de búsqueda del encabezado refleje `q`; requiere recorrido |
| TI-10, TI-11, TI-29 | corregido | `Price.tsx`, `CartLines.tsx`, `CartPage.tsx` | totales y precios con `MoneyText mode="exact"`; aviso de deshacer con `--color-surface-subtle`, texto `--color-text` (AA); pausa del temporizador con puntero o foco (`onUndoPause`, reinicia la ventana al salir) |
| TI-18 | corregido | `shared/ui/commerce/molecules/quantityStepper.constants.ts` (nuevo), `QuantityStepper.tsx`, `CartLines.tsx`, `productDetail.constants.ts` | `STOCK_FALLBACK_MAX_QUANTITY` fuente única en shared/ui; la ficha la reexporta |
| TI-21 | corregido | `AddToCartButton.tsx` | región viva `role="status"` para agregado y error; aviso de 10 px a `text-xs` |
| TI-22 | corregido | `QuantityStepper.tsx` | la cifra visible es `aria-hidden` y una región viva anuncia «Cantidad actual: N» |
| TI-25 | corregido | `StoreFooter.tsx` | esqueleto de sección con `role="status"` mientras carga la configuración |
| TI-21 (CategoryCard como Link) | corregido | `CategoryCard.tsx`, `StoreHomeLayout.tsx`, `CategoryListSection.tsx`, `CatalogGridTemplate.tsx` | prop `href` (enlace real); sin `href` sigue siendo botón; con `href` y `onClick` el clic simple lo resuelve `onClick` y los modificadores siguen el enlace |
| PC-18 | corregido | `shared/ui/atoms/CountBadge.tsx` + `countBadge.constants.ts` (nuevos); `ConversationListItem`, `ConversationTable`, `ChatActionRail`, `FilterSheet`, `CartIndicator` | 5 usos; etiqueta accesible con el número exacto |
| PC-19 | corregido | 40 sitios en `shared/ui`, conversations, assistant, contacts y bot | `text-[10px]`/`text-[11px]` pasan a `text-xs` (12 px, token ya existente de Tailwind); no hace falta token nuevo |
| `--touch-target-min: 12px` (LS-18) | pendiente (PROPUESTA) | `packages/ui/src/tokens.css:256` | fuera de alcance (packages). Cambio exacto: `44px`. Solo la usan `.touch-target` en `LandingHeader.tsx:112` y `FiltersPanel.tsx:71` (ya 44): no rompe layouts |
| PC-08 / CO-13 | corregido | `shared/ui/molecules/DetailStateView.tsx` (nuevo, con `classifyDetailState`); `ContactDetail`, `OrderDetail`, `BookingDetail`, `CatalogProductDetail` | error, no encontrado y sin permiso con `DetailHeader` y un `ErrorState`; reintento solo en error. Pendiente de migrar: `ConversationDetail`, `NewLeadPage`, `CreateContactPage`, `ChannelsConnectPage`, `CatalogProductFormPage` (sin permiso), `TeamInvitePage` |
| PC-13 | corregido (parcial) | `shared/hooks/useSearchDraft.ts`, `useDebounce.ts` (movido desde `index.ts`), `ContactFilters.tsx`, `ConversationFilters.tsx` | hook `useSearchDraft` (borrador, debounce 300 ms, sincronía con el valor externo). Pendiente de migrar: `BookingFilters`, `OrderFilters`, `CatalogFilters`, `BotMetricsSection`, `channels/Settings` |
| LS-21 (parte shared/ui) | corregido | `ErrorState.tsx`, `TrialStatus.tsx`, `Checkbox.tsx` | `bg-red-*`, `bg-amber-*`, `text-white` pasan a tokens `--color-surface/warning/primary-contrast`. Pendiente: `tooltip.styles.ts` (packages), layouts y landing (src/app). Aceptado: `bg-white` del mando de `Switch` y `backdrop:bg-black/50` |
| LS-24, 28, 29, 31, 32 | pendiente | src/app, guarda | fuera de alcance (src/app) o L/M no abordados (ampliar `design-system-guard`) |
| PC-04 (formulario único de alta) | pendiente | `NewLeadPage`/`CreateContactPage` | exige componente de formulario (M); no migrado en esta ola |

## Componentes de shared/ui

Nuevos: `atoms/CountBadge` (átomo), `molecules/DetailStateView` (molécula, con `classifyDetailState`), `commerce/molecules/quantityStepper.constants.ts`, `atoms/countBadge.constants.ts`, hooks `useSearchDraft` y `useDebounce`.
Modificados: `ProductCard`, `CatalogListingLayout`, `CartLines`, `Price`, `QuantityStepper`, `AddToCartButton`, `CategoryCard`, `StoreFooter`, `FilterSheet`, `CartIndicator`, `ErrorState`, `TrialStatus`, `Checkbox`, y el 12 px en `ConfidenceBadge`, `SourceChip`, `ProductImage`, `PriceBlock`, `VariantSelector`, `BookingSlotPicker`, `ChatBubble`, `ChatDaySeparator`, `SourcesFooter`, `ViewModeToggle`.

Catálogo `/ui` (tocado a pesar de estar en `src/app`, porque la regla lo exige): `designSystemShowcase.constants.ts` (sección e inventario de `CountBadge` y `DetailStateView`), `sections/DataSection.tsx` (burbujas de conteo), `sections/NavigationSection.tsx` (tres estados de ficha), `sections/store/StoreHomeGroup.tsx` (`CategoryCard` con `href`). Claves nuevas en es-CO y en-US (`designSystem.molecules.detailState*`, `designSystem.atoms.feedback.countBadge*`).

## Pruebas, typecheck y lint

- Ajustadas: `session12c-storefront.test.tsx` (precio anterior por `title`, ya que `MoneyText` separa símbolo y cifra) y `store-home-layout.test.tsx` (`MemoryRouter`; categoría como enlace).
- Corridas: design-system-guard, design-system-lab, store-*, storefront-*, catalog-*, contacts-*, booking-*, product, cart, part5, session9/10/12c/12d/12e, orders-*, conversations-*, locale-parity: todo en verde (669 pruebas en 54 archivos). Un fallo intermitente de `catalog-list-page` por tiempo bajo carga pasó al repetirlo solo.
- `npm run typecheck` y `eslint src --quiet`: sin errores.

## Entrada propuesta para docs/decisiones.md

> **R10 ola 2-B (2026-11-21).** `CountBadge` (átomo) es la burbuja numérica única; `DetailStateView` (molécula) es el estado de ficha para error, no encontrado y sin permiso (patrón P10); `useSearchDraft` es el hook de búsqueda con debounce de los listados (P1). El mínimo tipográfico es `text-xs` (12 px); no se usan `text-[10px]` ni `text-[11px]`. `CategoryCard` acepta `href` y es enlace real. Las tarjetas de listado usan `useProductPrefetch`, no `useProduct`. El listado de tienda atenúa con `aria-busy` al refrescar y solo mueve el foco al h1 si cambia el título. El aviso de deshacer del carrito pausa su temporizador con puntero o foco. PROPUESTA (ajustable): `STOCK_FALLBACK_MAX_QUANTITY = 99` en `shared/ui`; `--touch-target-min` a 44 px en `packages/ui/src/tokens.css:256`.
