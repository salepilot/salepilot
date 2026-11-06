import React from 'react';
import { Button, FormField, Icon, IconButton, Input, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { CONTENT_LIMITS, STORE_TEMPLATES, type StoreSectionKey } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { toNullableText } from '../../model/appearanceForm';

const STORY_ROWS = 4;
const FAQ_ANSWER_ROWS = 3;

export type ContentSection = 'hero' | 'story' | 'how_it_works' | 'faq';

/** Textos de UNA sección del inicio; se muestran dentro de su fila en «Secciones del inicio». */
export const ContentFields: React.FC<{ form: SettingsForm; section: ContentSection }> = ({ form, section }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const { content } = appearance;
  const has = (key: StoreSectionKey) => section === key && STORE_TEMPLATES[appearance.templateId].sections.some((candidate) => candidate.key === key);
  const setContent = (patch: Partial<typeof content>) => update({ ...appearance, content: { ...content, ...patch } });
  const setStep = (index: number, patch: Partial<(typeof content.steps)[number]>) =>
    setContent({ steps: content.steps.map((step, position) => (position === index ? { ...step, ...patch } : step)) });

  const setFaq = (index: number, patch: Partial<(typeof content.faq)[number]>) =>
    setContent({ faq: content.faq.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
  const moveFaq = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= content.faq.length) return;
    const next = [...content.faq];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    setContent({ faq: next });
  };

  return (
    <div className="space-y-4">
      {has('hero') && (
        <>
          <FormField label={t('storeSettings.appearanceContent.heroTitle')} hint={t('storeSettings.appearanceContent.heroTitleHint')}>
            <Input value={content.heroTitle ?? ''} maxLength={CONTENT_LIMITS.heroTitle} onChange={(event) => setContent({ heroTitle: toNullableText(event.target.value) })} />
          </FormField>
          <FormField label={t('storeSettings.appearanceContent.heroSubtitle')}>
            <Input value={content.heroSubtitle ?? ''} maxLength={CONTENT_LIMITS.heroSubtitle} onChange={(event) => setContent({ heroSubtitle: toNullableText(event.target.value) })} />
          </FormField>
        </>
      )}

      {has('story') && (
        <>
          <FormField label={t('storeSettings.appearanceContent.storyTitle')}>
            <Input value={content.storyTitle ?? ''} maxLength={CONTENT_LIMITS.storyTitle} onChange={(event) => setContent({ storyTitle: toNullableText(event.target.value) })} />
          </FormField>
          <FormField label={t('storeSettings.appearanceContent.storyBody')} hint={t('storeSettings.appearanceContent.emptyHint')}>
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

      {has('faq') && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.appearanceContent.faq')}</legend>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceContent.faqHint')}</p>
          {content.faq.map((item, index) => {
            const number = index + 1;
            const faqError = errors?.content?.faq?.[index]?.question?.message ?? errors?.content?.faq?.[index]?.answer?.message;
            return (
              <div key={number} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
                <FormField label={t('storeSettings.appearanceContent.faqQuestion', { number })} error={faqError}>
                  <Input value={item.question} maxLength={CONTENT_LIMITS.faqQuestion} onChange={(event) => setFaq(index, { question: event.target.value })} />
                </FormField>
                <FormField label={t('storeSettings.appearanceContent.faqAnswer', { number })}>
                  <Textarea rows={FAQ_ANSWER_ROWS} value={item.answer} maxLength={CONTENT_LIMITS.faqAnswer} onChange={(event) => setFaq(index, { answer: event.target.value })} />
                </FormField>
                <div className="flex items-center justify-end gap-1">
                  <IconButton
                    aria-label={t('storeSettings.appearanceContent.moveFaqUp', { number })}
                    variant="ghost"
                    disabled={index === 0}
                    icon={<Icon name="ArrowUp" size={16} />}
                    onClick={() => moveFaq(index, -1)}
                  />
                  <IconButton
                    aria-label={t('storeSettings.appearanceContent.moveFaqDown', { number })}
                    variant="ghost"
                    disabled={index === content.faq.length - 1}
                    icon={<Icon name="ArrowDown" size={16} />}
                    onClick={() => moveFaq(index, 1)}
                  />
                  <IconButton
                    aria-label={t('storeSettings.appearanceContent.removeFaq', { number })}
                    variant="ghost"
                    icon={<Icon name="X" size={16} />}
                    onClick={() => setContent({ faq: content.faq.filter((_, position) => position !== index) })}
                  />
                </div>
              </div>
            );
          })}
          {content.faq.length < CONTENT_LIMITS.faqItems && (
            <Button type="button" size="sm" variant="outline" onClick={() => setContent({ faq: [...content.faq, { question: '', answer: '' }] })}>
              <Icon name="Plus" size={14} />
              <span>{t('storeSettings.appearanceContent.addFaq')}</span>
            </Button>
          )}
        </fieldset>
      )}
    </div>
  );
};
