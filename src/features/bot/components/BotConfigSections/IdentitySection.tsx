import React from 'react';
import type { UseFormRegister, FieldErrors, UseFormWatch } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { BOT_LIMITS } from '../../model/validation';
import { BOT_TONES } from '../../api/bot.constants';
import { FormField, Input, Textarea, Select, SectorSuggestion } from '@/shared/ui';
import { SECTOR_PRESETS, useBusinessSector } from '@/shared/sectors';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { CharCounter } from '../CharCounter';
import { botFieldProps } from '../../model/botFields.constants';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

interface IdentitySectionProps {
  register: UseFormRegister<BotConfigFormValues>;
  errors: FieldErrors<BotConfigFormValues>;
  watch: UseFormWatch<BotConfigFormValues>;
  readOnly?: boolean;
  /** Aplica al borrador el tono y la bienvenida sugeridos por el sector. Sin ella no se ofrece la sugerencia. */
  onApplySector?: (values: { tone: (typeof BOT_TONES)[number]; welcomeMessage: string | null }) => void;
}

const TONE_LABEL: Record<(typeof BOT_TONES)[number], TranslationKey> = {
  cercano: 'botForm.identity.toneClose',
  formal: 'botForm.identity.toneFormal',
  neutro: 'botForm.identity.toneNeutral',
};

const LANGUAGES: readonly { value: string; label: TranslationKey }[] = [
  { value: 'es-CO', label: 'botForm.identity.langCo' },
  { value: 'es-MX', label: 'botForm.identity.langMx' },
  { value: 'es-ES', label: 'botForm.identity.langEs' },
];

export const IdentitySection: React.FC<IdentitySectionProps> = ({ register, errors, watch, readOnly = false, onApplySector }) => {
  const { t } = useTranslation();
  const welcomeMessage = watch('welcomeMessage') || '';
  const botName = watch('botName') || '';
  const { data: sector } = useBusinessSector({ enabled: !readOnly && onApplySector !== undefined });
  // «Otro» no trae valores propios; si el tono y la bienvenida ya son los sugeridos no hay nada que ofrecer.
  const preset = sector && sector !== 'other' ? SECTOR_PRESETS[sector] : null;
  const suggestedWelcome = preset?.botWelcome ? t(preset.botWelcome) : null;
  const hasSuggestion = Boolean(onApplySector && preset && (preset.botTone !== watch('tone') || (suggestedWelcome !== null && suggestedWelcome !== welcomeMessage)));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('botForm.identity.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.identity.desc')}</p>
      </div>

      {sector && preset && onApplySector && hasSuggestion && (
        <SectorSuggestion
          sector={sector}
          surface="bot"
          sectorName={t(preset.name)}
          summary={t('sectors.suggestion.botSummary', { tone: t(TONE_LABEL[preset.botTone]) })}
          confirm={{ title: t('sectors.suggestion.confirmTitle'), message: t('sectors.suggestion.botConfirm', { tone: t(TONE_LABEL[preset.botTone]) }) }}
          onApply={() => onApplySector({ tone: preset.botTone, welcomeMessage: suggestedWelcome })}
        />
      )}

      <div className={RESPONSIVE_GRID.form}>
        <div>
          <FormField label={t('botForm.identity.name')} error={errors.botName?.message} hint={t('botForm.identity.nameHint')}>
            <Input {...register('botName')} disabled={readOnly} placeholder={t('botForm.identity.namePlaceholder')} maxLength={BOT_LIMITS.nameMax} />
          </FormField>
          <div className="mt-1">
            <CharCounter current={botName.length} max={BOT_LIMITS.nameMax} />
          </div>
        </div>

        <FormField label={t('botForm.identity.language')} error={errors.language?.message} hint={t('botForm.identity.languageHint')}>
          <Select {...register('language')} disabled={readOnly}>
            {LANGUAGES.map((language) => (
              <option key={language.value} value={language.value}>
                {t(language.label)}
              </option>
            ))}
          </Select>
        </FormField>
      </div>

      <div {...botFieldProps('tone')}>
      <FormField label={t('botForm.identity.tone')} error={errors.tone?.message} hint={t('botForm.identity.toneHint')}>
        <Select {...register('tone')} disabled={readOnly}>
          {BOT_TONES.map((tone) => (
            <option key={tone} value={tone}>
              {t(TONE_LABEL[tone])}
            </option>
          ))}
        </Select>
      </FormField>
      </div>

      <div {...botFieldProps('welcomeMessage')}>
        <FormField label={t('botForm.identity.welcome')} error={errors.welcomeMessage?.message} hint={t('botForm.identity.welcomeHint')}>
          <Textarea {...register('welcomeMessage')} rows={3} disabled={readOnly} placeholder={t('botForm.identity.welcomePlaceholder')} />
        </FormField>
        <div className="mt-1">
          <CharCounter current={welcomeMessage.length} max={BOT_LIMITS.welcomeMax} />
        </div>
      </div>
    </div>
  );
};
