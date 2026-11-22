import type { TranslationDictionary } from '../../types';

export const errorPages: NonNullable<TranslationDictionary['errorPages']> = {
  mocksStartup: 'The API mocks could not be started.',
  forbidden: {
    title: 'Restricted access',
    required: 'The role {{roles}} is required to enter here.',
    currentRole: 'Your current role:',
    noRole: 'No role assigned',
    requestId: 'Request ID: {{id}}',
    back: 'Go back',
    home: 'Go to home',
    or: ' or ',
  },
  roles: {
    owner: 'Owner',
    admin: 'Administrator',
    agent: 'Sales agent',
    manager: 'Manager',
    viewer: 'Read-only',
  },
  notFound: {
    badge: 'Error 404',
    title: 'Page not found',
    body: 'The page you\'re looking for doesn\'t exist or has moved.',
    back: 'Go back',
    home: 'Go to home',
  },
  unexpected: {
    title: 'An unexpected error occurred',
    body: 'We couldn\'t display this screen. Reload the page; if the problem continues, let the support team know.',
    reload: 'Reload page',
    retry: 'Try again',
    home: 'Go to home',
  },
};
