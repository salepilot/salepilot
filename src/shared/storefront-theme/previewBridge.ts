import type { components } from '@/shared/api';
import { previewAppearanceSchema } from './appearanceSchema';

export type StorePreviewConfig = components['schemas']['StoreConfig'];

/** La tienda real abre en modo vista previa cuando el editor la embebe. */
export const APPEARANCE_PREVIEW_PARAM = 'preview';
export const APPEARANCE_PREVIEW_VALUE = 'appearance';
export const APPEARANCE_PREVIEW_ORIGIN_PARAM = 'previewOrigin';

/** El documento de vista previa avisa que ya escucha; el editor responde con la configuración vigente. */
export const STORE_PREVIEW_READY = 'salepilot:store-preview:ready' as const;
/** El editor envía la apariencia y los datos del negocio sin guardar. */
export const STORE_PREVIEW_UPDATE = 'salepilot:store-preview:update' as const;
/** El editor pide a la vista previa que abra una página de la tienda (la de la tarea que se está editando). */
export const STORE_PREVIEW_NAVIGATE = 'salepilot:store-preview:navigate' as const;
/** El editor oculta las barras de desplazamiento de la vista previa en móvil y tablet. */
export const STORE_PREVIEW_SCROLLBARS = 'salepilot:store-preview:scrollbars' as const;

export interface StorePreviewUpdateMessage {
  type: typeof STORE_PREVIEW_UPDATE;
  config: StorePreviewConfig;
}

/** Prefijos de los slugs del catálogo de ejemplo: el editor y la vista previa deben coincidir para abrir una categoría o ficha. */
export const PREVIEW_CATEGORY_SLUG_PREFIX = 'preview-cat-';
export const PREVIEW_PRODUCT_SLUG_PREFIX = 'preview-';
/** Ruta que no existe en la tienda: abre el 404 dentro de la vista previa. */
export const PREVIEW_NOT_FOUND_PATH = '/pagina-inexistente';

export interface StorePreviewNavigateMessage {
  type: typeof STORE_PREVIEW_NAVIGATE;
  path: string;
}

/** Solo rutas internas y cortas de la tienda: empiezan con una sola «/» y no llevan esquema ni caracteres raros. */
const PREVIEW_PATH_PATTERN = /^\/(?!\/)[A-Za-z0-9\-_./?=&%]{0,200}$/;

export const isStorePreviewNavigateMessage = (value: unknown): value is StorePreviewNavigateMessage =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  value.type === STORE_PREVIEW_NAVIGATE &&
  'path' in value &&
  typeof value.path === 'string' &&
  PREVIEW_PATH_PATTERN.test(value.path);

export interface StorePreviewScrollbarsMessage {
  type: typeof STORE_PREVIEW_SCROLLBARS;
  hidden: boolean;
}

export const isStorePreviewScrollbarsMessage = (value: unknown): value is StorePreviewScrollbarsMessage =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  value.type === STORE_PREVIEW_SCROLLBARS &&
  'hidden' in value &&
  typeof value.hidden === 'boolean';

export interface AppearancePreviewRequest {
  panelOrigin: string;
}

/** URL de la tienda real que se carga en el iframe del editor, con el origen del panel para el puente. */
export const buildAppearancePreviewUrl = (storeUrl: string, panelOrigin: string): string => {
  const url = new URL(storeUrl);
  url.searchParams.set(APPEARANCE_PREVIEW_PARAM, APPEARANCE_PREVIEW_VALUE);
  url.searchParams.set(APPEARANCE_PREVIEW_ORIGIN_PARAM, panelOrigin);
  return url.toString();
};

/** Lee la petición de vista previa en la tienda; sin el parámetro o con un origen no http(s), no hay modo preview. */
export const readAppearancePreviewRequest = (search: string): AppearancePreviewRequest | null => {
  const params = new URLSearchParams(search);
  if (params.get(APPEARANCE_PREVIEW_PARAM) !== APPEARANCE_PREVIEW_VALUE) return null;
  const rawOrigin = params.get(APPEARANCE_PREVIEW_ORIGIN_PARAM);
  if (!rawOrigin) return null;
  try {
    const origin = new URL(rawOrigin);
    if (origin.protocol !== 'http:' && origin.protocol !== 'https:') return null;
    return { panelOrigin: origin.origin };
  } catch {
    return null;
  }
};

/**
 * Valida lo mínimo antes de aplicar un mensaje: la apariencia debe cumplir su esquema.
 * El resto de la configuración se acepta porque el mensaje solo puede venir de una ventana del mismo origen.
 */
export const isStorePreviewUpdateMessage = (value: unknown): value is StorePreviewUpdateMessage =>
  typeof value === 'object' &&
  value !== null &&
  'type' in value &&
  value.type === STORE_PREVIEW_UPDATE &&
  'config' in value &&
  typeof value.config === 'object' &&
  value.config !== null &&
  'appearance' in value.config &&
  previewAppearanceSchema.safeParse(value.config.appearance).success;
