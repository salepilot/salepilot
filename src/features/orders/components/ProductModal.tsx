import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2 } from 'lucide-react';
import type {
  CatalogCategory,
  CatalogCollection,
  CatalogProduct,
  CatalogProductInput,
} from '@/shared/api';
import { catalogProductInputSchema } from '@/shared/commerce';
import { ApiError, withRequestId } from '@/shared/api';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';
import { Button, Dialog, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: CatalogProductInput) => Promise<void>;
  product?: CatalogProduct | undefined;
  categories: CatalogCategory[];
  collections: CatalogCollection[];
}

interface VariantFormValues {
  title: string;
  sku: string;
  priceCop: number;
  compareAtPriceCop: string;
  quantity: number;
  options: string;
}

interface ProductFormValues {
  title: string;
  slug: string;
  descriptionHtml: string;
  status: CatalogProduct['status'];
  categoryId: string;
  collectionIds: string[];
  tags: string;
  images: string;
  seoTitle: string;
  seoDescription: string;
  optionNames: string;
  variants: VariantFormValues[];
  trackInventory: boolean;
}

const EMPTY_PRODUCT: ProductFormValues = {
  title: '',
  slug: '',
  descriptionHtml: '',
  status: CATALOG_PRODUCT_STATUS.draft,
  categoryId: '',
  collectionIds: [],
  tags: '',
  images: '',
  seoTitle: '',
  seoDescription: '',
  optionNames: '',
  variants: [{ title: 'Default', sku: '', priceCop: 0, compareAtPriceCop: '', quantity: 0, options: '' }],
  trackInventory: true,
};

const productFormSchema = z.object({
  title: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  descriptionHtml: z.string().max(20_000),
  status: z.enum([
    CATALOG_PRODUCT_STATUS.draft,
    CATALOG_PRODUCT_STATUS.active,
    CATALOG_PRODUCT_STATUS.archived,
  ]),
  categoryId: z.string(),
  collectionIds: z.array(z.string()),
  tags: z.string(),
  images: z.string(),
  seoTitle: z.string().max(70),
  seoDescription: z.string().max(320),
  optionNames: z.string(),
  variants: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    sku: z.string().max(100),
    priceCop: z.number().int().min(0),
    compareAtPriceCop: z.string().regex(/^\d*$/),
    quantity: z.number().int().min(0),
    options: z.string(),
  })).min(1),
  trackInventory: z.boolean(),
});

const splitList = (value: string): string[] =>
  value.split('|').map((item) => item.trim()).filter(Boolean);

const slugify = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const toFormValues = (product?: CatalogProduct): ProductFormValues => {
  if (!product) return EMPTY_PRODUCT;
  return {
    title: product.title,
    slug: product.slug,
    descriptionHtml: product.descriptionHtml,
    status: product.status,
    categoryId: product.categoryId ?? '',
    collectionIds: product.collectionIds,
    tags: product.tags.join(', '),
    images: product.images.map((image) => `${image.url} | ${image.altText}`).join('\n'),
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    optionNames: product.optionNames.join('|'),
    variants: product.variants.map((variant) => ({
      title: variant.title,
      sku: variant.sku,
      priceCop: variant.priceCop,
      compareAtPriceCop: variant.compareAtPriceCop === null ? '' : String(variant.compareAtPriceCop),
      quantity: variant.quantity,
      options: variant.options.join('|'),
    })),
    trackInventory: product.trackInventory,
  };
};

const toProductInput = (values: ProductFormValues): CatalogProductInput => ({
  title: values.title.trim(),
  slug: values.slug.trim(),
  descriptionHtml: values.descriptionHtml,
  status: values.status,
  categoryId: values.categoryId || null,
  collectionIds: values.collectionIds,
  tags: splitList(values.tags.replaceAll(',', '|')),
  images: values.images.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const [url = '', ...altParts] = line.split('|');
    return { url: url.trim(), altText: altParts.join('|').trim() || values.title.trim() };
  }),
  seoTitle: values.seoTitle,
  seoDescription: values.seoDescription,
  optionNames: splitList(values.optionNames),
  variants: values.variants.map((variant) => ({
    title: variant.title.trim(),
    sku: variant.sku.trim(),
    priceCop: variant.priceCop,
    compareAtPriceCop: variant.compareAtPriceCop === '' ? null : Number(variant.compareAtPriceCop),
    quantity: variant.quantity,
    options: splitList(variant.options),
  })),
  trackInventory: values.trackInventory,
});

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
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: toFormValues(product),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'variants' });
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

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={product ? t('catalog.modalEditTitle') : t('catalog.modalAddTitle')}
      description={t('catalog.editorDescription')}
      maxWidth="full"
    >
      <form onSubmit={submit} noValidate className="space-y-6">
        {saveError && <p role="alert" className="text-sm text-[var(--color-danger)]">{saveError}</p>}

        <section className="grid gap-4 md:grid-cols-2" aria-label={t('catalog.productDetails')}>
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
            <select
              {...register('status')}
              className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
            >
              <option value={CATALOG_PRODUCT_STATUS.draft}>{t('catalog.statusDraft')}</option>
              <option value={CATALOG_PRODUCT_STATUS.active}>{t('catalog.statusActive')}</option>
              <option value={CATALOG_PRODUCT_STATUS.archived}>{t('catalog.statusArchived')}</option>
            </select>
          </FormField>
          <FormField label={t('catalog.category')}>
            <select
              {...register('categoryId')}
              className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
            >
              <option value="">{t('catalog.noCategory')}</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </FormField>
        </section>

        <FormField label={t('catalog.description')} error={errors.descriptionHtml ? t('catalog.validationDescription') : undefined}>
          <textarea
            {...register('descriptionHtml')}
            rows={5}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text)]"
          />
        </FormField>

        <section className="grid gap-4 md:grid-cols-2" aria-label={t('catalog.organizeProduct')}>
          <FormField label={t('catalog.tags')} hint={t('catalog.tagsHint')}>
            <Input {...register('tags')} />
          </FormField>
          <FormField label={t('catalog.images')} hint={t('catalog.imagesHint')}>
            <textarea
              {...register('images')}
              rows={3}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text)]"
            />
          </FormField>
          <fieldset className="space-y-2 md:col-span-2">
            <legend className="text-sm font-semibold text-[var(--color-text)]">{t('catalog.collections')}</legend>
            <div className="flex flex-wrap gap-3">
              {collections.map((collection) => (
                <label key={collection.id} className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text)]">
                  <input type="checkbox" value={collection.id} {...register('collectionIds')} />
                  {collection.name}
                </label>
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
              onClick={() => append({ title: '', sku: '', priceCop: 0, compareAtPriceCop: '', quantity: 0, options: '' })}
            >
              <Plus size={16} aria-hidden="true" /> {t('catalog.addVariant')}
            </Button>
          </div>
          <FormField label={t('catalog.optionNames')} hint={t('catalog.optionNamesHint')}>
            <Input {...register('optionNames')} />
          </FormField>
          <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text)]">
            <input type="checkbox" {...register('trackInventory')} />
            {t('catalog.trackInventory')}
          </label>
          {fields.map((field, index) => (
            <fieldset key={field.id} className="grid gap-3 rounded-xl border border-[var(--color-border)] p-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <div className="flex items-end">
                  <Button type="button" variant="danger" size="sm" onClick={() => remove(index)}>
                    <Trash2 size={16} aria-hidden="true" /> {t('catalog.removeVariant')}
                  </Button>
                </div>
              )}
            </fieldset>
          ))}
        </section>

        <section className="grid gap-4 md:grid-cols-2" aria-label={t('catalog.searchPreview')}>
          <FormField label={t('catalog.seoTitle')} hint={t('catalog.characterCount', { count: 70 })}>
            <Input maxLength={70} {...register('seoTitle')} />
          </FormField>
          <FormField label={t('catalog.seoDescription')} hint={t('catalog.characterCount', { count: 320 })}>
            <textarea
              {...register('seoDescription')}
              maxLength={320}
              rows={3}
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-text)]"
            />
          </FormField>
        </section>

        <div className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)] pt-4 sm:flex-row">
          <Button type="submit" variant="primary" isLoading={isSubmitting} className="sm:flex-1">
            {t('catalog.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting} className="sm:flex-1">
            {t('catalog.cancel')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
