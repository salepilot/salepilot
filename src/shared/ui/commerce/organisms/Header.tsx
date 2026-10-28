import React from 'react';
import { SearchBox } from '../molecules/SearchBox';
import { useTranslation } from '@/shared/i18n';

export const Header: React.FC = () => {
  const { t } = useTranslation();
  
  return (
    <header className="border-b p-4 flex justify-between items-center bg-[var(--color-surface)] sticky top-0 z-20 shadow-sm">
      <h1 className="font-bold text-xl">{t('storefront.header.title')}</h1>
      <SearchBox onSearch={(q) => console.log(q)} placeholder={t('storefront.header.searchPlaceholder')} />
      <div className="text-sm font-medium">{t('storefront.header.cart')} (0)</div>
    </header>
  );
};
