import React from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface DaySeparatorProps {
  date: Date;
}

export const DaySeparator: React.FC<DaySeparatorProps> = ({ date }) => {
  const { t } = useTranslation();
  const now = new Date();
  
  let label: string;
  if (format(date, 'yyyy-MM-dd') === format(now, 'yyyy-MM-dd')) {
    label = t('common.today', 'Hoy');
  } else if (format(date, 'yyyy-MM-dd') === format(new Date(now.setDate(now.getDate() - 1)), 'yyyy-MM-dd')) {
    label = t('common.yesterday', 'Ayer');
  } else {
    label = format(date, "d 'de' MMMM", { locale: es });
  }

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
