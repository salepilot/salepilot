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
/** El editor oculta las barras de desplazamiento de la vista previa en móvil y tablet. */
export const STORE_PREVIEW_SCROLLBARS = 'salepilot:store-preview:scrollbars' as const;

export interface StorePreviewUpdateMessage {
  type: typeof STORE_PREVIEW_UPDATE;
  config: StorePreviewConfig;
}

export interface StorePreviewScrollbarsMessage {
  type: typeof STORE_PREVIEW_SCROLLBARS;
  hidden: boolean;
}

export const isStorePreviewScrollbarsMessage = (value: unknown): value is StorePreviewScrollbarsMessage => {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as { type?: unknown; hidden?: unknown };
  return message.type === STORE_PREVIEW_SCROLLBARS && typeof message.hidden === 'boolean';
};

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
export const isStorePreviewUpdateMessage = (value: unknown): value is StorePreviewUpdateMessage => {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as { type?: unknown; config?: unknown };
  if (message.type !== STORE_PREVIEW_UPDATE || typeof message.config !== 'object' || message.config === null) return false;
  const config = message.config as { appearance?: unknown };
  return previewAppearanceSchema.safeParse(config.appearance).success;
};
