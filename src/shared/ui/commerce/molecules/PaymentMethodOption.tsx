import React from 'react';

interface PaymentMethodOptionProps {
  id: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
}

export const PaymentMethodOption: React.FC<PaymentMethodOptionProps> = ({ label, selected, onSelect }) => {
  return (
    <div 
      className={`border rounded p-4 cursor-pointer ${selected ? 'border-blue-500 bg-blue-50' : ''}`}
      onClick={onSelect}
    >
      <h3 className="font-semibold">{label}</h3>
    </div>
  );
};
