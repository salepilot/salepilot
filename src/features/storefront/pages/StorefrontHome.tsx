import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useProducts, useStoreConfig, useCategories, usePreviewMode } from '@/shared/commerce';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { SECTION_GAP, StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { Skeleton, Icon, LinkButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { firstParagraph, policyPath } from '@/shared/commerce/policies';
import { HOME_LIST_NAME, HOME_SKELETON_HERO } from '../hooks/store.constants';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { useNavigate } from 'react-router-dom';

import { useTranslation } from '@/shared/i18n';

export const StorefrontHome: React.FC = () => {
  const { t } = useTranslation();
  const isPreview = usePreviewMode();
  const { data: config } = useStoreConfig();
  const appearance = useStoreAppearanceConfig();
  const { data: categories = [] } = useCategories();
  const { data: productsData, isLoading, error, refetch } = useProducts({ sort: 'popular' });
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = `${config?.businessName || t('storefront.header.title')} - ${t('storefront.home.heroTitle')}`;
    if (isPreview) return;
    h1Ref.current?.focus({ preventScroll: true });
    analytics.track(STORE_EVENTS.viewItemList, { list_name: HOME_LIST_NAME });
  }, [config, isPreview, t]);

  const hasHero = appearance.sections.some((section) => section.key === 'hero' && section.enabled);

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
  const shippingText = config?.policies ? firstParagraph(config.policies.shipping) : '';
  const returnsText = config?.policies ? firstParagraph(config.policies.returns) : '';
  const warrantyText = config?.policies ? firstParagraph(config.policies.warranty) : '';
  const hasPolicyHighlights = Boolean(shippingText || returnsText || warrantyText);
  const legal = config?.legalData;

  // Políticas: solo las que el negocio escribió; nunca un título con el cuerpo vacío.
  const policies = hasPolicyHighlights ? (
    <section key="policies" className={RESPONSIVE_GRID.plans}>
      {shippingText && (
        <PolicyHighlight
          icon={<Icon name="Package" size={24} />}
          title={t('storefront.home.shippingTitle')}
          text={shippingText}
          link={{ to: policyPath('shipping'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
      {returnsText && (
        <PolicyHighlight
          icon={<Icon name="RefreshCw" size={24} />}
          title={t('storefront.home.returnsTitle')}
          text={returnsText}
          link={{ to: policyPath('returns'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
      {warrantyText && (
        <PolicyHighlight
          icon={<Icon name="ShieldCheck" size={24} />}
          title={t('storefront.home.warrantyTitle')}
          text={warrantyText}
          link={{ to: policyPath('warranty'), label: t('storefront.ui.viewPolicy') }}
        />
      )}
    </section>
  ) : null;

  return (
    <div className={`flex flex-col ${SECTION_GAP[appearance.density]}`}>
    <StoreHomeLayout
      appearance={appearance}
      businessName={config?.businessName || t('storefront.home.heroTitle')}
      categories={categories}
      contact={legal ? { phone: legal.phone, email: legal.supportEmail, address: legal.address } : null}
      titleRef={h1Ref}
      policies={policies}
      onExplore={() => {
        const firstCat = categories[0]?.slug;
        navigate(firstCat ? storePath.category(firstCat) : storePath.search());
      }}
      onCategory={(slug) => navigate(storePath.category(slug))}
      featuredActions={
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--color-text-muted)]">{t('storefront.home.showingCount', { count: products.length })}</span>
          <LinkButton to={storePath.search()} variant="outline" size="sm">
            <Icon name="ArrowRight" size={14} />
            <span>{t('storefront.home.viewAll')}</span>
          </LinkButton>
        </div>
      }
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
    <ExtensionSlot slot="home_end" />
    </div>
  );
};
