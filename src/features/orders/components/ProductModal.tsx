import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Product } from '@/shared/api';
import { Button, Dialog, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (product: Product) => void;
  product?: Product | undefined;
}

const EMPTY_PRODUCT: Product = { id: '', name: '', sku: '', price: 0, stock: 0 };

export const ProductModal = ({ isOpen, onClose, onSave, product }: ProductModalProps) => {
  const { t } = useTranslation();

  const schema = useMemo(
    () =>
      z.object({
        id: z.string(),
        name: z.string().trim().min(2, t('catalog.errNameRequired')),
        sku: z.string().trim().min(1, t('catalog.errSkuRequired')),
        price: z.number(t('catalog.errPriceInvalid')).int(t('catalog.errPriceInvalid')).min(0, t('catalog.errPriceInvalid')),
        stock: z.number(t('catalog.errStockInvalid')).int(t('catalog.errStockInvalid')).min(0, t('catalog.errStockInvalid')),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Product>({
    resolver: zodResolver(schema),
    defaultValues: product ?? EMPTY_PRODUCT,
  });

  // Cada vez que se abre, el formulario parte del producto elegido (o vacío).
  useEffect(() => {
    if (isOpen) reset(product ?? EMPTY_PRODUCT);
  }, [isOpen, product, reset]);

  const submit = handleSubmit((values) => {
    onSave(values);
    onClose();
  });

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={product ? t('catalog.modalEditTitle') : t('catalog.modalAddTitle')}
      maxWidth="sm"
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <FormField label={t('catalog.name')} error={errors.name?.message} required>
          <Input type="text" autoComplete="off" {...register('name')} />
        </FormField>
        <FormField label={t('catalog.sku')} error={errors.sku?.message} required>
          <Input type="text" autoComplete="off" {...register('sku')} />
        </FormField>
        <FormField label={t('catalog.price')} error={errors.price?.message} required>
          <Input type="number" inputMode="numeric" min={0} step={1} {...register('price', { valueAsNumber: true })} />
        </FormField>
        <FormField label={t('catalog.stock')} error={errors.stock?.message} required>
          <Input type="number" inputMode="numeric" min={0} step={1} {...register('stock', { valueAsNumber: true })} />
        </FormField>
        <div className="flex gap-2 pt-2">
          <Button type="submit" variant="primary" isLoading={isSubmitting} className="flex-1">
            {t('catalog.save')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting} className="flex-1">
            {t('catalog.cancel')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
