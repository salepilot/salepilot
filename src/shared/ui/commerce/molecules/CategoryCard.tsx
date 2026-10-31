import React from 'react';
import { Icon } from '../../atoms/Icon';
import { CardButton } from '../../atoms/CardButton';
import { useTranslation } from '@/shared/i18n';

interface CategoryCardProps {
  name: string;
  count: number;
  onClick: () => void;
  /** `tile`: tarjeta con icono y conteo (cuadrícula). `chip`: píldora de una línea para filas que se envuelven. */
  variant?: 'tile' | 'chip';
  className?: string;
}

/** Acceso a una categoría desde el inicio, con el conteo real que entrega el catálogo. */
export const CategoryCard: React.FC<CategoryCardProps> = ({ name, count, onClick, variant = 'tile', className = '' }) => {
  const { t } = useTranslation();

  if (variant === 'chip') {
    return (
      <CardButton
        onClick={onClick}
        className={`min-h-11 px-4 py-2 flex items-center gap-2 rounded-full bg-[var(--color-surface-subtle)] hover:bg-[var(--color-primary-light)] hover:border-[var(--color-primary)] group ${className}`}
      >
        <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{name}</span>
        <span className="text-xs text-[var(--color-text-subtle)]">{t('storefront.home.itemsCount', { count })}</span>
      </CardButton>
    );
  }

  return (
    <CardButton
      onClick={onClick}
      className={`p-4 text-center flex flex-col items-center gap-2 bg-[var(--color-surface-subtle)] hover:bg-[var(--color-primary-light)] hover:border-[var(--color-primary)] group ${className}`}
    >
      <Icon size={28} name="FolderOpen" className="w-7 h-7 text-[var(--color-primary)] group-hover:scale-110 transition-transform" />
      <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{name}</span>
      <span className="text-xs text-[var(--color-text-subtle)]">{t('storefront.home.itemsCount', { count })}</span>
    </CardButton>
  );
};
