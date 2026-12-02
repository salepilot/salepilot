import { DEFAULT_APPEARANCE, createAppearanceForTemplate, type StoreAppearance, type StoreAppearanceImage, type StoreTemplateId } from '@/shared/storefront-theme';

/** Datos de muestra de la prueba de la portada de la tienda: no son copy de producto ni de ningún negocio real. */

const SAMPLE_IMAGE_SIZE = { width: 1600, height: 900 } as const;
const SAMPLE_IMAGE_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SAMPLE_IMAGE_SIZE.width} ${SAMPLE_IMAGE_SIZE.height}">` +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>' +
  '<rect width="100%" height="100%" fill="url(#g)"/></svg>';

const sampleImage = (alt: string): StoreAppearanceImage => ({
  url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_IMAGE_SVG)}`,
  alt,
  ...SAMPLE_IMAGE_SIZE,
  focalX: 0.5,
  focalY: 0.5,
});

export const DS_SAMPLE_HOME_CATEGORIES = [
  { id: 'ds-cat-1', name: 'Camisetas', slug: 'camisetas', count: 12 },
  { id: 'ds-cat-2', name: 'Gorras', slug: 'gorras', count: 5 },
  { id: 'ds-cat-3', name: 'Accesorios', slug: 'accesorios', count: 8 },
];

export const DS_SAMPLE_HOME_CONTACT = {
  phone: '+576010000000',
  email: 'atencion@ejemplo.co',
  address: 'Calle de muestra 123, Bogotá D.C.',
};

const SAMPLE_CONTENT: Readonly<Record<StoreTemplateId, StoreAppearance['content']>> = {
  essential: DEFAULT_APPEARANCE.content,
  showcase: {
    announcement: null,
    faq: [],
    testimonials: [],
    testimonialsConfirmed: false,
    heroTitle: 'Tienda de muestra',
    heroSubtitle: 'Piezas pensadas con calma.',
    storyTitle: 'Hecho a mano',
    storyBody: 'Texto de muestra de la historia del negocio.\nUn segundo párrafo de muestra.',
    steps: [],
  },
  services: {
    announcement: null,
    faq: [],
    testimonials: [],
    testimonialsConfirmed: false,
    heroTitle: 'Servicios de muestra',
    heroSubtitle: 'Descripción corta de lo que ofrece el negocio.',
    storyTitle: null,
    storyBody: null,
    steps: [
      { title: 'Elige un servicio', description: 'Descripción de muestra del primer paso.' },
      { title: 'Confirma tu cita', description: 'Descripción de muestra del segundo paso.' },
      { title: 'Recibe el servicio', description: 'Descripción de muestra del tercer paso.' },
    ],
  },
};

const SAMPLE_COLORS: Readonly<Record<StoreTemplateId, StoreAppearance['colors']>> = {
  essential: DEFAULT_APPEARANCE.colors,
  showcase: { primary: '#9a3412', accent: null },
  services: { primary: '#0f766e', accent: '#b45309' },
};

const buildSample = (id: StoreTemplateId, hero: StoreAppearanceImage | null): StoreAppearance => ({
  ...createAppearanceForTemplate(id),
  colors: SAMPLE_COLORS[id],
  content: SAMPLE_CONTENT[id],
  hero,
});

/** Una apariencia de muestra por plantilla, con color, texto e imágenes propios para ver la diferencia. */
export const DS_SAMPLE_APPEARANCES: Readonly<Record<StoreTemplateId, StoreAppearance>> = {
  essential: buildSample('essential', null),
  showcase: buildSample('showcase', sampleImage('Imagen de portada de muestra')),
  services: buildSample('services', sampleImage('Imagen de portada de muestra')),
};

/** Acento de muestra con contraste AA sobre superficie clara, para mostrar el filete en el catálogo. */
export const DS_SAMPLE_ACCENT = '#b45309';

/** Logo de muestra para el catálogo (imagen de marcador de posición). */
export const DS_SAMPLE_PARTNER_LOGO = 'https://placehold.co/240x80/e0e7ff/1e3a8a?text=Logo';
