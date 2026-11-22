import type { TranslationDictionary } from '../../types';

export const consent: NonNullable<TranslationDictionary['consent']> = {
  footerLink: 'Cookie preferences',
  banner: {
    region: 'Cookie notice',
    title: 'Your privacy',
    body: 'We use necessary cookies so the site works. With your permission, we also use others to remember your preferences, measure usage, and show third-party content. You can change your decision at any time.',
    acceptAll: 'Accept all',
    rejectAll: 'Reject non-essential',
    configure: 'Customize',
  },
  dialog: {
    title: 'Cookie preferences',
    description: 'Choose which categories you allow. Your decision is saved in this browser and you can change it at any time.',
    save: 'Save my selection',
    acceptAll: 'Accept all',
    rejectAll: 'Reject non-essential',
    alwaysOn: 'Always on',
  },
  categories: {
    necessary: {
      label: 'Necessary',
      description: 'They keep the cart, payment, and security working. They can\'t be turned off.',
    },
    preferences: {
      label: 'Preferences',
      description: 'They remember settings such as the list view.',
    },
    analytics: {
      label: 'Analytics',
      description: 'They measure how the site is used so it can be improved, without personal data.',
    },
    marketing: {
      label: 'Third parties and marketing',
      description: 'They allow third-party content, such as the apps the business enabled in the store.',
    },
  },
};
