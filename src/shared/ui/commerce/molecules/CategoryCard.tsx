import React from 'react';
import { Icon } from '../../atoms/Icon';
import { ProductImage } from '../atoms/ProductImage';
import { CardButton } from '../../atoms/CardButton';
import { useTranslation } from '@/shared/i18n';

interface CategoryCardProps {
  name: string;
  count: number;
  onClick: () => void;
  /** Imagen opcional de la categoría; sin ella se usa el icono de carpeta. */
  image?: { url: string; altText: string } | null;
  /** `tile`: tarjeta con imagen o icono y conteo (cuadrícula). `chip`: píldora de una línea. */
  variant?: 'tile' | 'chip';
  className?: string;
}

/** Acceso a una categoría desde el inicio, con el conteo real que entrega el catálogo. */
export const CategoryCard: React.FC<CategoryCardProps> = ({ name, count, onClick, image = null, variant = 'tile', className = '' }) => {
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
      className={`p-3 sm:p-4 text-center flex flex-col items-center gap-1.5 bg-[var(--color-surface-subtle)] hover:bg-[var(--color-primary-light)] hover:border-[var(--color-primary)] group ${className}`}
    >
      {image ? (
        <ProductImage
          src={image.url}
          alt={image.altText}
          aspectRatio="landscape"
          className="w-full rounded-lg transition-transform group-hover:scale-[1.02]"
        />
      ) : (
        <Icon size={24} name="FolderOpen" className="h-6 w-6 text-[var(--color-primary)] group-hover:scale-110 transition-transform" />
      )}
      <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{name}</span>
      <span className="text-xs text-[var(--color-text-subtle)]">{t('storefront.home.itemsCount', { count })}</span>
    </CardButton>
  );
};
