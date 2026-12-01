import { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { CatalogCategory, CatalogCollection, CatalogProduct, CatalogProductInput } from '@/shared/api';
import { createCatalogProductInputSchema } from '@/shared/commerce';
import { isMockingEnabled } from '@/shared/config/env';
import { ApiError, serverErrorKey, withRequestId } from '@/shared/api';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';
import {
  emptyVariant,
  productFormSchema,
  slugify,
  TAX_MODE,
  TAX_RATE_LIST_ID,
  TAX_RATE_SHORTCUTS,
  toFormValues,
  toProductInput,
  type ProductFormValues,
} from '../model/productForm';
import { Button, Checkbox, FormField, Icon, IconButton, ImageUploadField, Input, Select, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useUploadCatalogImage } from '../api/useCatalogApi';

interface CatalogProductFormProps {
  product?: CatalogProduct | undefined;
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  onSave: (product: CatalogProductInput) => Promise<void>;
  onCancel: () => void;
  /** Texto del botón principal; por defecto, «Guardar». */
  submitLabel?: string;
}

/** Con mocks activos el servidor simulado devuelve las imágenes subidas como `data:` (no hay CDN); en producción solo http(s). */
const productInputSchema = createCatalogProductInputSchema({ allowLocalImages: isMockingEnabled });

/** Formulario único del producto: lo usan el alta, la edición y el editor rápido. */
export const CatalogProductForm = ({
  product,
  categories,
  collections,
  onSave,
  onCancel,
  submitLabel,
}: CatalogProductFormProps) => {
  const { t } = useTranslation();
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [saveError, setSaveError] = useState('');
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: toFormValues(t('catalog.defaultVariantTitle'), product),
  });
  // `keyName` distinto de `id`: el `id` de cada variante es el del servidor y debe viajar al guardar.
  const { fields, append, remove } = useFieldArray({ control, name: 'variants', keyName: 'rowKey' });
  const uploadImage = useUploadCatalogImage();
  const productTitle = useWatch({ control, name: 'title' });
  const taxMode = useWatch({ control, name: 'taxMode' });
  const hasSeoContent = Boolean(product?.seoTitle || product?.seoDescription);
  const titleField = register('title');
  const slugField = register('slug');

  /**
   * Sube las imágenes pendientes, una a una. Cada una que sube bien queda en el formulario con su URL definitiva:
   * si otra falla, al reintentar no se vuelve a subir lo que ya está en el servidor.
   */
  const uploadPendingImages = async (images: ProductFormValues['images']): Promise<ProductFormValues['images']> => {
    let current = images;
    for (const item of images) {
      if (!item.file) continue;
      const uploaded = await uploadImage.mutateAsync(item.file);
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      current = current.map((candidate) =>
        candidate.key === item.key ? { key: item.key, url: uploaded.url, altText: item.altText } : candidate,
      );
      setValue('images', current, { shouldDirty: true });
    }
    return current;
  };

  const describeSaveError = (error: unknown): string => {
    if (error instanceof ApiError && error.code === 'invalid_file') return withRequestId(t('catalog.imageInvalid'), error, t('catalog.requestId'));
    const key = serverErrorKey(error);
    return withRequestId(key ? t(key) : t('catalog.saveFailed'), error, t('catalog.requestId'));
  };

  const submit = handleSubmit(async (values) => {
    setSaveError('');
    let images = values.images;
    try {
      images = await uploadPendingImages(values.images);
    } catch (error) {
      setSaveError(error instanceof ApiError && error.code !== 'invalid_file' ? t('catalog.imageUploadFailed') : describeSaveError(error));
      return;
    }
    const parsed = productInputSchema.safeParse(toProductInput({ ...values, images }));
    if (!parsed.success) {
      setSaveError(t('catalog.validationProduct'));
      return;
    }
    try {
      await onSave(parsed.data);
    } catch (error) {
      setSaveError(describeSaveError(error));
    }
  });

  const handleCancel = () => {
    if (isDirty && !confirmingDiscard) {
      setConfirmingDiscard(true);
      return;
    }
    onCancel();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <section className={RESPONSIVE_GRID.form} aria-label={t('catalog.productDetails')}>
        <FormField label={t('catalog.name')} error={errors.title ? t('catalog.validationTitle') : undefined} required>
          <Input
            autoComplete="off"
            {...titleField}
            onChange={(event) => {
              void titleField.onChange(event);
              if (!slugTouched) setValue('slug', slugify(event.target.value), { shouldValidate: true });
            }}
          />
        </FormField>
        <FormField label={t('catalog.slug')} error={errors.slug ? t('catalog.validationSlug') : undefined} required>
          <Input
            autoComplete="off"
            {...slugField}
            onChange={(event) => {
              setSlugTouched(true);
              void slugField.onChange(event);
            }}
          />
        </FormField>
        <FormField label={t('catalog.status')} error={errors.status?.message}>
          <Select {...register('status')}>
            <option value={CATALOG_PRODUCT_STATUS.draft}>{t('catalog.statusDraft')}</option>
            <option value={CATALOG_PRODUCT_STATUS.active}>{t('catalog.statusActive')}</option>
            <option value={CATALOG_PRODUCT_STATUS.archived}>{t('catalog.statusArchived')}</option>
          </Select>
        </FormField>
        <FormField label={t('catalog.category')}>
          <Select {...register('categoryId')}>
            <option value="">{t('catalog.noCategory')}</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </Select>
        </FormField>
      </section>

      <section className={RESPONSIVE_GRID.form} aria-label={t('catalog.taxSection')}>
        <FormField
          label={t('catalog.taxMode')}
          hint={t('catalog.taxModeHint')}
          error={errors.taxMode ? t('catalog.validationTaxRequired') : undefined}
        >
          <Select {...register('taxMode')}>
            <option value={TAX_MODE.unset}>{t('catalog.taxUnset')}</option>
            <option value={TAX_MODE.vat}>{t('catalog.taxVat')}</option>
            <option value={TAX_MODE.noVat}>{t('catalog.taxNoVat')}</option>
          </Select>
        </FormField>
        {taxMode === TAX_MODE.vat && (
          <FormField
            label={t('catalog.taxRate')}
            hint={t('catalog.taxRateHint')}
            error={errors.taxRate ? t('catalog.validationTaxRate') : undefined}
            required
          >
            <Input type="text" inputMode="decimal" list={TAX_RATE_LIST_ID} autoComplete="off" {...register('taxRate')} />
          </FormField>
        )}
        <datalist id={TAX_RATE_LIST_ID}>
          {TAX_RATE_SHORTCUTS.map((rate) => <option key={rate} value={String(rate)} />)}
        </datalist>
      </section>

      <FormField label={t('catalog.description')} error={errors.descriptionHtml ? t('catalog.validationDescription') : undefined}>
        <Textarea {...register('descriptionHtml')} rows={5} />
      </FormField>

      <section className={RESPONSIVE_GRID.form} aria-label={t('catalog.organizeProduct')}>
        <FormField label={t('catalog.tags')} hint={t('catalog.tagsHint')}>
          <Input {...register('tags')} />
        </FormField>
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-semibold text-[var(--color-text)]">{t('catalog.images')}</legend>
          <Controller
            control={control}
            name="images"
            render={({ field }) => (
              <ImageUploadField
                label={t('catalog.images')}
                items={field.value}
                onChange={field.onChange}
                defaultAlt={productTitle.trim()}
                disabled={isSubmitting}
                altError={Boolean(errors.images)}
              />
            )}
          />
        </fieldset>
        <fieldset className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-semibold text-[var(--color-text)]">{t('catalog.collections')}</legend>
          <div className="flex flex-wrap gap-3">
            {collections.map((collection) => (
              <Checkbox key={collection.id} label={collection.name} value={collection.id} {...register('collectionIds')} />
            ))}
          </div>
        </fieldset>
      </section>

      <section className="space-y-4" aria-label={t('catalog.inventory')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[var(--color-text)]">{t('catalog.variants')}</h3>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append(emptyVariant())}
          >
            <Icon name="Plus" size={16} /> {t('catalog.addVariant')}
          </Button>
        </div>
        <FormField label={t('catalog.optionNames')} hint={t('catalog.optionNamesHint')}>
          <Input {...register('optionNames')} />
        </FormField>
        <Checkbox label={t('catalog.trackInventory')} {...register('trackInventory')} />
        {fields.map((field, index) => (
          <fieldset key={field.rowKey} className={`${RESPONSIVE_GRID.form} rounded-xl border border-[var(--color-border)] p-4`}>
            <legend className="px-1 text-xs font-semibold text-[var(--color-text-muted)]">
              {t('catalog.variantNumber', { number: index + 1 })}
            </legend>
            <FormField label={t('catalog.variantTitle')} error={errors.variants?.[index]?.title ? t('catalog.validationVariantTitle') : undefined}>
              <Input {...register(`variants.${index}.title`)} />
            </FormField>
            <FormField label={t('catalog.sku')} error={errors.variants?.[index]?.sku ? t('catalog.validationSku') : undefined}>
              <Input {...register(`variants.${index}.sku`)} />
            </FormField>
            <FormField label={t('catalog.price')} error={errors.variants?.[index]?.priceCop ? t('catalog.validationPrice') : undefined} required>
              <Input type="number" min={0} step={1} inputMode="numeric" {...register(`variants.${index}.priceCop`, { valueAsNumber: true })} />
            </FormField>
            <FormField label={t('catalog.compareAtPrice')} error={errors.variants?.[index]?.compareAtPriceCop ? t('catalog.validationCompareAtPrice') : undefined}>
              <Input type="number" min={0} step={1} inputMode="numeric" {...register(`variants.${index}.compareAtPriceCop`)} />
            </FormField>
            <FormField label={t('catalog.stock')} error={errors.variants?.[index]?.quantity ? t('catalog.validationStock') : undefined} required>
              <Input type="number" min={0} step={1} inputMode="numeric" {...register(`variants.${index}.quantity`, { valueAsNumber: true })} />
            </FormField>
            <FormField label={t('catalog.variantOptions')} hint={t('catalog.variantOptionsHint')}>
              <Input {...register(`variants.${index}.options`)} />
            </FormField>
            {fields.length > 1 && (
              <div className="flex items-end justify-end sm:col-span-2">
                <IconButton
                  type="button"
                  variant="danger"
                  aria-label={t('catalog.removeVariantNamed', { number: index + 1 })}
                  onClick={() => remove(index)}
                >
                  <Icon name="Trash2" size={16} />
                </IconButton>
              </div>
            )}
          </fieldset>
        ))}
      </section>

      <details open={hasSeoContent} className="group rounded-xl border border-[var(--color-border)] p-4">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--color-text)]">
          <Icon name="ChevronRight" size={16} className="transition-transform group-open:rotate-90" />
          {t('catalog.searchPreview')}
          <span className="font-normal text-[var(--color-text-muted)]">{t('catalog.optional')}</span>
        </summary>
        <div className={`${RESPONSIVE_GRID.form} pt-3`}>
          <FormField label={t('catalog.seoTitle')} hint={t('catalog.characterCount', { count: 70 })}>
            <Input maxLength={70} {...register('seoTitle')} />
          </FormField>
          <FormField label={t('catalog.seoDescription')} hint={t('catalog.characterCount', { count: 320 })}>
            <Textarea {...register('seoDescription')} maxLength={320} rows={3} />
          </FormField>
        </div>
      </details>

      <div className="space-y-3 pt-4">
        {saveError && (
          <p role="alert" className="flex items-start gap-2 text-sm text-[var(--color-danger)]">
            <Icon name="TriangleAlert" size={16} className="mt-0.5 shrink-0" />
            <span>{saveError}</span>
          </p>
        )}
        {confirmingDiscard && (
          <div role="alert" className="flex flex-col gap-3 rounded-xl bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
            <span className="font-medium">{t('catalog.discardMessage')}</span>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" size="sm" onClick={onCancel}>
                <Icon name="Undo2" size={14} />
                <span>{t('catalog.discardConfirm')}</span>
              </Button>
              <Button type="button" variant="primary" size="sm" onClick={() => setConfirmingDiscard(false)}>
                <Icon name="Pencil" size={14} />
                <span>{t('catalog.discardKeep')}</span>
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button type="submit" variant="primary" isLoading={isSubmitting} className="sm:flex-1">
            <Icon name="Save" size={16} />
            <span>{submitLabel ?? t('catalog.save')}</span>
          </Button>
          <Button type="button" variant="secondary" onClick={handleCancel} disabled={isSubmitting} className="sm:flex-1">
            <Icon name="X" size={16} />
            <span>{t('catalog.cancel')}</span>
          </Button>
        </div>
      </div>
    </form>
  );
};
