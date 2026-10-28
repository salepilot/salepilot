import React from 'react';

interface DeliveryMethodOptionProps {
  id: string;
  label: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}

export const DeliveryMethodOption: React.FC<DeliveryMethodOptionProps> = ({ label, description, selected, onSelect }) => {
  return (
    <div 
      className={`border rounded p-4 cursor-pointer ${selected ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]' : ''}`}
      onClick={onSelect}
    >
      <h3 className="font-semibold">{label}</h3>
      <p className="text-sm text-[var(--color-text-muted)]">{description}</p>
    </div>
  );
};
