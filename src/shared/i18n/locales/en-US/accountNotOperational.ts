import type { TranslationDictionary } from '../../types';

export const accountNotOperational: NonNullable<TranslationDictionary['accountNotOperational']> = {
  title: 'Your account isn\'t operational for now',
  description: 'We\'ve temporarily suspended your business\'s access. Your data is kept and everything returns as soon as it\'s reactivated. Write to us so we can review the status.',
  support: 'Contact support',
  retry: 'Retry',
  requestId: 'Reference: {{requestId}}',
};
