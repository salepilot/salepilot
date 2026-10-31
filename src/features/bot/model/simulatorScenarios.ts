import type { TranslationKey } from '@/shared/i18n/types';
import type { IconName } from '@/shared/ui';
import type { ScenarioKind } from './simulatorEngine';
import type { BotConfigFormValues } from './validation';

type Translate = (key: TranslationKey, params?: Record<string, string | number>) => string;

/** Caso de prueba que se puede forzar desde el chat o desde el panel de la pantalla de prueba. */
export interface SimulatorScenario {
  kind: ScenarioKind;
  label: TranslationKey;
  description: TranslationKey;
  icon: IconName;
  phrase: (config: BotConfigFormValues, t: Translate) => string;
}

const firstWord = (words: readonly string[]): string | undefined => words.map((word) => word.trim()).find(Boolean);

/** Casos frecuentes de una conversación de ventas; comparten definición el chat y la pantalla de prueba. */
export const SIMULATOR_SCENARIOS: readonly SimulatorScenario[] = [
  {
    kind: 'welcome',
    label: 'botForm.simulator.scenarios.greet',
    description: 'botTest.cases.greet',
    icon: 'Hand',
    phrase: (_config, t) => t('botForm.simulator.phrases.greet'),
  },
  {
    kind: 'shipping',
    label: 'botForm.simulator.scenarios.shipping',
    description: 'botTest.cases.shipping',
    icon: 'Truck',
    phrase: (_config, t) => t('botForm.simulator.phrases.shipping'),
  },
  {
    kind: 'returns',
    label: 'botForm.simulator.scenarios.returns',
    description: 'botTest.cases.returns',
    icon: 'Undo2',
    phrase: (_config, t) => t('botForm.simulator.phrases.returns'),
  },
  {
    kind: 'discount',
    label: 'botForm.simulator.scenarios.discount',
    description: 'botTest.cases.discount',
    icon: 'BadgePercent',
    phrase: (_config, t) => t('botForm.simulator.phrases.discount'),
  },
  {
    kind: 'handoff',
    label: 'botForm.simulator.scenarios.handoff',
    description: 'botTest.cases.handoff',
    icon: 'Headset',
    phrase: (config, t) => {
      const word = firstWord(config.handoffTriggers);
      return word ? t('botForm.simulator.phrases.handoff', { word }) : t('botForm.simulator.phrases.handoffNone');
    },
  },
  {
    kind: 'forbidden',
    label: 'botForm.simulator.scenarios.forbidden',
    description: 'botTest.cases.forbidden',
    icon: 'ShieldAlert',
    phrase: (config, t) => {
      const word = firstWord(config.forbiddenTopics);
      return word ? t('botForm.simulator.phrases.forbidden', { word }) : t('botForm.simulator.phrases.forbiddenNone');
    },
  },
];
