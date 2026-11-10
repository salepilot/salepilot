import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCategories, useStoreConfig } from '@/shared/commerce';
import { useTranslation } from '@/shared/i18n';
import { storePath } from '@/shared/navigation';
import type { StorefrontCategory, StorefrontRenderContext } from '@/shared/storefront-theme';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { HERO_VARIANT } from '@/shared/ui/commerce/templates/StoreHomeLayout';
import { StorefrontPolicyHighlights } from '../components/StorefrontPolicyHighlights';
import { useStoreAppearanceConfig } from './useStoreAppearanceConfig';

export interface StorefrontRenderBase {
  context: StorefrontRenderContext;
  categories: readonly StorefrontCategory[];
}

/**
 * Contexto común de las páginas de sistema con plantilla (colección, búsqueda, carrito y 404): negocio, contacto,
 * resumen legal y navegación. Cada página le suma lo propio (`listingPage`, `titleRef`…) y lo pasa al renderizador.
 */
export const useStorefrontRenderContext = (): StorefrontRenderBase => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const appearance = useStoreAppearanceConfig();
  const { data: config } = useStoreConfig();
  const { data: categories = [] } = useCategories();
  const legal = config?.legalData;

  return useMemo(
    () => ({
      categories,
      context: {
        businessName: config?.businessName || t('storefront.header.title'),
        contact: legal ? { phone: legal.phone, email: legal.supportEmail, address: legal.address } : null,
        policies: <StorefrontPolicyHighlights />,
        onExplore: () => {
          const first = categories[0]?.slug;
          navigate(first ? storePath.category(first) : storePath.search());
        },
        onCategory: (slug: string) => navigate(storePath.category(slug)),
        isServices: appearance.templateId === 'services',
        hasAccent: appearance.colors.accent !== null,
        heroVariant: appearance.heroVariant === 'template' ? HERO_VARIANT[appearance.templateId] : appearance.heroVariant,
        categoryVariant: appearance.templateId === 'essential' ? 'tile' : 'chip',
        featuredGrid: RESPONSIVE_GRID.storeCatalog,
      },
    }),
    [appearance, categories, config?.businessName, legal, navigate, t],
  );
};
