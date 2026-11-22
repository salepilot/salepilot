import type { TranslationDictionary } from '../../types';

export const session: NonNullable<TranslationDictionary['session']> = {
  restoringTitle: 'Starting secure session…',
  restoringDesc: 'Restoring your session and the real-time channel',
  inactivityTitle: 'Inactivity notice',
  inactivityBody: 'Your session is about to close due to inactivity. Do you want to keep working?',
  inactivityCountdown: 'Your session will close in {{time}}',
  endedByInactivity: 'We signed you out due to inactivity. Sign in again to continue.',
  logout: 'Sign out',
  keepWorking: 'Stay signed in',
};
