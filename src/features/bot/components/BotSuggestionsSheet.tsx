import React, { useState } from 'react';
import type { UseFormSetValue } from 'react-hook-form';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { Button, Card, EmptyState, ErrorState, FormField, Icon, Sheet, Textarea } from '@/shared/ui';
import { useBotSuggestions, type BotSuggestion } from '../api/useBotAssist';
import type { BotConfigFormValues } from '../model/validation';

export const BOT_SUGGESTION_PROMPT_MAX = 300;
const STATUS_PLAN = 402;

interface BotSuggestionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Valores del borrador que se está editando: sirven para mostrar solo lo que cambiaría. */
  values: BotConfigFormValues;
  setValue: UseFormSetValue<BotConfigFormValues>;
}

type SuggestedKey = keyof BotSuggestion['values'];

const SUGGESTED_KEYS = ['tone', 'welcomeMessage', 'handoffMessage', 'outsideHoursMessage', 'outsideHandoffMessage'] as const;

/** Cambios reales: solo los campos que la propuesta trae y que difieren de lo que hay hoy. */
const diff = (suggestion: BotSuggestion, values: BotConfigFormValues): SuggestedKey[] =>
  SUGGESTED_KEYS.filter((key) => {
    const next = suggestion.values[key];
    return next !== undefined && next !== values[key];
  });

/**
 * Sugerencias de tono y mensajes con IA. Propone solo tono y mensajes del bot: nunca políticas, descuentos ni límites.
 * Cada propuesta muestra qué cambiaría y solo se aplica al borrador por acción explícita; la persona decide si guarda y
 * publica.
 */
export const BotSuggestionsSheet: React.FC<BotSuggestionsSheetProps> = ({ isOpen, onClose, values, setValue }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const suggest = useBotSuggestions();
  const [prompt, setPrompt] = useState('');
  const [items, setItems] = useState<BotSuggestion[] | null>(null);
  const trimmed = prompt.trim();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (trimmed === '' || suggest.isPending) return;
    try {
      setItems(await suggest.mutateAsync(trimmed));
    } catch {
      setItems(null);
    }
  };

  const apply = (suggestion: BotSuggestion) => {
    const options = { shouldDirty: true, shouldValidate: true };
    for (const key of diff(suggestion, values)) {
      const next = suggestion.values[key];
      if (next === undefined) continue;
      if (key === 'tone') setValue('tone', next === 'formal' || next === 'cercano' ? next : 'neutro', options);
      else setValue(key, next, options);
    }
    onClose();
  };

  const discard = (id: string) => setItems((current) => (current ? current.filter((item) => item.id !== id) : current));

  const describe = (suggestion: BotSuggestion, key: SuggestedKey): string => {
    const value = suggestion.values[key] ?? '';
    switch (key) {
      case 'tone':
        return t('botEditor.suggestions.changeTone', { value: t(`botForm.simulator.toneLabels.${value === 'formal' || value === 'cercano' ? value : 'neutro'}`) });
      case 'welcomeMessage':
        return t('botEditor.suggestions.changeWelcome', { value });
      case 'handoffMessage':
        return t('botEditor.suggestions.changeHandoff', { value });
      case 'outsideHoursMessage':
        return t('botEditor.suggestions.changeOutsideHours', { value });
      case 'outsideHandoffMessage':
        return t('botEditor.suggestions.changeOutsideHandoff', { value });
    }
  };

  const errorStatus = suggest.error instanceof ApiError ? suggest.error.status : undefined;

  return (
    <Sheet isOpen={isOpen} onClose={onClose} position="right" title={t('botEditor.suggestions.title')}>
      <div className="space-y-5">
        <p className="text-sm text-[var(--color-text-muted)]">{t('botEditor.suggestions.description')}</p>

        <form onSubmit={(event) => void submit(event)} className="space-y-3" noValidate>
          <FormField label={t('botEditor.suggestions.promptLabel')} hint={t('botEditor.suggestions.promptHint')}>
            <Textarea rows={3} value={prompt} maxLength={BOT_SUGGESTION_PROMPT_MAX} onChange={(event) => setPrompt(event.target.value)} />
          </FormField>
          {!isOnline && (
            <p role="status" className="text-sm font-medium text-[var(--color-warning-text)]">
              {t('botEditor.suggestions.offline')}
            </p>
          )}
          <Button type="submit" variant="primary" isLoading={suggest.isPending} disabled={trimmed === '' || !isOnline}>
            <Icon name="Sparkles" size={14} />
            <span>{t('botEditor.suggestions.submit')}</span>
          </Button>
        </form>

        <div role="status" aria-live="polite" className="sr-only">
          {suggest.isPending ? t('botEditor.suggestions.loading') : ''}
        </div>

        {suggest.error && (
          <ErrorState
            title={t(errorStatus === STATUS_PLAN ? 'botEditor.suggestions.planTitle' : 'botEditor.suggestions.errorTitle')}
            message={t(errorStatus === STATUS_PLAN ? 'botEditor.suggestions.planMessage' : 'botEditor.suggestions.errorMessage')}
            error={suggest.error}
          />
        )}

        {items !== null && items.length === 0 && (
          <EmptyState title={t('botEditor.suggestions.emptyTitle')} description={t('botEditor.suggestions.emptyMessage')} icon={<Icon name="Sparkles" size={24} />} />
        )}

        {items !== null && items.length > 0 && (
          <ul className="space-y-3" aria-label={t('botEditor.suggestions.listLabel')}>
            {items.map((suggestion) => {
              const changes = diff(suggestion, values);
              return (
                <li key={suggestion.id}>
                  <Card className="space-y-3">
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[var(--color-text)]">{suggestion.title}</h3>
                      <p className="text-sm text-[var(--color-text-muted)]">{suggestion.description}</p>
                    </div>
                    {changes.length === 0 ? (
                      <p className="text-sm text-[var(--color-text-muted)]">{t('botEditor.suggestions.noChanges')}</p>
                    ) : (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--color-text)]">
                        {changes.map((key) => (
                          <li key={key}>{describe(suggestion, key)}</li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="primary" disabled={changes.length === 0} onClick={() => apply(suggestion)}>
                        <Icon name="Check" size={14} />
                        <span>{t('botEditor.suggestions.apply')}</span>
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => discard(suggestion.id)}>
                        <Icon name="X" size={14} />
                        <span>{t('botEditor.suggestions.discard')}</span>
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-xs text-[var(--color-text-muted)]">{t('botEditor.suggestions.disclaimer')}</p>
      </div>
    </Sheet>
  );
};
