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

## Cierre de la tienda (boundary, búsqueda e impuestos), 2026-11-22

| Fila | Estado | Archivo:línea | Qué se hizo |
|---|---|---|---|
| Boundary de la tienda (TI-05, parte de ruta) | corregido | `StorefrontShell.tsx:7,14`; `StorefrontRoot.tsx:121` (prop `routeBoundary`) | el fallo de render de una ruta se aísla dentro del marco: `RouteErrorBoundary` `inline` envuelve solo el `<Outlet/>`; cabecera, pie, asistente y cookies se conservan. Se reinicia al navegar (`location.key`). El boundary de `App.tsx:320` queda como último recurso (fallo del propio marco). Las rutas de la tienda no se tocan en el router del panel. Desviación: un fallo de render no tiene `requestId` (solo lo traen los errores de la API, que siguen en `ErrorState`); el aviso ofrece reintento, inicio y recarga |
| TI-17 | corregido | `StoreHeader.tsx:37,64,127`; `StorefrontRoot.tsx:41,93`; `SearchPage.tsx:40` | la cabecera lee `q` de la URL (solo en la ruta de búsqueda) y es la única caja desde `md`; la de `SearchPage` queda en `md:hidden` (en móvil, el icono de la cabecera lleva a la página que conserva su caja). Título del documento y foco al h1 ya existían en `SearchPage` |
| TI-32 | corregido | `shared/commerce/types.ts` (`ProductSummary`), `mappers.ts:24`, `ProductCard.tsx:38,130` | el contrato ya traía `hasVariants`/`requiresVariantSelection` (ola 2-C); se mapean, se elimina el tipo ampliado a mano y la tarjeta con opciones muestra «Elegir opciones» (`storefront.product.chooseOptions`, es-CO y en-US) y lleva a la ficha |
| TI-33 | corregido | `CartSummary.tsx:23,49,62` (por defecto `false`); `CartPage.tsx:344`; `ProductBuyBox.tsx:40,116`; `ProductStickyBar.tsx`; `ProductDetailPage.tsx`; `ProductCard.tsx:29,111` | «IVA incluido» solo si `StoreConfig.taxIncluded === true`; los totales siguen con `MoneyText mode="exact"`. Catálogo `/ui`: la muestra de `CartSummary` pasa `taxIncluded` (`StoreCheckoutGroup.tsx`) |

- Contrato: sin cambios (los campos ya existían en `api/openapi.yaml:13691,13838` y `packages/contract`); registro previo en R10-ola2-C.
- Pruebas ajustadas: `session12c` («Elegir opciones»), `session12d` y `store-sticky-bar` (fixtures con `taxIncluded: true`; el aviso llega con la configuración). `commerce.test.tsx` (Price) ya fallaba antes del cambio.
- Sin recorrido en navegador a los 6 anchos: pendiente.

## Resultado de la corrección: PC-04, PC-08 y PC-13 (resto), 2026-11-22

| Fila | Estado | Archivo:línea | Qué se hizo |
|---|---|---|---|
| PC-13 (resto) | corregido | `BookingFilters.tsx:42`, `OrderFilters.tsx:31`, `CatalogFilters.tsx:40` | los tres usan `useSearchDraft` (borrador, 300 ms, sincronía con la URL, `reset()` al limpiar); se retiran los efectos, el `ref` y la constante de espera propios. Comportamiento visible sin cambios. `BotMetricsSection` y `channels/Settings` no tienen búsqueda con borrador: solo leen la URL (rango y pestaña), no aplican el hook |
| PC-08 (resto) | corregido | `ConversationDetail.tsx:161`, `NewLeadPage.tsx:29`, `CreateContactPage.tsx:28`, `ChannelsConnectPage.tsx:34`, `TeamInvitePage.tsx:58`, `CatalogProductFormPage.tsx:50,76` | error, no encontrado (404, `classifyDetailState`) y sin permiso pasan por `DetailStateView` con `DetailHeader` y `ErrorState`; el 403 de una conversación se distingue y no ofrece reintento; el sin permiso conserva el título propio de la pantalla y su texto. Reintento de la ficha de producto reintenta taxonomía y producto |
| PC-04 | corregido | `shared/ui/organisms/ContactRegistrationForm.tsx:44`, `contactRegistration.constants.ts`; usado en `NewLeadPage.tsx:52` y `CreateContactPage.tsx:51` | formulario único (organismo; vive en `shared/ui` porque una feature no importa de otra): RHF + Zod, `UnsavedChangesGuard` (se libera antes de navegar), verbo único «Registrar contacto», aviso único «Contacto registrado.» y errores con `requestId` (409 = teléfono repetido). Campos unificados: nombre, teléfono, correo (opcional) y canal. `useCreateLead` acepta `email` (`useCreateLead.ts`) e invalida la raíz `['contacts']` (cubre `contactKeys`); `useCreateContact` invalida `contactKeys.lists()`. Se eliminan los dos formularios duplicados y las claves `contacts.create.*`/`conversations.newLead.*` de campos; claves nuevas `ui.contactForm.*` (es-CO y `en-US/ui.ts`) |
| Catálogo `/ui` | corregido | `designSystem/DesignSystemContactFormSample.tsx`, `sections/ActionsSection.tsx`, `designSystemShowcase.constants.ts` (sección acciones y formularios; capa Organismo; inventario) | muestra en vivo sin API; claves `designSystem.samples.organisms.contactForm*` solo en es-CO (pendiente su traducción en `en-US/designSystem.ts`, fuera de este encargo) |

- Pruebas ajustadas: `contacts-create-page` y `conversations-page` (enrutador de datos por la guarda, `ToastProvider`, textos «Registrar contacto» y «Contacto registrado.»).
- Pendiente: recorrido en navegador a los 6 anchos.
