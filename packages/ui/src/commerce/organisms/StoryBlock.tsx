import React, { useId } from 'react';
import type { StoreAppearanceImage } from '../../storefront-theme/appearance.constants';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { ProductImage } from '../atoms/ProductImage';
import { ACCENT_RULE_CLASS, focalObjectPosition } from '../atoms/appearanceImage.constants';

interface StoryBlockProps {
  title: string;
  /** Texto escrito por el negocio; los saltos de línea separan párrafos. */
  body: string;
  image?: StoreAppearanceImage | null;
  /** Pinta el filete con el color de acento del negocio sobre el título. */
  hasAccent?: boolean;
  className?: string;
}

/** Historia de la marca: texto del negocio con una imagen opcional al lado (desde `lg`). */
export const StoryBlock: React.FC<StoryBlockProps> = ({ title, body, image = null, hasAccent = false, className = '' }) => {
  const headingId = useId();
  const paragraphs = body.split(/\n+/).filter((paragraph) => paragraph.trim() !== '');

  return (
    <section aria-labelledby={headingId} className={`${RESPONSIVE_GRID.detail} items-center ${className}`}>
      {image && (
        <ProductImage
          src={image.url}
          alt={image.alt}
          aspectRatio="landscape"
          className="rounded-2xl"
          style={{ objectPosition: focalObjectPosition(image) }}
        />
      )}
      <div className="flex flex-col gap-3">
        {hasAccent && <span aria-hidden="true" className={ACCENT_RULE_CLASS} />}
        <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
          {title}
        </h2>
        {paragraphs.map((paragraph) => (
          <p key={paragraph} className="text-base text-[var(--color-text-muted)]">
            {paragraph}
          </p>
        ))}
      </div>
    </section>
  );
};
