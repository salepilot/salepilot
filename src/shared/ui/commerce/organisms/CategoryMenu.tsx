import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '../../atoms/Icon';
import {
  CATEGORY_ITEM_BASE_CLASSES,
  CATEGORY_ITEM_STATE_CLASSES,
  CATEGORY_NAV_CLASSES,
} from './categoryMenu.styles';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface CategoryMenuProps {
  categories: Category[];
  activeCategory?: string;
  onSelect: (slug: string) => void;
  /** `vertical` se usa en la navegación móvil colapsada (hoja lateral). */
  orientation?: 'horizontal' | 'vertical';
  /** Solo en desarrollo: añade al final la entrada que abre el panel de desarrollo del mock. */
  onOpenDevPanel?: () => void;
}

export const CategoryMenu: React.FC<CategoryMenuProps> = ({
  categories,
  activeCategory,
  onSelect,
  orientation = 'horizontal',
  onOpenDevPanel,
}) => {
  const { t } = useTranslation();
  const isVertical = orientation === 'vertical';

  const itemClassName = (isActive: boolean) => {
    const base = isVertical ? CATEGORY_ITEM_BASE_CLASSES.vertical : CATEGORY_ITEM_BASE_CLASSES.horizontal;
    const state = isVertical
      ? isActive
        ? CATEGORY_ITEM_STATE_CLASSES.verticalActive
        : CATEGORY_ITEM_STATE_CLASSES.verticalIdle
      : isActive
        ? CATEGORY_ITEM_STATE_CLASSES.horizontalActive
        : CATEGORY_ITEM_STATE_CLASSES.horizontalIdle;
    return `${base} ${state}`;
  };

  return (
    <nav
      aria-label={t('storefront.header.categoriesNav')}
      className={isVertical ? CATEGORY_NAV_CLASSES.vertical : CATEGORY_NAV_CLASSES.horizontal}
    >
      <button
        onClick={() => onSelect('')}
        aria-current={!activeCategory ? 'page' : undefined}
        className={itemClassName(!activeCategory)}
      >
        {t('storefront.ui.allCategories')}
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.slug)}
          aria-current={activeCategory === cat.slug ? 'page' : undefined}
          className={itemClassName(activeCategory === cat.slug)}
        >
          {cat.name}
        </button>
      ))}
      {onOpenDevPanel && (
        <button
          type="button"
          onClick={onOpenDevPanel}
          aria-haspopup="dialog"
          className={`${itemClassName(false)} ${isVertical ? 'gap-3' : 'sticky right-0 ml-auto inline-flex items-center gap-1.5 bg-[var(--color-surface)] pl-3'}`}
        >
          <Icon name="Cog" size={isVertical ? 'md' : 'sm'} variant="muted" className="shrink-0" />
          <span>{t('layout.badge.devPanel')}</span>
        </button>
      )}
    </nav>
  );
};
