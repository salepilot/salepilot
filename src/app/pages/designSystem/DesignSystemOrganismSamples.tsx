import React, { useState } from 'react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Icon, PaymentCheckoutModal, PlanGateModal, Tabs, TrialBanner, TrialStatus } from '@/shared/ui';
import { CartLines } from '@/shared/ui/commerce/organisms/CartLines';
import { CartSummary } from '@/shared/ui/commerce/organisms/CartSummary';
import { FiltersPanel } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { HeroBanner } from '@/shared/ui/commerce/organisms/HeroBanner';
import { ProductGallery } from '@/shared/ui/commerce/organisms/ProductGallery';
import { SortSelect } from '@/shared/ui/commerce/organisms/SortSelect';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { mapToMoney } from '@/shared/commerce/mappers';
import { useTranslation } from '@/shared/i18n';
import {
  DS_SAMPLE_CART_LINES,
  DS_SAMPLE_FACETS,
  DS_SAMPLE_GALLERY,
  DS_SAMPLE_INITIAL_SORT,
  DS_SAMPLE_TAB_IDS,
} from './organismSamples.constants';
import { DS_SAMPLE_PAYMENT_PLAN } from './storeSamples.constants';
import { DesignSystemStoreOrganismSamples } from './DesignSystemStoreOrganismSamples';

/** Muestras en vivo de organismos del panel y de la tienda: son los componentes reales, no copias. */
export const DesignSystemOrganismSamples: React.FC = () => {
  const { t } = useTranslation();
  const [lines, setLines] = useState(DS_SAMPLE_CART_LINES);
  const [sort, setSort] = useState<string>(DS_SAMPLE_INITIAL_SORT);
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [gateOpen, setGateOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  const subtotal = lines.reduce((total, line) => total + (line.totalPriceCop ?? 0), 0);
  const toggleFilter = (key: string, value: string) =>
    setFilters((current) => {
      const active = current[key] ?? [];
      const next = active.includes(value) ? active.filter((item) => item !== value) : [...active, value];
      return { ...current, [key]: next };
    });
  const activeFilters = Object.fromEntries(Object.entries(filters).filter(([, values]) => values.length > 0));

  return (
    <div className="space-y-8 pt-2">
      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.tabsTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.tabsDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            items={[
              { id: DS_SAMPLE_TAB_IDS.first, label: t('designSystem.organismSamples.tabOne'), content: <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organismSamples.tabOneBody')}</p> },
              { id: DS_SAMPLE_TAB_IDS.second, label: t('designSystem.organismSamples.tabTwo'), content: <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organismSamples.tabTwoBody')}</p> },
            ]}
            defaultTabId={DS_SAMPLE_TAB_IDS.first}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.cartTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.cartDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={`${RESPONSIVE_GRID.split} items-start`}>
            <div className="lg:col-span-2">
              <CartLines
                lines={lines}
                onQuantityChange={(id, quantity) =>
                  setLines((current) => current.map((line) => (line.id === id ? { ...line, quantity, totalPriceCop: (line.unitPriceCop ?? 0) * quantity } : line)))
                }
                onRemove={(id) => setLines((current) => current.filter((line) => line.id !== id))}
              />
            </div>
            <CartSummary subtotal={mapToMoney(subtotal)} total={mapToMoney(subtotal)} onCheckout={() => undefined} />
          </div>
          {lines.length === 0 && (
            <Button variant="outline" size="sm" onClick={() => setLines(DS_SAMPLE_CART_LINES)}>
              <Icon name="RotateCcw" size={14} />
              <span>{t('designSystem.organismSamples.reset')}</span>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.filtersTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.filtersDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SortSelect value={sort} onChange={setSort} />
          <div className="flex">
            <FiltersPanel
              facets={DS_SAMPLE_FACETS}
              activeFilters={activeFilters}
              onFilterChange={toggleFilter}
              onClearFilters={() => setFilters({})}
              isOpen={false}
              onClose={() => undefined}
              resultsCount={24}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.galleryTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.galleryDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="max-w-md">
            <ProductGallery images={DS_SAMPLE_GALLERY} />
          </div>
          <HeroBanner
            headingLevel="h2"
            title={t('designSystem.organismSamples.heroTitle')}
            description={t('designSystem.organismSamples.heroDescription')}
            ctaLabel={t('designSystem.organismSamples.heroCta')}
            onCta={() => undefined}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.gateTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.gateDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="primary" onClick={() => setGateOpen(true)}>
            <Icon name="Sparkles" size={16} />
            <span>{t('designSystem.organismSamples.gateOpen')}</span>
          </Button>
          <PlanGateModal isOpen={gateOpen} onClose={() => setGateOpen(false)} featureName={t('designSystem.organismSamples.gateFeature')} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.paymentTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.paymentDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="primary" onClick={() => setPaymentOpen(true)}>
            <Icon name="CreditCard" size={16} />
            <span>{t('designSystem.organismSamples.paymentOpen')}</span>
          </Button>
          <PaymentCheckoutModal isOpen={paymentOpen} onClose={() => setPaymentOpen(false)} targetPlan={DS_SAMPLE_PAYMENT_PLAN} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('designSystem.organismSamples.trialTitle')}</CardTitle>
          <CardDescription>{t('designSystem.organismSamples.trialDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.organismSamples.trialCard')}</h4>
            <div className="max-w-xs"><TrialStatus variant="card" /></div>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.organismSamples.trialCollapsed')}</h4>
            <div className="w-20"><TrialStatus variant="card" collapsed /></div>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.organismSamples.trialPill')}</h4>
            <div className="[&_*]:!inline-flex"><TrialStatus variant="pill" /></div>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.organismSamples.trialBanner')}</h4>
            <TrialBanner />
            <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.organismSamples.trialBannerHint')}</p>
          </div>
        </CardContent>
      </Card>

      <DesignSystemStoreOrganismSamples />
    </div>
  );
};
