import React, { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import type { StoreSectionKey, StorefrontLayoutId } from '@/shared/storefront-theme';
import { Button, Card, EmptyState, ErrorState, FormField, Icon, Sheet, Textarea } from '@/shared/ui';
import { useAppearanceSuggestions, type AppearanceSuggestion } from '../../../api/useAppearanceSuggestions';
import { useAppearanceValue, type SettingsForm } from '../../../hooks/useAppearanceValue';
import { applyStyle, describeStyleChanges, type StyleChange } from '../../../model/appearanceStyle';
import { DENSITY_LABELS, RADIUS_LABELS } from '../FontAndShapeFields';

export const SUGGESTION_PROMPT_MAX = 300;
const STATUS_PLAN = 402;

const HERO_LABELS = {
  template: 'storeSettings.appearanceContent.heroVariantTemplate',
  compact: 'storeSettings.appearanceContent.heroVariantCompact',
  banner: 'storeSettings.appearanceContent.heroVariantBanner',
  image: 'storeSettings.appearanceContent.heroVariantImage',
  split: 'storeSettings.appearanceContent.heroVariantSplit',
} as const;

interface AppearanceSuggestionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  form: SettingsForm;
  /** Petición prellenada (chips de arranque): se escribe en el cuadro y se envía una vez por cada `id`. */
  seed?: { id: number; prompt: string } | null;
}

/**
 * Sugerencias de estilo con IA. Propone solo valores curados (colores, tipografía, forma, plantilla…): nunca textos,
 * imágenes ni políticas. Cada propuesta muestra qué cambiaría y solo se aplica al borrador por acción explícita de la
 * persona, que además decide si guarda y publica. Deshacer revierte lo aplicado.
 */
export const AppearanceSuggestionsSheet: React.FC<AppearanceSuggestionsSheetProps> = ({ isOpen, onClose, form, seed }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { appearance, update } = useAppearanceValue(form);
  const suggest = useAppearanceSuggestions();
  const [prompt, setPrompt] = useState('');
  const [items, setItems] = useState<AppearanceSuggestion[] | null>(null);
  const trimmed = prompt.trim();

  const run = async (text: string) => {
    if (text === '' || suggest.isPending) return;
    try {
      setItems(await suggest.mutateAsync(text));
    } catch {
      setItems(null);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void run(trimmed);
  };

  // Una idea de arranque nueva escribe su texto en el cuadro (ajuste durante el dibujo) y se envía una sola vez.
  const [shownSeedId, setShownSeedId] = useState<number | null>(null);
  if (seed && seed.id !== shownSeedId) {
    setShownSeedId(seed.id);
    setPrompt(seed.prompt);
  }
  const sentSeedId = useRef<number | null>(null);
  useEffect(() => {
    if (!isOpen || !seed || !isOnline || sentSeedId.current === seed.id) return;
    sentSeedId.current = seed.id;
    void run(seed.prompt.trim());
    // run cambia con el estado de la mutación; aquí solo importa que haya una idea nueva.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, seed, isOnline]);

  const apply = (suggestion: AppearanceSuggestion) => {
    update(applyStyle(appearance, suggestion.style));
    onClose();
  };

  const discard = (id: string) => setItems((current) => (current ? current.filter((item) => item.id !== id) : current));

  const sectionName = (key: string) => t(`storeSettings.appearanceSections.${key as StoreSectionKey}`);
  const describe = (change: StyleChange): string => {
    const [first = ''] = change.values;
    switch (change.key) {
      case 'template':
        return t('storeSettings.appearanceSuggestions.changeTemplate', { value: t(`storeSettings.appearanceTemplate.${first as 'essential' | 'showcase' | 'services'}Name`) });
      case 'layout':
        return t('storeSettings.appearanceSuggestions.changeLayout', { value: t(`storeSettings.appearanceTemplate.${first as StorefrontLayoutId}Name`) });
      case 'primary':
        return t('storeSettings.appearanceSuggestions.changePrimary', { value: first });
      case 'accent':
        return t('storeSettings.appearanceSuggestions.changeAccent', { value: first === '' ? t('storeSettings.appearanceSuggestions.noAccent') : first });
      case 'font':
        return t('storeSettings.appearanceSuggestions.changeFont', { value: t(`storeSettings.appearanceFonts.${first as 'system'}Name`) });
      case 'radius':
        return t('storeSettings.appearanceSuggestions.changeRadius', { value: t(RADIUS_LABELS[first as keyof typeof RADIUS_LABELS]) });
      case 'density':
        return t('storeSettings.appearanceSuggestions.changeDensity', { value: t(DENSITY_LABELS[first as keyof typeof DENSITY_LABELS]) });
      case 'hero':
        return t('storeSettings.appearanceSuggestions.changeHero', { value: t(HERO_LABELS[first as keyof typeof HERO_LABELS]) });
      case 'sectionsOn':
        return t('storeSettings.appearanceSuggestions.changeSectionsOn', { value: change.values.map(sectionName).join(', ') });
      case 'sectionsOff':
        return t('storeSettings.appearanceSuggestions.changeSectionsOff', { value: change.values.map(sectionName).join(', ') });
    }
  };

  const errorStatus = suggest.error instanceof ApiError ? suggest.error.status : undefined;

  return (
    <Sheet isOpen={isOpen} onClose={onClose} position="right" title={t('storeSettings.appearanceSuggestions.title')}>
      <div className="space-y-5">
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceSuggestions.description')}</p>

        <form onSubmit={submit} className="space-y-3" noValidate>
          <FormField label={t('storeSettings.appearanceSuggestions.promptLabel')} hint={t('storeSettings.appearanceSuggestions.promptHint')}>
            <Textarea rows={3} value={prompt} maxLength={SUGGESTION_PROMPT_MAX} onChange={(event) => setPrompt(event.target.value)} />
          </FormField>
          {!isOnline && (
            <p role="status" className="text-sm font-medium text-[var(--color-warning-text)]">
              {t('storeSettings.appearanceSuggestions.offline')}
            </p>
          )}
          <Button type="submit" variant="primary" isLoading={suggest.isPending} disabled={trimmed === '' || !isOnline}>
            <Icon name="Sparkles" size={14} />
            <span>{t('storeSettings.appearanceSuggestions.submit')}</span>
          </Button>
        </form>

        <div role="status" aria-live="polite" className="sr-only">
          {suggest.isPending ? t('storeSettings.appearanceSuggestions.loading') : ''}
        </div>

        {suggest.error && (
          <ErrorState
            title={t(errorStatus === STATUS_PLAN ? 'storeSettings.appearanceSuggestions.planTitle' : 'storeSettings.appearanceSuggestions.errorTitle')}
            message={t(errorStatus === STATUS_PLAN ? 'storeSettings.appearanceSuggestions.planMessage' : 'storeSettings.appearanceSuggestions.errorMessage')}
            error={suggest.error}
          />
        )}

        {items !== null && items.length === 0 && (
          <EmptyState
            title={t('storeSettings.appearanceSuggestions.emptyTitle')}
            description={t('storeSettings.appearanceSuggestions.emptyMessage')}
            icon={<Icon name="Sparkles" size={24} />}
          />
        )}

        {items !== null && items.length > 0 && (
          <ul className="space-y-3" aria-label={t('storeSettings.appearanceSuggestions.listLabel')}>
            {items.map((suggestion) => {
              const changes = describeStyleChanges(appearance, suggestion.style);
              return (
                <li key={suggestion.id}>
                  <Card className="space-y-3">
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[var(--color-text)]">{suggestion.title}</h3>
                      <p className="text-sm text-[var(--color-text-muted)]">{suggestion.description}</p>
                    </div>
                    {changes.length === 0 ? (
                      <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceSuggestions.noChanges')}</p>
                    ) : (
                      <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--color-text)]">
                        {changes.map((change) => (
                          <li key={change.key}>{describe(change)}</li>
                        ))}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="primary" disabled={changes.length === 0} onClick={() => apply(suggestion)}>
                        <Icon name="Check" size={14} />
                        <span>{t('storeSettings.appearanceSuggestions.apply')}</span>
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => discard(suggestion.id)}>
                        <Icon name="X" size={14} />
                        <span>{t('storeSettings.appearanceSuggestions.discard')}</span>
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceSuggestions.disclaimer')}</p>
      </div>
    </Sheet>
  );
};
