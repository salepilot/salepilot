import type { TranslationKey } from '@/shared/i18n/types';

/** Textos de cada categoría del aviso de cookies. «Necesarias» va aparte porque no se puede apagar. */
export const COOKIE_CATEGORY_COPY = {
  preferences: {
    label: 'consent.categories.preferences.label',
    description: 'consent.categories.preferences.description',
  },
  analytics: {
    label: 'consent.categories.analytics.label',
    description: 'consent.categories.analytics.description',
  },
  marketing: {
    label: 'consent.categories.marketing.label',
    description: 'consent.categories.marketing.description',
  },
} as const satisfies Record<string, { label: TranslationKey; description: TranslationKey }>;
