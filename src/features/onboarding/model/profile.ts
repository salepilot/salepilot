import { z } from 'zod';
import type { TranslationKey } from '@/shared/i18n/types';
import { SECTOR_IDS, type SectorId } from '@/shared/sectors';
import { SELLS_MAX_LENGTH, ALREADY_SELLING } from '../api/onboarding.constants';

type Translate = (key: TranslationKey) => string;

/** Preguntas de bienvenida: todas son opcionales; país y moneda son fijos en v1 (CO/COP) y no se editan. */
export const createProfileSchema = (t: Translate) =>
  z.object({
    sells: z.string().trim().max(SELLS_MAX_LENGTH, t('onboarding.welcome.sellsTooLong')),
    alreadySelling: z.enum([ALREADY_SELLING.unanswered, ALREADY_SELLING.yes, ALREADY_SELLING.no]),
    /** Cadena vacía = sin elegir. */
    sector: z.enum(['', ...SECTOR_IDS]).optional(),
  });

export type ProfileFormValues = z.infer<ReturnType<typeof createProfileSchema>>;

export interface OnboardingProfileBody {
  sells?: string;
  alreadySelling?: boolean;
  sector?: SectorId;
}

/** Solo viaja lo que la persona respondió; si no respondió nada devuelve null y no se llama al servidor. */
export const toProfileBody = (values: ProfileFormValues): OnboardingProfileBody | null => {
  const body: OnboardingProfileBody = {};
  if (values.sells !== '') body.sells = values.sells;
  if (values.alreadySelling !== ALREADY_SELLING.unanswered) body.alreadySelling = values.alreadySelling === ALREADY_SELLING.yes;
  if (values.sector) body.sector = values.sector;
  return Object.keys(body).length > 0 ? body : null;
};
