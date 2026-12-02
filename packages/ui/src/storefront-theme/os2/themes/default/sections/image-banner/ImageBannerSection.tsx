import React, { useId } from 'react';
import { STORE_BANNER_STYLES, type StoreBanner } from '../../../../../appearance.constants';
import { useTranslation } from '../../../../../../i18n/index';
import { BannersBlock } from '../../../../../../commerce/organisms/BannersBlock';
import type { SettingRecord } from '../../../../schema/field';
import { isOneOf, readBannerTarget, readImage, readNumber, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';
import { BannersCarousel } from './BannersCarousel';

const toBanner = (settings: SettingRecord): StoreBanner => {
  const style = readText(settings, 'style', 'image_text');
  return {
    style: isOneOf(style, STORE_BANNER_STYLES) ? style : 'image_text',
    title: readText(settings, 'title') || null,
    text: readText(settings, 'text') || null,
    ctaLabel: readText(settings, 'ctaLabel') || null,
    ctaTarget: readBannerTarget(settings, 'ctaTarget'),
    image: readImage(settings, 'image'),
  };
};

/**
 * Banners de 1 a 6 bloques. Por defecto se muestran en columnas estáticas; el negocio puede elegir un carrusel
 * manual o con rotación automática, siempre con controles y respeto a `prefers-reduced-motion`.
 */
export const ImageBannerSection: React.FC<SectionComponentProps> = ({ settings, blocks, headingLevel }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const heading = readText(settings, 'heading');
  const layout = readText(settings, 'layout', 'grid');
  const intervalSeconds = Math.round(readNumber(settings, 'interval', 7));
  const banners = (blocks.slide ?? []).map((block) => toBanner(block.settings));
  if (banners.length === 0) return null;
  const Heading = headingLevel === 1 ? 'h1' : 'h2';
  const asCarousel = layout === 'carousel' || layout === 'carousel_auto';

  return (
    <section
      {...(heading ? { 'aria-labelledby': headingId } : { 'aria-label': t('theme.sections.imageBanner.name') })}
      className="flex flex-col gap-4"
    >
      {heading && (
        <Heading id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
          {heading}
        </Heading>
      )}
      {asCarousel ? (
        <BannersCarousel items={banners} autoplay={layout === 'carousel_auto'} intervalSeconds={intervalSeconds} />
      ) : (
        <BannersBlock items={banners} />
      )}
    </section>
  );
};
