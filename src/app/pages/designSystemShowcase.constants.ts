import type { Cart } from '@/shared/commerce/types';
import type { IconName } from '@/shared/ui/atoms/Icon';
import type { OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { mapToMoney } from '@/shared/commerce/mappers';
import type { components } from '@/shared/api';

/** Datos de ejemplo y nombres técnicos de la página del Design System (no son copy de producto). */

/** Secciones del catálogo, ordenadas por lo que la gente quiere resolver (no por capa de Atomic Design). */
export const DS_SECTION_IDS = {
  foundations: 'foundations',
  actions: 'actions',
  data: 'data',
  navigation: 'navigation',
  feedback: 'feedback',
  store: 'store',
  inventory: 'inventory',
} as const;

export type DsSectionId = (typeof DS_SECTION_IDS)[keyof typeof DS_SECTION_IDS];

export const DS_SECTIONS: readonly { id: DsSectionId; icon: IconName }[] = [
  { id: DS_SECTION_IDS.foundations, icon: 'Layers' },
  { id: DS_SECTION_IDS.actions, icon: 'MousePointerClick' },
  { id: DS_SECTION_IDS.data, icon: 'Table2' },
  { id: DS_SECTION_IDS.navigation, icon: 'Navigation' },
  { id: DS_SECTION_IDS.feedback, icon: 'BellRing' },
  { id: DS_SECTION_IDS.store, icon: 'ShoppingBag' },
  { id: DS_SECTION_IDS.inventory, icon: 'ClipboardList' },
];

export const DS_DEFAULT_SECTION: DsSectionId = DS_SECTION_IDS.foundations;

/** Capa de Atomic Design: se muestra como badge en cada bloque. */
export const DS_LAYERS = {
  atom: 'atom',
  molecule: 'molecule',
  organism: 'organism',
  template: 'template',
} as const;

export type DsLayer = (typeof DS_LAYERS)[keyof typeof DS_LAYERS];

/** Sección del catálogo donde se muestra cada componente fuera de la tienda; el resto se muestra en «Tienda». */
const DS_NON_STORE_SECTION: Record<string, DsSectionId> = {
  BrandLogo: DS_SECTION_IDS.foundations,
  BrandIcons: DS_SECTION_IDS.foundations,
  SegmentedControl: DS_SECTION_IDS.actions,
  ImageUploadField: DS_SECTION_IDS.actions,
  Chip: DS_SECTION_IDS.actions,
  ColorInput: DS_SECTION_IDS.actions,
  TextLink: DS_SECTION_IDS.actions,
  LinkButton: DS_SECTION_IDS.actions,
  SmartLink: DS_SECTION_IDS.actions,
  CardButton: DS_SECTION_IDS.data,
  IconTile: DS_SECTION_IDS.data,
  ListRowButton: DS_SECTION_IDS.data,
  ChatBubble: DS_SECTION_IDS.data,
  ChatDaySeparator: DS_SECTION_IDS.data,
  ChatTypingIndicator: DS_SECTION_IDS.data,
  ChatSurface: DS_SECTION_IDS.data,
  ChatComposer: DS_SECTION_IDS.data,
  SourceChip: DS_SECTION_IDS.data,
  ConfidenceBadge: DS_SECTION_IDS.data,
  CountBadge: DS_SECTION_IDS.data,
  SourcesFooter: DS_SECTION_IDS.data,
  MoneyText: DS_SECTION_IDS.data,
  Table: DS_SECTION_IDS.data,
  SafeHtml: DS_SECTION_IDS.data,
  MaskedValue: DS_SECTION_IDS.data,
  BackButton: DS_SECTION_IDS.navigation,
  DetailHeader: DS_SECTION_IDS.navigation,
  DetailStateView: DS_SECTION_IDS.navigation,
  PageHeader: DS_SECTION_IDS.navigation,
  ListToolbar: DS_SECTION_IDS.navigation,
  FilterSheet: DS_SECTION_IDS.navigation,
  ViewModeToggle: DS_SECTION_IDS.navigation,
  SectionHeader: DS_SECTION_IDS.navigation,
  AlertBanner: DS_SECTION_IDS.feedback,
  FormAlert: DS_SECTION_IDS.feedback,
  PasswordInput: DS_SECTION_IDS.actions,
  AuthCardHeader: DS_SECTION_IDS.navigation,
  EmptyState: DS_SECTION_IDS.feedback,
  SubscriptionStatusChip: DS_SECTION_IDS.feedback,
  Toast: DS_SECTION_IDS.feedback,
  PlanGateModal: DS_SECTION_IDS.feedback,
  PaymentCheckoutModal: DS_SECTION_IDS.feedback,
  TrialStatus: DS_SECTION_IDS.feedback,
  TrialManagerBanner: DS_SECTION_IDS.feedback,
  UnsavedChangesGuard: DS_SECTION_IDS.feedback,
  ContactRegistrationForm: DS_SECTION_IDS.actions,
  ImageEditorDialog: DS_SECTION_IDS.actions,
};

export const getComponentSection = (name: string): DsSectionId => DS_NON_STORE_SECTION[name] ?? DS_SECTION_IDS.store;

export const isDsSectionId = (value: string | null): value is DsSectionId =>
  DS_SECTIONS.some((section) => section.id === value);

/** Anchos del banco de pruebas: los mismos 6 puntos de verificación de `CLAUDE.md`. */
export const DS_PREVIEW_WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
export const DS_PREVIEW_FULL = 'full' as const;
export const DS_LAB_STATE = { normal: 'normal', disabled: 'disabled' } as const;

/** Parámetros de la vista previa. */
export const DS_PREVIEW_PARAMS = { section: 'section', disabled: 'disabled' } as const;

export const DS_AVATAR_NAMES = ['Carlos Mendoza', 'Ana María', 'Tienda Colombia', 'Julián Pérez'] as const;

/** Fuentes de ejemplo del pie de citas (producto y política); solo datos de la vista de catálogo. */
export const DS_SAMPLE_SOURCES: components['schemas']['BotSource'][] = [
  { type: 'product', id: 'prd_demo', label: 'Set de bloques de madera' },
  { type: 'policy', id: 'pol_demo', label: 'Política de envíos' },
];

export const DS_CATEGORY_NAMES = {
  toys: 'Juguetes',
  construction: 'Construcción',
} as const;

export const DS_OPTION_GROUP_NAME = 'commerceDeliveryDemo';

export const DS_STATUS_UNUSED = 'Sin uso';

export const DS_COMPONENTS: { name: string; layer: string; usedIn: string; status: string }[] = [
  { name: 'StoreLogo', layer: 'Átomo', usedIn: 'Cabecera y portada de la tienda', status: 'En uso' },
  { name: 'Price / PriceBlock', layer: 'Átomo / Molécula', usedIn: 'Tarjetas, ficha y resúmenes', status: 'En uso' },
  { name: 'AvailabilityBadge', layer: 'Átomo', usedIn: 'Ficha y tarjeta de producto', status: 'En uso' },
  { name: 'ProductImage', layer: 'Átomo', usedIn: 'Tarjetas, galería, carrito y mini-carrito', status: 'En uso' },
  { name: 'FilterChip', layer: 'Átomo', usedIn: 'Listado (categoría y búsqueda)', status: 'En uso' },
  { name: 'QuantityStepper', layer: 'Molécula', usedIn: 'Ficha y carrito', status: 'En uso' },
  { name: 'AddToCartButton', layer: 'Molécula', usedIn: 'Ficha y tarjeta de producto', status: 'En uso' },
  { name: 'Breadcrumbs', layer: 'Molécula', usedIn: 'Categoría y ficha', status: 'En uso' },
  { name: 'CartIndicator', layer: 'Molécula', usedIn: 'Cabecera de la tienda', status: 'En uso' },
  { name: 'OptionCardGroup', layer: 'Molécula', usedIn: 'Checkout (envío y pago)', status: 'En uso' },
  { name: 'SearchEmptyState', layer: 'Molécula', usedIn: 'Búsqueda sin resultados', status: 'En uso' },
  { name: 'CategoryCard', layer: 'Molécula', usedIn: 'Inicio (categorías destacadas)', status: 'En uso' },
  { name: 'StoreAnnouncementBar', layer: 'Molécula', usedIn: 'Franja superior de toda la tienda (anuncio del negocio)', status: 'En uso' },
  { name: 'CookieBanner', layer: 'Organismo', usedIn: 'Pie de la tienda y de la landing (aviso de cookies, T6)', status: 'En uso' },
  { name: 'CookiePreferencesDialog', layer: 'Organismo', usedIn: 'Aviso de cookies y enlace «Preferencias de cookies» del pie (T6)', status: 'En uso' },
  { name: 'PolicyHighlight', layer: 'Molécula', usedIn: 'Inicio y ficha (políticas)', status: 'En uso' },
  { name: 'ProductSpecifications', layer: 'Molécula', usedIn: 'Ficha (especificaciones)', status: 'En uso' },
  { name: 'AlertBanner', layer: 'Molécula', usedIn: 'Carrito (conflictos de stock y precio)', status: 'En uso' },
  { name: 'FormAlert', layer: 'Molécula', usedIn: 'Acceso, registro, recuperación, invitación, Métodos de acceso y diálogos de equipo (resultado de un envío)', status: 'En uso' },
  { name: 'PasswordInput', layer: 'Molécula', usedIn: 'Acceso, registro, restablecimiento y Métodos de acceso (campo con mostrar u ocultar)', status: 'En uso' },
  { name: 'AuthCardHeader', layer: 'Molécula', usedIn: 'Tarjetas de acceso: iniciar sesión, registro, recuperación, invitación y restablecer', status: 'En uso' },
  { name: 'NoticeBar', layer: 'Molécula', usedIn: 'Barra superior del panel (estado, conexión y mantenimiento)', status: 'En uso' },
  { name: 'BackToTopButton', layer: 'Molécula', usedIn: 'Documentos legales (Términos y Privacidad) y landing (botón flotante con progreso de lectura)', status: 'En uso' },
  { name: 'EmptyState', layer: 'Molécula', usedIn: 'Carrito vacío', status: 'En uso' },
  { name: 'CardButton', layer: 'Átomo', usedIn: 'Centro de ayuda (temas) y CategoryCard', status: 'En uso' },
  { name: 'IconTile', layer: 'Átomo', usedIn: 'Centro de ayuda (guías, pasos y soporte)', status: 'En uso' },
  { name: 'SectionHeader', layer: 'Molécula', usedIn: 'Centro de ayuda (encabezados de sección)', status: 'En uso' },
  { name: 'SectorPicker', layer: 'Molécula', usedIn: 'Bienvenida (sector del negocio)', status: 'En uso' },
  { name: 'SectorSuggestion', layer: 'Organismo', usedIn: 'Configuración del bot (identidad) y apariencia de la tienda', status: 'En uso' },
  { name: 'Chip', layer: 'Molécula', usedIn: 'Simulador del bot y respuestas rápidas del asistente', status: 'En uso' },
  { name: 'SegmentedControl', layer: 'Molécula', usedIn: 'Intervalo de cobro y vistas de la bandeja; vista del dashboard del Control Plane (packages/ui)', status: 'En uso' },
  { name: 'ImageUploadField', layer: 'Molécula', usedIn: 'Catálogo (imágenes del producto, con texto alternativo)', status: 'En uso' },
  { name: 'ViewModeToggle', layer: 'Molécula', usedIn: 'Catálogo, pedidos, contactos y conversaciones (tabla o tarjetas y columnas)', status: 'En uso' },
  { name: 'ListRowButton', layer: 'Molécula', usedIn: 'Bandeja de conversaciones y respuestas rápidas', status: 'En uso' },
  { name: 'ColorInput', layer: 'Átomo', usedIn: 'Catálogo del Design System (átomos)', status: 'En uso' },
  { name: 'ImageEditorDialog', layer: 'Organismo', usedIn: 'Mi tienda → Apariencia (logo, portada, historia y marcas) e imagen del asesor; quita fondo liso en logo, asesor y marcas', status: 'En uso' },
  { name: 'UnsavedChangesGuard', layer: 'Organismo', usedIn: 'Configuración del bot y Mi tienda', status: 'En uso' },
  { name: 'ContactRegistrationForm', layer: 'Organismo', usedIn: 'Alta de contacto en Contactos y en la bandeja de conversaciones', status: 'En uso' },
  { name: 'MoneyText', layer: 'Molécula', usedIn: 'Totales de pedido y checkout (exacto) y medidores (compacto)', status: 'En uso' },
  { name: 'TextLink', layer: 'Átomo', usedIn: 'Ayuda, documentos legales y asistente', status: 'En uso' },
  { name: 'LinkButton', layer: 'Átomo', usedIn: 'Contactos (tarjeta, tabla y detalle)', status: 'En uso' },
  { name: 'Table', layer: 'Átomo', usedIn: 'Agenda, contactos, facturación y dashboard; listado de negocios del Control Plane (packages/ui)', status: 'En uso' },
  { name: 'SafeHtml', layer: 'Átomo', usedIn: 'Ficha de producto (descripción de terceros)', status: 'En uso' },
  { name: 'BrandLogo', layer: 'Átomo', usedIn: 'Barra lateral, layout y onboarding', status: 'En uso' },
  { name: 'BrandIcons', layer: 'Átomo', usedIn: 'Iconos de canales y redes sociales', status: 'En uso' },
  { name: 'BackButton', layer: 'Molécula', usedIn: 'Compuesto dentro de DetailHeader y pantallas sin permiso', status: 'En uso' },
  { name: 'DetailStateView', layer: 'Molécula', usedIn: 'Error, no encontrado y sin permiso de las fichas (pedido, contacto, reserva, producto del catálogo)', status: 'En uso' },
  { name: 'DetailHeader', layer: 'Molécula', usedIn: 'Fichas, altas y ediciones del panel (pedido, contacto, reserva, producto, equipo, canal y bot) y ficha de negocio del Control Plane (packages/ui)', status: 'En uso' },
  { name: 'EditorShell / EditorWorkspace / EditorSkeleton / EditorLoadError / EditorTaskPanel', layer: 'Plantilla', usedIn: 'Patrón P11: editores de apariencia de la tienda y del bot (agenda en la siguiente fase)', status: 'En uso' },
  { name: 'DraftVersionsSheet', layer: 'Organismo', usedIn: 'Patrón P11: historial de versiones publicadas de la apariencia y del bot', status: 'En uso' },
  { name: 'EditorTour', layer: 'Organismo', usedIn: 'Patrón P11: recorrido de ayuda de los editores de apariencia y del bot', status: 'En uso' },
  { name: 'PageHeader', layer: 'Molécula', usedIn: 'Compuesto dentro de PageShell y resumen del bot (se adopta por área en la re-auditoría)', status: 'En uso' },
  { name: 'ChatBubble', layer: 'Molécula', usedIn: 'Chat de conversaciones, simulador del bot y asesor de la tienda (estilo moderno)', status: 'En uso' },
  { name: 'ChatDaySeparator', layer: 'Molécula', usedIn: 'Chat de conversaciones', status: 'En uso' },
  { name: 'ChatTypingIndicator', layer: 'Molécula', usedIn: 'Asesor de la tienda (estilo moderno)', status: 'En uso' },
  { name: 'ChatSurface', layer: 'Molécula', usedIn: 'Chat de conversaciones, simulador del bot y asesor de la tienda', status: 'En uso' },
  { name: 'ChatComposer', layer: 'Molécula', usedIn: 'Chat de conversaciones, simulador del bot y asesor de la tienda (estilo moderno)', status: 'En uso' },
  { name: 'SourceChip', layer: 'Átomo', usedIn: 'Pie de citas del bot (chat del panel) y del asistente de la tienda', status: 'En uso' },
  { name: 'CountBadge', layer: 'Átomo', usedIn: 'No leídos de la bandeja, pedidos del chat, filtros activos y carrito de la tienda', status: 'En uso' },
  { name: 'ConfidenceBadge', layer: 'Átomo', usedIn: 'Pie de citas del bot (chat del panel) y del asistente de la tienda', status: 'En uso' },
  { name: 'SourcesFooter', layer: 'Molécula', usedIn: 'Pie de citas del bot (chat del panel) y del asistente de la tienda', status: 'En uso' },
  { name: 'ListToolbar', layer: 'Molécula', usedIn: 'Pedidos, contactos, catálogo, conversaciones y canales del bot; negocios del Control Plane (packages/ui)', status: 'En uso' },
  { name: 'LoadingRegion', layer: 'Molécula', usedIn: 'Contenedor de carga de 1F (un role="status" para los Skeleton); esqueletos del Control Plane (packages/ui)', status: 'En uso' },
  { name: 'ErrorState / Pagination / StatCard / Dialog', layer: 'Molécula / Organismo', usedIn: 'Panel y Control Plane: la vista vive en packages/ui con textos por props; shared/ui inyecta el catálogo i18n', status: 'En uso' },
  { name: 'FilterSheet', layer: 'Organismo', usedIn: 'Filtros de conversaciones, pedidos, catálogo y reservas por debajo de lg', status: 'En uso' },
  { name: 'MaskedValue', layer: 'Molécula', usedIn: 'Contactos (teléfono y correo)', status: 'En uso' },
  { name: 'SmartLink', layer: 'Molécula', usedIn: 'Navegación del panel', status: 'En uso' },
  { name: 'SubscriptionStatusChip', layer: 'Molécula', usedIn: 'Compuesto dentro de TrialStatus', status: 'En uso' },
  { name: 'Toast', layer: 'Organismo', usedIn: 'Avisos del panel (useToast)', status: 'En uso' },
  { name: 'PlanGateModal', layer: 'Organismo', usedIn: 'Canales (cupo agotado)', status: 'En uso' },
  { name: 'PaymentCheckoutModal', layer: 'Organismo', usedIn: 'Facturación (cambio de plan)', status: 'En uso' },
  { name: 'TrialStatus', layer: 'Organismo', usedIn: 'Pie de la barra lateral y de la hoja «Más»', status: 'En uso' },
  { name: 'TrialManagerBanner', layer: 'Organismo', usedIn: 'Layout del panel', status: 'En uso' },
  { name: 'JsonLd', layer: 'Átomo', usedIn: 'Ficha de producto (datos estructurados)', status: 'En uso' },
  { name: 'SearchBox', layer: 'Molécula', usedIn: 'Compuesto dentro de StoreHeader', status: 'En uso' },
  { name: 'VariantSelector', layer: 'Molécula', usedIn: 'Ficha de producto', status: 'En uso' },
  { name: 'LegalNotice', layer: 'Organismo', usedIn: 'Carrito y ficha de producto', status: 'En uso' },
  { name: 'CategoryMenu', layer: 'Organismo', usedIn: 'Compuesto dentro de StoreHeader', status: 'En uso' },
  { name: 'FiltersPanel', layer: 'Organismo', usedIn: 'Compuesto dentro de CatalogListingLayout', status: 'En uso' },
  { name: 'SortSelect', layer: 'Organismo', usedIn: 'Compuesto dentro de CatalogListingLayout', status: 'En uso' },
  { name: 'ProductCard', layer: 'Organismo', usedIn: 'Compuesto dentro de ProductGrid', status: 'En uso' },
  { name: 'ProductGrid', layer: 'Organismo', usedIn: 'Inicio y listados de la tienda', status: 'En uso' },
  { name: 'ProductGallery', layer: 'Organismo', usedIn: 'Ficha de producto', status: 'En uso' },
  { name: 'CartLines', layer: 'Organismo', usedIn: 'Carrito', status: 'En uso' },
  { name: 'CartSummary', layer: 'Organismo', usedIn: 'Carrito', status: 'En uso' },
  { name: 'HeroBanner', layer: 'Organismo', usedIn: 'Inicio de la tienda (variantes banner, compact, image y split; con imagen de portada, todas menos split la muestran a ancho completo)', status: 'En uso' },
  { name: 'StoryBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (plantillas Vitrina y Servicios)', status: 'En uso' },
  { name: 'Accordion', layer: 'Organismo', usedIn: 'Preguntas frecuentes de la tienda y de la landing', status: 'En uso' },
  { name: 'PromoBanner', layer: 'Organismo', usedIn: 'Banners del inicio de la tienda (tres estilos: imagen con texto, solo texto, solo imagen)', status: 'En uso' },
  { name: 'BannersBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (sección Banners, de 1 a 3 en columnas)', status: 'En uso' },
  { name: 'PartnersBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (sección Marcas y aliados)', status: 'En uso' },
  { name: 'TestimonialsBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (sección Opiniones)', status: 'En uso' },
  { name: 'FaqBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (sección Preguntas frecuentes)', status: 'En uso' },
  { name: 'HowItWorks', layer: 'Organismo', usedIn: 'Inicio de la tienda (plantilla Servicios)', status: 'En uso' },
  { name: 'ContactBlock', layer: 'Organismo', usedIn: 'Inicio de la tienda (plantilla Servicios)', status: 'En uso' },
  { name: 'StoreHomeLayout', layer: 'Plantilla', usedIn: 'Inicio de la tienda (Esencial, Vitrina y Servicios)', status: 'En uso' },
  { name: 'StoreHeader', layer: 'Organismo', usedIn: 'Cabecera de la tienda', status: 'En uso' },
  { name: 'StoreFooter', layer: 'Organismo', usedIn: 'Pie de la tienda', status: 'En uso' },
  { name: 'AssistantAvatar', layer: 'Molécula', usedIn: 'Botón flotante, encabezado del panel y hoja móvil del asesor de la tienda', status: 'En uso' },
  { name: 'AssistantLauncher', layer: 'Organismo', usedIn: 'Asistente de la tienda', status: 'En uso' },
  { name: 'AssistantPanel', layer: 'Organismo', usedIn: 'Asistente de la tienda', status: 'En uso' },
  { name: 'CheckoutLayout', layer: 'Plantilla', usedIn: 'Checkout, resultado y confirmación', status: 'En uso' },
  { name: 'BookingQuoteSummary', layer: 'Molécula', usedIn: 'Reserva de servicios (resumen de cobro)', status: 'En uso' },
  { name: 'BookingSlotPicker', layer: 'Organismo', usedIn: 'Reserva de servicios (fecha y hora)', status: 'En uso' },
];

export const DS_COMPONENT_TITLES = {
  price: 'Price',
  priceBlock: 'PriceBlock',
  availability: 'AvailabilityBadge',
  productImage: 'ProductImage',
  filterChip: 'FilterChip',
  storeLogo: 'StoreLogo',
  quantity: 'QuantityStepper + AddToCartButton',
  breadcrumbs: 'Breadcrumbs',
  cartIndicator: 'CartIndicator + CategoryCard',
  optionCardGroup: 'OptionCardGroup',
  searchEmpty: 'SearchEmptyState',
  announcement: 'StoreAnnouncementBar',
  policy: 'PolicyHighlight',
  specifications: 'ProductSpecifications',
  alert: 'AlertBanner',
  checkoutSummary: 'CheckoutSummary',
  orderSummary: 'OrderSummary',
  catalogListing: 'CatalogListingLayout',
  miniCart: 'MiniCartDrawer',
  unavailable: 'StoreUnavailableState',
  checkoutLayout: 'CheckoutLayout',
  cartOnly: 'CartIndicator',
  categoryOnly: 'CategoryCard',
  logoOnly: 'StoreLogo',
} as const;

export const DS_SELECT_OPTIONS: { value: string; label: string }[] = [
  { value: 'opcion1', label: 'Opción 1 - Bogotá' },
  { value: 'opcion2', label: 'Opción 2 - Medellín' },
  { value: 'opcion3', label: 'Opción 3 - Cali' },
];

export const DS_SPEC_ROWS: { name: string; value: string }[] = [
  { name: 'Material', value: 'Madera certificada' },
  { name: 'Edad recomendada', value: '3 a 6 años' },
];

export const DS_DELIVERY_OPTIONS: OptionCard[] = [
  { id: 'standard', value: 'standard', title: 'Envío nacional por transportadora', description: '3 a 5 días hábiles', trailing: '$ 12.000' },
  { id: 'pickup', value: 'pickup', title: 'Recoger en tienda', description: 'Disponible hoy', trailing: 'Gratis' },
];

export const DS_CHECKOUT_CART = {
  id: 'cart_demo',
  subtotalCop: 8990000,
  totalCop: 8990000,
  taxAmountCop: 1436000,
  lines: [
    {
      id: 'line_demo_1',
      productId: 'prod_demo_1',
      productSlug: 'torre-de-aros',
      productName: 'Torre de aros',
      quantity: 2,
      unitPriceCop: 4495000,
      totalPriceCop: 8990000,
    },
  ],
} satisfies Cart;

export const DS_ORDER_ITEMS = [
  { id: 'item_demo_1', name: 'Torre de aros', quantity: 2, totalPriceCop: 8990000 },
];

export const DS_ORDER_ADDRESS = {
  addressLine: 'Calle 100 # 15-20',
  city: 'Bogotá D.C.',
  department: 'Bogotá D.C.',
};

export const DS_MINI_CART_ITEM = {
  name: 'Torre de aros',
  imageUrl: '/assets/brand/salepilot-mark-light.png',
  variantName: 'Multicolor',
  quantity: 2,
  price: mapToMoney(8990000),
};

export const DS_BREADCRUMBS = [
  { label: 'Inicio', href: '#' },
  { label: 'Juguetes' },
  { label: 'Torre de aros' },
];

/** Canal de atención de ejemplo del estado «temporalmente no disponible» (datos de muestra, sin personas reales). */
export const DS_SUSPENDED_SELLER = {
  name: 'Tienda de ejemplo',
  supportEmail: 'atencion@ejemplo.co',
  phone: '+573001112233',
} as const;

export const DS_SAMPLE = {
  requestId: 'req_8f93a021b',
  searchQuery: 'tractr',
  deliveryEta: '3 a 5 días hábiles',
  businessName: 'Tienda de ejemplo',
  fallbackLabel: 'Mi tienda',
  productAlt: 'Producto de ejemplo',
  missingImageAlt: 'Imagen no disponible',
} as const;

export const DS_ICON_SIZES_LIST = [
  { size: '2xs', label: '2xs (12px)' },
  { size: 'xs', label: 'xs (14px)' },
  { size: 'sm', label: 'sm (16px)' },
  { size: 'md', label: 'md (20px)' },
  { size: 'lg', label: 'lg (24px)' },
  { size: 'xl', label: 'xl (32px)' },
  { size: '2xl', label: '2xl (40px)' },
  { size: '3xl', label: '3xl (48px)' },
] as const;

export const DS_ICON_VARIANTS_LIST = [
  { variant: 'default', label: 'Default' },
  { variant: 'muted', label: 'Muted' },
  { variant: 'primary', label: 'Primary' },
  { variant: 'success', label: 'Success' },
  { variant: 'warning', label: 'Warning' },
  { variant: 'danger', label: 'Danger' },
] as const;

export const DS_ICON_ACCESSIBILITY_DEMO = {
  label: 'Catálogo sincronizado',
  description: 'Renderiza role="img" y aria-label accesible para tecnologías de asistencia.',
} as const;


export const CHECKOUT_DEMO_STATE = {
  cart: 'cart',
  pending: 'pending',
  server: 'server',
} as const;

export const SORT_DEMO = 'popular';

export type CheckoutDemoState = (typeof CHECKOUT_DEMO_STATE)[keyof typeof CHECKOUT_DEMO_STATE];

/** Valores de ejemplo de los controles de la pestaña de átomos. */
export const DS_SEGMENT = { month: 'month', year: 'year' } as const;
export const DS_SAMPLE_COLOR = '#4f46e5';

/** Ids del detalle de las tarjetas de prueba del catálogo: distintos del de la barra lateral, que ya está en la página. */
export const DS_TRIAL_DETAIL_IDS = { card: 'ds-trial-status-detail', collapsed: 'ds-trial-status-collapsed-detail' } as const;

/** Foto de ejemplo del editor de imagen (SVG en línea, sin red) y su límite de peso. */
const DS_IMAGE_SAMPLE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/><circle cx="480" cy="420" r="220" fill="#ffffff" fill-opacity=".85"/><rect x="860" y="300" width="520" height="520" rx="60" fill="#111827" fill-opacity=".6"/></svg>';
export const DS_IMAGE_SAMPLE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(DS_IMAGE_SAMPLE_SVG)}`;
export const DS_IMAGE_SAMPLE_MAX_BYTES = 2 * 1024 * 1024;
