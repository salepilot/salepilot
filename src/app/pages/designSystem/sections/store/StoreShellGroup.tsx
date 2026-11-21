import React, { useState } from 'react';
import { LegalNotice } from '@/shared/ui/commerce/organisms/LegalNotice';
import { AssistantLauncher } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { CategoryMenu } from '@/shared/ui/commerce/organisms/CategoryMenu';
import { StoreFooter } from '@/shared/ui/commerce/organisms/StoreFooter';
import { StoreHeader } from '@/shared/ui/commerce/organisms/StoreHeader';
import { StoreUnavailableState } from '@/shared/ui/commerce/organisms/StoreUnavailableState';
import { StoreLogo } from '@/shared/ui/commerce/atoms';
import { SearchBox } from '@/shared/ui/commerce/molecules/SearchBox';
import { AssistantAvatar } from '@/shared/ui/commerce/molecules/AssistantAvatar';
import { CookieBanner } from '@/shared/ui/organisms/CookieBanner';
import { CookiePreferencesDialog } from '@/shared/ui/organisms/CookiePreferencesDialog';
import { NO_CONSENT } from '@/shared/consent';
import { Button } from '@/shared/ui/atoms/Button';
import { Icon } from '@/shared/ui/atoms/Icon';
import { StoreAnnouncementBar } from '@/shared/ui/commerce/molecules/StoreAnnouncementBar';
import { useTranslation } from '@/shared/i18n';
import { DS_COMPONENT_TITLES, DS_LAYERS, DS_SAMPLE, DS_SUSPENDED_SELLER } from '../../../designSystemShowcase.constants';
import {
  DS_SAMPLE_ACTIVE_CATEGORY,
  DS_SAMPLE_CART_COUNT,
  DS_SAMPLE_CATEGORIES,
  DS_SAMPLE_STORE_CONFIG,
} from '../../storeSamples.constants';
import { DsBlock, DsGroup, DsSample } from '../../DsBlock';

/** Lo que rodea a toda la tienda: cabecera, menú, búsqueda, pie, aviso legal, asistente y tienda no disponible. */
export const StoreShellGroup: React.FC = () => {
  const { t } = useTranslation();
  const [activeCategory, setActiveCategory] = useState(DS_SAMPLE_ACTIVE_CATEGORY);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [lastSearch, setLastSearch] = useState('');
  const [cookiesOpen, setCookiesOpen] = useState(false);

  return (
    <DsGroup id="store-shell" title={t('designSystem.store.shell.title')} description={t('designSystem.store.shell.description')}>
      <DsBlock
        title={t('designSystem.storeSamples.headerTitle')}
        description={t('designSystem.storeSamples.headerDescription')}
        layers={[DS_LAYERS.organism]}
      >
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
        <DsSample title={t('designSystem.storeSamples.menuHorizontal')}>
          <CategoryMenu categories={DS_SAMPLE_CATEGORIES} activeCategory={activeCategory} onSelect={setActiveCategory} />
        </DsSample>
        <DsSample title={t('designSystem.storeSamples.menuVertical')}>
          <div className="max-w-xs">
            <CategoryMenu categories={DS_SAMPLE_CATEGORIES} activeCategory={activeCategory} onSelect={setActiveCategory} orientation="vertical" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock
        title={DS_COMPONENT_TITLES.announcement}
        description={t('designSystem.storeSamples.announcementDescription')}
        layers={[DS_LAYERS.molecule]}
      >
        <DsSample title={t('designSystem.storeSamples.announcementShort')}>
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
            <StoreAnnouncementBar text={t('designSystem.storeSamples.announcementShortText')} label={t('storefront.announcement.label')} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.storeSamples.announcementLong')}>
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
            <StoreAnnouncementBar text={t('designSystem.storeSamples.announcementLongText')} label={t('storefront.announcement.label')} />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock
        title={t('designSystem.storeSamples.cookiesTitle')}
        description={t('designSystem.storeSamples.cookiesDescription')}
        layers={[DS_LAYERS.organism]}
      >
        <DsSample title={t('designSystem.storeSamples.cookiesBanner')}>
          <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
            <CookieBanner
              placement="inline"
              onAcceptAll={() => undefined}
              onRejectAll={() => undefined}
              onConfigure={() => setCookiesOpen(true)}
            />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.storeSamples.cookiesDialog')}>
          <Button variant="outline" onClick={() => setCookiesOpen(true)}>
            <Icon name="Cookie" size="sm" />
            {t('designSystem.storeSamples.cookiesOpenDialog')}
          </Button>
          <CookiePreferencesDialog
            isOpen={cookiesOpen}
            choices={NO_CONSENT}
            onClose={() => setCookiesOpen(false)}
            onSave={() => setCookiesOpen(false)}
            onAcceptAll={() => setCookiesOpen(false)}
            onRejectAll={() => setCookiesOpen(false)}
          />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.store.shell.identity')} description={t('designSystem.store.shell.identityDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={DS_COMPONENT_TITLES.logoOnly} description={t('designSystem.commerce.storeLogoNote')}>
          <StoreLogo businessName={DS_SAMPLE.businessName} fallbackLabel={DS_SAMPLE.fallbackLabel} />
        </DsSample>
        <DsSample title={t('designSystem.samples.commerce.searchBox')}>
          <div className="max-w-md">
            <SearchBox onSearch={setLastSearch} placeholder={t('designSystem.samples.commerce.searchPlaceholder')} />
          </div>
          {lastSearch && <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.commerce.searchResult', { query: lastSearch })}</p>}
        </DsSample>
      </DsBlock>

      <DsBlock
        title={t('designSystem.storeSamples.footerTitle')}
        description={t('designSystem.storeSamples.footerDescription')}
        layers={[DS_LAYERS.organism]}
      >
        <LegalNotice />
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
          <StoreFooter />
        </div>
      </DsBlock>

      <DsBlock
        title={t('designSystem.storeSamples.assistantTitle')}
        description={t('designSystem.storeSamples.assistantDescription')}
        layers={[DS_LAYERS.organism]}
      >
        <DsSample title={t('designSystem.storeSamples.assistantAvatarTitle')} description={t('designSystem.storeSamples.assistantAvatarDescription')}>
          <div className="flex flex-wrap items-center gap-4">
            <AssistantAvatar />
            <AssistantAvatar size="sm" presence={false} />
          </div>
        </DsSample>
        <AssistantLauncher isOpen={assistantOpen} onClick={() => setAssistantOpen((open) => !open)} />
        <AssistantPanel
          isOpen={assistantOpen}
          onClose={() => setAssistantOpen(false)}
          subtitle={t('designSystem.storeSamples.assistantSubtitle')}
        >
          <p className="p-4 text-sm text-[var(--color-text-muted)]">{t('designSystem.storeSamples.assistantBody')}</p>
        </AssistantPanel>
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.unavailable} description={t('designSystem.commerce.unavailableDescription')} layers={[DS_LAYERS.organism]}>
        <div className="space-y-4">
          <StoreUnavailableState variant="inline" headingLevel="h2" />
          <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.suspendedDescription')}</p>
          <StoreUnavailableState variant="inline" headingLevel="h2" seller={DS_SUSPENDED_SELLER} />
        </div>
      </DsBlock>
    </DsGroup>
  );
};
