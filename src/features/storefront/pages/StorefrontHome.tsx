import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useProducts, useStoreConfig, useCategories, usePreviewMode } from '@/shared/commerce';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { HERO_VARIANT, SECTION_GAP, StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { STORE_HOME_PRESENTATION } from '@/shared/ui/commerce/templates/storeHomePresentation.constants';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { Skeleton, Icon, LinkButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { HOME_LIST_NAME, HOME_SKELETON_HERO } from '../hooks/store.constants';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { useStoreHomeTemplate } from '../hooks/useStoreHomeTemplate';
import { TemplateRenderer } from '@/shared/storefront-theme';
import { useNavigate } from 'react-router-dom';
import type { StoreAppearance, StorefrontLayoutId } from '@/shared/storefront-theme';
import { CatalogGridTemplate } from '../templates/CatalogGridTemplate';
import { MonoproductHeroTemplate } from '../templates/MonoproductHeroTemplate';
import { StorefrontPolicyHighlights } from '../components/StorefrontPolicyHighlights';

import { useTranslation } from '@/shared/i18n';

/** Estructuras con plantilla propia; las demás (y las tiendas sin estructura) usan el inicio por secciones. */
const DEDICATED_TEMPLATES: Readonly<Partial<Record<StorefrontLayoutId, React.FC>>> = {
  catalog_grid: CatalogGridTemplate,
  monoproduct_hero: MonoproductHeroTemplate,
};

export const StorefrontHome: React.FC = () => {
  const appearance = useStoreAppearanceConfig();

  const Template = appearance.layoutId ? DEDICATED_TEMPLATES[appearance.layoutId] : undefined;
  if (Template) return <Template />;

  return <SectionedStorefrontHome appearance={appearance} />;
};

const SectionedStorefrontHome: React.FC<{ appearance: StoreAppearance }> = ({ appearance }) => {
  const { t } = useTranslation();
  const isPreview = usePreviewMode();
  const { data: config } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const { data: productsData, isLoading, error, refetch } = useProducts({ sort: 'popular' });
  const template = useStoreHomeTemplate();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();

  const configBusinessName = config?.businessName;
  useEffect(() => {
    document.title = `${t('storefront.home.heroTitle')} | ${configBusinessName || t('storefront.header.title')}`;
  }, [configBusinessName, t]);

  // El h1 no existe mientras hay esqueleto: el foco llega cuando termina la carga, no con cada cambio de configuración.
  useEffect(() => {
    if (isPreview || isLoading) return;
    h1Ref.current?.focus({ preventScroll: true });
  }, [isPreview, isLoading]);

  useEffect(() => {
    if (!isPreview) analytics.track(STORE_EVENTS.viewItemList, { list_name: HOME_LIST_NAME });
  }, [isPreview]);

  const presentation = appearance.layoutId ? STORE_HOME_PRESENTATION[appearance.layoutId] : undefined;
  const heroVariant =
    appearance.heroVariant === 'template'
      ? (presentation?.heroVariant ?? HERO_VARIANT[appearance.templateId])
      : appearance.heroVariant;
  const categoryVariant = presentation?.categoryVariant ?? (appearance.templateId === 'essential' ? 'tile' : 'chip');
  const featuredGrid =
    presentation?.featuredGrid ?? (appearance.templateId === 'essential' ? RESPONSIVE_GRID.storeCatalog : RESPONSIVE_GRID.plans);
  const sectionGap = presentation?.sectionGap?.[appearance.density] ?? SECTION_GAP[appearance.density];
  const hasHero = template
    ? template.order.some((id) => {
        const section = template.sections[id];
        return section?.enabled && section.type === 'hero';
      })
    : appearance.sections.some((section) => section.key === 'hero' && section.enabled);

  if (isLoading) {
    return (
      <div className="space-y-8" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        {hasHero && <Skeleton className={`w-full rounded-3xl ${HOME_SKELETON_HERO[appearance.templateId]}`} />}
        <div className={appearance.templateId === 'essential' ? RESPONSIVE_GRID.storeCatalog : RESPONSIVE_GRID.plans}>
          {Array.from({ length: appearance.templateId === 'essential' ? 5 : 3 }, (_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ResultStates
        type="error"
        title={t('errors.generic')}
        error={error}
        onRetry={() => refetch()}
        actionLabel={t('common.retry')}
      />
    );
  }

  const products = productsData?.items || [];
  const legal = config?.legalData;
  const businessName = config?.businessName || t('storefront.home.heroTitle');
  const contact = legal ? { phone: legal.phone, email: legal.supportEmail, address: legal.address } : null;
  const policies = <StorefrontPolicyHighlights />;
  const onExplore = () => {
    const firstCat = categories[0]?.slug;
    navigate(firstCat ? storePath.category(firstCat) : storePath.search());
  };
  const onCategory = (slug: string) => navigate(storePath.category(slug));
  const featuredActions = (
    <div className="flex items-center gap-3">
      <span className="text-sm text-[var(--color-text-muted)]">{t('storefront.home.showingCount', { count: products.length })}</span>
      <LinkButton to={storePath.search()} variant="outline" size="sm">
        <Icon name="ArrowRight" size={14} />
        <span>{t('storefront.home.viewAll')}</span>
      </LinkButton>
    </div>
  );

  return (
    <div className={`flex flex-col ${sectionGap}`}>
      {template ? (
        <TemplateRenderer
          document={template}
          data={{ products, categories }}
          context={{
            businessName,
            contact,
            policies,
            onExplore,
            onCategory,
            titleRef: h1Ref,
            isServices: appearance.templateId === 'services',
            hasAccent: appearance.colors.accent !== null,
            heroVariant,
            categoryVariant,
            featuredGrid,
          }}
        />
      ) : (
        <StoreHomeLayout
          appearance={appearance}
          businessName={businessName}
          categories={categories}
          contact={contact}
          titleRef={h1Ref}
          policies={policies}
          onExplore={onExplore}
          onCategory={onCategory}
          featuredActions={featuredActions}
          renderFeatured={(gridClassName) =>
            products.length === 0 ? (
              <ResultStates
                type="no-results"
                title={t('storefront.home.noProducts')}
                description={t('storefront.home.noProductsDesc')}
              />
            ) : (
              <ProductGrid products={products} priorityCount={4} gridClassName={gridClassName} />
            )
          }
        />
      )}
      <ExtensionSlot slot="home_end" />
    </div>
  );
};
