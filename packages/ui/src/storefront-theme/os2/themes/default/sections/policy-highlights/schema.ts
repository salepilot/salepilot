import type { SectionSchema } from '../../../../schema/section';

export const policyHighlightsSchema = {
  type: 'policy_highlights',
  nameKey: 'theme.sections.policyHighlights.name',
  enabledOn: ['home'],
  limit: 1,
  settings: [],
} as const satisfies SectionSchema;
