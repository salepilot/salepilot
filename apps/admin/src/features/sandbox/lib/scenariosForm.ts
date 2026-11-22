import { z } from 'zod';
import { t } from '@/shared/i18n';
import type { SandboxScenarios } from '../api/sandboxSchema';
import { FLAG_KEY_PATTERN, FLAG_OVERRIDES_MAX, LATENCY_MAX_MS } from './sandbox.constants';

const FLAGS = 'flags';
const KEY = 'key';

export const scenariosFormSchema = z
  .object({
    emptyState: z.boolean(),
    forceError: z.boolean(),
    quotaExceeded: z.boolean(),
    latencyMs: z.coerce
      .number({ error: t('sandbox.scenarios.latencyInvalid', { max: LATENCY_MAX_MS }) })
      .int(t('sandbox.scenarios.latencyInvalid', { max: LATENCY_MAX_MS }))
      .min(0, t('sandbox.scenarios.latencyInvalid', { max: LATENCY_MAX_MS }))
      .max(LATENCY_MAX_MS, t('sandbox.scenarios.latencyInvalid', { max: LATENCY_MAX_MS })),
    flags: z
      .array(z.object({ key: z.string().trim().regex(FLAG_KEY_PATTERN, t('sandbox.scenarios.flagKeyInvalid')), enabled: z.boolean() }))
      .max(FLAG_OVERRIDES_MAX),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.flags.forEach((flag, index) => {
      if (seen.has(flag.key)) ctx.addIssue({ code: 'custom', path: [FLAGS, index, KEY], message: t('sandbox.scenarios.flagKeyDuplicated') });
      seen.add(flag.key);
    });
  });

/** Valores del formulario antes de convertir el retardo (el campo numérico llega como texto). */
export type ScenariosFormInput = z.input<typeof scenariosFormSchema>;
export type ScenariosFormValues = z.output<typeof scenariosFormSchema>;

export const formFromScenarios = (scenarios: SandboxScenarios): ScenariosFormInput => ({
  emptyState: scenarios.emptyState,
  forceError: scenarios.forceError,
  quotaExceeded: scenarios.quotaExceeded,
  latencyMs: scenarios.latencyMs,
  flags: Object.entries(scenarios.flagOverrides).map(([key, enabled]) => ({ key, enabled })),
});

export const scenariosFromForm = (values: ScenariosFormValues): SandboxScenarios => ({
  emptyState: values.emptyState,
  forceError: values.forceError,
  quotaExceeded: values.quotaExceeded,
  latencyMs: values.latencyMs,
  flagOverrides: Object.fromEntries(values.flags.map((flag) => [flag.key.trim(), flag.enabled])),
});
