import React from 'react';
import { Badge, Card, ErrorState, Skeleton } from '@/shared/ui';
import { useTranslation, formatDate } from '@/shared/i18n';
import { INVOICE_STATUS_LABEL } from '../api/billing.constants';
import { useInvoices } from '../api/useBilling';

/** Historial de cobros. Los valores son finales: el vendedor no cobra IVA. */
export const InvoiceList: React.FC = () => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useInvoices(true);

  return (
    <Card>
      <h2 className="text-lg font-bold text-[var(--color-text)]">{t('billing.invoices.title')}</h2>
      {isLoading ? (
        <div role="status" aria-busy="true" className="mt-4 space-y-2">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : error ? (
        <div className="mt-4">
          <ErrorState error={error} title={t('billing.invoices.error')} message={t('billing.invoices.errorDesc')} onRetry={() => void refetch()} />
        </div>
      ) : !data || data.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">{t('billing.invoices.empty')}</p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--color-border)]">
          {data.map((invoice) => (
            <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span className="text-[var(--color-text)]">{formatDate(invoice.issuedAt)}</span>
              <span className="font-semibold text-[var(--color-text)]">{invoice.amount.formatted}</span>
              <Badge variant={invoice.status === 'paid' ? 'success' : invoice.status === 'failed' ? 'danger' : 'info'}>{t(INVOICE_STATUS_LABEL[invoice.status])}</Badge>
              {invoice.documentUrl && (
                <a href={invoice.documentUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] underline">
                  {t('billing.invoices.download')}
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
};
