import React, { useState } from 'react';
import { Icon } from '../../atoms/Icon';
import { IconButton } from '../../molecules/IconButton';
import { ProductImage } from '../atoms/ProductImage';
import { useTranslation } from '@/shared/i18n';

interface ProductGalleryProps {
  images: { url: string; alt: string }[];
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ images }) => {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);

  if (!images.length) return null;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- las flechas llegan desde las miniaturas y botones enfocables de adentro
    <div
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          handlePrev();
        } else if (e.key === 'ArrowRight') {
          handleNext();
        }
      }}
    >
      {/* Main Image */}
      <div className="relative aspect-square overflow-hidden rounded-xl bg-[var(--color-surface-subtle)] group">
        <ProductImage
          src={images[activeIndex].url}
          alt={images[activeIndex].alt}
          className="w-full h-full"
          priority={true}
        />
        
        {images.length > 1 && (
          <>
            <div className="absolute inset-y-0 left-2 flex items-center">
              <IconButton
                variant="secondary"
                size="sm"
                onClick={handlePrev}
                aria-label={t('storefront.ui.previousImage')}
                className="opacity-90 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] transition-opacity min-h-[44px] min-w-[44px]"
              >
                <Icon name="ChevronLeft" size={24} />
              </IconButton>
            </div>
            <div className="absolute inset-y-0 right-2 flex items-center">
              <IconButton
                variant="secondary"
                size="sm"
                onClick={handleNext}
                aria-label={t('storefront.ui.nextImage')}
                className="opacity-90 hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] transition-opacity min-h-[44px] min-w-[44px]"
              >
                <Icon name="ChevronRight" size={24} />
              </IconButton>
            </div>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div
          role="region"
          aria-label={t('storefront.ui.thumbnails')}
          className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide snap-rail"
        >
          {images.map((img, index) => (
            <button
              key={img.url}
              onClick={() => setActiveIndex(index)}
              aria-label={t('storefront.ui.imageCounter', { index: index + 1, total: images.length, alt: img.alt })}
              aria-current={activeIndex === index ? 'true' : undefined}
              className={`relative w-20 h-20 shrink-0 rounded-lg overflow-hidden border-2 transition-all min-h-[44px] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] ${
                activeIndex === index ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]' : 'border-[var(--color-border)] hover:border-[var(--color-border)]'
              }`}
            >
              <ProductImage src={img.url} alt={img.alt} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
