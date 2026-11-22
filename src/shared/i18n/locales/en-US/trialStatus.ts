import type { TranslationDictionary } from '../../types';

export const trialStatus: NonNullable<TranslationDictionary['trialStatus']> = {
  label: 'Free trial',
  expiredLabel: 'Trial ended',
  daysLeft: '{{days}} days left.',
  lastDay: 'Today is the last day.',
  endsOn: 'Ends on {{date}}.',
  afterTrial: 'When it ends, you choose a plan to continue. Your data is kept.',
  expiredDesc: 'Choose a paid plan to reactivate your account. Your data is kept.',
  subscription: 'Subscription',
  choosePlan: 'Choose plan',
  minimize: 'Minimize card',
  expand: 'Show card',
  daysShort: '{{days}} d',
  lastDayShort: 'Last day',
  detail: {
    active: 'Your subscription is up to date.',
    past_due: 'We couldn\'t charge your last payment. Update your payment method.',
    canceled: 'Your subscription was cancelled. You can reactivate it whenever you want.',
    free: 'You\'re on the free plan. Choose a plan to get more features.',
  },
  canceledRemaining: 'Cancelled, it won\'t renew. {{days}} days of service left.',
  canceledLastDay: 'Cancelled, it won\'t renew. Today is the last day of service.',
  cta: {
    active: 'View plan',
    past_due: 'Update payment',
    canceled: 'Reactivate',
    free: 'Choose plan',
  },
};
