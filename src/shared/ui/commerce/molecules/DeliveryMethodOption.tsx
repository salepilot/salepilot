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
      className={`border rounded p-4 cursor-pointer ${selected ? 'border-blue-500 bg-blue-50' : ''}`}
      onClick={onSelect}
    >
      <h3 className="font-semibold">{label}</h3>
      <p className="text-sm text-gray-600">{description}</p>
    </div>
  );
};
