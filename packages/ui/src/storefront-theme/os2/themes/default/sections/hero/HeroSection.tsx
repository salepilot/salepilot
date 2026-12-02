import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { HeroBanner } from '../../../../../../commerce/organisms/HeroBanner';
import { STORE_CONTACT_ANCHOR } from '../../../../renderer/anchors';
import { readHeroVariant, readImage, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Portada: reutiliza el organismo del Design System y toma sus textos e imagen del documento. */
export const HeroSection: React.FC<SectionComponentProps> = ({
  settings,
  context,
  headingLevel,
}) => {
  const { t } = useTranslation();
  const title = readText(settings, 'title') || context.businessName;
  const subtitle = readText(settings, 'subtitle');
  const image = readImage(settings, 'image');
  const variant = readHeroVariant(settings, context.heroVariant);
  const ctaTarget = readText(settings, 'ctaTarget', 'catalog');
  const ctaLabel =
    readText(settings, 'ctaLabel') ||
    (context.isServices ? t('storefront.home.servicesButton') : t('storefront.home.exploreButton'));
  const hasContact = context.isServices && context.contact !== null;

  const onCta = () => {
    if (ctaTarget === 'contact') {
      document.getElementById(STORE_CONTACT_ANCHOR)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    context.onExplore();
  };

  return (
    <HeroBanner
      title={title}
      {...(subtitle ? { description: subtitle } : {})}
      ctaLabel={ctaLabel}
      onCta={onCta}
      image={image}
      variant={variant}
      headingLevel={headingLevel === 1 ? 'h1' : 'h2'}
      {...(context.titleRef ? { titleRef: context.titleRef } : {})}
      {...(hasContact
        ? {
            secondaryCtaLabel: t('storefront.home.contactButton'),
            onSecondaryCta: () =>
              document.getElementById(STORE_CONTACT_ANCHOR)?.scrollIntoView({ behavior: 'smooth' }),
          }
        : {})}
    />
  );
};
