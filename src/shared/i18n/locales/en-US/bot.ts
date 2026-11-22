import type { TranslationDictionary } from '../../types';

export const bot: NonNullable<TranslationDictionary['bot']> = {
  openSimulator: 'Open Bot Simulator',
  isolatedSimulator: 'Isolated Simulator',
  testRealTime: 'Test replies in real time',
  loadError: 'Could not load the bot settings',
  loadErrorDesc: 'An error occurred while contacting the server.',
};
