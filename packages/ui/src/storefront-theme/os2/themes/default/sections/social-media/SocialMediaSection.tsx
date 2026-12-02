import React, { useId } from 'react';
import { safeExternalUrl } from '../../../../../../shared-commerce/policies';
import { useTranslation } from '../../../../../../i18n/index';
import type { TranslationKey } from '../../../../../../i18n/types';
import { Icon } from '../../../../../../atoms/Icon';
import { RESPONSIVE_GRID } from '../../../../../../responsive.constants';
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  LinkedInBrandIcon,
  TikTokBrandIcon,
  WhatsAppBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from '../../../../../../atoms/BrandIcons';
import { isOneOf, readBoolean, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';
import { SOCIAL_NETWORK_IDS, type SocialNetworkId } from './schema';

const NETWORK_LABEL_KEY: Readonly<Record<SocialNetworkId, TranslationKey>> = {
  instagram: 'theme.networks.instagram',
  facebook: 'theme.networks.facebook',
  tiktok: 'theme.networks.tiktok',
  x: 'theme.networks.x',
  youtube: 'theme.networks.youtube',
  whatsapp: 'theme.networks.whatsapp',
  linkedin: 'theme.networks.linkedin',
  website: 'theme.networks.website',
};

const ICON_SIZE = { small: 18, medium: 22, large: 28 } as const;
const LINK_SIZE = { small: 'min-h-11 min-w-11', medium: 'min-h-12 min-w-12', large: 'min-h-14 min-w-14' } as const;
const ALIGNMENT = { left: 'justify-start', center: 'justify-center', right: 'justify-end' } as const;
const LAYOUT = {
  row: 'flex flex-wrap gap-2',
  grid: `${RESPONSIVE_GRID.storeCategories} gap-2`,
} as const;

type SocialSize = keyof typeof ICON_SIZE;
type SocialLayout = keyof typeof LAYOUT;
type SocialAlignment = keyof typeof ALIGNMENT;

const SocialGlyph: React.FC<{ network: SocialNetworkId; size: number }> = ({ network, size }) => {
  switch (network) {
    case 'instagram':
      return <InstagramBrandIcon width={size} height={size} />;
    case 'facebook':
      return <FacebookBrandIcon width={size} height={size} />;
    case 'tiktok':
      return <TikTokBrandIcon width={size} height={size} />;
    case 'x':
      return <XBrandIcon width={size} height={size} />;
    case 'youtube':
      return <YouTubeBrandIcon width={size} height={size} />;
    case 'whatsapp':
      return <WhatsAppBrandIcon width={size} height={size} />;
    case 'linkedin':
      return <LinkedInBrandIcon width={size} height={size} />;
    case 'website':
      return <Icon name="Globe" size={size} />;
  }
};

interface SocialLink {
  id: string;
  network: SocialNetworkId;
  url: string;
  label: string;
}

/**
 * Redes sociales del negocio. Cada red es un bloque repetible con `network`, `url` y una etiqueta accesible opcional.
 * Solo enlaces http(s); se abren en otra pestaña con `rel` seguro y área táctil mínima de 44×44 px.
 */
export const SocialMediaSection: React.FC<SectionComponentProps> = ({ settings, blocks, context, headingLevel }) => {
  const { t } = useTranslation();
  const headingId = useId();
  const links: SocialLink[] = (blocks.social_link ?? []).flatMap((block) => {
    const network = readText(block.settings, 'network', 'website');
    const url = safeExternalUrl(readText(block.settings, 'url'));
    if (!isOneOf(network, SOCIAL_NETWORK_IDS) || !url) return [];
    return [{
      id: block.id,
      network,
      url,
      label: readText(block.settings, 'label').trim(),
    }];
  });

  if (links.length === 0) return null;

  const heading = readText(settings, 'heading') || t('storefront.social.follows');
  const layoutValue = readText(settings, 'layout', 'row');
  const layout: SocialLayout = isOneOf(layoutValue, ['row', 'grid'] as const) ? layoutValue : 'row';
  const alignmentValue = readText(settings, 'alignment', 'center');
  const alignment: SocialAlignment = isOneOf(alignmentValue, ['left', 'center', 'right'] as const)
    ? alignmentValue
    : 'center';
  const sizeValue = readText(settings, 'size', 'medium');
  const size: SocialSize = isOneOf(sizeValue, ['small', 'medium', 'large'] as const) ? sizeValue : 'medium';
  const showLabels = readBoolean(settings, 'showLabels', false);
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <Heading id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {heading}
      </Heading>
      <nav aria-label={t('storefront.social.region')}>
        <ul className={`${LAYOUT[layout]} ${ALIGNMENT[alignment]}`}>
          {links.map((link) => {
            const networkLabel = t(NETWORK_LABEL_KEY[link.network]);
            const accessibleLabel = `${t('storefront.social.link', {
              network: networkLabel,
              store: context.businessName,
            })} ${t('storefront.social.opensInNewTab')}`;
            return (
              <li key={link.id}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={accessibleLabel}
                  className={`${LINK_SIZE[size]} inline-flex items-center justify-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-card)] px-3 text-[var(--color-text)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]`}
                >
                  <SocialGlyph network={link.network} size={ICON_SIZE[size]} />
                  {showLabels && <span className="text-sm font-semibold">{link.label || networkLabel}</span>}
                  <span className="sr-only">{t('storefront.social.opensInNewTab')}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </section>
  );
};
