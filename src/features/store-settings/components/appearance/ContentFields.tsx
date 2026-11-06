import React, { useRef, useState } from 'react';
import { Button, ErrorState, FormField, Icon, IconButton, ImageEditorDialog, Input, SegmentedControl, Switch, Textarea, type SegmentedOption } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import {
  CONTENT_LIMITS,
  IMAGE_ACCEPTED_TYPES,
  IMAGE_MAX_BYTES,
  STORE_HERO_VARIANTS,
  sectionsForAppearance,
  type StoreSectionKey,
} from '@/shared/storefront-theme';
import { HERO_VARIANT } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { useUploadAppearanceImage } from '../../api/useAppearanceImage';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { BannerFields } from './BannerFields';
import { toNullableText } from '../../model/appearanceForm';
import { HERO_IMAGE_MISSING_KEY, HERO_SPLIT_IMAGE_MISSING_KEY } from '../../model/appearanceContent.constants';

const STORY_ROWS = 4;
const FAQ_ANSWER_ROWS = 3;

export type ContentSection = 'hero' | 'banners' | 'story' | 'how_it_works' | 'testimonials' | 'partners' | 'faq';

const PARTNER_ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
const FILE_EXTENSION = /\.[^.]+$/;

const HERO_VARIANT_LABELS = {
  template: 'storeSettings.appearanceContent.heroVariantTemplate',
  compact: 'storeSettings.appearanceContent.heroVariantCompact',
  banner: 'storeSettings.appearanceContent.heroVariantBanner',
  image: 'storeSettings.appearanceContent.heroVariantImage',
  split: 'storeSettings.appearanceContent.heroVariantSplit',
} as const;

/** Textos de UNA sección del inicio; se muestran dentro de su fila en «Secciones del inicio». */
export const ContentFields: React.FC<{ form: SettingsForm; section: ContentSection }> = ({ form, section }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const { content } = appearance;
  const has = (key: StoreSectionKey) => section === key && sectionsForAppearance(appearance).some((candidate) => candidate.key === key);
  const setContent = (patch: Partial<typeof content>) => update({ ...appearance, content: { ...content, ...patch } });
  const setStep = (index: number, patch: Partial<(typeof content.steps)[number]>) =>
    setContent({ steps: content.steps.map((step, position) => (position === index ? { ...step, ...patch } : step)) });

  const setTestimonial = (index: number, patch: Partial<(typeof content.testimonials)[number]>) =>
    setContent({ testimonials: content.testimonials.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
  const moveTestimonial = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= content.testimonials.length) return;
    const next = [...content.testimonials];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    setContent({ testimonials: next });
  };
  // «Según la plantilla» resuelve a la variante de la plantilla; si esa variante pide imagen y no hay, se avisa.
  const effectiveHeroVariant = appearance.heroVariant === 'template' ? HERO_VARIANT[appearance.templateId] : appearance.heroVariant;
  const heroImageNotice =
    appearance.hero !== null
      ? null
      : effectiveHeroVariant === 'image'
        ? HERO_IMAGE_MISSING_KEY
        : effectiveHeroVariant === 'split'
          ? HERO_SPLIT_IMAGE_MISSING_KEY
          : null;
  const heroVariants: SegmentedOption<(typeof STORE_HERO_VARIANTS)[number]>[] = STORE_HERO_VARIANTS.map((value) => ({
    value,
    label: t(HERO_VARIANT_LABELS[value]),
  }));

  const partnerInput = useRef<HTMLInputElement>(null);
  const uploadPartner = useUploadAppearanceImage();
  const [partnerFileError, setPartnerFileError] = useState(false);
  const [partnerSource, setPartnerSource] = useState<File | null>(null);
  const setPartner = (index: number, patch: Partial<(typeof appearance.partners)[number]>) =>
    update({ ...appearance, partners: appearance.partners.map((item, position) => (position === index ? { ...item, ...patch } : item)) });
  const movePartner = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= appearance.partners.length) return;
    const next = [...appearance.partners];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    update({ ...appearance, partners: next });
  };
  // El logo se sube al elegirlo (no al guardar): la URL del servidor queda en el borrador con su nombre editable.
  const addPartner = async (file: File) => {
    setPartnerFileError(false);
    if (!IMAGE_ACCEPTED_TYPES.includes(file.type) || file.size === 0 || file.size > IMAGE_MAX_BYTES) {
      setPartnerFileError(true);
      return;
    }
    try {
      const uploaded = await uploadPartner.mutateAsync({ file, kind: 'partner' });
      const name = file.name.replace(FILE_EXTENSION, '').slice(0, CONTENT_LIMITS.partnerName);
      update({ ...appearance, partners: [...appearance.partners, { name, url: uploaded.url, width: uploaded.width, height: uploaded.height }] });
    } catch {
      // El error queda en uploadPartner.error y se muestra bajo la lista.
    }
  };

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
          {!appearance.layoutId && (
            <SegmentedControl
              label={t('storeSettings.appearanceContent.heroVariant')}
              options={heroVariants}
              value={appearance.heroVariant}
              onChange={(heroVariant) => update({ ...appearance, heroVariant })}
            />
          )}
          {!appearance.layoutId && heroImageNotice && (
            <p role="status" className="flex items-start gap-2 text-xs text-[var(--color-warning-text)]">
              <Icon name="Info" size={14} className="mt-0.5 shrink-0" />
              <span>{t(heroImageNotice)}</span>
            </p>
          )}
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

      {has('testimonials') && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.appearanceContent.testimonials')}</legend>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceContent.testimonialsHint')}</p>
          {content.testimonials.map((item, index) => {
            const number = index + 1;
            const itemError = errors?.content?.testimonials?.[index]?.quote?.message ?? errors?.content?.testimonials?.[index]?.author?.message;
            return (
              <div key={number} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
                <FormField label={t('storeSettings.appearanceContent.testimonialQuote', { number })} error={itemError}>
                  <Textarea rows={FAQ_ANSWER_ROWS} value={item.quote} maxLength={CONTENT_LIMITS.testimonialQuote} onChange={(event) => setTestimonial(index, { quote: event.target.value })} />
                </FormField>
                <FormField label={t('storeSettings.appearanceContent.testimonialAuthor', { number })}>
                  <Input value={item.author} maxLength={CONTENT_LIMITS.testimonialAuthor} onChange={(event) => setTestimonial(index, { author: event.target.value })} />
                </FormField>
                <div className="flex items-center justify-end gap-1">
                  <IconButton aria-label={t('storeSettings.appearanceContent.moveTestimonialUp', { number })} variant="ghost" disabled={index === 0} icon={<Icon name="ArrowUp" size={16} />} onClick={() => moveTestimonial(index, -1)} />
                  <IconButton aria-label={t('storeSettings.appearanceContent.moveTestimonialDown', { number })} variant="ghost" disabled={index === content.testimonials.length - 1} icon={<Icon name="ArrowDown" size={16} />} onClick={() => moveTestimonial(index, 1)} />
                  <IconButton aria-label={t('storeSettings.appearanceContent.removeTestimonial', { number })} variant="ghost" icon={<Icon name="X" size={16} />} onClick={() => setContent({ testimonials: content.testimonials.filter((_, position) => position !== index) })} />
                </div>
              </div>
            );
          })}
          {content.testimonials.length < CONTENT_LIMITS.testimonialItems && (
            <Button type="button" size="sm" variant="outline" onClick={() => setContent({ testimonials: [...content.testimonials, { quote: '', author: '' }] })}>
              <Icon name="Plus" size={14} />
              <span>{t('storeSettings.appearanceContent.addTestimonial')}</span>
            </Button>
          )}
          <Switch
            label={t('storeSettings.appearanceContent.testimonialsConfirm')}
            description={t('storeSettings.appearanceContent.testimonialsConfirmHint')}
            checked={content.testimonialsConfirmed}
            error={Boolean(errors?.content?.testimonialsConfirmed)}
            onChange={(event) => setContent({ testimonialsConfirmed: event.target.checked })}
          />
          {errors?.content?.testimonialsConfirmed?.message && (
            <p role="alert" className="text-sm font-medium text-[var(--color-danger-text)]">
              {errors.content.testimonialsConfirmed.message}
            </p>
          )}
        </fieldset>
      )}

      {has('banners') && <BannerFields form={form} />}

      {has('partners') && (
        <fieldset className="space-y-4">
          <legend className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.appearanceContent.partners')}</legend>
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceContent.partnersHint')}</p>
          {appearance.partners.map((item, index) => {
            const number = index + 1;
            return (
              <div key={`${number}-${item.url}`} className="flex flex-wrap items-end gap-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
                <img src={item.url} alt="" aria-hidden="true" width={item.width} height={item.height} className="h-12 w-16 shrink-0 rounded-lg border border-[var(--color-border-subtle)] object-contain" />
                <div className="min-w-0 flex-1">
                  <FormField label={t('storeSettings.appearanceContent.partnerName', { number })} error={errors?.partners?.[index]?.name?.message}>
                    <Input value={item.name} maxLength={CONTENT_LIMITS.partnerName} onChange={(event) => setPartner(index, { name: event.target.value })} />
                  </FormField>
                </div>
                <div className="flex items-center gap-1">
                  <IconButton aria-label={t('storeSettings.appearanceContent.movePartnerUp', { number })} variant="ghost" disabled={index === 0} icon={<Icon name="ArrowUp" size={16} />} onClick={() => movePartner(index, -1)} />
                  <IconButton aria-label={t('storeSettings.appearanceContent.movePartnerDown', { number })} variant="ghost" disabled={index === appearance.partners.length - 1} icon={<Icon name="ArrowDown" size={16} />} onClick={() => movePartner(index, 1)} />
                  <IconButton aria-label={t('storeSettings.appearanceContent.removePartner', { number })} variant="ghost" icon={<Icon name="X" size={16} />} onClick={() => update({ ...appearance, partners: appearance.partners.filter((_, position) => position !== index) })} />
                </div>
              </div>
            );
          })}
          {appearance.partners.length < CONTENT_LIMITS.partnerItems && (
            <>
              <input
                ref={partnerInput}
                type="file"
                accept={PARTNER_ACCEPT}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  // Un archivo que no es imagen se rechaza antes de abrir el editor.
                  if (IMAGE_ACCEPTED_TYPES.includes(file.type)) {
                    setPartnerFileError(false);
                    setPartnerSource(file);
                  } else setPartnerFileError(true);
                }}
              />
              <Button type="button" size="sm" variant="outline" isLoading={uploadPartner.isPending} onClick={() => partnerInput.current?.click()}>
                <Icon name="Upload" size={14} />
                <span>{t(uploadPartner.isPending ? 'storeSettings.appearanceContent.uploadingPartner' : 'storeSettings.appearanceContent.addPartner')}</span>
              </Button>
            </>
          )}
          <ImageEditorDialog
            isOpen={partnerSource !== null}
            preset="partner"
            source={partnerSource}
            name={t('storeSettings.appearanceContent.partnerImageName')}
            maxBytes={IMAGE_MAX_BYTES}
            onCancel={() => setPartnerSource(null)}
            onApply={(file) => {
              setPartnerSource(null);
              void addPartner(file);
            }}
          />
          {(uploadPartner.error || partnerFileError) && (
            <ErrorState
              title={t('storeSettings.appearanceContent.partnerUploadError')}
              message={t('storeSettings.appearanceContent.partnerUploadErrorMessage')}
              {...(uploadPartner.error ? { error: uploadPartner.error } : {})}
            />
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
