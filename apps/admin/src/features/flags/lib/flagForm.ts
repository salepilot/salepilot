import { z } from 'zod';
import { t } from '@/shared/i18n';
import { reasonSchema } from '@/shared/ui';
import type { Flag } from '../api/flagSchema';
import type { FlagChange } from '../api/flagsApi';
import { OVERRIDES_MAX, SCOPE_ID_MAX_LENGTH, SCOPE_ID_PATTERN, SCOPE_KINDS } from './flags.constants';

const OVERRIDES = 'overrides';
const ID = 'id';

export const flagFormSchema = z
  .object({
    enabled: z.boolean(),
    overrides: z
      .array(
        z.object({
          kind: z.enum(SCOPE_KINDS),
          id: z
            .string()
            .trim()
            .min(1, t('flags.dialog.scopeIdRequired'))
            .max(SCOPE_ID_MAX_LENGTH, t('flags.dialog.scopeIdInvalid'))
            .regex(SCOPE_ID_PATTERN, t('flags.dialog.scopeIdInvalid')),
          enabled: z.boolean(),
        }),
      )
      .max(OVERRIDES_MAX, t('flags.dialog.overridesLimit', { max: OVERRIDES_MAX })),
    reason: reasonSchema,
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.overrides.forEach((override, index) => {
      const key = `${override.kind}:${override.id}`;
      if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [OVERRIDES, index, ID], message: t('flags.dialog.overridesDuplicated') });
      seen.add(key);
    });
  });
export type FlagFormValues = z.infer<typeof flagFormSchema>;

export const valuesFromFlag = (flag: Flag): FlagFormValues => ({
  enabled: flag.enabled,
  overrides: flag.overrides.map((override) => ({ kind: override.scope.kind, id: override.scope.id, enabled: override.enabled })),
  reason: '',
});

export const changeFromValues = (values: Pick<FlagFormValues, 'enabled' | 'overrides'>): FlagChange => ({
  enabled: values.enabled,
  overrides: values.overrides.map((override) => ({ scope: { kind: override.kind, id: override.id.trim() }, enabled: override.enabled })),
});
