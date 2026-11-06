import React, { useRef, useState } from 'react';
import { Button, ErrorState, FormField, Icon, IconButton, ImageEditorDialog, Input, Select, SegmentedControl, Textarea, type SegmentedOption } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  CONTENT_LIMITS,
  IMAGE_ACCEPTED_TYPES,
  IMAGE_ALT_MAX_LENGTH,
  IMAGE_MAX_BYTES,
  STORE_BANNER_STYLES,
  STORE_BANNER_TARGETS,
  type StoreBanner,
  type StoreBannerStyle,
  type StoreBannerTarget,
} from '@/shared/storefront-theme';
import { useUploadAppearanceImage } from '../../api/useAppearanceImage';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';
import { toNullableText } from '../../model/appearanceForm';

const TEXT_ROWS = 2;
const CENTER = 0.5;
const ACCEPT = IMAGE_ACCEPTED_TYPES.join(',');
const NO_TARGET = '';

const STYLE_LABELS: Readonly<Record<StoreBannerStyle, TranslationKey>> = {
  image_text: 'storeSettings.appearanceContent.bannerStyleImageText',
  text: 'storeSettings.appearanceContent.bannerStyleText',
  image: 'storeSettings.appearanceContent.bannerStyleImage',
};

const TARGET_LABELS: Readonly<Record<StoreBannerTarget, TranslationKey>> = {
  catalog: 'storeSettings.appearanceContent.bannerTargetCatalog',
  shipping: 'storeSettings.appearanceContent.bannerTargetShipping',
  returns: 'storeSettings.appearanceContent.bannerTargetReturns',
  warranty: 'storeSettings.appearanceContent.bannerTargetWarranty',
  withdrawal: 'storeSettings.appearanceContent.bannerTargetWithdrawal',
  paymentReversal: 'storeSettings.appearanceContent.bannerTargetPaymentReversal',
  terms: 'storeSettings.appearanceContent.bannerTargetTerms',
  privacy: 'storeSettings.appearanceContent.bannerTargetPrivacy',
  pqr: 'storeSettings.appearanceContent.bannerTargetPqr',
};

const NEW_BANNER: StoreBanner = { style: 'image_text', title: null, text: null, ctaLabel: null, ctaTarget: null, image: null };

/** Banners promocionales de la tienda: de 1 a 3, con foto, con texto o con ambos. */
export const BannerFields: React.FC<{ form: SettingsForm }> = ({ form }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const { banners } = appearance;
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useUploadAppearanceImage();
  /** Banner al que se le está eligiendo foto y archivo en edición. */
  const [picking, setPicking] = useState<{ index: number; file: File } | null>(null);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const targetIndex = useRef(0);
  const [fileError, setFileError] = useState(false);

  const styleOptions: SegmentedOption<StoreBannerStyle>[] = STORE_BANNER_STYLES.map((value) => ({ value, label: t(STYLE_LABELS[value]) }));
  const targetOptions = [
    { value: NO_TARGET, label: t('storeSettings.appearanceContent.bannerTargetNone') },
    ...STORE_BANNER_TARGETS.map((value) => ({ value, label: t(TARGET_LABELS[value]) })),
  ];
  const toTarget = (value: string): StoreBannerTarget | null => STORE_BANNER_TARGETS.find((candidate) => candidate === value) ?? null;

  const setBanners = (next: StoreBanner[]) => update({ ...appearance, banners: next });
  const setBanner = (index: number, patch: Partial<StoreBanner>) =>
    setBanners(banners.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  const moveBanner = (index: number, offset: number) => {
    const target = index + offset;
    if (target < 0 || target >= banners.length) return;
    const next = [...banners];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    setBanners(next);
  };

  const openPicker = (index: number) => {
    targetIndex.current = index;
    fileInput.current?.click();
  };

  // La foto se sube al aplicarla (como los logos de aliados): la URL del servidor queda en el borrador.
  const attach = async (index: number, file: File) => {
    setFileError(false);
    setUploadingIndex(index);
    try {
      const uploaded = await upload.mutateAsync({ file, kind: 'banner' });
      const alt = banners[index]?.image?.alt ?? '';
      setBanner(index, { image: { url: uploaded.url, alt, width: uploaded.width, height: uploaded.height, focalX: CENTER, focalY: CENTER } });
    } catch {
      // El error queda en upload.error y se muestra bajo la lista.
    } finally {
      setUploadingIndex(null);
    }
  };

  return (
    <fieldset className="space-y-4">
      <legend className="text-sm font-medium text-[var(--color-text)]">{t('storeSettings.appearanceContent.banners')}</legend>
      <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.appearanceContent.bannersHint')}</p>

      {banners.map((banner, index) => {
        const number = index + 1;
        const rowErrors = errors?.banners?.[index];
        const hasImageField = banner.style !== 'text';
        const hasTextFields = banner.style !== 'image';
        const isUploading = uploadingIndex === index;
        const targetSelect = (
          <FormField label={t('storeSettings.appearanceContent.bannerCtaTarget', { number })}>
            <Select value={banner.ctaTarget ?? NO_TARGET} options={targetOptions} onChange={(event) => setBanner(index, { ctaTarget: toTarget(event.target.value) })} />
          </FormField>
        );
        return (
          <div key={number} className="space-y-3 rounded-xl border border-[var(--color-border-subtle)] p-3">
            <SegmentedControl
              label={t('storeSettings.appearanceContent.bannerStyle', { number })}
              options={styleOptions}
              value={banner.style}
              onChange={(style) => setBanner(index, { style })}
            />
            {rowErrors?.message && (
              <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
                {rowErrors.message}
              </p>
            )}

            {hasTextFields && (
              <>
                <FormField label={t('storeSettings.appearanceContent.bannerTitle', { number })} error={rowErrors?.title?.message}>
                  <Input value={banner.title ?? ''} maxLength={CONTENT_LIMITS.bannerTitle} onChange={(event) => setBanner(index, { title: toNullableText(event.target.value) })} />
                </FormField>
                <FormField label={t('storeSettings.appearanceContent.bannerText', { number })} error={rowErrors?.text?.message}>
                  <Textarea rows={TEXT_ROWS} value={banner.text ?? ''} maxLength={CONTENT_LIMITS.bannerText} onChange={(event) => setBanner(index, { text: toNullableText(event.target.value) })} />
                </FormField>
              </>
            )}

            {hasImageField && (
              <div className="space-y-3">
                {banner.image && (
                  <img src={banner.image.url} alt="" aria-hidden="true" width={banner.image.width} height={banner.image.height} className="h-24 w-full rounded-lg border border-[var(--color-border-subtle)] object-cover" />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" isLoading={isUploading} onClick={() => openPicker(index)}>
                    <Icon name="Upload" size={14} />
                    <span>
                      {t(
                        isUploading
                          ? 'storeSettings.appearanceContent.uploadingBanner'
                          : banner.image
                            ? 'storeSettings.appearanceContent.replaceBannerImage'
                            : 'storeSettings.appearanceContent.chooseBannerImage',
                        { number },
                      )}
                    </span>
                  </Button>
                  {banner.image && (
                    <IconButton aria-label={t('storeSettings.appearanceContent.removeBannerImage', { number })} variant="ghost" icon={<Icon name="X" size={16} />} onClick={() => setBanner(index, { image: null })} />
                  )}
                </div>
                {banner.image && (
                  <FormField label={t('storeSettings.appearanceContent.bannerImageAlt', { number })} hint={t('storeSettings.appearanceContent.bannerImageAltHint')} error={rowErrors?.image?.alt?.message}>
                    <Input
                      value={banner.image.alt}
                      maxLength={IMAGE_ALT_MAX_LENGTH}
                      onChange={(event) => banner.image && setBanner(index, { image: { ...banner.image, alt: event.target.value } })}
                    />
                  </FormField>
                )}
              </div>
            )}

            {hasTextFields && (
              <FormField label={t('storeSettings.appearanceContent.bannerCtaLabel', { number })} error={rowErrors?.ctaLabel?.message}>
                <Input value={banner.ctaLabel ?? ''} maxLength={CONTENT_LIMITS.bannerCta} onChange={(event) => setBanner(index, { ctaLabel: toNullableText(event.target.value) })} />
              </FormField>
            )}
            {targetSelect}

            <div className="flex items-center justify-end gap-1">
              <IconButton aria-label={t('storeSettings.appearanceContent.moveBannerUp', { number })} variant="ghost" disabled={index === 0} icon={<Icon name="ArrowUp" size={16} />} onClick={() => moveBanner(index, -1)} />
              <IconButton aria-label={t('storeSettings.appearanceContent.moveBannerDown', { number })} variant="ghost" disabled={index === banners.length - 1} icon={<Icon name="ArrowDown" size={16} />} onClick={() => moveBanner(index, 1)} />
              <IconButton aria-label={t('storeSettings.appearanceContent.removeBanner', { number })} variant="ghost" icon={<Icon name="X" size={16} />} onClick={() => setBanners(banners.filter((_, position) => position !== index))} />
            </div>
          </div>
        );
      })}

      {banners.length < CONTENT_LIMITS.bannerItems && (
        <Button type="button" size="sm" variant="outline" onClick={() => setBanners([...banners, NEW_BANNER])}>
          <Icon name="Plus" size={14} />
          <span>{t('storeSettings.appearanceContent.addBanner')}</span>
        </Button>
      )}

      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          // Un archivo que no es imagen se rechaza antes de abrir el editor.
          if (IMAGE_ACCEPTED_TYPES.includes(file.type)) {
            setFileError(false);
            setPicking({ index: targetIndex.current, file });
          } else setFileError(true);
        }}
      />
      <ImageEditorDialog
        isOpen={picking !== null}
        preset="banner"
        source={picking?.file ?? null}
        name={t('storeSettings.appearanceContent.bannerImageName')}
        maxBytes={IMAGE_MAX_BYTES}
        onCancel={() => setPicking(null)}
        onApply={(file) => {
          const index = picking?.index ?? 0;
          setPicking(null);
          void attach(index, file);
        }}
      />
      {(upload.error || fileError) && (
        <ErrorState
          title={t('storeSettings.appearanceContent.bannerUploadError')}
          message={t('storeSettings.appearanceContent.bannerUploadErrorMessage')}
          {...(upload.error ? { error: upload.error } : {})}
        />
      )}
    </fieldset>
  );
};
