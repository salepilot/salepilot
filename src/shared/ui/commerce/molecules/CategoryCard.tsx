import React from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../atoms/Icon';
import { ProductImage } from '../atoms/ProductImage';
import { CardButton } from '../../atoms/CardButton';
import { CARD_BASE, CARD_BUTTON_INTERACTION } from '../../atoms/card.styles';
import { useTranslation } from '@/shared/i18n';

interface CategoryCardProps {
  name: string;
  count: number;
  /**
   * Destino de la categoría. Con `href` la tarjeta es un enlace real (abrir en otra pestaña, copiar dirección);
   * sin él es un botón que dispara `onClick` (vista previa y catálogo de componentes).
   */
  href?: string;
  /** Con `href`, se ejecuta antes de navegar; si navega por su cuenta, el clic simple no sigue el enlace dos veces. */
  onClick?: () => void;
  /** Imagen opcional de la categoría; sin ella se usa el icono de carpeta. */
  image?: { url: string; altText: string } | null;
  /** `tile`: tarjeta con imagen o icono y conteo (cuadrícula). `chip`: píldora de una línea. */
  variant?: 'tile' | 'chip';
  className?: string;
}

const CHIP_CLASSES =
  'min-h-11 px-4 py-2 flex items-center gap-2 rounded-full bg-[var(--color-surface-subtle)] hover:bg-[var(--color-primary-light)] hover:border-[var(--color-primary)] group';
const TILE_CLASSES =
  'p-3 sm:p-4 text-center flex flex-col items-center gap-1.5 bg-[var(--color-surface-subtle)] hover:bg-[var(--color-primary-light)] hover:border-[var(--color-primary)] group';

/** Acceso a una categoría desde el inicio, con el conteo real que entrega el catálogo. */
export const CategoryCard: React.FC<CategoryCardProps> = ({
  name,
  count,
  href,
  onClick,
  image = null,
  variant = 'tile',
  className = '',
}) => {
  const { t } = useTranslation();
  const countLabel = t('storefront.home.itemsCount', { count });
  const base = variant === 'chip' ? CHIP_CLASSES : TILE_CLASSES;

  const content =
    variant === 'chip' ? (
      <>
        <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{name}</span>
        <span className="text-xs text-[var(--color-text-subtle)]">{countLabel}</span>
      </>
    ) : (
      <>
        {image ? (
          <ProductImage
            src={image.url}
            alt={image.altText}
            aspectRatio="landscape"
            className="w-full rounded-lg transition-transform group-hover:scale-[1.02]"
          />
        ) : (
          <Icon size="lg" name="FolderOpen" className="text-[var(--color-primary)] group-hover:scale-110 transition-transform" />
        )}
        <span className="font-semibold text-sm text-[var(--color-text)] group-hover:text-[var(--color-primary)]">{name}</span>
        <span className="text-xs text-[var(--color-text-subtle)]">{countLabel}</span>
      </>
    );

  if (href) {
    const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (!onClick) return;
      onClick();
      // Clic simple: lo resuelve `onClick`. Con modificadores o botón auxiliar, el navegador sigue el enlace.
      const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      if (plain) event.preventDefault();
    };
    return (
      <Link to={href} onClick={handleClick} className={`${CARD_BASE} ${CARD_BUTTON_INTERACTION} ${base} ${className}`}>
        {content}
      </Link>
    );
  }

  return (
    <CardButton onClick={onClick} className={`${base} ${className}`}>
      {content}
    </CardButton>
  );
};
