import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../../atoms/IconButton';
import { ProductImage } from '../atoms/ProductImage';

interface ProductGalleryProps {
  images: { url: string; alt: string }[];
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ images }) => {
  const [activeIndex, setActiveIndex] = useState(0);

  if (!images.length) return null;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Main Image */}
      <div className="relative aspect-square overflow-hidden rounded-xl bg-gray-100 group">
        <ProductImage
          src={images[activeIndex].url}
          alt={images[activeIndex].alt}
          className="w-full h-full"
        />
        
        {images.length > 1 && (
          <>
            <div className="absolute inset-y-0 left-2 flex items-center">
              <IconButton
                variant="secondary"
                size="sm"
                onClick={handlePrev}
                aria-label="Imagen anterior"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-6 h-6" />
              </IconButton>
            </div>
            <div className="absolute inset-y-0 right-2 flex items-center">
              <IconButton
                variant="secondary"
                size="sm"
                onClick={handleNext}
                aria-label="Siguiente imagen"
                className="opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-6 h-6" />
              </IconButton>
            </div>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          {images.map((img, index) => (
            <button
              key={img.url}
              onClick={() => setActiveIndex(index)}
              className={`relative w-20 h-20 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                activeIndex === index ? 'border-blue-600 ring-2 ring-blue-100' : 'border-transparent'
              }`}
            >
              <ProductImage src={img.url} alt={img.alt} className="w-full h-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
