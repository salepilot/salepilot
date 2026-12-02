import React from 'react';
import { Link } from 'react-router-dom';
import type { StoreBanner } from '../../storefront-theme/appearance.constants';
import { LinkButton } from '../../atoms/LinkButton';
import { Icon } from '../../atoms/Icon';
import { ProductImage } from '../atoms/ProductImage';
import { focalObjectPosition } from '../atoms/appearanceImage.constants';
import { bannerHref } from './banners.constants';

interface PromoBannerProps {
  banner: StoreBanner;
  /** Más de un banner en la fila: tarjeta más baja y titular más pequeño. */
  compact?: boolean;
  /** El primer banner de la página carga con prioridad. */
  priority?: boolean;
  className?: string;
}

const TEXT_SURFACE = 'bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-color-hover)] text-[var(--primary-color-contrast)]';
const IMAGE_HEIGHT = { single: 'min-h-48 md:min-h-64', compact: 'min-h-48 md:min-h-56' } as const;

/**
 * Banner promocional estático (sin carrusel ni cuenta regresiva). Tres estilos: imagen con texto sobre una capa de
 * contraste, solo texto sobre el color del negocio, o solo imagen. Sin imagen, «imagen con texto» se ve como texto.
 */
export const PromoBanner: React.FC<PromoBannerProps> = ({ banner, compact = false, priority = false, className = '' }) => {
  const { image, title, text, ctaLabel, ctaTarget } = banner;
  const hasImage = image !== null && banner.style !== 'text';
  const showCopy = banner.style !== 'image' && (title || text);
  const href = ctaTarget ? bannerHref(ctaTarget) : null;
  const hasCta = Boolean(ctaLabel && href);
  const heightClass = compact ? IMAGE_HEIGHT.compact : IMAGE_HEIGHT.single;

  if (banner.style === 'image' && !hasImage) return null;
  if (banner.style !== 'image' && !title && !text && !hasImage) return null;

  const copy = showCopy ? (
    <div className="flex flex-col items-start gap-3">
      {title && <h2 className={`font-extrabold tracking-tight ${compact ? 'text-xl md:text-2xl' : 'text-2xl md:text-4xl'}`}>{title}</h2>}
      {text && <p className="max-w-xl text-sm opacity-90 md:text-base">{text}</p>}
      {hasCta && href && (
        <LinkButton to={href} variant="inverse" size={compact ? 'md' : 'lg'}>
          <span>{ctaLabel}</span>
          <Icon name="ArrowRight" size={16} />
        </LinkButton>
      )}
    </div>
  ) : null;

  if (hasImage && image) {
    const content = (
      <>
        <ProductImage
          src={image.url}
          alt={banner.style === 'image' ? image.alt : ''}
          aspectRatio="free"
          priority={priority}
          className="absolute inset-0 -z-10 h-full w-full"
          style={{ objectPosition: focalObjectPosition(image) }}
        />
        {showCopy && <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/45 to-black/10" />}
        {copy && <div className={`flex ${heightClass} flex-col justify-end p-5 text-[var(--color-text-inverse)] md:p-8`}>{copy}</div>}
        {!copy && <div className={heightClass} />}
      </>
    );
    const frame = `relative isolate block overflow-hidden rounded-3xl ${className}`;
    if (banner.style === 'image') {
      // Solo imagen: con destino, toda la tarjeta es el enlace y el texto alternativo es su nombre.
      return href ? (
        <Link to={href} aria-label={image.alt} className={frame}>
          {content}
        </Link>
      ) : (
        <section aria-label={image.alt} className={frame}>
          {content}
        </section>
      );
    }
    return <section className={frame}>{content}</section>;
  }

  return (
    <section className={`${TEXT_SURFACE} flex ${heightClass} flex-col justify-center rounded-3xl p-5 shadow-sm md:p-8 ${className}`}>{copy}</section>
  );
};
