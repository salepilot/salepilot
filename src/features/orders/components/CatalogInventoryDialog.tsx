import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { CatalogProduct } from '@/shared/api';
import { ApiError, withRequestId } from '@/shared/api';
import { Button, Dialog, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface CatalogInventoryDialogProps {
  product: CatalogProduct | null;
  onClose: () => void;
  onSave: (variantId: string, delta: number, reason: string) => Promise<void>;
}

interface AdjustmentValues {
  variantId: string;
  delta: number;
  reason: string;
}

const adjustmentSchema = z.object({
  variantId: z.string().min(1),
  delta: z.number().int().refine((value) => value !== 0),
  reason: z.string().trim().min(3).max(240),
});

export const CatalogInventoryDialog = ({ product, onClose, onSave }: CatalogInventoryDialogProps) => {
  const { t } = useTranslation();
  const [saveError, setSaveError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AdjustmentValues>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { variantId: product?.variants[0]?.id ?? '', delta: 0, reason: '' },
  });

  const submit = handleSubmit(async (values) => {
    setSaveError('');
    try {
      await onSave(values.variantId, values.delta, values.reason.trim());
      onClose();
    } catch (error) {
      setSaveError(error instanceof ApiError
        ? withRequestId(error.message, error, t('catalog.requestId'))
        : t('catalog.inventoryFailed'));
    }
  });

  return (
    <Dialog
      isOpen={product !== null}
      onClose={onClose}
      title={t('catalog.inventoryAdjustmentTitle', { name: product?.title ?? '' })}
      maxWidth="md"
    >
      {product && (
        <form onSubmit={submit} noValidate className="space-y-4">
          {saveError && <p role="alert" className="text-sm text-[var(--color-danger)]">{saveError}</p>}
          <FormField label={t('catalog.variant')} error={errors.variantId ? t('catalog.validationVariantTitle') : undefined}>
            <select
              {...register('variantId')}
              className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
            >
              {product.variants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {t('catalog.variantStockSummary', { name: variant.title, count: variant.quantity })}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label={t('catalog.delta')} error={errors.delta ? t('catalog.validationDelta') : undefined} required>
            <Input type="number" step={1} inputMode="numeric" {...register('delta', { valueAsNumber: true })} />
          </FormField>
          <FormField label={t('catalog.reason')} hint={t('catalog.reasonHint')} error={errors.reason ? t('catalog.validationReason') : undefined} required>
            <Input maxLength={240} {...register('reason')} />
          </FormField>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="submit" isLoading={isSubmitting} className="sm:flex-1">{t('catalog.adjustInventory')}</Button>
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose} className="sm:flex-1">
              {t('catalog.cancel')}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};
