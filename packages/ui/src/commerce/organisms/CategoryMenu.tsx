import React from 'react';
import { Link } from 'react-router-dom';
import { storePath } from '../../navigation/storePaths';
import { useTranslation } from '../../i18n/index';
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
}

export const CategoryMenu: React.FC<CategoryMenuProps> = ({
  categories,
  activeCategory,
  onSelect,
  orientation = 'horizontal',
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
      <Link
        to={storePath.home()}
        onClick={(event) => {
          event.preventDefault();
          onSelect('');
        }}
        aria-current={!activeCategory ? 'page' : undefined}
        className={itemClassName(!activeCategory)}
      >
        {t('storefront.ui.allCategories')}
      </Link>
      {categories.map((cat) => (
        <Link
          key={cat.id}
          to={storePath.category(cat.slug)}
          onClick={(event) => {
            event.preventDefault();
            onSelect(cat.slug);
          }}
          aria-current={activeCategory === cat.slug ? 'page' : undefined}
          className={itemClassName(activeCategory === cat.slug)}
        >
          {cat.name}
        </Link>
      ))}
    </nav>
  );
};
