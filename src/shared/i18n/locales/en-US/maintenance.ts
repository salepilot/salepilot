import type { TranslationDictionary } from '../../types';

export const maintenance: NonNullable<TranslationDictionary['maintenance']> = {
  title: 'We are under maintenance',
  description: "We are running an update. We'll be back as soon as it finishes.",
  window: 'Window: {{window}}.',
  notice: 'Scheduled maintenance: {{window}}',
  noticeSoon: 'Maintenance is scheduled.',
  status: 'View status',
  retry: 'Retry',
  retryAfter: 'You can retry in {{seconds}} s.',
  requestId: 'Reference: {{requestId}}',
};
