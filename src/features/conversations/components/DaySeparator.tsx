import React from 'react';
import { useTranslation, formatDate, formatRelativeTime } from '@/shared/i18n';

interface DaySeparatorProps {
  date: Date;
}

export const DaySeparator: React.FC<DaySeparatorProps> = ({ date }) => {
  const { t } = useTranslation();
  
  // Usar formatRelativeTime para "hoy" y "ayer", o formatDate para el resto
  const label = formatRelativeTime(date);

  return (
    <div className="flex items-center justify-center my-6">
      <div className="h-px bg-gray-200 flex-1" />
      <span className="mx-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
        {label}
      </span>
      <div className="h-px bg-gray-200 flex-1" />
    </div>
  );
};
