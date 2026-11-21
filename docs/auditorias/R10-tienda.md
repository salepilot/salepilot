# R10 - Auditoría estática de patrones de pantalla: área «tienda»

- **Fecha:** 2026-11-21
- **Autoría:** Agente 6 (Especialista E-commerce) con apoyo del Agente 5 (Arquitecto Frontend)
- **Método:** lectura estática del código con evidencia archivo:línea. Sin navegador, sin recorrido, sin mediciones. Solo lectura: no se modificó `src/` ni configuración.
- **Referencias:** `CLAUDE.md` (Metodología, Recorrido mínimo, Estándar UX/UI de comercio, Legal Colombia), `docs/decisiones.md` 1B, 1C, 1F (T1 a T6, P4, P11, P12, patrón de carga).

## Diagnóstico General

**Requiere Optimización** (no crítico). La tienda tiene una base sólida: apariencia con valores curados y contraste AA validado en cliente y mock (`palette.ts:30-40`, `validateAppearance.ts:22-52`), opiniones solo con confirmación del propietario, ningún dato de tarjeta en el front, clave de idempotencia con caducidad (`useIdempotencyKey.ts`), almacenamiento limitado a ids opacos con caducidad (`hooks.ts:62-97`), `SafeHtml` para la descripción (`ProductDescriptionSection.tsx:15`), consentimientos sin preselección (`CheckoutPage.tsx:75`), 404 distinto de error de red en ficha, categoría y pedido, y catálogo i18n sin literales en JSX. Los problemas reales están en tres frentes: (1) rendimiento y continuidad del listado (N+1 por tarjeta y esqueleto completo en cada filtro), (2) el checkout puede enviarse sin que la persona haya visto el total y sin estado «sin conexión», y (3) varios huecos de consistencia con el patrón de carga y con las reglas de totales legales.

Conteo: **3 altas, 12 medias, 19 bajas** (34 hallazgos).

## Alcance revisado

**Leído (superficie y archivos):**
- Rutas y shells: `src/app/pages/StorefrontShell.tsx`, `StorePreviewRoutes.tsx`, `StoreAppearancePreviewShell.tsx`, `src/features/storefront/components/StorefrontRoot.tsx`, `StoreCheckoutHeader.tsx`, `StoreUnavailable.tsx`.
- Páginas: inicio (`StorefrontHome.tsx`, `CatalogGridTemplate.tsx`, `MonoproductHeroTemplate.tsx`), `CategoryPage.tsx`, `SearchPage.tsx`, `ProductDetailPage.tsx` (+ `ProductBuyBox.tsx`, `ProductDetailStates.tsx`, `ProductDescriptionSection.tsx`), `CartPage.tsx`, `CheckoutPage.tsx` (+ `CheckoutConsentFields.tsx`, `CheckoutSkeleton.tsx`, `checkoutForm.ts`, `checkoutErrors.ts`, `useIdempotencyKey.ts`), `OrderConfirmationPage.tsx`, `CheckoutResultPage.tsx`, `StoreNotFoundPage.tsx`, `LegalPolicyPage.tsx`, `LegalPoliciesPage.tsx` (parcial).
- Compartidos: `src/shared/ui/commerce/**` (`CatalogListingLayout`, `ProductCard`, `ProductGrid`, `CartLines`, `CartSummary`, `CheckoutSummary`, `LegalNotice`, `StoreFooter`, `StoreHeader` parcial, `ResultStates`, `CategoryCard`, `QuantityStepper`, `AddToCartButton`), `src/shared/commerce/hooks.ts`, `packages/ui/src/responsive.constants.ts`.
- Tema y apariencia: `src/shared/storefront-theme/appearanceSchema.ts`, `palette.ts`, `validateAppearance.ts`, `previewBridge.ts`, `useStoreAppearance.ts`.
- «Mi tienda»: `StoreSettingsPage.tsx`, `AppearanceEditorPage.tsx`, `src/mocks/storeSettingsHandlers.ts` (guardado y validación).

**NO COMPROBADO (sin navegador ni ejecución):**
- Recorrido a 360, 640, 768, 1024, 1280 y 1536 px, recarga, atrás y URL directa.
- Pulsar cada control, orden de tabulación, foco visible real, tamaño táctil de 44 px medido, lectores de pantalla.
- Contraste medido de texto y gráficos; solo se razona por construcción (ver R10-TI-10).
- Saltos de diseño (CLS) y transiciones entre estados; comportamiento real de red (N+1, parámetros UTM).
- Colisión de la barra fija del carrito/ficha con el lanzador del asistente en móvil.
- Contrato real del servidor (validación de alt, rechazo de parámetros desconocidos).

**Fuera de alcance de esta pasada (no leído a fondo):** `BookingPage`, `WaitlistPage`, `BookingPanel`, `AssistantPanel` y la feature `assistant`, `os2/**` (motor de secciones y su editor), `PoliciesSection`, `PaymentsSection`, `LegalSection`, `AppearanceEditorSidebar`/`Toolbar`, `ImageFields`, `MediaLibraryDialog`, `StoreStatusCard` y `ReadinessChecklist` (solo los skeletons). Del «Recorrido mínimo» quedan pendientes los puntos 2 (recorrido real), 3 (controles uno por uno), 5 (medición de piezas) y 7 (contraste medido); los demás se cubrieron solo por lectura.

## Puntos de Fricción Detectados

### Alta

1. **N+1 de peticiones en cada listado.** Cada `ProductCard` llama `useProduct(product.slug)` solo para obtener `prefetchProduct` (`ProductCard.tsx:31`), pero `useProduct` monta un `useQuery` habilitado (`hooks.ts:127-143`): un listado de 20 tarjetas dispara 20 `GET /store/products/{slug}` al pintarse, antes de cualquier intención de la persona.
2. **Cada filtro u orden reemplaza todo el listado por un esqueleto y roba el foco.** `useCatalogListing` no usa `placeholderData` (`useCatalogListing.ts:28-31`); al cambiar la clave, `isLoading` vuelve a `true`, `CatalogListingLayout` desmonta el panel de filtros y la rejilla (`:93-108`) y su efecto devuelve el foco al `h1` (`:76-78`). Contradice el patrón de carga («recarga con datos visibles no usa esqueleto») y quien navega con teclado pierde su posición en el filtro cada vez.
3. **El checkout se puede enviar sin haber visto el total.** Al elegir envío, `syncDelivery` solo define `onSuccess` (`CheckoutPage.tsx:92-98`): si falla, el total queda en «pendiente» sin aviso ni reintento, y el botón «Hacer pedido» sigue activo (`:313`). Incumple «precio total visible antes de pagar» y el principio de no ocultar cargos.

### Media

4. **Sin estado «sin conexión» en toda la tienda.** `useRouteFocusAndTitle` devuelve `isOffline` (`useRouteFocusAndTitle.ts:58,111`) pero ninguna pantalla de la tienda lo consume (grep vacío en `features/storefront`, `shared/ui/commerce`, `shared/commerce`). En carrito y checkout un fallo de red se muestra como error genérico.
5. **Fallo de configuración de la tienda sin pantalla propia.** `StorefrontRoot` solo trata `store_unavailable` y suspendida (`StorefrontRoot.tsx:47-54`); con un error de red o 5xx pinta cabecera sin nombre, `StoreFooter` devuelve `null` (`StoreFooter.tsx:24`) y el contenido sigue sin aviso ni reintento.
6. **Datos legales antes de pagar dispersos y condicionados.** Vendedor y canal de atención solo viven en el pie, al final de la página y después del botón de pago (`StoreFooter.tsx:47-71`); `StoreCheckoutHeader` no los muestra. El aviso de retracto del resumen aparece solo si el negocio configuró esa política (`CheckoutPage.tsx:167,233,285`; `CheckoutSummary.tsx:106-113`) y el texto fijo no menciona el plazo.
7. **Confirmación incompleta y sin seguimiento del pago.** `OrderConfirmationPage` consulta el pedido una sola vez (`:21-28`, sin `refetchInterval`): tras volver de la pasarela, un pago «pendiente» no se actualiza solo. No muestra plazo de entrega, canal de atención ni retracto, y promete «Te enviaremos la confirmación al correo» (`es-CO.ts:4233`), algo que el front no puede sostener.
8. **Validación tardía en el checkout.** `useForm` sin `mode` (`CheckoutPage.tsx:73-76`) valida solo al enviar: un correo o teléfono mal escrito se descubre después de recorrer 8 campos y dos grupos de opciones.
9. **Conflictos del carrito mal clasificados.** Todo `409` se trata como falta de stock aunque sea `price_changed` (`CartPage.tsx:94-97`), y los errores genéricos o de red se etiquetan `out_of_stock` con el texto «red» (`:110-115,155,172,188-192`); el campo `type` del aviso no se usa para nada.
10. **Banner «Deshacer» sin contraste garantizado y con temporizador fijo.** `CartLines.tsx:51-60` pone el color primario del negocio sobre `--color-text` (casi negro). El primario solo se valida contra la superficie clara, su tinte y su texto (`palette.ts:30-37`); un primario válido sobre blanco (luminancia relativa hasta ~0,18) da menos de 4,5:1 sobre negro. Además el aviso desaparece a los 5 s sin posibilidad de extender (`CartPage.tsx:134-136`, WCAG 2.2.1). Contraste real: NO COMPROBADO.
11. **Totales de línea sin `MoneyText`.** El total por línea y el precio unitario del carrito usan `mapToMoney(...).formatted` en `<span>` planos (`CartLines.tsx:111,128`), sin `nowrap` ni `clamp()`; la regla exige `MoneyText mode="exact"` para totales legales. `Price` usa el mismo patrón en tarjetas (`Price.tsx:13-15`).
12. **Esqueletos que incumplen el patrón de carga.** `role="status"` sin texto `sr-only` «Cargando»: `OrderConfirmationPage.tsx:63`, `LegalPolicyPage.tsx:100`, `LegalPoliciesPage.tsx:69`, `StoreSettingsPage.tsx:248` (aquí además el `PageHeader` queda dentro del `status`). Un lector de pantalla no anuncia la carga.
13. **Parámetros de campaña tratados como filtros de catálogo.** `useListingSearchParams` convierte en filtro cualquier parámetro que no esté en `NON_FILTER_PARAMS` (`useListingSearchParams.ts:22-28`; `store.constants.ts:14-23` solo excluye `sort`, `cursor`, `q`, `category`, `mock`, `mockstore`). Un enlace `?utm_source=…`, `?fbclid=…` o `?gclid=…` se envía a `/store/products` como filtro y puede devolver vacío o error, justo en el tráfico pagado. Comportamiento del servidor: NO COMPROBADO.
14. **El mock acepta lo que el servidor debe rechazar (alt de imágenes).** El guardado del borrador valida con `previewAppearanceSchema` (alt vacío permitido, `blob:`/`data:` permitidos) en `storeSettingsHandlers.ts:493,529`, y el editor elige el esquema con `isMockingEnabled` (`AppearanceEditorPage.tsx:232`): en desarrollo el aviso «lo publicado no valida» nunca salta y no se prueba la regla de texto alternativo obligatorio (`appearanceSchema.ts:26-28`). Regla real del servidor: NO COMPROBADO.
15. **Rejillas y recetas de la tienda fuera de la norma escrita.** `CLAUDE.md` y 1C fijan `catalog` 1→2→3→4→5 para productos de tienda; el código usa `storeCatalog` 2→3→3→3→4→5 (`responsive.constants.ts:64-65`) y otras cinco recetas (`storeCategories`, `storeBannersOne/Two/Three`, `storeMinimal`, `storeVisual`, `:67-76`) que 1C no lista. El inicio no `essential` usa `plans` para productos (`StorefrontHome.tsx:63-64,78`), y la ficha repite la rejilla a mano en vez de `ProductGrid` (`ProductDetailPage.tsx:357-361`). La decisión sí está en el registro (`decisiones.md:552`), pero la norma no se actualizó.

### Baja

16. **Contador del listado ad hoc, sin `ListToolbar`.** `CatalogListingLayout.tsx:114-141` arma contador, orden y vista a mano; con paginación por cursor «Mostrando N» cuenta solo lo cargado.
17. **Dos cajas de búsqueda a la vez desde `md`.** `StoreHeader.tsx:123-124` y `SearchPage.tsx:30`.
18. **Límite de existencias inventado.** `?? 99` en `ProductDetailPage.tsx:128`, `CartLines.tsx:71` y `QuantityStepper.tsx:17`; el servidor valida, pero la UI deja pedir más de lo que hay cuando el stock no llega.
19. **Foco al `h1` irregular en el inicio.** `StorefrontHome.tsx:50-55` enfoca el `h1` en un efecto que no depende de `isLoading` (el `h1` no existe mientras hay esqueleto), y vuelve a dispararse con cada cambio de `config`. En `CatalogGridTemplate.tsx:114-116` si la sección `featured` está apagada no hay `h1`.
20. **Títulos de documento inconsistentes.** La ficha marca «no encontrado» mientras carga (`ProductDetailPage.tsx:94-97`); inicio y plantillas usan «Negocio - X» (`StorefrontHome.tsx:51`, `CatalogGridTemplate.tsx:48`, `MonoproductHeroTemplate.tsx:36`), el resto «X | Negocio»; las políticas ponen solo el nombre del documento (`LegalPolicyPage.tsx:30`).
21. **Categorías como botones, no como enlaces.** `CategoryCard` usa `CardButton onClick` + `navigate` (`CategoryCard.tsx:24-37`; `CatalogGridTemplate.tsx:103`): no se abren en pestaña nueva ni se anuncian como enlaces.
22. **Accesibilidad menor en compra.** `AddToCartButton` cambia a «Añadido»/«Error» sin región viva (`AddToCartButton.tsx:50-60`); el motivo de deshabilitado es de 10 px (`:75`); `QuantityStepper` pone `aria-label` en un `<span>` sin rol (`:34-40`).
23. **`CheckoutResultPage` sin título ni foco.** No usa `useRouteFocusAndTitle`, el `EmptyState` no recibe `headingRef` y no hay tope de espera si el pedido no llega (`CheckoutResultPage.tsx:10-45`).
24. **Un único método de envío o de pago exige un clic innecesario.** `OptionCardGroup` sin valor por defecto (`CheckoutPage.tsx:249-273`); con una sola opción real se podría seleccionar sola (no perjudica a la persona).
25. **Pie ausente mientras carga la configuración.** `StoreFooter.tsx:24` devuelve `null`: aparece de golpe y empuja el diseño.
26. **Permisos por rol literal en «Mi tienda».** `user?.role === 'owner'` en `StoreSettingsPage.tsx:161-168` junto a `useCanEditStore()` en `:98`: dos criterios para lo mismo.
27. **Dos entradas al mismo destino.** «Apariencia» en el encabezado (`StoreSettingsPage.tsx:74`) y `AppearanceAccessCard` en el resumen (`:156`): más de una acción principal por destino.
28. **Origen del puente de vista previa tomado de la URL.** `readAppearancePreviewRequest` acepta cualquier origen http(s) del parámetro `previewOrigin` (`previewBridge.ts:74-86`); lo mitiga `event.source === window.parent` (`StoreAppearancePreviewShell.tsx:40`), pero conviene fijarlo a la lista de orígenes del panel.
29. **Colores fuera de tokens.** `text-white` y `bg-[var(--color-text)]` en `CartLines.tsx:51`, `text-white` en `OptionCardGroup.tsx:78`, `hover:bg-white/15` en `HeroBanner.tsx:105`, `rgb(0 0 0/0.3)` en `AssistantLauncher.tsx:14`; no pasan por el tema validado. Los `style` de `CartPurchaseRules.tsx:55`, `ReadinessChecklist.tsx:78`, `focalObjectPosition` y los muestrarios de color son valores calculados (permitidos).
30. **Fechas sin zona horaria.** `Intl.DateTimeFormat` sin `timeZone: 'America/Bogota'` en `LegalPolicyPage.tsx:12-17` y `LegalPoliciesPage.tsx:19-24` (el resto del módulo sí la fija en `bookingTime.ts`).
31. **Texto legal en literales TS.** `shared/commerce/legal.ts` (294 líneas, p. ej. `:136`) mantiene plantillas legales fuera del catálogo i18n; hay que alinearlo con `docs/legal/README.md` (conjunto B) y decidir si queda como excepción registrada.
32. **Tipo ampliado a mano.** `ProductSummary & { hasVariants?; requiresVariantSelection? }` (`ProductCard.tsx:18`) indica que el contrato no expone esos campos; la regla manda ampliar `api/openapi.yaml` y regenerar tipos.
33. **«Impuestos incluidos» fijo en el front.** `taxIncluded={true}` (`CartPage.tsx:331`), `showTaxes={true}` (`ProductBuyBox.tsx:113`) y valor por defecto en `CartSummary.tsx:22`: la promesa de precio con IVA no viene del contrato ni de la configuración de la tienda.
34. **Edición de apariencia sin confirmación al publicar.** `handlePublish` publica directo (`AppearanceEditorPage.tsx:175-184`) mientras publicar la tienda pide diálogo (`StoreSettingsPage.tsx:212-236`); es coherente solo porque hay versiones restaurables (Fase 1). Se registra como observación; ver Desviaciones aceptadas.

## Matriz de evidencia

| ID | Criterio | Archivo:línea | Severidad | Corrección propuesta | Tam. | Estado |
|---|---|---|---|---|---|---|
| R10-TI-01 | Resiliencia / rendimiento (2, 4) | `ProductCard.tsx:31`; `hooks.ts:127-143` | alta | Separar `prefetchProduct` en un hook sin `useQuery` (usa `queryClient.prefetchQuery`) y no suscribir cada tarjeta a la ficha | S | pendiente |
| R10-TI-02 | Carga / 1F (4, 5) | `useCatalogListing.ts:28-31`; `CatalogListingLayout.tsx:76-78,93-108` | alta | `placeholderData: keepPreviousData`; esqueleto solo en primera carga; recarga con rejilla atenuada y `aria-busy`; foco al `h1` solo al cambiar de categoría o búsqueda | M | pendiente |
| R10-TI-03 | Legal / errores (2, 4) | `CheckoutPage.tsx:92-98,313` | alta | `onError` en `syncDelivery` con `ErrorState` y reintento; deshabilitar «Hacer pedido» mientras `serverTotalForSelectedDelivery` sea `null` y decirlo | M | pendiente |
| R10-TI-04 | Resiliencia (4) | `useRouteFocusAndTitle.ts:58,111`; ausencia en `features/storefront` | media | Hook compartido `useOnlineStatus` en carrito, checkout y ficha; `AlertBanner` y bloqueo del envío sin conexión | M | pendiente |
| R10-TI-05 | Resiliencia (4) | `StorefrontRoot.tsx:47-56`; `StoreFooter.tsx:24` | media | `ErrorState` de tienda con reintento y `requestId` para `configError` que no sea `store_unavailable`/suspendida | S | pendiente |
| R10-TI-06 | Legal Colombia (4) | `StoreCheckoutHeader.tsx:20-44`; `CheckoutPage.tsx:167,233,285`; `CheckoutSummary.tsx:106-113` | media | Bloque «Quién vende y cómo contactar» en el resumen del checkout; retracto siempre visible (con enlace si hay política); exigirlo en `readiness` de publicación | M | pendiente |
| R10-TI-07 | Resiliencia / legal (4) | `OrderConfirmationPage.tsx:21-28,94`; `es-CO.ts:4233` | media | `refetchInterval` mientras `paymentStatus` sea `pending`/`authorized`; sumar plazo de entrega, canal de atención y retracto; texto del correo condicionado al dato del servidor | M | pendiente |
| R10-TI-08 | Linealidad y errores (2) | `CheckoutPage.tsx:73-76`; `checkoutForm.ts:14-27` | media | `mode: 'onTouched'` y mensajes junto al campo; mantener el resumen de errores al enviar | S | pendiente |
| R10-TI-09 | Resiliencia (4) | `CartPage.tsx:53-63,94-115,155,172,188-192` | media | Tipar el aviso (`stock`, `price`, `network`, `generic`), clasificar por `code` antes que por `409` y usar el texto de red solo para fallos de red | S | pendiente |
| R10-TI-10 | Temas y contraste / tiempo (7) | `CartLines.tsx:51-60`; `CartPage.tsx:134-136` | media | Fondo `--color-surface-subtle` con texto `--color-text` y botón `variant` estándar; 5 s no es suficiente: pausar con foco/hover o ampliar y anunciar | S | pendiente |
| R10-TI-11 | Patrón / reutilización (5) | `CartLines.tsx:111,128`; `Price.tsx:13-15` | media | `MoneyText mode="exact"` en líneas y total; `Price` sobre `MoneyText` (compact solo en métricas) | S | pendiente |
| R10-TI-12 | Carga / 1F (4, 5) | `OrderConfirmationPage.tsx:63`; `LegalPolicyPage.tsx:100`; `LegalPoliciesPage.tsx:69`; `StoreSettingsPage.tsx:248` | media | Añadir `<span className="sr-only">` «Cargando»; sacar el `PageHeader` del contenedor `status` | S | pendiente |
| R10-TI-13 | Linealidad (2) | `useListingSearchParams.ts:22-28`; `store.constants.ts:14-23` | media | Filtros = solo claves de `facets` devueltas por el servidor (lista blanca), el resto se ignora | S | pendiente |
| R10-TI-14 | Apariencia / contrato (9) | `storeSettingsHandlers.ts:493,529`; `AppearanceEditorPage.tsx:232`; `appearanceSchema.ts:26-28,114-119` | media | El mock guarda y publica con `storeAppearanceSchema` (solo la vista previa usa el esquema laxo); el editor usa siempre el estricto para el aviso | S | pendiente |
| R10-TI-15 | Patrón (5) | `responsive.constants.ts:64-76`; `StorefrontHome.tsx:63-64`; `ProductDetailPage.tsx:357-361`; `decisiones.md` 1C | media | Actualizar 1C y `CLAUDE.md` con `storeCatalog` y las recetas de tienda (desviación documentada); `ProductGrid` en relacionados; no usar `plans` para productos | S | pendiente |
| R10-TI-16 | Patrón / 1F (5) | `CatalogListingLayout.tsx:114-141` | baja | Usar `ListToolbar` (contador honesto «Cargando…») o declarar en T2 que la tienda lleva contador propio | S | pendiente |
| R10-TI-17 | Fricción (1) | `StoreHeader.tsx:123-124`; `SearchPage.tsx:30` | baja | Quitar la caja de la página en `md+` (la cabecera ya trae la misma) o ocultar la de la cabecera en `/search` | S | pendiente |
| R10-TI-18 | Contenido (8) | `ProductDetailPage.tsx:128`; `CartLines.tsx:71`; `QuantityStepper.tsx:17` | baja | Sin tope inventado: si no hay stock del servidor, sin máximo en la UI y el 409 informa | S | pendiente |
| R10-TI-19 | Estados / foco (3) | `StorefrontHome.tsx:50-55`; `CatalogGridTemplate.tsx:114-116` | baja | Efecto con dependencia de `isLoading`; `h1` de respaldo del sistema si `featured` está apagada | S | pendiente |
| R10-TI-20 | Rutas (3) | `ProductDetailPage.tsx:94-97`; `StorefrontHome.tsx:51`; `LegalPolicyPage.tsx:30` | baja | Un solo formato «X \| Negocio»; título de carga mientras `isLoading` | S | pendiente |
| R10-TI-21 | Accesibilidad (6) | `CategoryCard.tsx:24-37`; `CatalogGridTemplate.tsx:103` | baja | `Link` con `to={storePath.category(slug)}` en lugar de `onClick` | S | pendiente |
| R10-TI-22 | Accesibilidad (6) | `AddToCartButton.tsx:50-60,75`; `QuantityStepper.tsx:34-40` | baja | `role="status"` para «Añadido»; motivo a 12 px o más; `role="status"`/`output` en la cantidad | S | pendiente |
| R10-TI-23 | Estados (3) | `CheckoutResultPage.tsx:10-45` | baja | `useRouteFocusAndTitle`, `headingRef` y estado de error tras un tiempo de espera | S | pendiente |
| R10-TI-24 | Eficiencia de clics (1) | `CheckoutPage.tsx:249-273` | baja | Seleccionar la única opción disponible de envío o pago | S | pendiente |
| R10-TI-25 | Estados (3) | `StoreFooter.tsx:24` | baja | Esqueleto del pie con altura final mientras carga | S | pendiente |
| R10-TI-26 | Patrón / RBAC (5) | `StoreSettingsPage.tsx:98,161-168` | baja | Un hook de permiso (`useCanEditStore`/`useCanManagePayments`) en lugar de `role === 'owner'` | S | pendiente |
| R10-TI-27 | Contenido (8) | `StoreSettingsPage.tsx:74,156` | baja | Mantener la acción en el encabezado y que `AppearanceAccessCard` solo muestre el resumen (sin segundo botón) | S | pendiente |
| R10-TI-28 | Seguridad (cibers.) | `previewBridge.ts:74-86`; `StoreAppearancePreviewShell.tsx:40` | baja | Comparar `previewOrigin` con los hosts del panel de `SURFACE_DOMAIN_DEFAULTS` | S | pendiente |
| R10-TI-29 | Temas y contraste (7) | `CartLines.tsx:51`; `OptionCardGroup.tsx:78`; `HeroBanner.tsx:105`; `AssistantLauncher.tsx:14` | baja | Tokens `--color-primary-contrast` y `--color-text-inverse` | S | pendiente |
| R10-TI-30 | i18n y formatos (5) | `LegalPolicyPage.tsx:12-17`; `LegalPoliciesPage.tsx:19-24` | baja | `timeZone: 'America/Bogota'` vía `shared/i18n/formatters` | S | pendiente |
| R10-TI-31 | i18n / legal (5) | `shared/commerce/legal.ts:136` | baja | Decidir si queda como plantilla de dominio y registrarlo en `decisiones.md`, alineado a `docs/legal/README.md` | S | pendiente |
| R10-TI-32 | Contrato (5) | `ProductCard.tsx:18` | baja | Ampliar `ProductSummary` en `api/openapi.yaml` con `hasVariants` y `requiresVariantSelection` y regenerar tipos | S | pendiente |
| R10-TI-33 | Legal (4) | `CartPage.tsx:331`; `ProductBuyBox.tsx:113`; `CartSummary.tsx:22` | baja | Leer «impuestos incluidos» del contrato/configuración (`taxIncluded`) y no afirmarlo por defecto | S | pendiente |
| R10-TI-34 | Linealidad (2) | `AppearanceEditorPage.tsx:175-184` | baja | Observación: aceptable con versiones restaurables; ver Desviaciones aceptadas | S | desviación aceptada (propuesta) |

## Los 4 criterios sobre el flujo completo

**Compra (Inicio → Descubrimiento → Categoría/Búsqueda → Ficha → Carrito → Checkout → Confirmación).**
1. *Clics y pasos:* el flujo es corto y no exige cuenta ni asistente (compra tradicional intacta). Fricción: doble búsqueda (TI-17), clic obligatorio con una sola opción de envío o pago (TI-24), y checkout de 8 campos sin autocompletar (aceptado por privacidad: no se guardan datos de personas).
2. *Linealidad y errores:* retorno claro (carrito ↔ checkout, `Deshacer`), consentimientos sin preselección y reaceptación si cambian las políticas (`CheckoutPage.tsx:139-144`). Fallos: validación tardía (TI-08), total silencioso (TI-03), conflictos mal clasificados (TI-09), parámetros de campaña (TI-13).
3. *Divulgación progresiva:* bien resuelta (resumen plegable en móvil, filtros en hoja, `LegalNotice` plegable, variantes solo cuando hay más de una).
4. *Resiliencia y feedback:* 404 vs red correcto en ficha, categoría y pedido, `ErrorState` con `requestId` en carrito, checkout y confirmación. Faltan sin conexión (TI-04), config (TI-05), confirmación viva (TI-07), esqueletos silenciosos (TI-12) y esqueleto en cada filtro (TI-02).

**Configuración de la tienda («Mi tienda» y editor).**
1. *Clics y pasos:* resumen con lista de preparación, editor a pantalla completa con tareas, autoguardado, deshacer y versiones (`AppearanceEditorPage.tsx:188-198`, P11/P12). Redundancias: doble entrada a Apariencia (TI-27).
2. *Linealidad y errores:* `UnsavedChangesGuard`, conflicto de versión con reintento, 403 vs 404 vs red (`:394-415`), aviso si lo publicado no valida (pero no en desarrollo, TI-14), diálogo de confirmación al despublicar con `dismissible={false}` (`StoreSettingsPage.tsx:218`).
3. *Divulgación progresiva:* tour solo en la primera visita y panel que se ensancha con la tarea abierta; muy bien.
4. *Resiliencia y feedback:* estados de guardado y publicación visibles; esqueleto del editor propio. Falta `sr-only` en el esqueleto de `StoreSettingsPage` (TI-12).

## Propuesta de Mejora (Accionable)

**Patrón aplicado:** T1 a T4 y T6 de la tienda, P4 y P11 del panel, con el patrón de carga de 1F. Sin componentes nuevos compartidos (la regla exige 2 o más pantallas): todo se resuelve con reutilizar, configurar o mejorar.

**Orden de ejecución sugerido (un solo plan, sin esperar aprobación por la regla de autonomía):**

1. **Rendimiento y continuidad (TI-01, TI-02, TI-13).** `useProductPrefetch` ligero (mejorar `hooks.ts`), `placeholderData: keepPreviousData` en `useCatalogListing`, `CatalogListingLayout` con tres estados (primera carga, recarga atenuada, error) y foco al `h1` solo ante cambio de título. Lista blanca de filtros por `facets` en `useListingSearchParams`. Criterios: sin peticiones por ficha al pintar un listado (comprobar en la pestaña de red), el foco no sale del control de filtro, `?utm_source=x` no altera los resultados.
2. **Checkout confiable (TI-03, TI-04, TI-06, TI-08, TI-24, TI-33).** Total del servidor con estado de error y reintento y botón bloqueado sin total; aviso sin conexión; bloque de vendedor, atención y retracto en el resumen (configurable, con «PROPUESTA (ajustable)» para el texto por defecto del retracto, revisado por el rol de derecho comercial y registrado en `decisiones.md`); `mode: 'onTouched'`; selección automática de la opción única; `taxIncluded` desde el contrato.
3. **Carrito y confirmación (TI-07, TI-09, TI-10, TI-11).** Tipado de avisos, `MoneyText exact`, banner de deshacer con tokens y pausa; confirmación con sondeo mientras el pago está pendiente, y plazo, atención y retracto visibles.
4. **Consistencia con patrones y tokens (TI-12, TI-15, TI-16, TI-20, TI-21, TI-22, TI-29).** Esqueletos con `sr-only`, 1C y `CLAUDE.md` con las recetas de tienda, `ListToolbar` o declaración en T2, títulos unificados, `CategoryCard` como enlace, accesibilidad de compra y tokens. Actualizar 1F en el mismo trabajo.
5. **Estados globales de tienda (TI-05, TI-19, TI-23, TI-25).** `ErrorState` de configuración en `StorefrontRoot`, foco al `h1` robusto, `CheckoutResultPage` con título y tiempo de espera, esqueleto del pie.
6. **Configuración y contrato (TI-14, TI-26, TI-27, TI-28, TI-30, TI-31, TI-32).** Mock con esquema estricto al guardar/publicar, un hook de permisos, una sola entrada a Apariencia, origen de puente con lista blanca, fechas en Bogotá, `legal.ts` registrado y contrato ampliado (regenerar tipos y mocks, registrar en `docs/backend/decisiones.md`).

**Layout por rango:** sin cambios de columnas. Tras TI-15 queda documentado que la tienda usa `storeCatalog` (2→3→3→3→4→5, 2 columnas desde 360 px) como variante de `catalog`.

**Estados que deben cubrir las correcciones:** cargando (esqueleto con dimensiones finales y un solo `role="status"`), recarga con datos (atenuado, sin esqueleto), vacío con acción, error con reintento y `requestId`, sin conexión, 404 vs red.

**Pruebas (al terminar todo el plan, solo las afectadas):** `useCatalogListing` y `CatalogListingLayout` (sin esqueleto en recarga), `CheckoutPage` (total pendiente bloquea el envío, validación `onTouched`), `CartPage` (clasificación de conflictos), `OrderConfirmationPage` (sondeo), `useListingSearchParams` (UTM ignorados) y e2e `storefront-responsive.spec.ts` a los 6 anchos.

## Desviaciones aceptadas

- **`storeCatalog` (2 columnas desde 360 px) y las recetas `store*` frente a `catalog` 1→2→3→4→5.** Decisión explícita en `decisiones.md:552` (catálogo útil en móvil, no una lista larga). Se acepta el comportamiento; el pendiente es solo actualizar la norma (TI-15).
- **`style` con valores calculados** (`CartPurchaseRules.tsx:55`, `ReadinessChecklist.tsx:78`, `objectPosition` focal en `HeroBanner`/`PromoBanner`/`StoryBlock`, muestrarios de color en `AppearanceAccessCard`/`appearanceTaskStates`): permitido por la regla de estilos (CSSOM solo para valores calculados).
- **Publicar la apariencia sin diálogo (TI-34):** el editor ofrece versiones restaurables y deshacer (Fase 1, `decisiones.md` 2026-11-05); el diálogo se reserva para despublicar la tienda, que sí oculta el catálogo.
- **Checkout sin autocompletar de datos personales:** la regla de almacenamiento prohíbe guardar datos de personas; el coste en clics es el precio de la privacidad (Ley 1581).
- **`useRouteFocusAndTitle` con espera de 100 ms** (`useRouteFocusAndTitle.ts:80-106`): compartido con el panel, comprobado como mecanismo común; no se toca en este alcance.
- **Foco al `h1` en errores de carga con `h1` `sr-only`** (`CartPage.tsx:217`, `ProductDetailPage.tsx:213`): decisión de diseño correcta (el error no repite título visible).
