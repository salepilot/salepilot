import type { Cart } from '@/shared/commerce/types';
import type { OptionCard } from '@/shared/ui/commerce/molecules/OptionCardGroup';
import { mapToMoney } from '@/shared/commerce/mappers';

/** Datos de ejemplo y nombres técnicos de la página del Design System (no son copy de producto). */

export const DS_TAB_IDS = {
  atoms: 'atoms',
  molecules: 'molecules',
  commerce: 'commerce',
  organisms: 'organisms',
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

