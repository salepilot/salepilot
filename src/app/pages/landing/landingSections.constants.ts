import type { TranslationKey } from '@/shared/i18n/types';

/**
 * Ids de las secciones de la landing. La navegación (encabezado y pie) y las propias secciones
 * leen de aquí: el orden de los enlaces es el orden en que aparecen en la página.
 */
export const LANDING_SECTION_IDS = {
  metrics: 'metrics',
  platform: 'platform',
  trust: 'trust',
  howItWorks: 'how-it-works',
  calculator: 'calculator',
  faq: 'faq',
} as const;

export interface LandingNavItem {
  id: string;
  labelKey: TranslationKey;
}

export const LANDING_NAV_ITEMS: readonly LandingNavItem[] = [
  { id: LANDING_SECTION_IDS.metrics, labelKey: 'marketing.navMetrics' },
  { id: LANDING_SECTION_IDS.platform, labelKey: 'marketing.navPlatform' },
  { id: LANDING_SECTION_IDS.howItWorks, labelKey: 'marketing.navHowItWorks' },
  { id: LANDING_SECTION_IDS.calculator, labelKey: 'marketing.navCalculator' },
  { id: LANDING_SECTION_IDS.faq, labelKey: 'marketing.navFaq' },
] as const;
