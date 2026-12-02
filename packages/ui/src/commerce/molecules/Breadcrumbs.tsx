import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/index';
import { SEPARATOR } from './symbols.constants';

export interface BreadcrumbItem {
  label: string;
  /** Omitir en el último elemento: representa la página actual. */
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Migas de pan de la tienda. Usa `Link` para no recargar la SPA y marca la página
 * actual con `aria-current="page"`.
 */
export const Breadcrumbs: React.FC<BreadcrumbsProps> = ({ items, className = '' }) => {
  const { t } = useTranslation();
  const lastIndex = items.length - 1;

  return (
    <nav aria-label={t('storefront.catalog.breadcrumbLabel')} className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-text-muted)]">
        {items.map((item, index) => {
          const isCurrent = index === lastIndex;
          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              {index > 0 && <span aria-hidden="true">{SEPARATOR}</span>}
              {item.href && !isCurrent ? (
                <Link
                  to={item.href}
                  className="inline-flex min-h-11 items-center hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isCurrent ? 'page' : undefined}
                  className={isCurrent ? 'font-medium text-[var(--color-text)]' : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
