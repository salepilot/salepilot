import React from 'react';
import type { StoreAppearance, StoreDensity, StoreSectionKey, StoreTemplateId } from '@/shared/storefront-theme';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import { RESPONSIVE_GRID } from '../../responsive.constants';
import { ACCENT_RULE_CLASS } from '../atoms/appearanceImage.constants';
import { BannersBlock } from '../organisms/BannersBlock';
import { CategoryCard } from '../molecules/CategoryCard';
import { ContactBlock } from '../organisms/ContactBlock';
import { HeroBanner, type HeroBannerVariant } from '../organisms/HeroBanner';
import { FaqBlock } from '../organisms/FaqBlock';
import { HowItWorks } from '../organisms/HowItWorks';
import { PartnersBlock } from '../organisms/PartnersBlock';
import { StoryBlock } from '../organisms/StoryBlock';
import { TestimonialsBlock } from '../organisms/TestimonialsBlock';
import { STORE_HOME_PRESENTATION } from './storeHomePresentation.constants';

export interface StoreHomeCategory {
  id: string;
  name: string;
  slug: string;
  count: number;
  image?: { url: string; altText: string } | null;
}

export interface StoreHomeContact {
  phone: string;
  email: string;
  address: string;
}

interface StoreHomeLayoutProps {
  appearance: StoreAppearance;
  businessName: string;
  categories: readonly StoreHomeCategory[];
  contact: StoreHomeContact | null;
  /** Cuadrícula o estados de la sección de productos; recibe las clases de rejilla de la plantilla. */
  renderFeatured: (gridClassName: string) => React.ReactNode;
  /** Contador y enlace «ver todos», a la derecha del título de la sección de productos. */
  featuredActions?: React.ReactNode;
  /** Resumen de políticas (solo las que el negocio escribió); `null` si no hay ninguna. */
  policies: React.ReactNode;
  onExplore: () => void;
  onCategory: (slug: string) => void;
  titleRef?: React.Ref<HTMLHeadingElement>;
  /** Nivel del título de la portada; `h2` solo cuando la plantilla se muestra dentro de otra página (catálogo). */
  headingLevel?: 'h1' | 'h2';
}

/** Id de la sección de contacto: el botón «Contactar» de la portada enlaza a él. */
export const STORE_CONTACT_ANCHOR = 'store-contact';

export const HERO_VARIANT: Readonly<Record<StoreTemplateId, HeroBannerVariant>> = {
  essential: 'compact',
  showcase: 'image',
  services: 'split',
};

/** Receta de rejilla del bloque de productos: densa en el catálogo, amplia en vitrina y servicios. */
const FEATURED_GRID: Readonly<Record<StoreTemplateId, string>> = {
  essential: RESPONSIVE_GRID.storeCatalog,
  showcase: RESPONSIVE_GRID.plans,
  services: RESPONSIVE_GRID.plans,
};

export const SECTION_GAP: Readonly<Record<StoreDensity, string>> = { compact: 'gap-8', comfortable: 'gap-12' };
const CATEGORY_CHIPS = 'flex flex-wrap gap-3';
const SECTION_HEADING = 'text-2xl font-bold text-[var(--color-text)]';

/**
 * Inicio de la tienda según su plantilla. Es solo presentación: los datos y los textos vienen por props
 * y las secciones se pintan en el orden guardado por el negocio (activas, apagadas y reordenadas).
 */
export const StoreHomeLayout: React.FC<StoreHomeLayoutProps> = ({
  appearance,
  businessName,
  categories,
  contact,
  renderFeatured,
  featuredActions,
  policies,
  onExplore,
  onCategory,
  titleRef,
  headingLevel = 'h1',
}) => {
  const FallbackHeading = headingLevel;
  const { t } = useTranslation();
  const { templateId, content, sections } = appearance;
  const isServices = templateId === 'services';
  const presentation = appearance.layoutId ? STORE_HOME_PRESENTATION[appearance.layoutId] : undefined;
  const featuredGrid = presentation?.featuredGrid ?? FEATURED_GRID[templateId];
  const categoryVariant = presentation?.categoryVariant ?? (templateId === 'essential' ? 'tile' : 'chip');
  const hasContact = contact !== null;
  const hasAccent = appearance.colors.accent !== null;
  const accentRule = hasAccent ? <span aria-hidden="true" className={ACCENT_RULE_CLASS} /> : null;

  const renderSection: Readonly<Record<StoreSectionKey, () => React.ReactNode>> = {
    hero: () => (
      <HeroBanner
        key="hero"
        variant={appearance.heroVariant === 'template' ? (presentation?.heroVariant ?? HERO_VARIANT[templateId]) : appearance.heroVariant}
        title={content.heroTitle ?? businessName}
        {...(content.heroSubtitle ? { description: content.heroSubtitle } : {})}
        ctaLabel={isServices ? t('storefront.home.servicesButton') : t('storefront.home.exploreButton')}
        onCta={onExplore}
        image={appearance.hero}
        {...(isServices && hasContact
          ? {
              secondaryCtaLabel: t('storefront.home.contactButton'),
              onSecondaryCta: () => document.getElementById(STORE_CONTACT_ANCHOR)?.scrollIntoView({ behavior: 'smooth' }),
            }
          : {})}
        {...(titleRef ? { titleRef } : {})}
        headingLevel={headingLevel}
      />
    ),
    banners: () => <BannersBlock key="banners" items={appearance.banners} />,
    categories: () =>
      categories.length === 0 ? null : (
        <section key="categories" className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            {accentRule}
            <h2 className={SECTION_HEADING}>{t('storefront.home.featuredCategories')}</h2>
          </div>
          <div className={categoryVariant === 'tile' ? RESPONSIVE_GRID.storeCategories : CATEGORY_CHIPS}>
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                name={category.name}
                count={category.count}
                image={category.image ?? null}
                variant={categoryVariant}
                href={storePath.category(category.slug)}
                onClick={() => onCategory(category.slug)}
              />
            ))}
          </div>
        </section>
      ),
    featured: () => (
      <section key="featured" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-3">
            {accentRule}
            <h2 className={SECTION_HEADING}>
              {isServices ? t('storefront.home.featuredServices') : t('storefront.home.featuredProducts')}
            </h2>
          </div>
          {featuredActions}
        </div>
        {renderFeatured(featuredGrid)}
      </section>
    ),
    story: () =>
      content.storyBody ? (
        <StoryBlock
          key="story"
          title={content.storyTitle ?? t('storefront.home.storyTitle')}
          body={content.storyBody}
          image={appearance.story}
          hasAccent={hasAccent}
        />
      ) : null,
    how_it_works: () => <HowItWorks key="how_it_works" title={t('storefront.home.howItWorksTitle')} steps={content.steps} />,
    testimonials: () => (
      <TestimonialsBlock
        key="testimonials"
        title={t('storefront.home.testimonialsTitle')}
        items={content.testimonialsConfirmed ? content.testimonials : []}
      />
    ),
    partners: () => <PartnersBlock key="partners" title={t('storefront.home.partnersTitle')} items={appearance.partners} />,
    faq: () => <FaqBlock key="faq" title={t('storefront.home.faqTitle')} items={content.faq} />,
    contact: () =>
      contact ? (
        <ContactBlock key="contact" id={STORE_CONTACT_ANCHOR} phone={contact.phone} email={contact.email} address={contact.address} />
      ) : null,
    policies: () => (policies ? <React.Fragment key="policies">{policies}</React.Fragment> : null),
  };

  // La página siempre tiene un h1 enfocable: si el negocio apagó la portada, queda oculto visualmente.
  const hasHero = sections.some((section) => section.key === 'hero' && section.enabled);

  return (
    <div className={`flex flex-col ${(presentation?.sectionGap ?? SECTION_GAP)[appearance.density]}`}>
      {!hasHero && (
        <FallbackHeading ref={titleRef} tabIndex={-1} className="sr-only outline-none">
          {content.heroTitle ?? businessName}
        </FallbackHeading>
      )}
      {sections.filter((section) => section.enabled).map((section) => renderSection[section.key]())}
    </div>
  );
};
