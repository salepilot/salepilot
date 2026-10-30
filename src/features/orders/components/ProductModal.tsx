import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { CatalogCategory, CatalogCollection, CatalogProduct, CatalogProductInput } from '@/shared/api';
import { catalogProductInputSchema } from '@/shared/commerce';
import { ApiError, withRequestId } from '@/shared/api';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';
import {
  emptyVariant,
  productFormSchema,
  slugify,
  toFormValues,
  toProductInput,
  type ProductFormValues,
} from '../model/productForm';
import { Button, Checkbox, Dialog, FormField, Icon, IconButton, Input, Select, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: CatalogProductInput) => Promise<void>;
  product?: CatalogProduct | undefined;
  categories: CatalogCategory[];
  collections: CatalogCollection[];
}

export const ProductModal = ({
  isOpen,
  onClose,
  onSave,
  product,
  categories,
  collections,
}: ProductModalProps) => {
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
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });
  const hasSeoContent = Boolean(product?.seoTitle || product?.seoDescription);
  const titleField = register('title');
  const slugField = register('slug');

  const submit = handleSubmit(async (values) => {
    const parsed = catalogProductInputSchema.safeParse(toProductInput(values));
    if (!parsed.success) {
      setSaveError(t('catalog.validationProduct'));
      return;
    }
    setSaveError('');
    try {
      await onSave(parsed.data);
    } catch (error) {
      setSaveError(error instanceof ApiError
        ? withRequestId(error.message, error, t('catalog.requestId'))
        : t('catalog.saveFailed'));
    }
  });

  const handleClose = () => {
    if (isDirty && !confirmingDiscard) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      dismissible={false}
      title={product ? t('catalog.modalEditTitle') : t('catalog.modalAddTitle')}
      description={t('catalog.editorDescription')}
      maxWidth="full"
    >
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

        <FormField label={t('catalog.description')} error={errors.descriptionHtml ? t('catalog.validationDescription') : undefined}>
          <Textarea {...register('descriptionHtml')} rows={5} />
        </FormField>

        <section className={RESPONSIVE_GRID.form} aria-label={t('catalog.organizeProduct')}>
          <FormField label={t('catalog.tags')} hint={t('catalog.tagsHint')}>
            <Input {...register('tags')} />
          </FormField>
          <FormField label={t('catalog.images')} hint={t('catalog.imagesHint')}>
            <Textarea {...register('images')} rows={3} />
          </FormField>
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
            <fieldset key={field.id} className={`${RESPONSIVE_GRID.form} rounded-xl border border-[var(--color-border)] p-4`}>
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

        <div className="space-y-3 border-t border-[var(--color-border)] pt-4">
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
                <Button type="button" variant="outline" size="sm" onClick={onClose}>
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
              <span>{t('catalog.save')}</span>
            </Button>
            <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting} className="sm:flex-1">
              <Icon name="X" size={16} />
              <span>{t('catalog.cancel')}</span>
            </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
};
