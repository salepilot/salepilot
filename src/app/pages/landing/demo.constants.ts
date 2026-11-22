import type { components } from '@/shared/api';
import { t } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';

/**
 * Producto de ejemplo que comparten la simulación y la bandeja de la landing. El nombre sale del
 * catálogo i18n; el precio y el stock viven aquí para que las dos secciones no puedan desalinearse.
 */
export const DEMO_PRODUCT = {
  priceCop: 180_000,
  stock: 24,
} as const;

/**
 * Fuente y confianza del bot en la demo: el mismo dato que el panel pinta como cita. Es estático y
 * coherente con el producto recomendado (fuente `product`), nunca lo calcula el front.
 */
export const getDemoBotSource = (): components['schemas']['BotSource'] => ({
  id: 'demo_catalog_source',
  type: 'product',
  // El nombre sale del catálogo i18n: es el mismo producto que ve la persona en el hilo y en el Bento.
  label: t('marketing.previewProductName'),
});
export const DEMO_BOT_CONFIDENCE = 94;

export type PreviewChannelValue = 'wa' | 'ig' | 'ms';

export interface PreviewChannelOption {
  value: PreviewChannelValue;
  labelKey: TranslationKey;
  shortKey: TranslationKey;
  contactKey: TranslationKey;
  questionKey: TranslationKey;
}

/** Canales de la vista previa de la bandeja: etiquetas del catálogo i18n, sin textos en el componente. */
export const PREVIEW_CHANNELS: readonly PreviewChannelOption[] = [
  {
    value: 'wa',
    labelKey: 'marketing.previewChannelWhatsApp',
    shortKey: 'marketing.previewChannelWaShort',
    contactKey: 'marketing.previewContactWa',
    questionKey: 'marketing.previewQuestionWa',
  },
  {
    value: 'ig',
    labelKey: 'marketing.previewChannelInstagram',
    shortKey: 'marketing.previewChannelIgShort',
    contactKey: 'marketing.previewContactIg',
    questionKey: 'marketing.previewQuestionIg',
  },
  {
    value: 'ms',
    labelKey: 'marketing.previewChannelMessenger',
    shortKey: 'marketing.previewChannelMsShort',
    contactKey: 'marketing.previewContactMs',
    questionKey: 'marketing.previewQuestionMs',
  },
] as const;
