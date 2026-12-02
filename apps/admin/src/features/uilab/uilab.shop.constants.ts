import type { components } from '@salepilot/contract';
import { mapToMoney } from '@salepilot/ui/shared-commerce/mappers';
import type { Cart, Money, Variant } from '@salepilot/ui/shared-commerce/types';
import { DEFAULT_APPEARANCE, type StoreAppearance } from '@salepilot/ui/storefront-theme/defaultAppearance';
import type { OptionCard } from '@salepilot/ui/commerce/molecules/OptionCardGroup';
import type { BreadcrumbItem } from '@salepilot/ui/commerce/molecules/Breadcrumbs';
import type { CartLineItem } from '@salepilot/ui/commerce/organisms/CartLines';
import type { FaqItem } from '@salepilot/ui/commerce/organisms/FaqBlock';
import type { FilterFacet } from '@salepilot/ui/commerce/organisms/FiltersPanel';
import type { HowItWorksStep } from '@salepilot/ui/commerce/organisms/HowItWorks';
import type { OrderSummaryAddress, OrderSummaryItem } from '@salepilot/ui/commerce/organisms/OrderSummary';
import type { Partner } from '@salepilot/ui/commerce/organisms/PartnersBlock';
import type { Testimonial } from '@salepilot/ui/commerce/organisms/TestimonialsBlock';
import type { PickerSlot } from '@salepilot/ui/commerce/organisms/BookingSlotPicker';
import type { StoreHomeCategory, StoreHomeContact } from '@salepilot/ui/commerce/templates/StoreHomeLayout';
import type { StoreSuspendedSeller } from '@salepilot/ui/commerce/organisms/StoreUnavailableState';
import { SAMPLE_IMAGES, SAMPLE_TEXT } from './uilab.samples.constants';

type Schemas = components['schemas'];

/**
 * Datos de muestra de la tienda, tipados con el contrato y con los tipos del paquete: la forma es la real y el contenido
 * es de ejemplo (nada sale del API: el Laboratorio es de solo lectura).
 */
const IMAGE_SIZE = { width: 640, height: 480, focalX: 0.5, focalY: 0.5 } as const;

export const sampleAppearanceImage = (url: string, alt: string): Schemas['StoreAppearanceImage'] => ({ url, alt, ...IMAGE_SIZE });

export const SHOP_PRICE: Money = mapToMoney(289900);
export const SHOP_PREVIOUS_PRICE: Money = mapToMoney(349900);
export const SHOP_TOTAL: Money = mapToMoney(579800);

export const SHOP_VARIANTS: Variant[] = [
  { id: 'var_1', sku: 'CAM-AZ-S', name: 'Azul · S', attributes: { color: 'Azul', talla: 'S' }, price: SHOP_PRICE, stock: 8, isAvailable: true },
  { id: 'var_2', sku: 'CAM-AZ-M', name: 'Azul · M', attributes: { color: 'Azul', talla: 'M' }, price: SHOP_PRICE, stock: 2, isAvailable: true },
  { id: 'var_3', sku: 'CAM-RJ-M', name: 'Rojo · M', attributes: { color: 'Rojo', talla: 'M' }, price: SHOP_PRICE, stock: 0, isAvailable: false },
];

export const SHOP_CATEGORIES = [
  { id: 'cat_1', name: 'Camisetas', slug: 'camisetas' },
  { id: 'cat_2', name: 'Pantalones', slug: 'pantalones' },
  { id: 'cat_3', name: 'Accesorios', slug: 'accesorios' },
] as const;

export const SHOP_HOME_CATEGORIES: readonly StoreHomeCategory[] = [
  { id: 'cat_1', name: 'Camisetas', slug: 'camisetas', count: 24, image: { url: SAMPLE_IMAGES.a, altText: 'Camisetas' } },
  { id: 'cat_2', name: 'Pantalones', slug: 'pantalones', count: 12, image: null },
  { id: 'cat_3', name: 'Accesorios', slug: 'accesorios', count: 7, image: { url: SAMPLE_IMAGES.c, altText: 'Accesorios' } },
];

export const SHOP_CONTACT: StoreHomeContact = { phone: SAMPLE_TEXT.phone, email: SAMPLE_TEXT.email, address: SAMPLE_TEXT.address };

export const SHOP_BREADCRUMBS: BreadcrumbItem[] = [
  { label: 'Inicio', href: '#' },
  { label: 'Camisetas', href: '#' },
  { label: 'Camiseta básica' },
];

export const SHOP_CART_LINES: CartLineItem[] = [
  { id: 'line_1', productId: 'prd_1', productName: 'Camiseta básica', productSlug: 'camiseta-basica', imageUrl: SAMPLE_IMAGES.a, variantId: 'var_1', variantName: 'Azul · S', quantity: 2, unitPriceCop: 289900, totalPriceCop: 579800, stock: 8 },
  { id: 'line_2', productId: 'prd_2', productName: 'Gorra con un nombre de producto largo que debe cortarse', productSlug: 'gorra', imageUrl: SAMPLE_IMAGES.b, quantity: 1, unitPriceCop: 59900, totalPriceCop: 59900, stock: 1 },
];

export const SHOP_CART: Cart = {
  id: 'crt_1',
  lines: SHOP_CART_LINES.map((line) => ({
    id: line.id,
    productId: line.productId,
    productSlug: line.productSlug ?? '',
    productName: line.productName ?? '',
    ...(line.imageUrl ? { imageUrl: line.imageUrl } : {}),
    variantId: line.variantId ?? null,
    variantName: line.variantName ?? null,
    quantity: line.quantity,
    unitPriceCop: line.unitPriceCop ?? 0,
    totalPriceCop: line.totalPriceCop ?? 0,
  })),
  subtotalCop: 639700,
  totalCop: 639700,
  taxAmountCop: 102128,
};

export const SHOP_FACETS: FilterFacet[] = [
  {
    name: 'Color',
    key: 'color',
    options: [
      { value: 'azul', label: 'Azul', count: 12 },
      { value: 'rojo', label: 'Rojo', count: 5 },
    ],
  },
  {
    name: 'Talla',
    key: 'size',
    options: [
      { value: 's', label: 'S', count: 9 },
      { value: 'm', label: 'M', count: 14 },
    ],
  },
];
export const SHOP_ACTIVE_FILTERS: Record<string, string[]> = { color: ['azul'] };

export const SHOP_SPECIFICATIONS = [
  { name: 'Material', value: 'Algodón 100 %' },
  { name: 'Origen', value: 'Colombia' },
  { name: 'Cuidado', value: 'Lavar a máquina con agua fría' },
] as const;

export const SHOP_OPTION_CARDS: readonly OptionCard[] = [
  { id: 'opt_1', value: 'standard', title: 'Envío estándar', description: 'Entre 3 y 5 días hábiles', trailing: '$ 12.000' },
  { id: 'opt_2', value: 'express', title: 'Envío exprés', description: 'Al día siguiente', trailing: '$ 22.000' },
];

export const SHOP_FAQ: readonly FaqItem[] = [
  { question: '¿Cuánto tarda el envío?', answer: 'Entre 3 y 5 días hábiles en las ciudades principales.' },
  { question: '¿Puedo devolver un producto?', answer: 'Sí, dentro del plazo de retracto, con el producto sin usar.' },
];

export const SHOP_STEPS: readonly HowItWorksStep[] = [
  { title: 'Elige', description: 'Explora el catálogo y escoge lo que necesitas.' },
  { title: 'Paga', description: 'Confirma tu pedido con el medio de pago que prefieras.' },
  { title: 'Recibe', description: 'Te lo llevamos hasta la puerta de tu casa.' },
];

export const SHOP_TESTIMONIALS: readonly Testimonial[] = [
  { quote: 'Llegó rápido y tal cual la foto.', author: 'Laura G.' },
  { quote: 'Me resolvieron una duda en minutos por el chat.', author: 'Camilo P.' },
];

export const SHOP_PARTNERS: readonly Partner[] = [
  { name: 'Aliado uno', url: SAMPLE_IMAGES.a, width: 160, height: 80 },
  { name: 'Aliado dos', url: SAMPLE_IMAGES.b, width: 160, height: 80 },
  { name: 'Aliado tres', url: SAMPLE_IMAGES.c, width: 160, height: 80 },
];

export const SHOP_BANNERS: Schemas['StoreBanner'][] = [
  { style: 'image_text', title: 'Temporada nueva', text: 'Descubre lo último de la colección.', ctaLabel: 'Ver catálogo', ctaTarget: 'catalog', image: sampleAppearanceImage(SAMPLE_IMAGES.b, 'Colección de temporada') },
  { style: 'text', title: 'Envíos a todo el país', text: 'Con seguimiento hasta tu puerta.', ctaLabel: null, ctaTarget: null, image: null },
  { style: 'image', title: null, text: null, ctaLabel: null, ctaTarget: null, image: sampleAppearanceImage(SAMPLE_IMAGES.d, 'Promoción') },
];

export const SHOP_HERO_IMAGE = sampleAppearanceImage(SAMPLE_IMAGES.a, 'Portada de la tienda');
export const SHOP_STORY_IMAGE = sampleAppearanceImage(SAMPLE_IMAGES.c, 'Nuestro taller');

export const SHOP_HERO_VARIANTS = ['banner', 'compact', 'image', 'split'] as const;

export const SHOP_GALLERY = [
  { url: SAMPLE_IMAGES.a, alt: 'Vista frontal' },
  { url: SAMPLE_IMAGES.b, alt: 'Vista lateral' },
  { url: SAMPLE_IMAGES.c, alt: 'Detalle' },
];

export const SHOP_ORDER_ITEMS: readonly OrderSummaryItem[] = [
  { id: 'itm_1', name: 'Camiseta básica', quantity: 2, totalPriceCop: 579800 },
  { id: 'itm_2', name: 'Gorra', quantity: 1, totalPriceCop: 59900 },
];
export const SHOP_ORDER_ADDRESS: OrderSummaryAddress = { addressLine: 'Calle 10 # 20-30', city: 'Bogotá', department: 'Cundinamarca' };

export const SHOP_SELLER: StoreSuspendedSeller = { name: 'Tienda de muestra S. A. S.', supportEmail: SAMPLE_TEXT.email, phone: SAMPLE_TEXT.phone };

export const SHOP_WEEK_START = '2026-12-07';
export const SHOP_SLOTS: readonly PickerSlot[] = [
  { startsAt: '2026-12-07T09:00:00-05:00', remainingCapacity: 3, canJoinWaitlist: false },
  { startsAt: '2026-12-07T10:00:00-05:00', remainingCapacity: 0, canJoinWaitlist: true },
  { startsAt: '2026-12-08T15:00:00-05:00', remainingCapacity: 1, canJoinWaitlist: false },
];

export const SHOP_BOOKING_QUOTE = { totalCop: 200000, depositCop: 60000, balanceCop: 140000, depositPercent: 30 } as const;
export const SHOP_PAYMENT_MODES = ['none', 'online', 'deposit', 'on_site'] as const;
export const SHOP_AVAILABILITY = ['in_stock', 'low_stock', 'out_of_stock', 'on_order'] as const;
export const SHOP_ADD_STATUSES = ['idle', 'loading', 'success', 'error', 'disabled'] as const;
export const SHOP_RESULT_TYPES = ['no-results', 'error', 'success'] as const;
export const SHOP_ASPECTS = ['square', 'video', 'portrait', 'landscape'] as const;
export const SHOP_SORT_VALUES = ['popular', 'newest', 'price_asc', 'price_desc'] as const;
export const SHOP_CATEGORY_ORIENTATIONS = ['horizontal', 'vertical'] as const;
export const SHOP_CATEGORY_VARIANTS = ['tile', 'chip'] as const;
export const SHOP_POLICY_VARIANTS = ['card', 'inline'] as const;
export const SHOP_TEMPLATE_IDS = ['essential', 'showcase', 'services'] as const;

export const shopAppearance = (templateId: (typeof SHOP_TEMPLATE_IDS)[number]): StoreAppearance => ({
  ...DEFAULT_APPEARANCE,
  templateId,
  layoutId: undefined,
  sections: [
    { key: 'hero', enabled: true },
    { key: 'banners', enabled: true },
    { key: 'categories', enabled: true },
    { key: 'featured', enabled: true },
    { key: 'story', enabled: true },
    { key: 'how_it_works', enabled: true },
    { key: 'testimonials', enabled: true },
    { key: 'partners', enabled: true },
    { key: 'faq', enabled: true },
    { key: 'contact', enabled: true },
    { key: 'policies', enabled: false },
  ],
  colors: { primary: '#4f46e5', accent: '#f59e0b' },
  content: {
    announcement: 'Envío gratis en compras superiores a $ 150.000',
    heroTitle: 'Todo lo que necesitas, en un solo lugar',
    heroSubtitle: 'Productos seleccionados con envío a todo el país.',
    storyTitle: 'Nuestra historia',
    storyBody: 'Empezamos en un taller pequeño y hoy atendemos a miles de clientes.',
    steps: [...SHOP_STEPS],
    faq: [...SHOP_FAQ],
    testimonials: [...SHOP_TESTIMONIALS],
    testimonialsConfirmed: true,
  },
  banners: SHOP_BANNERS,
  partners: SHOP_PARTNERS.map((partner) => ({ ...partner })),
  hero: SHOP_HERO_IMAGE,
  story: SHOP_STORY_IMAGE,
});
export const SHOP_CHECKOUT_PREFIX = { full: 'uilab-checkout-full', flat: 'uilab-checkout-flat' } as const;
