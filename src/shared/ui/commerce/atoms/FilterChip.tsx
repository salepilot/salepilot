import React from 'react';

interface FilterChipProps {
  label: string;
  onRemove: () => void;
}

export const FilterChip: React.FC<FilterChipProps> = ({ label, onRemove }) => (
  <span className="flex items-center gap-1 bg-gray-200 rounded-full px-3 py-1 text-sm">
    {label}
    <button onClick={onRemove} className="ml-1 text-gray-500 hover:text-gray-700">&times;</button>
  </span>
);
