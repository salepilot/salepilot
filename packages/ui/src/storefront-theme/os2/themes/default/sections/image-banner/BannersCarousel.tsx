import React, { useEffect, useState } from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { Icon } from '../../../../../../atoms/Icon';
import { IconButton } from '../../../../../../molecules/IconButton';
import { useMediaQuery } from '../../../../../../hooks/useMediaQuery';
import type { StoreBanner } from '../../../../../appearance.constants';
import { PromoBanner } from '../../../../../../commerce/organisms/PromoBanner';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface BannersCarouselProps {
  items: readonly StoreBanner[];
  autoplay: boolean;
  intervalSeconds: number;
}

/**
 * Carrusel de banners del inicio. Si la rotación automática está activa ofrece pausa/reanudación, se detiene
 * al pasar el cursor o al entrar con el teclado y no arranca con `prefers-reduced-motion`. Los controles
 * manuales siguen disponibles siempre.
 */
export const BannersCarousel: React.FC<BannersCarouselProps> = ({ items, autoplay, intervalSeconds }) => {
  const { t } = useTranslation();
  const prefersReducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const total = items.length;
  const currentIndex = total > 0 ? index % total : 0;
  const canRotate = autoplay && total > 1 && !prefersReducedMotion;
  const isRunning = canRotate && !isPaused && !isHovered && !hasFocus;

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % total);
    }, Math.max(1, intervalSeconds) * 1000);
    return () => window.clearInterval(timer);
  }, [intervalSeconds, isRunning, total]);

  if (total === 0) return null;

  const goTo = (position: number) => {
    const next = ((position % total) + total) % total;
    setIndex(next);
    setAnnouncement(t('storefront.ui.bannerStatus', { index: next + 1, total }));
  };

  const current = items[currentIndex];
  if (!current) return null;

  return (
    <section
      role="region"
      aria-roledescription={t('storefront.ui.carousel')}
      aria-label={t('theme.sections.imageBanner.carouselLabel')}
      className="flex flex-col gap-3"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (nextFocus instanceof Node && event.currentTarget.contains(nextFocus)) return;
        setHasFocus(false);
      }}
    >
      <div aria-live="off">
        <PromoBanner banner={current} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <IconButton
            variant="secondary"
            aria-label={t('storefront.ui.previousBanner')}
            onClick={() => goTo(currentIndex - 1)}
            icon={<Icon name="ChevronLeft" size={18} />}
          />
          <IconButton
            variant="secondary"
            aria-label={t('storefront.ui.nextBanner')}
            onClick={() => goTo(currentIndex + 1)}
            icon={<Icon name="ChevronRight" size={18} />}
          />
          {canRotate && (
            <IconButton
              variant="ghost"
              aria-label={t(isPaused ? 'storefront.ui.resumeCarousel' : 'storefront.ui.pauseCarousel')}
              aria-pressed={isPaused}
              onClick={() => setIsPaused((paused) => !paused)}
              icon={<Icon name={isPaused ? 'Play' : 'Pause'} size={16} />}
            />
          )}
        </div>

        <div role="group" aria-label={t('storefront.ui.carouselNavigation')} className="flex items-center gap-1">
          {items.map((item, position) => (
            <button
              key={`${position}-${item.title ?? item.image?.url ?? 'banner'}`}
              type="button"
              aria-label={t('storefront.ui.goToBanner', { index: position + 1 })}
              aria-current={position === currentIndex ? 'true' : undefined}
              onClick={() => goTo(position)}
              className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <span
                aria-hidden="true"
                className={`h-2.5 w-2.5 rounded-full ${
                  position === currentIndex ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-border)]'
                }`}
              />
            </button>
          ))}
        </div>

        <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
          {t('storefront.ui.bannerCounter', { index: currentIndex + 1, total })}
        </span>
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </section>
  );
};
