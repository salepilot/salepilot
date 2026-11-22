import type { TranslationDictionary } from '../../types';

export const errors: NonNullable<TranslationDictionary['errors']> = {
  offlineTitle: 'Offline',
  offline: 'No Internet connection. Check your network and try again.',
  generic: 'Something went wrong. Please try again.',
  network: 'Could not connect to the server.',
  serverTitle: 'The server had a problem',
  server: "We're having a problem on our end. Try again in a few minutes.",
  forbidden: "You don't have permission to view this.",
  rateLimited: 'You made too many requests in a row. Wait a moment and try again.',
  notFound: 'Page not found.',
  requestId: 'Request ID',
};
