import React, { useCallback, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import {
  AlertBanner,
  Button,
  Card,
  Dialog,
  ErrorState,
  Icon,
  LinkButton,
  Skeleton,
  Tabs,
  UnsavedChangesGuard,
  type TabItem,
  PageHeader,
} from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import { useCanEditStore } from '../hooks/useCanEditStore';
import { panelPath } from '@/shared/navigation';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { AppearanceAccessCard } from '../components/appearance/AppearanceAccessCard';
import { LegalSection } from '../components/LegalSection';
import { PaymentsSection } from '../components/payments/PaymentsSection';
import { PoliciesSection } from '../components/PoliciesSection';
import { ExtensionsSection } from '../components/ExtensionsSection';
import { DeliveryOptionsSection } from '../components/DeliveryOptionsSection';
import { PurchaseRulesSection } from '../components/PurchaseRulesSection';
import { ReadinessChecklist } from '../components/ReadinessChecklist';
import { RutReminder } from '../components/RutReminder';
import { SettingsFormPanel } from '../components/SettingsFormPanel';
import { StoreStatusCard } from '../components/StoreStatusCard';
import { StoreAssistantSection } from '../components/StoreAssistantSection';
import {
  STORE_POLICY_PARAM,
  STORE_TABS,
  STORE_TAB_ORDER,
  STORE_TAB_PARAM,
  type StoreTab,
  type VisibleStoreTab,
} from '../api/storeSettings.constants';
import { usePublishStore, useStoreSettings, useUnpublishStore, type StoreSettings } from '../api/useStoreSettings';
import { useStoreSettingsForm } from '../hooks/useStoreSettingsForm';

type PendingAction = 'publish' | 'unpublish' | null;
type Notice = 'published' | 'unpublished' | null;


const TAB_ICONS: Record<VisibleStoreTab, 'ListChecks' | 'FileText' | 'ScrollText' | 'CreditCard' | 'ShoppingCart' | 'Puzzle'> = {
  summary: 'ListChecks',
  legal: 'FileText',
  policies: 'ScrollText',
  payments: 'CreditCard',
  purchase: 'ShoppingCart',
  extensions: 'Puzzle',
};

const TAB_LABEL_KEYS = {
  summary: 'storeSettings.tabs.summary',
  legal: 'storeSettings.tabs.legal',
  policies: 'storeSettings.tabs.policies',
  payments: 'storeSettings.tabs.payments',
  purchase: 'storeSettings.tabs.purchase',
  extensions: 'storeSettings.tabs.extensions',
} as const;

const PageHeading: React.FC = () => {
  const { t } = useTranslation();
  return (
    <PageHeader
      title={t('storeSettings.title')}
      description={t('storeSettings.subtitle')}
      actions={
        <LinkButton to={panelPath.storeAppearance()} variant="primary">
          <Icon name="Palette" size={16} />
          <span>{t('storeSettings.appearanceAccess.open')}</span>
        </LinkButton>
      }
    />
  );
};

interface StoreSettingsContentProps {
  settings: StoreSettings;
  onReload: () => void;
}

const StoreSettingsContent: React.FC<StoreSettingsContentProps> = ({ settings, onReload }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const publish = usePublishStore();
  const unpublish = useUnpublishStore();
  const [pending, setPending] = useState<PendingAction>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const canEdit = useCanEditStore();
  const activeTab =
    STORE_TAB_ORDER.find((tab) => tab === searchParams.get(STORE_TAB_PARAM)) ??
    (searchParams.get(STORE_POLICY_PARAM) ? STORE_TABS.policies : STORE_TABS.summary);

  const goToTab = useCallback(
    (tab: StoreTab) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (tab === STORE_TABS.summary) next.delete(STORE_TAB_PARAM);
          else next.set(STORE_TAB_PARAM, tab);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const state = useStoreSettingsForm(settings, goToTab);

  // La apariencia pasó a su propio editor a pantalla completa; los enlaces antiguos siguen funcionando.
  const isLegacyAppearanceTab = searchParams.get(STORE_TAB_PARAM) === STORE_TABS.appearance;
  if (isLegacyAppearanceTab) return <Navigate to={panelPath.storeAppearance()} replace />;

  const confirm = async () => {
    if (!pending) return;
    setIsConfirming(true);
    setNotice(null);
    try {
      if (pending === 'publish') await publish.mutateAsync();
      if (pending === 'unpublish') await unpublish.mutateAsync();
      setNotice(pending === 'publish' ? 'published' : 'unpublished');
    } catch {
      // El error queda en publish.error / unpublish.error y se muestra en pantalla.
    } finally {
      setPending(null);
      setIsConfirming(false);
    }
  };

  const actionError = publish.error ?? unpublish.error;
  const notReady = actionError instanceof ApiError && actionError.code === 'store_not_ready';

  const formPanel = (content: React.ReactNode) => (
    <SettingsFormPanel state={state} canEdit={canEdit} onReload={onReload}>
      {content}
    </SettingsFormPanel>
  );

  const contentByTab: Record<VisibleStoreTab, React.ReactNode> = {
    summary: (
      <div className="space-y-6">
        <RutReminder settings={settings} canEdit={canEdit} />
        <Card>
          <ReadinessChecklist readiness={settings.readiness} />
        </Card>
        <AppearanceAccessCard settings={settings} />
      </div>
    ),
    legal: formPanel(<LegalSection form={state.form} rut={state.rut} rutInputRef={state.rutInputRef} canEdit={canEdit} />),
    policies: <PoliciesSection state={state} settings={settings} canEdit={canEdit} onReload={onReload} />,
    payments: <PaymentsSection canManageProviders={user?.role === 'owner'} canEditManual={canEdit} />,
    purchase: (
      <div className="space-y-6">
        <DeliveryOptionsSection canEdit={canEdit} />
        <PurchaseRulesSection canEdit={user?.role === 'owner'} />
        {formPanel(<StoreAssistantSection form={state.form} />)}
      </div>
    ),
    extensions: <ExtensionsSection canEdit={user?.role === 'owner'} />,
  };

  const tabItems: TabItem[] = STORE_TAB_ORDER.map((tab) => ({
    id: tab,
    label: t(TAB_LABEL_KEYS[tab]),
    icon: <Icon name={TAB_ICONS[tab]} size={16} />,
    content: contentByTab[tab],
  }));

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
      <PageHeading />

      {!canEdit && <AlertBanner variant="warning" title={t('storeSettings.readOnly')} />}

      <StoreStatusCard
        settings={settings}
        canEdit={canEdit}
        isFormDirty={state.isDirty}
        isPublishing={publish.isPending}
        isUnpublishing={unpublish.isPending}
        onPublish={() => setPending('publish')}
        onUnpublish={() => setPending('unpublish')}
      />

      {actionError && (
        <ErrorState
          title={notReady ? t('storeSettings.notReadyTitle') : t('storeSettings.actionError')}
          message={notReady ? t('storeSettings.publishBlocked') : t('storeSettings.actionErrorMessage')}
          error={actionError}
        />
      )}

      {notice && !actionError && (
        <p role="status" className="text-sm font-medium text-[var(--color-success-text)]">
          {t(notice === 'published' ? 'storeSettings.published' : 'storeSettings.unpublished')}
        </p>
      )}

      <Tabs items={tabItems} activeTabId={activeTab} onChange={(id) => goToTab(STORE_TAB_ORDER.find((tab) => tab === id) ?? STORE_TABS.summary)} />

      {canEdit && <UnsavedChangesGuard isDirty={state.isDirty} onDiscard={state.discard} onSave={() => void state.submit()} isSaving={state.isSaving} />}

      <Dialog
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        title={pending === 'publish' ? t('storeSettings.confirmPublishTitle') : t('storeSettings.confirmUnpublishTitle')}
        description={pending === 'publish' ? t('storeSettings.confirmPublishMessage') : t('storeSettings.confirmUnpublishMessage')}
        maxWidth="sm"
        dismissible={pending === 'publish'}
      >
        <div className="flex gap-2 pt-2">
          <Button
            variant={pending === 'publish' ? 'primary' : 'danger'}
            className="flex-1"
            onClick={() => void confirm()}
            isLoading={isConfirming}
            disabled={isConfirming}
          >
            <Icon name={pending === 'publish' ? 'Upload' : 'EyeOff'} size={16} />
            <span>{pending === 'publish' ? t('storeSettings.publish') : t('storeSettings.unpublish')}</span>
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => setPending(null)} disabled={isConfirming}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.cancel')}</span>
          </Button>
        </div>
      </Dialog>

    </div>
  );
};

export const StoreSettingsPage: React.FC = () => {
  const { data: settings, isLoading, error, refetch } = useStoreSettings();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`} role="status" aria-busy="true">
        <PageHeading />
        <Skeleton className="h-11 w-full rounded-xl sm:w-96" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.wide} space-y-6 pb-20`}>
        <PageHeading />
        <ErrorState
          title={t('storeSettings.loadError')}
          message={t('storeSettings.loadErrorMessage')}
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return <StoreSettingsContent settings={settings} onReload={() => void refetch()} />;
};
