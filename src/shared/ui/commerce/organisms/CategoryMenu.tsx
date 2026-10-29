import React from 'react';
import { useTranslation } from '@/shared/i18n';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CategoryMenuProps {
  categories: Category[];
  activeCategory?: string;
  onSelect: (slug: string) => void;
}

export const CategoryMenu: React.FC<CategoryMenuProps> = ({
  categories,
  activeCategory,
  onSelect,
}) => {
  const { t } = useTranslation();
  return (
    <nav className="flex items-center gap-6 overflow-x-auto pb-4 scrollbar-hide snap-rail border-b border-[var(--color-border-subtle)]">
      <button
        onClick={() => onSelect('')}
        aria-current={!activeCategory ? 'page' : undefined}
        className={`whitespace-nowrap pb-2 text-sm font-medium transition-colors border-b-2 ${
          !activeCategory ? 'border-[var(--primary-color)] text-[var(--primary-color)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
        }`}
      >
        {t('storefront.ui.allCategories')}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.slug)}
          aria-current={activeCategory === cat.slug ? 'page' : undefined}
          className={`whitespace-nowrap pb-2 text-sm font-medium transition-colors border-b-2 ${
            activeCategory === cat.slug ? 'border-[var(--primary-color)] text-[var(--primary-color)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          {cat.name}
        </button>
      ))}
    </nav>
  );
};
