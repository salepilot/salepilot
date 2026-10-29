import React from 'react';
import { Button } from '@/shared/ui';
import { Download } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { downloadCsv, generateCsv, type CsvColumn } from '@/shared/dataTransfer';
import type { OrderViewModel } from '../api/mappers';
import { CSV_FILENAME } from '../api/orders.constants';
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '../api/orderLabels.constants';

interface CsvExportButtonProps {
  orders: OrderViewModel[];
  filename?: string;
  className?: string;
}

const CSV_KEYS = { orderNumber: 'orderNumber', customerName: 'customerName', customerPhone: 'customerPhone', orderStatus: 'orderStatus', paymentStatus: 'paymentStatus', total: 'total', createdAt: 'createdAt' } as const;

/** Exporta lo que se ve en pantalla. Sin filas, el botón queda deshabilitado (no hay alertas del navegador). */
export const CsvExportButton: React.FC<CsvExportButtonProps> = ({ orders, filename = CSV_FILENAME, className }) => {
  const { t } = useTranslation();
  const isEmpty = orders.length === 0;

  const handleExport = () => {
    if (isEmpty) return;
    const columns: CsvColumn<OrderViewModel>[] = [
      { key: CSV_KEYS.orderNumber, header: t('ordersUi.csv.colNumber') },
      { key: CSV_KEYS.customerName, header: t('ordersUi.csv.colCustomer') },
      { key: CSV_KEYS.customerPhone, header: t('ordersUi.csv.colPhone'), kind: 'phone' },
      {
        key: CSV_KEYS.orderStatus,
        header: t('ordersUi.csv.colOrderStatus'),
        getValue: (row: OrderViewModel) => t(ORDER_STATUS_LABEL[row.orderStatus]),
      },
      {
        key: CSV_KEYS.paymentStatus,
        header: t('ordersUi.csv.colPaymentStatus'),
        getValue: (row: OrderViewModel) => t(PAYMENT_STATUS_LABEL[row.paymentStatus]),
      },
      { key: CSV_KEYS.total, header: t('ordersUi.csv.colTotal'), getValue: (row: OrderViewModel) => row.total.amount },
      { key: CSV_KEYS.createdAt, header: t('ordersUi.csv.colCreated'), getValue: (row: OrderViewModel) => row.createdAt.toISOString() },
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
