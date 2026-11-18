import type { TranslationKey } from '@/shared/i18n/types';
import type { StorefrontLayoutId } from '@/shared/storefront-theme/layouts.constants';

/**
 * Sectores del negocio (lista cerrada). El valor viaja al contrato (`sector` de `PUT /onboarding/profile`).
 * «Otro» es la salida: sin valores propios, el negocio conserva la configuración básica.
 */
export const SECTOR_IDS = ['apparel', 'food', 'beauty_health', 'services', 'tech_home', 'other'] as const;
export type SectorId = (typeof SECTOR_IDS)[number];

/** Tonos del bot que existen en el contrato (`tone`). */
export type SectorBotTone = 'formal' | 'cercano' | 'neutro';

/** Valores iniciales que ofrece un sector. Solo valores curados que ya existen; nada se aplica sin acción explícita. */
export interface SectorPreset {
  id: SectorId;
  name: TranslationKey;
  description: TranslationKey;
  /** Tono sugerido para el bot. */
  botTone: SectorBotTone;
  /** Mensaje de bienvenida sugerido para el bot (texto del catálogo i18n); `null` si el sector no trae uno. */
  botWelcome: TranslationKey | null;
  /** Estructura de inicio sugerida para la tienda (`layoutId`). */
  storeLayoutId: StorefrontLayoutId;
}

/** Eventos de analítica del arranque por sector (sin datos personales). */
export const SECTOR_EVENTS = { selected: 'sector_selected', suggestionApplied: 'sector_suggestion_applied' } as const;

/** Dónde se aplicó una sugerencia. */
export type SectorSuggestionSurface = 'bot' | 'store';

/**
 * PROPUESTA (ajustable): sectores y valores sugeridos. Motivo: dar un punto de partida razonable por tipo
 * de negocio sin inventar contenido; se cambia editando esta tabla. No incluye textos legales (los aporta la gente).
 */
export const SECTOR_PRESETS: Readonly<Record<SectorId, SectorPreset>> = {
  apparel: { id: 'apparel', name: 'sectors.apparel.name', description: 'sectors.apparel.description', botTone: 'cercano', botWelcome: 'sectors.apparel.botWelcome', storeLayoutId: 'visual_shopping' },
  food: { id: 'food', name: 'sectors.food.name', description: 'sectors.food.description', botTone: 'cercano', botWelcome: 'sectors.food.botWelcome', storeLayoutId: 'promotional_retail' },
  beauty_health: {
    id: 'beauty_health',
    name: 'sectors.beauty_health.name',
    description: 'sectors.beauty_health.description',
    botTone: 'cercano', botWelcome: 'sectors.beauty_health.botWelcome',
    storeLayoutId: 'editorial_magazine',
  },
  services: { id: 'services', name: 'sectors.services.name', description: 'sectors.services.description', botTone: 'neutro', botWelcome: 'sectors.services.botWelcome', storeLayoutId: 'minimalist' },
  tech_home: { id: 'tech_home', name: 'sectors.tech_home.name', description: 'sectors.tech_home.description', botTone: 'neutro', botWelcome: 'sectors.tech_home.botWelcome', storeLayoutId: 'catalog_grid' },
  other: { id: 'other', name: 'sectors.other.name', description: 'sectors.other.description', botTone: 'neutro', botWelcome: null, storeLayoutId: 'catalog_grid' },
};

/** Sectores en el orden en que se ofrecen. */
export const SECTOR_LIST: readonly SectorPreset[] = SECTOR_IDS.map((id) => SECTOR_PRESETS[id]);
