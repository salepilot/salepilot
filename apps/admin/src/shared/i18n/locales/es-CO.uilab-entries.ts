/** Textos de las entradas del Laboratorio UI: una descripción y el «dónde se usa» por componente (generado, revisable a mano). */
export const uiLabEntries = {
  'atoms-avatar': {
    description: 'Imagen circular de una persona o negocio; sin imagen muestra las iniciales.',
    usedIn: 'Panel: app, shared, team. Otros componentes del paquete: AssistantAvatar, AssistantLauncher, AssistantPanel.',
  },
  'atoms-badge': {
    description: 'Etiqueta corta de estado o categoría en seis tonos y dos tamaños.',
    usedIn: 'Panel: app, assistant, auth, billing y 10 más. Otros componentes del paquete: AvailabilityBadge, DraftVersionsSheet, SectionEditor, SectionsPanel y 2 más.',
  },
  'atoms-brandIcons': {
    description: 'Glifos de redes sociales que no existen en el conjunto de iconos funcionales.',
    usedIn: 'Panel: shared. Otros componentes del paquete: SocialMediaSection.',
  },
  'atoms-brandLogo': {
    description: 'Logotipo de SalePilot, completo o solo la marca, con variante clara y oscura.',
    usedIn: 'Panel: app, shared.',
  },
  'atoms-button': {
    description: 'Botón de acción con variantes, tamaños y estados de carga y deshabilitado.',
    usedIn: 'Panel: app, assistant, auth, billing y 11 más. Control Plane: accounts, app, audit, auth y 11 más. Otros componentes del paquete: AddToCartButton, CartLines, CartSummary, CookieBanner y 19 más.',
  },
  'atoms-card': {
    description: 'Contenedor pasivo con cabecera, título, descripción, contenido y pie.',
    usedIn: 'Panel: app, auth, billing, bookings y 11 más. Otros componentes del paquete: ContactBlock, HowItWorks, PolicyHighlight, Table y 2 más.',
  },
  'atoms-cardButton': {
    description: 'Tarjeta que dispara una acción o funciona como opción de filtro.',
    usedIn: 'Panel: app, shared. Otros componentes del paquete: Card, CategoryCard, card.styles.',
  },
  'atoms-checkbox': {
    description: 'Casilla con etiqueta y descripción, con estado de error y deshabilitado.',
    usedIn: 'Panel: auth, bookings, contacts, conversations y 3 más.',
  },
  'atoms-colorInput': {
    description: 'Selector de color nativo con área táctil de 44 px.',
    usedIn: 'Panel: shared, store-settings. Otros componentes del paquete: SchemaForm, card.styles.',
  },
  'atoms-confidenceBadge': {
    description: 'Confianza de la respuesta del bot o del asistente, en texto visible.',
    usedIn: 'Panel: shared. Otros componentes del paquete: SourcesFooter.',
  },
  'atoms-icon': {
    description: 'Icono funcional por nombre, con tamaños y tonos semánticos.',
    usedIn: 'Panel: app, assistant, auth, billing y 12 más. Control Plane: accounts, app, audit, auth y 11 más. Otros componentes del paquete: Accordion, AddToCartButton, AlertBanner, AssistantAvatar y 55 más.',
  },
  'atoms-iconTile': {
    description: 'Icono decorativo sobre fondo suave, en tres tamaños y dos tonos.',
    usedIn: 'Panel: app, shared. Otros componentes del paquete: card.styles.',
  },
  'atoms-input': {
    description: 'Campo de texto con icono inicial o final, error y deshabilitado.',
    usedIn: 'Panel: app, assistant, auth, bookings y 10 más. Control Plane: accounts, audit, auth, banners y 9 más. Otros componentes del paquete: ImageUploadField, SchemaForm.',
  },
  'atoms-linkButton': {
    description: 'Enlace con la apariencia de un botón, interno o externo.',
    usedIn: 'Panel: app, assistant, bookings, channels y 8 más. Otros componentes del paquete: NoticeBar, PromoBanner, TextLink.',
  },
  'atoms-safeHtml': {
    description: 'Muestra HTML de terceros con lista blanca de etiquetas; es la única vía permitida.',
    usedIn: 'Panel: orders, shared, storefront. Otros componentes del paquete: ProductDescriptionSection.',
  },
  'atoms-select': {
    description: 'Selector nativo con opciones, error y deshabilitado.',
    usedIn: 'Panel: auth, bookings, bot, channels y 9 más. Otros componentes del paquete: SchemaForm, SortSelect.',
  },
  'atoms-skeleton': {
    description: 'Marcador de carga decorativo, oculto a lectores de pantalla.',
    usedIn: 'Panel: app, assistant, auth, billing y 12 más. Control Plane: accounts, app, audit, auth y 11 más. Otros componentes del paquete: BookingSlotPicker, DetailHeader, DraftVersionsSheet, EditorShell y 4 más.',
  },
  'atoms-sourceChip': {
    description: 'Fuente que consultó el bot: producto o política.',
    usedIn: 'Panel: shared. Otros componentes del paquete: SourcesFooter.',
  },
  'atoms-spinner': {
    description: 'Indicador de espera sin forma conocida, en tres tamaños.',
    usedIn: 'Panel: auth, shared, storefront.',
  },
  'atoms-switch': {
    description: 'Interruptor con etiqueta y descripción, con área táctil de 44 px.',
    usedIn: 'Panel: bookings, bot, channels, shared y 2 más. Control Plane: banners, flags, platform, promotions y 2 más. Otros componentes del paquete: SchemaForm, SectionEditor, SectionsPanel.',
  },
  'atoms-table': {
    description: 'Tabla con cabeceras ordenables, celda principal y densidad cómoda o compacta.',
    usedIn: 'Panel: assistant, billing, bookings, contacts y 6 más. Control Plane: audit, shared, tenants, users. Otros componentes del paquete: ProductSpecifications.',
  },
  'atoms-textarea': {
    description: 'Área de texto con estado de error y deshabilitado.',
    usedIn: 'Panel: bookings, bot, contacts, conversations y 4 más. Otros componentes del paquete: SchemaForm, SectionJsonEditor.',
  },
  'atoms-textLink': {
    description: 'Texto enlazado interno o externo, con subrayado e icono opcionales.',
    usedIn: 'Panel: app, assistant, auth, billing y 6 más. Otros componentes del paquete: CheckoutSummary, textLink.styles.',
  },
  'controlPlane-detailHeader': {
    description: 'Encabezado de fichas del Control Plane: retorno a la izquierda del título, acciones a la derecha y carga sin saltos.',
    usedIn: 'Control Plane: shared, tenants, users.',
  },
  'controlPlane-dialog': {
    description: 'Diálogo modal nativo con foco atrapado; en acciones destructivas no se cierra al pulsar fuera.',
    usedIn: 'Control Plane: accounts, banners, design, platform y 3 más.',
  },
  'controlPlane-environmentBanner': {
    description: 'Franja con el entorno (producción, preproducción, sandbox o desarrollo) para no confundirlos.',
    usedIn: 'Control Plane: app, auth, shared.',
  },
  'controlPlane-errorState': {
    description: 'Error con causa propia (red, permiso, límite, servidor), reintento y requestId visible.',
    usedIn: 'Control Plane: accounts, app, audit, banners y 10 más.',
  },
  'controlPlane-fact': {
    description: 'Par etiqueta-valor de una ficha; el valor rompe en varias líneas sin desbordar.',
    usedIn: 'Control Plane: shared, tenants, users.',
  },
  'controlPlane-listToolbar': {
    description: 'Barra bajo los filtros de un listado: contador honesto y controles.',
    usedIn: 'Control Plane: audit, platform, shared, tenants y 1 más.',
  },
  'controlPlane-loadingRegion': {
    description: 'Contenedor de carga que anuncia «Cargando» una sola vez a lectores de pantalla.',
    usedIn: 'Control Plane: accounts, app, audit, auth y 11 más.',
  },
  'controlPlane-pagination': {
    description: 'Paginación anterior y siguiente con «Página N de M».',
    usedIn: 'Control Plane: shared, tenants, users.',
  },
  'controlPlane-pill': {
    description: 'Estado con icono y texto en cinco tonos: una señal, un significado.',
    usedIn: 'Control Plane: platform, sandbox, shared, tenants.',
  },
  'controlPlane-reasonDialog': {
    description: 'Diálogo que exige un motivo para toda acción con efecto, que queda en el Audit Log.',
    usedIn: 'Control Plane: design, platform, pricing, promotions y 4 más.',
  },
  'controlPlane-roleBadge': {
    description: 'Insignia del rol de la cuenta con sesión iniciada.',
    usedIn: 'Control Plane: accounts, app, shared.',
  },
  'controlPlane-selectClasses': {
    description: 'Clases del select nativo de los filtros: 44 px de alto, foco visible y tokens del tema.',
    usedIn: 'Control Plane: accounts, audit, banners, dashboard y 7 más.',
  },
  'controlPlane-switch': {
    description: 'Interruptor del Control Plane con estado en texto y área táctil de 44×44 px.',
    usedIn: 'Control Plane: banners, flags, platform, promotions y 2 más.',
  },
  'controlPlane-table': {
    description: 'Tabla compacta del Control Plane con cabeceras ordenables y acciones de solo icono.',
    usedIn: 'Control Plane: audit, shared, tenants, users.',
  },
  'molecules-alertBanner': {
    description: 'Aviso con título, descripción y acciones de recuperación, en cuatro variantes.',
    usedIn: 'Panel: app, bookings, channels, contacts y 6 más. Otros componentes del paquete: SectionEditor, SectionsPanel, alertBanner.constants.',
  },
  'molecules-backButton': {
    description: 'Botón de retorno que vuelve a la pantalla anterior o a una ruta padre de respaldo.',
    usedIn: 'Panel: app, channels, contacts, conversations y 3 más. Otros componentes del paquete: DetailHeader, EditorShell.',
  },
  'molecules-chatBubble': {
    description: 'Burbuja de mensaje entrante o saliente, con autor, hora, estado de entrega y cola.',
    usedIn: 'Panel: assistant, conversations, shared, store-settings.',
  },
  'molecules-chatComposer': {
    description: 'Campo de escritura del chat con envío por Enter y acción inicial opcional.',
    usedIn: 'Panel: assistant, conversations, shared.',
  },
  'molecules-chatDaySeparator': {
    description: 'Separador con el día de una tanda de mensajes.',
    usedIn: 'Panel: conversations, shared.',
  },
  'molecules-chatSurface': {
    description: 'Fondo de la conversación, liso o con patrón de puntos tenues.',
    usedIn: 'Panel: assistant, bot, conversations, shared y 1 más.',
  },
  'molecules-chatTypingIndicator': {
    description: 'Indicador de que la otra parte está escribiendo.',
    usedIn: 'Panel: assistant, shared.',
  },
  'molecules-chip': {
    description: 'Chip de filtro o respuesta rápida, activable o de acción puntual.',
    usedIn: 'Panel: assistant, bot, shared. Otros componentes del paquete: FilterSheet, chip.styles.',
  },
  'molecules-detailHeader': {
    description: 'Encabezado de fichas, altas y ediciones: retorno a la izquierda del título y acciones a la derecha.',
    usedIn: 'Panel: bookings, channels, contacts, conversations y 4 más. Control Plane: shared, tenants, users. Otros componentes del paquete: PageHeader.',
  },
  'molecules-emptyState': {
    description: 'Estado vacío que explica qué falta y propone una acción.',
    usedIn: 'Panel: app, billing, bookings, bot y 10 más. Control Plane: accounts, app, audit, banners y 9 más. Otros componentes del paquete: DraftVersionsSheet, emptyState.constants.',
  },
  'molecules-errorState': {
    description: 'Error con reintento y el identificador de solicitud visible; nunca el mensaje crudo del servidor.',
    usedIn: 'Panel: assistant, auth, billing, bookings y 11 más. Control Plane: accounts, app, audit, banners y 10 más. Otros componentes del paquete: DraftVersionsSheet, EditorShell, ImageEditorDialog, PageShell y 1 más.',
  },
  'molecules-formField': {
    description: 'Etiqueta, ayuda y error alrededor de un control, con sus enlaces de accesibilidad.',
    usedIn: 'Panel: auth, bookings, bot, channels y 8 más. Control Plane: accounts, audit, auth, banners y 10 más. Otros componentes del paquete: ColorInput, ImageEditorDialog, ImageUploadField, SchemaForm y 1 más.',
  },
  'molecules-iconButton': {
    description: 'Botón de solo icono con nombre accesible, tooltip y área táctil de 44×44 px.',
    usedIn: 'Panel: app, auth, bookings, bot y 9 más. Control Plane: app, auth, dashboard, flags y 3 más. Otros componentes del paquete: AlertBanner, AssistantPanel, BackButton, BannersCarousel y 21 más.',
  },
  'molecules-imageUploadField': {
    description: 'Carga de imágenes con vista previa, texto alternativo obligatorio y orden.',
    usedIn: 'Panel: orders, shared.',
  },
  'molecules-listRowButton': {
    description: 'Fila pulsable de una lista, con estado abierto o seleccionado.',
    usedIn: 'Panel: bot, conversations, shared. Otros componentes del paquete: segmentedControl.styles.',
  },
  'molecules-listToolbar': {
    description: 'Barra bajo los filtros de un listado: contador honesto y controles de vista.',
    usedIn: 'Panel: bookings, bot, channels, contacts y 3 más. Control Plane: audit, platform, shared, tenants y 1 más.',
  },
  'molecules-maskedValue': {
    description: 'Dato personal enmascarado que se revela o copia solo si el rol tiene permiso.',
    usedIn: 'Panel: bookings, contacts, conversations, orders y 1 más.',
  },
  'molecules-moneyText': {
    description: 'Importe en COP sin decimales, exacto o abreviado, que nunca se parte en dos líneas.',
    usedIn: 'Panel: assistant, billing, bookings, conversations y 3 más. Otros componentes del paquete: BookingQuoteSummary, CartSummary, CheckoutSummary, MiniCartDrawer y 1 más.',
  },
  'molecules-noticeBar': {
    description: 'Barra de aviso de una línea con tono, icono, acción y cierre.',
    usedIn: 'Panel: app, auth, shared. Otros componentes del paquete: EditorShell.',
  },
  'molecules-pageHeader': {
    description: 'Encabezado de las pantallas de índice: título, descripción, insignias y acciones.',
    usedIn: 'Panel: billing, bookings, bot, channels y 7 más. Control Plane: accounts, app, audit, banners y 10 más. Otros componentes del paquete: DetailHeader, PageShell.',
  },
  'molecules-pagination': {
    description: 'Paginación anterior y siguiente, o «cargar más», con estado de espera.',
    usedIn: 'Panel: shared. Control Plane: shared, tenants, users.',
  },
  'molecules-sectionHeader': {
    description: 'Encabezado de una sección dentro de una pantalla, con acciones.',
    usedIn: 'Panel: app, bot, shared, store-settings.',
  },
  'molecules-segmentedControl': {
    description: 'Control segmentado de opción exclusiva o de vistas con estado pulsado.',
    usedIn: 'Panel: billing, bookings, bot, conversations y 4 más. Otros componentes del paquete: ImageEditorDialog, segmentedControl.styles.',
  },
  'molecules-smartLink': {
    description: 'Enlace interno de la aplicación con carga diferida de rutas.',
    usedIn: 'Panel: app, onboarding, shared.',
  },
  'molecules-sourcesFooter': {
    description: 'Fuentes y confianza de una respuesta del bot, al pie del mensaje.',
    usedIn: 'Panel: app, assistant, conversations, shared.',
  },
  'molecules-statCard': {
    description: 'Tarjeta de cifra con abreviatura desde un millón, tendencia, tres diseños y carga.',
    usedIn: 'Panel: app, bot, dashboard, shared.',
  },
  'molecules-subscriptionStatusChip': {
    description: 'Estado de la suscripción con icono y texto, con los días restantes de la prueba.',
    usedIn: 'Panel: shared.',
  },
  'molecules-tooltip': {
    description: 'Texto de ayuda al pasar el cursor o enfocar, en cuatro posiciones.',
    usedIn: 'Panel: app, contacts, conversations, dashboard y 2 más. Control Plane: app. Otros componentes del paquete: IconButton.',
  },
  'molecules-usageMeter': {
    description: 'Medidor de uso frente al límite del plan, con tono, modo compacto y pie.',
    usedIn: 'Panel: shared.',
  },
  'molecules-viewModeToggle': {
    description: 'Cambio entre tabla y tarjetas y ajuste de columnas de una cuadrícula.',
    usedIn: 'Panel: bot, channels, contacts, conversations y 2 más. Otros componentes del paquete: ListToolbar, responsive.constants.',
  },
  'organisms-accordion': {
    description: 'Lista de preguntas y respuestas que se despliegan de a una, con título de nivel configurable.',
    usedIn: 'Panel: app, shared. Otros componentes del paquete: FaqBlock.',
  },
  'organisms-cookieBanner': {
    description: 'Aviso de cookies con aceptar, rechazar y configurar; fijo al pie o en el flujo.',
    usedIn: 'Panel: shared.',
  },
  'organisms-dialog': {
    description: 'Diálogo modal con título, descripción y cierre; puede no cerrarse al pulsar fuera.',
    usedIn: 'Panel: app, auth, billing, bookings y 9 más. Control Plane: accounts, banners, design, platform y 3 más. Otros componentes del paquete: DraftVersionsSheet, ImageEditorDialog, SectionEditor, SectionsPanel y 1 más.',
  },
  'organisms-draftVersionsSheet': {
    description: 'Hoja con las versiones publicadas de un borrador y la restauración con confirmación.',
    usedIn: 'Panel: bot, shared, store-settings.',
  },
  'organisms-editorTour': {
    description: 'Recorrido guiado sobre elementos de un editor, con progreso, omitir y terminar.',
    usedIn: 'Panel: bot, shared, store-settings.',
  },
  'organisms-filterSheet': {
    description: 'Barra de filtros de un listado por debajo de lg: búsqueda, hoja de filtros y chips activos.',
    usedIn: 'Panel: bookings, conversations, orders, shared. Otros componentes del paquete: filterSheet.styles.',
  },
  'organisms-imageEditorDialog': {
    description: 'Editor de imagen con recorte por proporción, zoom y límite de tamaño de archivo.',
    usedIn: 'Panel: shared, store-settings.',
  },
  'organisms-sheet': {
    description: 'Hoja deslizante inferior o lateral con título y pie de acciones.',
    usedIn: 'Panel: app, assistant, bot, conversations y 2 más. Otros componentes del paquete: DraftVersionsSheet, EditorShell, FilterSheet, FiltersPanel y 1 más.',
  },
  'organisms-tabs': {
    description: 'Pestañas con contenido, iconos y pestañas deshabilitadas.',
    usedIn: 'Panel: bookings, channels, shared, store-settings.',
  },
  'organisms-toast': {
    description: 'Avisos efímeros de éxito, error, advertencia o información con su proveedor.',
    usedIn: 'Panel: shared.',
  },
  'organisms-unsavedChangesGuard': {
    description: 'Aviso de cambios sin guardar y confirmación antes de salir de la pantalla.',
    usedIn: 'Panel: bot, shared, store-settings.',
  },
  'shop-availabilityBadge': {
    description: 'Disponibilidad de un producto: en stock, pocas unidades, agotado o bajo pedido.',
    usedIn: 'Panel: assistant, shared, storefront.',
  },
  'shop-filterChip': {
    description: 'Chip de un filtro activo con botón para quitarlo.',
    usedIn: 'Panel: shared. Otros componentes del paquete: FiltersPanel.',
  },
  'shop-jsonLd': {
    description: 'Datos estructurados para buscadores; no pinta nada visible.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-price': {
    description: 'Precio actual con el anterior tachado cuando hay descuento.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: PriceBlock.',
  },
  'shop-productImage': {
    description: 'Imagen de producto con proporciones fijas, carga diferida y modo decorativo.',
    usedIn: 'Panel: assistant, conversations, orders, shared y 1 más. Otros componentes del paquete: CartLines, CategoryCard, HeroBanner, MiniCartDrawer y 4 más.',
  },
  'shop-storeLogo': {
    description: 'Logo del negocio, o su nombre como respaldo cuando no hay imagen.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-addToCartButton': {
    description: 'Botón de agregar al carrito con estados de reposo, carga, éxito, error y no disponible.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-assistantAvatar': {
    description: 'Avatar del asistente de la tienda, con presencia y fondo claro o de marca.',
    usedIn: 'Panel: assistant, shared, store-settings. Otros componentes del paquete: AssistantPanel.',
  },
  'shop-bookingQuoteSummary': {
    description: 'Resumen de la cotización de una reserva: total, anticipo y saldo según el modo de pago.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-breadcrumbs': {
    description: 'Ruta de navegación hasta la ficha actual.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-cartIndicator': {
    description: 'Icono del carrito con el contador de productos.',
    usedIn: 'Panel: shared.',
  },
  'shop-categoryCard': {
    description: 'Categoría como tarjeta con imagen o como chip, con su cantidad de productos.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: CategoryListSection, StoreHomeLayout.',
  },
  'shop-optionCardGroup': {
    description: 'Grupo de opciones de una sola elección (envío, pago) con carga, vacío y error.',
    usedIn: 'Panel: shared, store-settings, storefront.',
  },
  'shop-policyHighlight': {
    description: 'Resumen de una política de la tienda como tarjeta o en línea, con enlace al detalle.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-priceBlock': {
    description: 'Bloque de precio de la ficha, con precio original y aviso de impuestos incluidos.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-productSpecifications': {
    description: 'Tabla de especificaciones de un producto.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: ProductDescriptionSection.',
  },
  'shop-quantityStepper': {
    description: 'Selector de cantidad con mínimo y máximo, que respeta el stock.',
    usedIn: 'Panel: bookings, shared, storefront. Otros componentes del paquete: CartLines.',
  },
  'shop-searchEmptyState': {
    description: 'Búsqueda sin resultados, con sugerencia y salidas para limpiar filtros o volver al inicio.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-storeAnnouncementBar': {
    description: 'Barra de anuncio de la tienda; no se pinta si no hay texto.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-variantSelector': {
    description: 'Selector de variantes con disponibilidad y mensaje de error.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: variantSelector.constants.',
  },
  'shop-assistantLauncher': {
    description: 'Botón flotante que abre el asistente de la tienda.',
    usedIn: 'Panel: assistant, shared.',
  },
  'shop-assistantPanel': {
    description: 'Panel del asistente de la tienda con avatar, título y conversación.',
    usedIn: 'Panel: assistant, shared.',
  },
  'shop-bannersBlock': {
    description: 'Bloque de banners promocionales del inicio de la tienda.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: ImageBannerSection, StoreHomeLayout.',
  },
  'shop-bookingSlotPicker': {
    description: 'Selector semanal de horarios de una reserva, con cupo y lista de espera.',
    usedIn: 'Panel: bookings, shared, storefront.',
  },
  'shop-cartLines': {
    description: 'Líneas del carrito con cantidad editable, quitar y deshacer.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-cartSummary': {
    description: 'Resumen del carrito con subtotal, total con impuestos y botón para pagar.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-categoryMenu': {
    description: 'Menú de categorías horizontal o vertical.',
    usedIn: 'Panel: shared.',
  },
  'shop-checkoutSummary': {
    description: 'Resumen del pedido en el checkout: productos, envío, total y plazo de entrega.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-contactBlock': {
    description: 'Datos de contacto del negocio: teléfono, correo y dirección.',
    usedIn: 'Panel: shared. Otros componentes del paquete: ContactSection, StoreHomeLayout, StoreUnavailableState.',
  },
  'shop-faqBlock': {
    description: 'Preguntas frecuentes del negocio en acordeón.',
    usedIn: 'Panel: shared. Otros componentes del paquete: FaqSection, StoreHomeLayout.',
  },
  'shop-filtersPanel': {
    description: 'Panel de filtros por facetas con conteo y limpieza.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-heroBanner': {
    description: 'Portada de la tienda en cuatro variantes, con una o dos llamadas a la acción.',
    usedIn: 'Panel: shared. Otros componentes del paquete: HeroSection, StoreHomeLayout, storeHomePresentation.constants.',
  },
  'shop-howItWorks': {
    description: 'Pasos de cómo comprar en la tienda.',
    usedIn: 'Panel: shared. Otros componentes del paquete: HowItWorksSection, StoreHomeLayout.',
  },
  'shop-miniCartDrawer': {
    description: 'Cajón que confirma el producto agregado y lleva al carrito.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-orderSummary': {
    description: 'Resumen de un pedido confirmado: productos, impuestos, envío, total y dirección.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-partnersBlock': {
    description: 'Logos de marcas y aliados del negocio.',
    usedIn: 'Panel: shared. Otros componentes del paquete: PartnersSection, StoreHomeLayout.',
  },
  'shop-productGallery': {
    description: 'Galería de imágenes de un producto con miniaturas.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-promoBanner': {
    description: 'Banner promocional con imagen, texto o ambos.',
    usedIn: 'Panel: shared. Otros componentes del paquete: BannersBlock, BannersCarousel.',
  },
  'shop-resultStates': {
    description: 'Resultado de una operación de la tienda: sin resultados, error o éxito.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-sortSelect': {
    description: 'Selector de orden de un listado de productos.',
    usedIn: 'Panel: shared.',
  },
  'shop-storeUnavailableState': {
    description: 'Tienda no disponible: borrador o suspendida, con el canal del vendedor.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-storyBlock': {
    description: 'Historia del negocio con imagen opcional y acento de marca.',
    usedIn: 'Panel: shared, storefront. Otros componentes del paquete: ImageTextSection, StoreHomeLayout.',
  },
  'shop-testimonialsBlock': {
    description: 'Testimonios de clientes del negocio.',
    usedIn: 'Panel: shared. Otros componentes del paquete: StoreHomeLayout, TestimonialsSection.',
  },
  'shop-checkoutLayout': {
    description: 'Contenedor con el ancho del checkout; el marco de la tienda lo pone la plantilla raíz.',
    usedIn: 'Panel: shared, storefront.',
  },
  'shop-storeHomeLayout': {
    description: 'Inicio de la tienda según su plantilla, con las secciones en el orden que guardó el negocio.',
    usedIn: 'Panel: shared, store-settings, storefront. Otros componentes del paquete: storeHomePresentation.constants.',
  },
  'templates-editorShell': {
    description: 'Cascarón de los editores a pantalla completa: cabecera, panel, lienzo, carga y error.',
    usedIn: 'Panel: bot, shared, store-settings.',
  },
  'templates-editorTaskPanel': {
    description: 'Panel de una tarea de edición con retorno, vista previa y botón de listo.',
    usedIn: 'Panel: bot, shared, store-settings.',
  },
  'templates-pageShell': {
    description: 'Plantilla de página con encabezado, y estados de carga y error con reintento.',
    usedIn: 'Panel: app, shared. Otros componentes del paquete: PageHeader.',
  },
} as const;
