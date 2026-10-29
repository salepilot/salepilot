import React from 'react';
import { Select } from '../../atoms/Select';

interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
}

export const SortSelect: React.FC<SortSelectProps> = ({ value, onChange }) => {
  const options = [
    { value: 'popular', label: 'Más populares' },
    { value: 'newest', label: 'Más nuevos' },
    { value: 'price_asc', label: 'Menor precio' },
    { value: 'price_desc', label: 'Mayor precio' },
  ];

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-500 whitespace-nowrap">Ordenar por:</span>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options}
        className="w-48"
      />
    </div>
  );
};
