import React, { useState } from 'react';
import { ExternalLink, ShieldAlert, Store } from 'lucide-react';
import { ApiError } from '@/shared/api';
import { Badge, Button, Card, Dialog, ErrorState, Skeleton } from '@/shared/ui';
import { safeExternalUrl } from '@/shared/commerce/policies';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import { ReadinessChecklist } from '../components/ReadinessChecklist';
import { BrandingSection } from '../components/BrandingSection';
import { StoreSettingsForm } from '../components/StoreSettingsForm';
import { PUBLISH_BLOCKED_ID } from '../api/storeSettings.constants';
import { usePublishStore, useStoreSettings, useUnpublishStore } from '../api/useStoreSettings';

type PendingAction = 'publish' | 'unpublish' | null;

export const StoreSettingsPage: React.FC = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { data: settings, isLoading, error, refetch } = useStoreSettings();
  const publish = usePublishStore();
  const unpublish = useUnpublishStore();
  const [pending, setPending] = useState<PendingAction>(null);

  const canEdit = user?.role === 'owner' || user?.role === 'admin';

  const confirm = async () => {
    const action = pending;
    setPending(null);
    try {
      if (action === 'publish') await publish.mutateAsync();
      if (action === 'unpublish') await unpublish.mutateAsync();
    } catch {
      // El error queda en publish.error / unpublish.error y se muestra en pantalla.
    }
  };

  const actionError = publish.error ?? unpublish.error;
  const notReady = actionError instanceof ApiError && actionError.code === 'store_not_ready';

  const heading = (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-black text-[var(--color-text)] flex items-center gap-2">
          <Store aria-hidden="true" className="w-7 h-7 text-[var(--color-primary)]" />
          {t('storeSettings.title')}
        </h1>
        <p className="text-sm text-[var(--color-text-muted)] mt-1">{t('storeSettings.subtitle')}</p>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto" role="status" aria-busy="true">
        {heading}
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        {heading}
        <ErrorState
          title={t('storeSettings.loadError')}
          message={t('storeSettings.loadErrorMessage')}
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const isPublished = settings.status === 'published';
  const isSuspended = settings.status === 'suspended';
  const publicUrl = safeExternalUrl(settings.publicUrl);
  const statusLabel = isPublished
    ? t('storeSettings.status.published')
    : isSuspended
      ? t('storeSettings.status.suspended')
      : t('storeSettings.status.draft');

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {heading}

      {!canEdit && (
        <div role="note" className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center gap-3 text-amber-800 text-sm">
          <ShieldAlert aria-hidden="true" className="w-5 h-5 shrink-0 text-amber-600" />
          <span>{t('storeSettings.readOnly')}</span>
        </div>
      )}

      <Card className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
              {t('storeSettings.publicationState')}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-lg text-[var(--color-text)]">{settings.legalData.companyName}</span>
              <Badge variant={isPublished ? 'success' : 'warning'}>{statusLabel}</Badge>
            </div>
            {isSuspended && settings.suspendedReason && (
              <p className="text-sm text-[var(--color-danger)]">{settings.suspendedReason}</p>
            )}
            {publicUrl && (
              <p className="text-xs text-[var(--color-text-muted)] break-all">
                {t('storeSettings.publicUrl')}{' '}
                <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] font-bold underline">
                  {publicUrl}
                  <span className="sr-only"> {t('storefront.footer.opensInNewTab')}</span>
                </a>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            {publicUrl && (
              <a
                href={publicUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 sm:flex-none min-h-[44px] items-center justify-center gap-2 px-4 border border-[var(--color-border)] rounded-xl text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]"
              >
                <ExternalLink aria-hidden="true" className="w-4 h-4" />
                <span>{t('storeSettings.viewStore')}</span>
              </a>
            )}
            {canEdit && !isSuspended && (isPublished ? (
              <Button variant="outline" onClick={() => setPending('unpublish')} isLoading={unpublish.isPending} className="flex-1 sm:flex-none">
                {t('storeSettings.unpublish')}
              </Button>
            ) : (
              <Button
                variant="primary"
                onClick={() => setPending('publish')}
                isLoading={publish.isPending}
                disabled={!settings.readiness.isReady}
                aria-describedby={settings.readiness.isReady ? undefined : PUBLISH_BLOCKED_ID}
                className="flex-1 sm:flex-none"
              >
                {t('storeSettings.publish')}
              </Button>
            ))}
          </div>
        </div>

        {canEdit && !isPublished && !isSuspended && !settings.readiness.isReady && (
          <p id={PUBLISH_BLOCKED_ID} className="text-sm text-[var(--color-text-muted)]">
            {t('storeSettings.publishBlocked')}
          </p>
        )}

        {actionError && (
          <ErrorState
            title={notReady ? t('storeSettings.notReadyTitle') : t('storeSettings.actionError')}
            message={notReady ? t('storeSettings.publishBlocked') : t('storeSettings.actionErrorMessage')}
            error={actionError}
          />
        )}

        <ReadinessChecklist readiness={settings.readiness} />
      </Card>

      {/* Modelo vigente: una tienda por negocio, así que el tenant activo es el store_id. */}
      {user?.tenantId && (
        <Card className="p-6">
          <BrandingSection storeId={user.tenantId} canEdit={canEdit} />
        </Card>
      )}

      <Card className="p-6">
        <StoreSettingsForm settings={settings} canEdit={canEdit} onReload={() => void refetch()} />
      </Card>

      <Dialog
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        title={pending === 'publish' ? t('storeSettings.confirmPublishTitle') : t('storeSettings.confirmUnpublishTitle')}
        description={pending === 'publish' ? t('storeSettings.confirmPublishMessage') : t('storeSettings.confirmUnpublishMessage')}
        maxWidth="sm"
      >
        <div className="flex gap-2 pt-2">
          <Button variant={pending === 'publish' ? 'primary' : 'danger'} className="flex-1" onClick={() => void confirm()}>
            {pending === 'publish' ? t('storeSettings.publish') : t('storeSettings.unpublish')}
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => setPending(null)}>
            {t('storeSettings.cancel')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
