import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { storePath } from '@/shared/navigation';
import { usePreviewMode, useProducts, useStoreConfig } from '@/shared/commerce';
import { Icon, LinkButton, Skeleton } from '@/shared/ui';
import { analytics } from '@/shared/analytics';
import { STORE_EVENTS } from '@/shared/analytics/events.constants';
import { ProductImage } from '@/shared/ui/commerce/atoms/ProductImage';
import { AvailabilityBadge } from '@/shared/ui/commerce/atoms/AvailabilityBadge';
import { Price } from '@/shared/ui/commerce/atoms/Price';
import { BannersBlock } from '@/shared/ui/commerce/organisms/BannersBlock';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { StoryBlock } from '@/shared/ui/commerce/organisms/StoryBlock';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import type { StoreSectionKey } from '@/shared/storefront-theme';
import { useStoreAppearanceConfig } from '../hooks/useStoreAppearanceConfig';
import { ExtensionSlot } from '../components/ExtensionSlot';
import { StorefrontPolicyHighlights } from '../components/StorefrontPolicyHighlights';
import type { StorefrontProductSummary } from '../model/storefrontTemplates';
import { MONOPRODUCT_LIST_NAME } from '../hooks/store.constants';

export const MonoproductHeroTemplate: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isPreview = usePreviewMode();
  const appearance = useStoreAppearanceConfig();
  const { data: config } = useStoreConfig();
  const { data, isLoading, error, refetch } = useProducts({ sort: 'popular' });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const product: StorefrontProductSummary | undefined =
    data?.items.find((item) => item.isAvailable) ?? data?.items[0];

  useEffect(() => {
    document.title = `${config?.businessName || t('storefront.header.title')} - ${product?.name || t('storefront.home.heroTitle')}`;
    if (!isPreview && !isLoading && product) headingRef.current?.focus({ preventScroll: true });
  }, [config?.businessName, isLoading, isPreview, product, t]);

  useEffect(() => {
    if (!isPreview && product) analytics.track(STORE_EVENTS.viewItemList, { list_name: MONOPRODUCT_LIST_NAME });
  }, [isPreview, product]);

  if (isLoading) {
    return (
      <div className="space-y-10" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <div className={`${RESPONSIVE_GRID.detail} items-center gap-8`}>
          <Skeleton className="aspect-[4/3] w-full rounded-3xl" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-4/5 rounded-xl" />
            <Skeleton className="h-6 w-2/3 rounded-xl" />
            <Skeleton className="h-12 w-40 rounded-xl" />
            <Skeleton className="h-12 w-48 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <ResultStates
        type="error"
        title={t('storefront.home.catalogLoadError')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  if (!product) {
    return (
      <ResultStates
        type="no-results"
        title={t('storefront.home.catalogNoProducts')}
        description={t('storefront.home.catalogNoProductsDesc')}
        actionLabel={t('storefront.home.catalogEmptyAction')}
        onRetry={() => navigate(storePath.search())}
      />
    );
  }

  const otherProducts = (data?.items ?? []).filter((item) => item.id !== product.id);
  const storyBody = appearance.content.storyBody;
  const hasDiscount = typeof product.previousPriceCop === 'number' && product.previousPriceCop > product.priceCop;
  const hasAccent = appearance.colors.accent !== null;

  const renderSection: Partial<Record<StoreSectionKey, () => React.ReactNode>> = {
    hero: () => (
      <section key="hero" className={`${RESPONSIVE_GRID.detail} items-center gap-6 lg:gap-10`}>
        <Link
          to={storePath.product(product.slug)}
          aria-label={t('storefront.home.openFeaturedProduct', { name: product.name })}
          className="block overflow-hidden rounded-3xl bg-[var(--color-surface-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
        >
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            priority
            aspectRatio="landscape"
            className="rounded-3xl"
          />
        </Link>

        <div className="flex flex-col items-start gap-5">
          <div className="space-y-3">
            {appearance.content.heroTitle && (
              <p className="text-sm font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                {appearance.content.heroTitle}
              </p>
            )}
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] outline-none sm:text-4xl xl:text-5xl"
            >
              {product.name}
            </h1>
            {!product.isAvailable && (
              <AvailabilityBadge status="out_of_stock" />
            )}
            {appearance.content.heroSubtitle && (
              <p className="max-w-2xl text-lg text-[var(--color-text-muted)]">{appearance.content.heroSubtitle}</p>
            )}
          </div>

          <Price
            currentPrice={product.price}
            {...(hasDiscount && product.previousPrice ? { previousPrice: product.previousPrice } : {})}
            className="[&>span:first-child]:text-2xl sm:[&>span:first-child]:text-3xl"
          />

          <LinkButton to={storePath.product(product.slug)} size="lg">
            <span>{product.isBookable && product.isAvailable ? t('storefront.booking.reserve') : t('storefront.home.viewProduct')}</span>
            <Icon name="ArrowRight" size={18} />
          </LinkButton>
        </div>
      </section>
    ),
    banners: () => <BannersBlock key="banners" items={appearance.banners} />,
    story: () =>
      storyBody && (
        <StoryBlock
          key="story"
          title={appearance.content.storyTitle || t('storefront.home.storyTitle')}
          body={storyBody}
          image={appearance.story}
          hasAccent={hasAccent}
        />
      ),
    featured: () =>
      otherProducts.length > 0 && (
        <section key="featured" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-bold text-[var(--color-text)]">{t('storefront.home.moreProducts')}</h2>
            <LinkButton to={storePath.search()} variant="outline" size="sm">
              <span>{t('storefront.home.viewAll')}</span>
              <Icon name="ArrowRight" size={16} />
            </LinkButton>
          </div>
          <ProductGrid products={otherProducts} priorityCount={2} />
        </section>
      ),
    policies: () => <StorefrontPolicyHighlights key="policies" />,
  };

  return (
    <div className="flex flex-col gap-10">
      {appearance.sections
        .filter((section) => section.enabled)
        .map((section) => renderSection[section.key]?.() ?? null)}
      <ExtensionSlot slot="home_end" />
    </div>
  );
};
