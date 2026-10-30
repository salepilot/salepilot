import React from 'react';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';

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
  className?: string;
}

/** Portada de la tienda: nombre del negocio, una sola acción principal y el color del sistema. */
export const HeroBanner: React.FC<HeroBannerProps> = ({
  title,
  ctaLabel,
  onCta,
  description,
  logo,
  titleRef,
  headingLevel = 'h1',
  className = '',
}) => {
  const Heading = headingLevel;
  return (
  <section
    className={`bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-color-hover)] text-[var(--primary-color-contrast)] rounded-3xl p-8 md:p-12 flex flex-col items-start gap-4 shadow-lg ${className}`}
  >
    {logo}
    <Heading
      ref={titleRef}
      tabIndex={-1}
      className="text-3xl md:text-5xl font-extrabold tracking-tight outline-none"
    >
      {title}
    </Heading>
    {description && <p className="text-base md:text-lg max-w-2xl opacity-90">{description}</p>}
    <Button
      variant="outline"
      size="lg"
      onClick={onCta}
      className="mt-2 bg-[var(--primary-color-contrast)] text-[var(--primary-color)] border-transparent hover:opacity-90 hover:bg-[var(--primary-color-contrast)]"
    >
      <span>{ctaLabel}</span>
      <Icon name="ArrowRight" size={18} />
    </Button>
  </section>
  );
};
