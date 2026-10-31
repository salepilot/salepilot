import React, { useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Tabs } from '@/shared/ui';
import { PolicyHighlight } from '@/shared/ui/commerce/molecules/PolicyHighlight';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { StoreHomeLayout } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { STORE_TEMPLATE_IDS, useStoreAppearance, type StoreTemplateId } from '@/shared/storefront-theme';
import { DS_SAMPLE_APPEARANCES, DS_SAMPLE_HOME_CATEGORIES, DS_SAMPLE_HOME_CONTACT } from './homeTemplateSamples.constants';
import { DS_SAMPLE_PRODUCTS, DS_SAMPLE_STORE_CONFIG } from './storeSamples.constants';

/** El mismo cascarón que usa la tienda: aplica color, tipografía y radio solo dentro de este recuadro. */
const TemplatePreview: React.FC<{ templateId: StoreTemplateId }> = ({ templateId }) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const appearance = DS_SAMPLE_APPEARANCES[templateId];
  useStoreAppearance(ref, appearance);

  return (
    <div ref={ref} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-text)] md:p-6">
      <StoreHomeLayout
        appearance={appearance}
        businessName={DS_SAMPLE_STORE_CONFIG.businessName}
        categories={DS_SAMPLE_HOME_CATEGORIES}
        contact={DS_SAMPLE_HOME_CONTACT}
        renderFeatured={(gridClassName) => <ProductGrid products={DS_SAMPLE_PRODUCTS} gridClassName={gridClassName} />}
        policies={
          <PolicyHighlight
            icon={<Icon name="Package" size={24} />}
            title={t('storefront.home.shippingTitle')}
            text={DS_SAMPLE_STORE_CONFIG.policies.shipping}
          />
        }
        onExplore={() => undefined}
        onCategory={() => undefined}
      />
    </div>
  );
};

/** Las tres plantillas del inicio de la tienda con los componentes reales y datos de muestra. */
export const DesignSystemHomeTemplateSamples: React.FC = () => {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.homeTemplates.title')}</CardTitle>
        <CardDescription>{t('designSystem.homeTemplates.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs
          defaultTabId={STORE_TEMPLATE_IDS[0]}
          items={STORE_TEMPLATE_IDS.map((id) => ({
            id,
            label: t(`designSystem.homeTemplates.${id}`),
            content: <TemplatePreview templateId={id} />,
          }))}
        />
      </CardContent>
    </Card>
  );
};
