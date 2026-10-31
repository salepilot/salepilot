import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { AssistantLauncher } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { CategoryMenu } from '@/shared/ui/commerce/organisms/CategoryMenu';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
import { commerceKeys } from '@/shared/commerce/queryKeys';
import { storeTenantKey } from '@/shared/commerce/hooks';
import { useTranslation } from '@/shared/i18n';
import { DesignSystemBookingSamples } from './DesignSystemBookingSamples';
import { DesignSystemCommerceSamples } from './DesignSystemCommerceSamples';
import { DesignSystemHomeTemplateSamples } from './DesignSystemHomeTemplateSamples';
import {
  DS_SAMPLE_ACTIVE_CATEGORY,
  DS_SAMPLE_CART_COUNT,
  DS_SAMPLE_CATEGORIES,
  DS_SAMPLE_PRODUCTS,
  DS_SAMPLE_STORE_CONFIG,
} from './storeSamples.constants';

/** Caché propia con la configuración de muestra: el pie y el aviso legal se ven sin depender de la tienda real. */
const createSampleClient = (): QueryClient => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(commerceKeys.storeConfig(storeTenantKey()), DS_SAMPLE_STORE_CONFIG);
  return client;
};

/** Muestras en vivo de los organismos de la tienda: los componentes reales con datos de muestra. */
export const DesignSystemStoreOrganismSamples: React.FC = () => {
  const { t } = useTranslation();
  const [client] = useState(createSampleClient);
  const [activeCategory, setActiveCategory] = useState(DS_SAMPLE_ACTIVE_CATEGORY);
  const [assistantOpen, setAssistantOpen] = useState(false);

  return (
    <QueryClientProvider client={client}>
      <div className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>{t('designSystem.storeSamples.headerTitle')}</CardTitle>
            <CardDescription>{t('designSystem.storeSamples.headerDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
              <StoreHeader
                businessName={DS_SAMPLE_STORE_CONFIG.businessName}
                logoFallbackLabel={DS_SAMPLE_STORE_CONFIG.businessName}
                cartCount={DS_SAMPLE_CART_COUNT}
                categories={DS_SAMPLE_CATEGORIES}
                activeCategory={activeCategory}
                shippingNotice={DS_SAMPLE_STORE_CONFIG.policies.shipping}
                shippingRegionLabel={t('designSystem.storeSamples.shippingRegion')}
                onHome={() => undefined}
                onOpenSearch={() => undefined}
                onSearch={() => undefined}
                onCart={() => undefined}
                onSelectCategory={setActiveCategory}
              />
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.storeSamples.menuHorizontal')}</h4>
              <CategoryMenu categories={DS_SAMPLE_CATEGORIES} activeCategory={activeCategory} onSelect={setActiveCategory} />
            </div>
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.storeSamples.menuVertical')}</h4>
              <div className="max-w-xs">
                <CategoryMenu categories={DS_SAMPLE_CATEGORIES} activeCategory={activeCategory} onSelect={setActiveCategory} orientation="vertical" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('designSystem.storeSamples.gridTitle')}</CardTitle>
            <CardDescription>{t('designSystem.storeSamples.gridDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ProductGrid products={DS_SAMPLE_PRODUCTS} />
          </CardContent>
        </Card>

        <DesignSystemHomeTemplateSamples />

        <DesignSystemBookingSamples />

        <DesignSystemCommerceSamples />

        <Card>
          <CardHeader>
            <CardTitle>{t('designSystem.storeSamples.footerTitle')}</CardTitle>
            <CardDescription>{t('designSystem.storeSamples.footerDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <LegalNotice />
            <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
              <StoreFooter />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('designSystem.storeSamples.assistantTitle')}</CardTitle>
            <CardDescription>{t('designSystem.storeSamples.assistantDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            <AssistantLauncher isOpen={assistantOpen} onClick={() => setAssistantOpen((open) => !open)} />
            <AssistantPanel isOpen={assistantOpen} onClose={() => setAssistantOpen(false)}>
              <p className="p-4 text-sm text-[var(--color-text-muted)]">{t('designSystem.storeSamples.assistantBody')}</p>
            </AssistantPanel>
          </CardContent>
        </Card>
      </div>
    </QueryClientProvider>
  );
};
