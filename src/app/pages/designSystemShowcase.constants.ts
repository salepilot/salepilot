import type { Cart } from '@/shared/commerce/types';
import type { OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { mapToMoney } from '@/shared/commerce/mappers';

/** Datos de ejemplo y nombres técnicos de la página del Design System (no son copy de producto). */

export const DS_TAB_IDS = {
  atoms: 'atoms',
  molecules: 'molecules',
  commerce: 'commerce',
  organisms: 'organisms',
  spacing: 'spacing',
} as const;

export const DS_AVATAR_NAMES = ['Carlos Mendoza', 'Ana María', 'Tienda Colombia', 'Julián Pérez'] as const;

export const DS_CATEGORY_NAMES = {
  toys: 'Juguetes',
  construction: 'Construcción',
} as const;

export const DS_OPTION_GROUP_NAME = 'commerceDeliveryDemo';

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
  { name: 'PolicyHighlight', layer: 'Molécula', usedIn: 'Inicio y ficha (políticas)', status: 'En uso' },
  { name: 'ProductSpecifications', layer: 'Molécula', usedIn: 'Ficha (especificaciones)', status: 'En uso' },
  { name: 'AlertBanner', layer: 'Molécula', usedIn: 'Carrito (conflictos de stock y precio)', status: 'En uso' },
  { name: 'EmptyState', layer: 'Molécula', usedIn: 'Carrito vacío', status: 'En uso' },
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
  policy: 'PolicyHighlight',
  specifications: 'ProductSpecifications',
  alert: 'AlertBanner',
  checkoutSummary: 'CheckoutSummary',
  orderSummary: 'OrderSummary',
  catalogListing: 'CatalogListingLayout',
  miniCart: 'MiniCartDrawer',
  unavailable: 'StoreUnavailableState',
} as const;

export const DS_TENANT_FONT_OPTIONS: { value: string; label: string }[] = [
  { value: 'system', label: 'Sistema (Nativo)' },
  { value: 'inter', label: 'Inter' },
  { value: 'roboto', label: 'Roboto' },
  { value: 'poppins', label: 'Poppins' },
];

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

export const DS_SAMPLE = {
  requestId: 'req_8f93a021b',
  hexPlaceholder: '#4F46E5',
  logoPlaceholder: 'https://ejemplo.com/logo.png',
  searchQuery: 'tractr',
  deliveryEta: '3 a 5 días hábiles',
  businessName: 'Tienda de ejemplo',
  fallbackLabel: 'Mi tienda',
  productAlt: 'Producto de ejemplo',
  missingImageAlt: 'Imagen no disponible',
} as const;

export const DS_ICON_SIZES_LIST = [
  { size: 'xs', label: 'xs (14px)' },
  { size: 'sm', label: 'sm (16px)' },
  { size: 'md', label: 'md (20px)' },
  { size: 'lg', label: 'lg (24px)' },
  { size: 'xl', label: 'xl (32px)' },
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

export interface FluidTokenItem {
  token: string;
  variable: string;
  tailwindClass: string;
  formula: string;
  mobileValue: string;
  desktopValue: string;
  description: string;
}

export const DS_FLUID_TOKENS: FluidTokenItem[] = [
  {
    token: 'Layout Gutter',
    variable: '--space-layout-gutter',
    tailwindClass: 'px-layout-gutter / -mx-layout-gutter',
    formula: 'clamp(1rem, 0.765rem + 1.002vw, 2rem)',
    mobileValue: '16 px',
    desktopValue: '32 px',
    description: 'Padding perimetral de páginas, contenedores principales y vistas del sistema.',
  },
  {
    token: 'Section Gap',
    variable: '--space-section-gap',
    tailwindClass: 'py-section / gap-section',
    formula: 'clamp(2rem, 1.294rem + 3.012vw, 5rem)',
    mobileValue: '32 px',
    desktopValue: '80 px',
    description: 'Separación vertical macro entre módulos y secciones completas.',
  },
  {
    token: 'Surface Inset',
    variable: '--space-surface-inset',
    tailwindClass: 'p-surface / gap-surface',
    formula: 'clamp(1rem, 0.882rem + 0.501vw, 1.5rem)',
    mobileValue: '16 px',
    desktopValue: '24 px',
    description: 'Padding interior de tarjetas modulares, paneles y hojas de contenido.',
  },
];

export interface SemanticStackItem {
  token: string;
  variable: string;
  tailwindClass: string;
  fixedValue: string;
  useCase: string;
}

export const DS_SEMANTIC_STACK_TOKENS: SemanticStackItem[] = [
  {
    token: 'Stack XS',
    variable: '--space-stack-xs',
    tailwindClass: 'gap-stack-xs / mb-stack-xs',
    fixedValue: '4 px (0.25rem)',
    useCase: 'Distancia entre etiquetas y campos de formulario, o metadatos acoplados.',
  },
  {
    token: 'Stack SM',
    variable: '--space-stack-sm',
    tailwindClass: 'gap-stack-sm / mb-stack-sm',
    fixedValue: '8 px (0.5rem)',
    useCase: 'Separación entre encabezado de tarjeta y su descripción/subtítulo.',
  },
  {
    token: 'Stack MD',
    variable: '--space-stack-md',
    tailwindClass: 'gap-stack-md / space-y-stack-md',
    fixedValue: '16 px (1rem)',
    useCase: 'Régimen estándar entre párrafos, listas de inputs y elementos de lista.',
  },
  {
    token: 'Stack LG',
    variable: '--space-stack-lg',
    tailwindClass: 'gap-stack-lg / space-y-stack-lg',
    fixedValue: '24 px (1.5rem)',
    useCase: 'Separación entre grupos o fieldsets dentro de un formulario estructurado.',
  },
  {
    token: 'Stack XL',
    variable: '--space-stack-xl',
    tailwindClass: 'gap-stack-xl / space-y-stack-xl',
    fixedValue: '32 px (2rem)',
    useCase: 'Separación entre bloques independientes dentro de una misma tarjeta.',
  },
];

export const DS_STACK_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
export type StackDemoSize = (typeof DS_STACK_SIZES)[number];

export const DS_SIMULATOR_PRESETS = [
  { label: 'Móvil (375 px)', width: 375, gutterPx: 16, sectionPx: 32, surfacePx: 16 },
  { label: 'Tablet (768 px)', width: 768, gutterPx: 20, sectionPx: 49, surfacePx: 18 },
  { label: 'Laptop (1024 px)', width: 1024, gutterPx: 24, sectionPx: 64, surfacePx: 21 },
  { label: 'Escritorio (1440 px)', width: 1440, gutterPx: 32, sectionPx: 80, surfacePx: 24 },
] as const;

export const DS_SPACING_STRINGS = {
  gridTitle: '4px / 8px Soft Grid',
  gridCategory: 'Base Grid',
  gridDesc: 'Escala armónica base (--space-1 a --space-12) para múltiplos proporcionales.',
  fluidTitle: 'CSS clamp()',
  fluidCategory: 'Interpolación Fluida',
  fluidDesc: 'Escalado continuo entre 375 px y 1440 px sin saltos bruscos de media queries.',
  tokensTitle: 'Tokens Semánticos',
  tokensCategory: 'Arquitectura 3-Tier',
  tokensDesc: 'Primitivos (escala) → Semánticos (layout/surface/stack) → Componentes.',
  simulatedWidth: 'Ancho simulado:',
  gutterLabel: '--space-layout-gutter:',
  sectionLabel: '--space-section-gap:',
  surfaceLabel: '--space-surface-inset:',
  viewportPrefix: 'Viewport: ',
  gutterPrefix: 'px-layout-gutter: ',
  surfaceSuffix: 'px',
  cardTitle: 'Tarjeta de Comercio',
  cardDesc: 'Este contenedor adapta su relleno y márgenes interiores fluidamente utilizando la fórmula matemática lineal de CSS clamp().',
  mainAction: 'Acción Principal',
  detailsAction: 'Detalles',
  proportionalVisual: 'Visualización Proporcional',
  levelTh: 'Nivel',
  variableTh: 'Variable',
  fixedValueTh: 'Valor Fijo',
  recommendedUseTh: 'Uso Recomendado',
  stackPrefix: 'Stack ',
  gapClassPrefix: 'gap-stack-',
  surfaceClassPrefix: 'p-surface (',
  item1Header: 'Elemento 1 (Encabezado)',
  item2Body: 'Elemento 2 (Cuerpo / Contenido)',
  item3Footer: 'Elemento 3 (Acción o Barra inferior)',
  guidelinesSubtitle: 'Principios rectores para mantener consistencia y ergonomía en todas las superficies.',
  rule1Title: '1. Ley de Proximidad de Gestalt',
  rule1Desc: 'El relleno interno (padding) de un componente debe ser estrictamente menor que el espacio (gap/margin) que lo separa de elementos vecinos.',
  rule2Title: '2. Ergonomía Táctil (WCAG AA)',
  rule2Desc: 'Los controles interactivos en dispositivos móviles deben garantizar un área de toque de al menos 44×44 px y una separación mínima entre enlaces.',
  rule3Title: '3. Macro Fluido vs. Micro Estable',
  rule3Desc: 'Los márgenes de página y alturas de sección escalan suavemente con el ancho del dispositivo; los espacios entre icono y texto o etiqueta e input permanecen fijos.',
  rule4Title: '4. Container Queries para Reutilización',
  rule4Desc: 'En componentes complejos dentro de sidebars o cuadrículas asimétricas, el espaciado interno responde al ancho disponible de su contenedor directo (@container) y no solo al viewport general.',
} as const;


