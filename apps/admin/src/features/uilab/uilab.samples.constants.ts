import type { IconName } from '@salepilot/ui';
import type { PillTone } from '@/shared/ui';

/**
 * Datos de muestra del Laboratorio UI (no son copy de producto ni datos reales). Los textos de interfaz de cada
 * componente salen del catálogo i18n del paquete; aquí solo hay contenido de ejemplo: nombres, cifras y textos largos.
 */

const IMAGE_WIDTH = 640;
const IMAGE_HEIGHT = 480;

/** Imagen de muestra como SVG en un `data:` (la CSP del admin solo admite `self` y `data:`). */
export const sampleImage = (label: string, from = '#c7d2fe', to = '#e0e7ff'): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${IMAGE_WIDTH}" height="${IMAGE_HEIGHT}" viewBox="0 0 ${IMAGE_WIDTH} ${IMAGE_HEIGHT}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" fill="#1f2937" font-family="sans-serif" font-size="40" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

export const SAMPLE_IMAGES = {
  a: sampleImage('Imagen A'),
  b: sampleImage('Imagen B', '#bbf7d0', '#dcfce7'),
  c: sampleImage('Imagen C', '#fde68a', '#fef3c7'),
  d: sampleImage('Imagen D', '#fecaca', '#fee2e2'),
} as const;

export const SAMPLE_TEXT = {
  person: 'Laura Gómez',
  personShort: 'Camilo',
  business: 'Tienda de muestra',
  title: 'Título de muestra',
  subtitle: 'Subtítulo de muestra',
  body: 'Texto de ejemplo para mostrar cómo se distribuye el contenido.',
  long: 'Texto muy largo de ejemplo que debe romper en varias líneas sin desbordar el contenedor a 360 px de ancho',
  label: 'Etiqueta de muestra',
  hint: 'Texto de ayuda de muestra',
  error: 'Este valor de muestra no es válido.',
  value: 'Valor de muestra',
  placeholder: 'Escribe aquí',
  optionOne: 'Primera opción',
  optionTwo: 'Segunda opción',
  optionThree: 'Tercera opción',
  action: 'Acción',
  open: 'Abrir',
  save: 'Guardar',
  sampleHtml: '<p>Descripción con <strong>negrita</strong>, <em>cursiva</em> y un <a href="https://example.com">enlace</a>.</p><ul><li>Primer punto</li><li>Segundo punto</li></ul><script>alert(1)</script>',
  phone: '3001234567',
  email: 'laura@example.com',
  address: 'Calle 10 # 20-30, Bogotá',
  requestId: 'req_8f3a21c4d9',
  chatIncoming: 'Hola, ¿tienen disponible el producto en azul?',
  chatOutgoing: 'Sí, nos quedan 3 unidades. ¿Quieres que te lo separemos?',
  time: '10:42',
  day: 'Hoy',
  htmlLink: '#',
} as const;

export const SAMPLE_BUTTON_VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
export const SAMPLE_BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
export const SAMPLE_ICONS: readonly IconName[] = ['Search', 'Plus', 'Save', 'Trash2', 'RefreshCw', 'Eye', 'Lock'];
export const SAMPLE_BADGE_VARIANTS = ['neutral', 'primary', 'success', 'info', 'warning', 'danger'] as const;
export const SAMPLE_SIZES = ['sm', 'md', 'lg'] as const;
export const SAMPLE_AVATAR_SIZES = ['sm', 'md', 'lg', 'xl'] as const;
export const SAMPLE_ICON_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
export const SAMPLE_ICON_VARIANTS = ['default', 'muted', 'primary', 'success', 'warning', 'danger'] as const;
export const SAMPLE_SKELETON_VARIANTS = ['text', 'circular', 'rectangular'] as const;
export const SAMPLE_ICON_TILE_TONES = ['primary', 'neutral'] as const;
export const SAMPLE_COLOR = '#4f46e5';

export const SAMPLE_PAGINATION = { current: 2, total: 5 } as const;

export interface SampleTenant {
  id: string;
  name: string;
  plan: string;
  tone: PillTone;
}

export const SAMPLE_TENANTS: readonly SampleTenant[] = [
  { id: 'tnt_demo_1', name: 'Tienda de muestra', plan: 'Pro', tone: 'success' },
  { id: 'tnt_demo_2', name: 'Negocio de pruebas', plan: 'Gratuito', tone: 'warning' },
  { id: 'tnt_demo_3', name: 'Cafetería con un nombre muy largo que debe cortarse sin desbordar la tabla', plan: 'Business', tone: 'danger' },
];


export const SAMPLE_BADGE_SIZES = ['sm', 'md'] as const;
export const SAMPLE_TABLE_DENSITIES = ['comfortable', 'compact'] as const;
export const SAMPLE_SELECT_OPTIONS = [
  { value: 'one', label: SAMPLE_TEXT.optionOne },
  { value: 'two', label: SAMPLE_TEXT.optionTwo },
  { value: 'three', label: SAMPLE_TEXT.optionThree, disabled: true },
];
export const SAMPLE_SELECT_SINGLE = [{ value: 'one', label: SAMPLE_TEXT.optionOne }];
