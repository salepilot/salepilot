import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { SEPARATOR } from './symbols.constants';

interface BreadcrumbsProps {
  items: { label: string; href?: string }[];
}

export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items }) => {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('storefront.catalog.breadcrumbLabel')}>
      <ol className="flex gap-2 text-sm text-[var(--color-text-muted)]">
        {items.map((item, index) => (
          <li key={index} className="flex items-center">
            {index > 0 && <span aria-hidden="true" className="mx-2">{SEPARATOR}</span>}
            {item.href ? <a href={item.href} className="hover:underline">{item.label}</a> : <span>{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
};
