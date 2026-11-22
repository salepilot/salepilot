import type { TranslationDictionary } from '../../types';

export const botTest: NonNullable<TranslationDictionary['botTest']> = {
  chatBadge: 'Preview',
  sessionStart: 'Test start',
  identityTitle: 'Bot under test',
  toneAndLanguage: '{{tone}} tone · {{language}} language',
  configNote: 'The test uses the version you are editing. Save your changes to keep them.',
  casesTitle: 'Test cases',
  conditionsTitle: 'Conditions',
  outsideHours: 'Simulate outside business hours',
  outsideHoursHint: 'Forces the reply configured for when the business is closed.',
  outsideHandoffHours: 'Simulate outside team hours',
  outsideHandoffHoursHint: 'Forces the reply when no people are available; the bot keeps selling.',
  ai: 'AI replies',
  aiLocked: 'AI replies (not included in your plan)',
  aiHint: 'The server replies using your real catalog and uses your AI quota.',
  isolated: 'Isolated environment: it does not send messages to real customers.',
  cases: {
    greet: 'Checks the initial greeting and the configured tone.',
    shipping: 'Asks about shipping times and costs.',
    returns: 'Asks about an exchange or a return.',
    discount: 'Asks for a discount and checks the configured limit.',
    handoff: 'Uses a keyword that passes the conversation to a person.',
    forbidden: 'Mentions a prohibited topic and checks that the bot declines it.',
  },
};
