import React from 'react';

interface AvailabilityBadgeProps {
  status: 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_order';
  quantity?: number;
}

export const AvailabilityBadge: React.FC<AvailabilityBadgeProps> = ({ status, quantity }) => {
  const getLabel = () => {
    switch (status) {
      case 'in_stock': return 'En stock';
      case 'low_stock': return `Pocas unidades (${quantity})`;
      case 'out_of_stock': return 'Agotado';
      case 'on_order': return 'Bajo pedido';
    }
  };

  return <span className="text-sm font-medium text-gray-700">{getLabel()}</span>;
};
