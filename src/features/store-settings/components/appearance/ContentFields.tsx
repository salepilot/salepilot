import React from 'react';
import { Button, FormField, Icon, IconButton, Input, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CONTENT_LIMITS, STORE_TEMPLATES, type StoreSectionKey } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { toNullableText } from '../../model/appearanceForm';

const STORY_ROWS = 4;

/** Textos que escribe el negocio. Solo se piden los de las secciones que la plantilla elegida admite. */
export const ContentFields: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const { content } = appearance;
  const has = (key: StoreSectionKey) => STORE_TEMPLATES[appearance.templateId].sections.some((section) => section.key === key);
  const setContent = (patch: Partial<typeof content>) => update({ ...appearance, content: { ...content, ...patch } });
  const setStep = (index: number, patch: Partial<(typeof content.steps)[number]>) =>
    setContent({ steps: content.steps.map((step, position) => (position === index ? { ...step, ...patch } : step)) });

  return (
    <section aria-labelledby="appearance-content" className="space-y-4">
      <div>
        <h3 id="appearance-content" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.appearanceContent.title')}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceContent.hint')}</p>
      </div>

      <FormField label={t('storeSettings.appearanceContent.heroTitle')} hint={t('storeSettings.appearanceContent.heroTitleHint')}>
        <Input value={content.heroTitle ?? ''} maxLength={CONTENT_LIMITS.heroTitle} onChange={(event) => setContent({ heroTitle: toNullableText(event.target.value) })} />
      </FormField>
      <FormField label={t('storeSettings.appearanceContent.heroSubtitle')}>
        <Input value={content.heroSubtitle ?? ''} maxLength={CONTENT_LIMITS.heroSubtitle} onChange={(event) => setContent({ heroSubtitle: toNullableText(event.target.value) })} />
      </FormField>

      {has('story') && (
        <>
          <FormField label={t('storeSettings.appearanceContent.storyTitle')}>
            <Input value={content.storyTitle ?? ''} maxLength={CONTENT_LIMITS.storyTitle} onChange={(event) => setContent({ storyTitle: toNullableText(event.target.value) })} />
          </FormField>
          <FormField label={t('storeSettings.appearanceContent.storyBody')} hint={t('storeSettings.appearanceSections.emptyHint')}>
            <Textarea rows={STORY_ROWS} value={content.storyBody ?? ''} maxLength={CONTENT_LIMITS.storyBody} onChange={(event) => setContent({ storyBody: toNullableText(event.target.value) })} />
          </FormField>
        </>
      )}

      {has('how_it_works') && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.appearanceContent.steps')}</legend>
          {content.steps.map((step, index) => {
            const number = index + 1;
            const stepError = errors?.content?.steps?.[index]?.title?.message ?? errors?.content?.steps?.[index]?.description?.message;
            return (
              <div key={number} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
                <div className="flex items-end gap-2">
                  <FormField label={t('storeSettings.appearanceContent.stepTitle', { number })} error={stepError}>
                    <Input value={step.title} maxLength={CONTENT_LIMITS.stepTitle} onChange={(event) => setStep(index, { title: event.target.value })} />
                  </FormField>
                  <IconButton
                    aria-label={t('storeSettings.appearanceContent.removeStep', { number })}
                    variant="ghost"
                    icon={<Icon name="X" size={16} />}
                    onClick={() => setContent({ steps: content.steps.filter((_, position) => position !== index) })}
                  />
                </div>
                <FormField label={t('storeSettings.appearanceContent.stepDescription', { number })}>
                  <Input value={step.description} maxLength={CONTENT_LIMITS.stepDescription} onChange={(event) => setStep(index, { description: event.target.value })} />
                </FormField>
              </div>
            );
          })}
          {content.steps.length < CONTENT_LIMITS.steps && (
            <Button type="button" size="sm" variant="outline" onClick={() => setContent({ steps: [...content.steps, { title: '', description: '' }] })}>
              <Icon name="Plus" size={14} />
              <span>{t('storeSettings.appearanceContent.addStep')}</span>
            </Button>
          )}
        </fieldset>
      )}
    </section>
  );
};
