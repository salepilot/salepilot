import React from 'react';
import { Card, Icon, ListRowButton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { BotConfigFormValues } from '../model/validation';
import type { SimulatorChat } from '../model/useSimulatorChat';
import { SIMULATOR_SCENARIOS } from '../model/simulatorScenarios';

const TONE_LABEL: Record<BotConfigFormValues['tone'], TranslationKey> = {
  formal: 'botForm.simulator.toneLabels.formal',
  cercano: 'botForm.simulator.toneLabels.cercano',
  neutro: 'botForm.simulator.toneLabels.neutro',
};

interface BotTestControlsProps {
  config: BotConfigFormValues;
  chat: SimulatorChat;
}

/**
 * Panel maestro de la pantalla de prueba (solo escritorio): identidad del bot, casos preparados y
 * condiciones de la conversación. En móvil estos controles siguen en la barra del propio chat.
 */
export const BotTestControls: React.FC<BotTestControlsProps> = ({ config, chat }) => {
  const { t } = useTranslation();
  const botName = config.botName.trim() || t('botForm.simulator.botFallbackName');

  return (
    <div className="hidden flex-col gap-4 2xl:flex">
      <Card className="space-y-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)]"
          >
            <Icon name="Bot" size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
              {t('botTest.identityTitle')}
            </p>
            <h2 className="truncate text-sm font-bold text-[var(--color-text)]" title={botName}>{botName}</h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('botTest.toneAndLanguage', { tone: t(TONE_LABEL[config.tone]), language: config.language })}
            </p>
          </div>
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)]">{t('botTest.configNote')}</p>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--color-border)] p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
            <Icon name="FlaskConical" size={16} className="text-[var(--color-primary)]" />
            {t('botTest.casesTitle')}
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('botTest.casesDescription')}</p>
        </div>
        <div role="group" aria-label={t('botTest.casesTitle')}>
          {SIMULATOR_SCENARIOS.map((scenario) => (
            <ListRowButton
              key={scenario.kind}
              disabled={chat.isTyping}
              onClick={() => chat.send(scenario.phrase(config, t), scenario.kind)}
              className="border-b border-[var(--color-border-subtle)] px-3 py-2.5 last:border-b-0"
            >
              <span className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-surface-subtle)] text-[var(--color-primary)]"
                >
                  <Icon name={scenario.icon} size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[var(--color-text)]">{t(scenario.label)}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-[var(--color-text-muted)]">{t(scenario.description)}</span>
                </span>
                <Icon name="Play" size={14} className="mt-2 shrink-0 text-[var(--color-text-muted)]" />
              </span>
            </ListRowButton>
          ))}
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
          <Icon name="SlidersHorizontal" size={16} className="text-[var(--color-primary)]" />
          {t('botTest.conditionsTitle')}
        </h2>
        <div className="mt-2 divide-y divide-[var(--color-border-subtle)]">
          <Switch
            checked={chat.outsideHours}
            onChange={(event) => chat.setOutsideHours(event.target.checked)}
            label={t('botTest.outsideHours')}
            description={t('botTest.outsideHoursHint')}
          />
          {config.handoffHours.enabled && (
            <Switch
              checked={chat.outsideHandoffHours}
              onChange={(event) => chat.setOutsideHandoffHours(event.target.checked)}
              label={t('botTest.outsideHandoffHours')}
              description={t('botTest.outsideHandoffHoursHint')}
            />
          )}
          <Switch
            checked={chat.useAi}
            onChange={(event) => chat.setUseAi(event.target.checked)}
            disabled={!chat.aiAvailable}
            label={chat.aiAvailable ? t('botTest.ai') : t('botTest.aiLocked')}
            description={t('botTest.aiHint')}
          />
        </div>
      </Card>

      <p className="flex items-start gap-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-3 text-xs text-[var(--color-text-muted)]">
        <Icon name="Info" size={14} className="mt-0.5 shrink-0" />
        <span>{t('botTest.isolated')}</span>
      </p>
    </div>
  );
};
