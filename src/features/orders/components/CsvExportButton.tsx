import React from 'react';
import { Button } from '@/shared/ui';
import { Download } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { downloadCsv, generateCsv } from './csvUtils';
import type { OrderViewModel } from '../api/mappers';
import { CSV_FILENAME } from '../api/orders.constants';
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../api/orderLabels.constants';

interface CsvExportButtonProps {
  orders: OrderViewModel[];
  filename?: string;
  className?: string;
}

/** Exporta lo que se ve en pantalla. Sin filas, el botón queda deshabilitado (no hay alertas del navegador). */
export const CsvExportButton: React.FC<CsvExportButtonProps> = ({ orders, filename = CSV_FILENAME, className }) => {
  const { t } = useTranslation();
  const isEmpty = orders.length === 0;

  const handleExport = () => {
    if (isEmpty) return;
    const columns = [
      { key: 'orderNumber', header: t('ordersUi.csv.colNumber') },
      { key: 'customerName', header: t('ordersUi.csv.colCustomer') },
      { key: 'customerPhone', header: t('ordersUi.csv.colPhone') },
      {
        key: 'orderStatus',
        header: t('ordersUi.csv.colOrderStatus'),
        getValue: (row: OrderViewModel) => t(ORDER_STATUS_LABEL[row.orderStatus]),
      },
      {
        key: 'paymentStatus',
        header: t('ordersUi.csv.colPaymentStatus'),
        getValue: (row: OrderViewModel) => t(PAYMENT_STATUS_LABEL[row.paymentStatus]),
      },
      { key: 'total', header: t('ordersUi.csv.colTotal'), getValue: (row: OrderViewModel) => row.total.amount },
      { key: 'createdAt', header: t('ordersUi.csv.colCreated'), getValue: (row: OrderViewModel) => row.createdAt.toISOString() },
    ];
    downloadCsv(filename, generateCsv(orders, columns));
  };

  return (
    <Button variant="outline" onClick={handleExport} className={className} disabled={isEmpty}>
      <Download aria-hidden="true" size={16} className="mr-1.5" />
      <span>{t('ordersUi.csv.export')}</span>
    </Button>
  );
};
