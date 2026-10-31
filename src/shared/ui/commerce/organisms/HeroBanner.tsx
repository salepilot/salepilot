import React from 'react';
import type { StoreAppearanceImage } from '@/shared/storefront-theme';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { ProductImage } from '../atoms/ProductImage';
import { focalObjectPosition } from '../atoms/appearanceImage.constants';

/**
 * Variantes de la portada (una por plantilla):
 * - `banner`: degradado del color del negocio (el aspecto histórico).
 * - `compact`: la misma portada más baja, para tiendas con muchos productos.
 * - `image`: imagen a todo el ancho con el texto sobre un velo oscuro; sin imagen cae a `banner`.
 * - `split`: texto y imagen lado a lado desde `lg`; sin imagen es solo el texto.
 */
export type HeroBannerVariant = 'banner' | 'compact' | 'image' | 'split';

interface HeroBannerProps {
  title: string;
  ctaLabel: string;
  onCta: () => void;
  description?: string;
  /** Logotipo u otro contenido de marca que se muestra sobre el titular. */
  logo?: React.ReactNode;
  titleRef?: React.Ref<HTMLHeadingElement>;
  /** `h1` en la portada de la tienda; `h2` cuando la portada va dentro de otra página que ya tiene su `h1`. */
  headingLevel?: 'h1' | 'h2';
  variant?: HeroBannerVariant;
  /** Imagen de portada del negocio (con texto alternativo y punto focal). */
  image?: StoreAppearanceImage | null;
  /** Segunda acción, de menor peso (p. ej. contactar). */
  secondaryCtaLabel?: string;
  onSecondaryCta?: () => void;
  className?: string;
}

const BANNER_SURFACE =
  'bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-color-hover)] text-[var(--primary-color-contrast)] shadow-lg';
const BANNER_PADDING: Readonly<Record<HeroBannerVariant, string>> = {
  banner: 'p-8 md:p-12',
  compact: 'p-5 md:p-8',
  image: 'p-8 md:p-12',
  split: 'p-8 md:p-12',
};
const HEADING_BASE = 'font-extrabold tracking-tight outline-none';
const HEADING_SIZES: Readonly<Record<HeroBannerVariant, string>> = {
  banner: 'text-3xl md:text-5xl',
  compact: 'text-2xl md:text-4xl',
  image: 'text-3xl md:text-5xl',
  split: 'text-3xl md:text-5xl',
};

/** Portada de la tienda: nombre del negocio, una acción principal y el color del sistema. */
export const HeroBanner: React.FC<HeroBannerProps> = ({
  title,
  ctaLabel,
  onCta,
  description,
  logo,
  titleRef,
  headingLevel = 'h1',
  variant = 'banner',
  image = null,
  secondaryCtaLabel,
  onSecondaryCta,
  className = '',
}) => {
  const Heading = headingLevel;
  const isImage = variant === 'image' && image !== null;
  const isSplit = variant === 'split';
  const onDarkSurface = !isSplit;

  const heading = (
    <Heading ref={titleRef} tabIndex={-1} className={`${HEADING_BASE} ${HEADING_SIZES[variant]}`}>
      {title}
    </Heading>
  );

  const primaryAction = isSplit ? (
    <Button variant="primary" size="lg" onClick={onCta}>
      <span>{ctaLabel}</span>
      <Icon name="ArrowRight" size={18} />
    </Button>
  ) : (
    <Button
      variant="outline"
      size="lg"
      onClick={onCta}
      className="bg-[var(--primary-color-contrast)] text-[var(--primary-color)] border-transparent hover:opacity-90 hover:bg-[var(--primary-color-contrast)]"
    >
      <span>{ctaLabel}</span>
      <Icon name="ArrowRight" size={18} />
    </Button>
  );

  const secondaryAction =
    secondaryCtaLabel && onSecondaryCta ? (
      <Button
        variant={onDarkSurface ? 'ghost' : 'outline'}
        size="lg"
        onClick={onSecondaryCta}
        className={onDarkSurface ? 'text-current hover:bg-white/15' : ''}
      >
        <span>{secondaryCtaLabel}</span>
      </Button>
    ) : null;

  const copy = (
    <>
      {logo}
      {heading}
      {description && <p className="text-base md:text-lg max-w-2xl opacity-90">{description}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {primaryAction}
        {secondaryAction}
      </div>
    </>
  );

  if (isSplit) {
    return (
      <section
        className={`${RESPONSIVE_GRID.detail} items-center rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 md:p-10 ${className}`}
      >
        <div className="flex flex-col items-start gap-4 text-[var(--color-text)]">{copy}</div>
        {image && (
          <ProductImage
            src={image.url}
            alt={image.alt}
            aspectRatio="landscape"
            priority
            className="rounded-2xl"
            style={{ objectPosition: focalObjectPosition(image) }}
          />
        )}
      </section>
    );
  }

  if (isImage) {
    return (
      <section className={`relative isolate overflow-hidden rounded-3xl text-[var(--color-text-inverse)] ${className}`}>
        <ProductImage
          src={image.url}
          alt={image.alt}
          aspectRatio="free"
          priority
          className="absolute inset-0 -z-10 h-full w-full"
          style={{ objectPosition: focalObjectPosition(image) }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/45 to-black/10" />
        <div className="flex min-h-72 flex-col items-start justify-end gap-4 p-6 md:min-h-96 md:p-12">{copy}</div>
      </section>
    );
  }

  return (
    <section className={`${BANNER_SURFACE} rounded-3xl ${BANNER_PADDING[variant]} flex flex-col items-start gap-4 ${className}`}>{copy}</section>
  );
};
