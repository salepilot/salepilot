import React from 'react';
import { Button } from '@/shared/ui';
import { Download } from 'lucide-react';
import { downloadCsv, generateCsv } from './csvUtils';
import { OrderViewModel } from '../api/mappers';

interface CsvExportButtonProps {
  orders: OrderViewModel[];
  filename?: string;
  className?: string;
}

export const CsvExportButton: React.FC<CsvExportButtonProps> = ({
  orders,
  filename = 'pedidos.csv',
  className,
}) => {
  const handleExport = () => {
    if (!orders || orders.length === 0) {
      alert('No hay filas para exportar.');
      return;
    }

    const columns = [
      { key: 'orderNumber', header: 'Número de Pedido' },
      { key: 'customerName', header: 'Cliente' },
      {
        key: 'customerPhone',
        header: 'Teléfono',
        getValue: (row: OrderViewModel) => row.customerPhone || '',
      },
      {
        key: 'orderStatus',
        header: 'Estado Pedido',
        getValue: (row: OrderViewModel) => row.orderStatus,
      },
      {
        key: 'paymentStatus',
        header: 'Estado Pago',
        getValue: (row: OrderViewModel) => row.paymentStatus,
      },
      {
        key: 'total',
        header: 'Total COP',
        getValue: (row: OrderViewModel) => row.total.formatted,
      },
      {
        key: 'createdAt',
        header: 'Fecha Creación',
        getValue: (row: OrderViewModel) =>
          row.createdAt ? new Date(row.createdAt).toISOString() : '',
      },
    ];

    const csvContent = generateCsv(orders, columns);
    downloadCsv(filename, csvContent);
  };

  return (
    <Button
      variant="outline"
      onClick={handleExport}
      className={className}
      disabled={!orders || orders.length === 0}
      aria-label="Exportar CSV"
    >
      <Download size={16} className="mr-1.5" />
      <span>Exportar CSV</span>
    </Button>
  );
};
