import { z } from 'zod';
import type { CONSENT_OPTIONAL_CATEGORIES } from './consent.constants';

export type ConsentCategory = (typeof CONSENT_OPTIONAL_CATEGORIES)[number];

export type ConsentChoices = Readonly<Record<ConsentCategory, boolean>>;

export const consentRecordSchema = z.object({
  version: z.number().int(),
  savedAt: z.string().datetime(),
  choices: z.object({
    preferences: z.boolean(),
    analytics: z.boolean(),
    marketing: z.boolean(),
  }),
});

export type ConsentRecord = z.infer<typeof consentRecordSchema>;

export interface ConsentSnapshot {
  /** `unknown`: aún no hay una decisión vigente y se muestra el aviso. */
  readonly status: 'unknown' | 'decided';
  readonly choices: ConsentChoices;
  readonly preferencesOpen: boolean;
}

/** Puerto de almacenamiento: la lógica no depende de `localStorage`. */
export interface ConsentStoragePort {
  read(): unknown;
  write(record: ConsentRecord): void;
  subscribe(listener: () => void): () => void;
}
