import React from 'react';
import { useQueries } from '@tanstack/react-query';
import type { Product } from '@/shared/commerce';
import { productByIdQueryOptions } from '@/shared/commerce';
import { ErrorState, MoneyText, Skeleton, TextLink } from '@/shared/ui';
import { AvailabilityBadge, type AvailabilityStatus } from '@/shared/ui/commerce/atoms';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { availabilityStatusForProduct } from '../model/assistantProduct';
import { readAssistantConversationId } from '../hooks/useAssistantChat';
import { AssistantProductCard } from './AssistantProductCard';

interface AssistantComparisonProps {
  productIds: string[];
  attributeKeys: string[];
}

const RESERVED_ATTRIBUTE_KEYS = new Set(['precio', 'price', 'disponibilidad', 'availability']);
const MAX_COMPARED_PRODUCTS = 3;
const MAX_ATTRIBUTE_ROWS = 5;
const EMPTY_ATTRIBUTE_VALUE = '—';

const isProduct = (product: Product | null | undefined): product is Product => product !== null && product !== undefined;

/**
 * Matriz de comparación del chat. No es un listado de entidades: por eso no usa `Table`
 * y limita las columnas para que quepa en el panel sin scroll horizontal.
 */
export const AssistantComparison: React.FC<AssistantComparisonProps> = ({ productIds, attributeKeys }) => {
  const { t } = useTranslation();
  const comparedIds = productIds.slice(0, MAX_COMPARED_PRODUCTS);
  const results = useQueries({
    queries: comparedIds.map((productId) => productByIdQueryOptions(productId)),
  });

  const isLoading = results.some((result) => result.isLoading);
  const firstError = results.find((result) => result.error)?.error;
  const products = results.map((result) => result.data).filter(isProduct);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  if (firstError !== null && firstError !== undefined) {
    return (
      <ErrorState
        error={firstError}
        onRetry={() => {
          for (const result of results) void result.refetch();
        }}
      />
    );
  }

  if (products.length < 2) {
    return (
      <div className="space-y-2">
        {products.map((product) => (
          <AssistantProductCard key={product.id} productId={product.id} />
        ))}
      </div>
    );
  }

  const requestedKeys = attributeKeys.filter(
    (key) => key.trim().length > 0 && !RESERVED_ATTRIBUTE_KEYS.has(key.toLowerCase()),
  );
  const variantKeys = products.flatMap((product) =>
    product.variants.flatMap((variant) => Object.keys(variant.attributes)),
  );
  const keys = [...new Set([...requestedKeys, ...variantKeys])].slice(0, MAX_ATTRIBUTE_ROWS);

  const attributeRows = keys
    .map((key) => ({
      key,
      values: products.map((product) => {
        const values = product.variants.flatMap((variant) =>
          variant.attributes[key] ? [variant.attributes[key]] : [],
        );
        return [...new Set(values)].join(' / ');
      }),
    }))
    .filter((row) => row.values.some((value) => value.length > 0));

  const availabilityLabels: Record<AvailabilityStatus, string> = {
    in_stock: t('storefront.assistant.availabilityInStock'),
    low_stock: t('storefront.assistant.availabilityLowStock'),
    out_of_stock: t('storefront.assistant.availabilityOutOfStock'),
    on_order: t('storefront.assistant.availabilityOnOrder'),
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <table className="w-full table-fixed border-collapse text-xs">
        <caption className="sr-only">{t('storefront.assistant.comparisonTitle')}</caption>
        <thead className="bg-[var(--color-surface-subtle)]">
          <tr>
            <th scope="col" className="w-[22%] p-2 text-left font-medium text-[var(--color-text-muted)]">
              {t('storefront.assistant.comparisonAttribute')}
            </th>
            {products.map((product) => (
              <th key={product.id} scope="col" className="w-auto p-2 text-left align-top">
                <TextLink to={storePath.product(product.slug, readAssistantConversationId())} standalone className="text-xs">
                  <span className="line-clamp-2 break-words" title={product.name}>
                    {product.name}
                  </span>
                </TextLink>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-[var(--color-border)]">
            <th scope="row" className="p-2 text-left font-medium text-[var(--color-text-muted)]">
              {t('storefront.assistant.comparisonPrice')}
            </th>
            {products.map((product) => (
              <td key={product.id} className="p-2 align-top">
                <MoneyText amount={product.price.amount} size="sm" className="font-semibold" />
              </td>
            ))}
          </tr>
          <tr className="border-t border-[var(--color-border)]">
            <th scope="row" className="p-2 text-left font-medium text-[var(--color-text-muted)]">
              {t('storefront.assistant.comparisonAvailability')}
            </th>
            {products.map((product) => (
              <td key={product.id} className="p-2 align-top">
                <AvailabilityBadge
                  status={availabilityStatusForProduct(product)}
                  label={availabilityLabels[availabilityStatusForProduct(product)]}
                  showDot={false}
                  className="text-[10px]"
                />
              </td>
            ))}
          </tr>
          {attributeRows.map((row) => (
            <tr key={row.key} className="border-t border-[var(--color-border)]">
              <th scope="row" className="p-2 text-left font-medium text-[var(--color-text-muted)] break-words">
                {row.key}
              </th>
              {row.values.map((value, index) => (
                <td key={`${row.key}-${products[index]?.id ?? index}`} className="p-2 align-top break-words">
                  {value || EMPTY_ATTRIBUTE_VALUE}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
