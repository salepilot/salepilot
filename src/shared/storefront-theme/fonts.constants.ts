import type { StoreFontPairId } from './appearance.constants';

export interface StoreFontPair {
  id: StoreFontPairId;
  /** Pila CSS de titulares y de cuerpo. Los archivos viven en el repo (fonts/ y fonts.css), sin CDN. */
  heading: string;
  body: string;
}

const SANS_FALLBACK = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const SERIF_FALLBACK = "Georgia, 'Times New Roman', serif";

const SYSTEM_STACK = `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif`;
const INTER = `'Inter Variable', ${SANS_FALLBACK}`;
const MONTSERRAT = `'Montserrat Variable', ${SANS_FALLBACK}`;
const NUNITO = `'Nunito Variable', ${SANS_FALLBACK}`;
const SOURCE_SANS = `'Source Sans 3 Variable', ${SANS_FALLBACK}`;
const PLAYFAIR = `'Playfair Display Variable', ${SERIF_FALLBACK}`;

export const STORE_FONT_PAIRS: Readonly<Record<StoreFontPairId, StoreFontPair>> = {
  system: { id: 'system', heading: SYSTEM_STACK, body: SYSTEM_STACK },
  humanist: { id: 'humanist', heading: SOURCE_SANS, body: SOURCE_SANS },
  geometric: { id: 'geometric', heading: MONTSERRAT, body: INTER },
  editorial: { id: 'editorial', heading: PLAYFAIR, body: SOURCE_SANS },
  rounded: { id: 'rounded', heading: NUNITO, body: NUNITO },
  compact: { id: 'compact', heading: INTER, body: INTER },
};

export const STORE_FONT_PAIR_IDS: readonly StoreFontPairId[] = ['system', 'humanist', 'geometric', 'editorial', 'rounded', 'compact'];
