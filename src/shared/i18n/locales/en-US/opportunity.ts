import type { TranslationDictionary } from '../../types';

export const opportunity: NonNullable<TranslationDictionary['opportunity']> = {
  title: 'Opportunity',
  column: 'Opportunity',
  subtitle: "{{name}}'s opportunity",
  statusLabel: 'Status',
  intentLabel: 'Intent',
  signalLabel: 'Signal',
  nextActionLabel: 'Next action',
  notFound: 'There is no opportunity for this conversation.',
  loadError: 'Error loading the opportunity',
  loadErrorDesc: 'There was a problem getting the opportunity. Check your connection.',
  intent: {
    catalog: 'Catalog',
    shipping: 'Shipping',
    payment: 'Payment',
    complaint: 'Complaint',
    other: 'Other',
  },
  signal: {
    handoff_reason: 'Handoff',
    tag: 'Tag',
    unreplied: 'Unreplied',
    none: 'No signal',
  },
  nextAction: {
    reply: 'Reply',
    charge: 'Charge',
    await_payment: 'Await payment',
    none: 'No action',
  },
  status: {
    new: 'New',
    active: 'Active',
    won: 'Won',
    lost: 'Lost',
  },
  markLost: {
    label: 'Mark as lost',
    labelAria: "Mark {{name}}'s opportunity as lost",
    title: 'Mark as lost',
    description: 'This opportunity will be marked as lost. The conversation is kept and you can pick it back up whenever you want.',
    confirm: 'Mark as lost',
    cancel: 'Cancel',
    success: 'Opportunity marked as lost',
    error: "We couldn't mark the opportunity. Try again.",
  },
};
