import React from 'react';
import { AlertBanner, Card, EmptyState, ErrorState, Icon, Skeleton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useStoreExtensions, useUpdateStoreExtension, type StoreExtensionSlot } from '../api/useStoreExtensions';

const SKELETON_ROWS = 2;

const SLOT_LABELS: Readonly<Record<StoreExtensionSlot, 'storeSettings.extensions.slotHome' | 'storeSettings.extensions.slotProduct' | 'storeSettings.extensions.slotCart'>> = {
  home_end: 'storeSettings.extensions.slotHome',
  product_end: 'storeSettings.extensions.slotProduct',
  cart_end: 'storeSettings.extensions.slotCart',
};

interface ExtensionsSectionProps {
  /** Solo el rol propietario activa o apaga extensiones; los demás las ven. */
  canEdit: boolean;
}

/** Extensiones instaladas por SalePilot: el negocio solo decide cuáles se muestran (se pintan aisladas en la tienda). */
export const ExtensionsSection: React.FC<ExtensionsSectionProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useStoreExtensions();
  const update = useUpdateStoreExtension();

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">{t('common.loading')}</span>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={t('storeSettings.extensions.loadError')}
        message={t('storeSettings.extensions.loadErrorMessage')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('storeSettings.extensions.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.extensions.subtitle')}</p>
      </div>
      {!canEdit && <AlertBanner variant="info" title={t('storeSettings.extensions.ownerOnly')} />}
      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)]">
        <Icon name="ShieldCheck" size={14} className="mt-0.5 shrink-0" />
        <span>{t('storeSettings.extensions.isolation')}</span>
      </p>

      {update.error && (
        <ErrorState title={t('storeSettings.extensions.updateError')} message={t('storeSettings.extensions.updateErrorMessage')} error={update.error} />
      )}

      {data.length === 0 ? (
        <EmptyState
          title={t('storeSettings.extensions.empty')}
          description={t('storeSettings.extensions.emptyMessage')}
          icon={<Icon name="Puzzle" size={24} />}
        />
      ) : (
        <ul className="space-y-3">
          {data.map((extension) => (
            <li key={extension.id}>
              <Card className="space-y-2">
                <Switch
                  label={t('storeSettings.extensions.toggle', { name: extension.name })}
                  description={extension.description}
                  checked={extension.enabled}
                  disabled={!canEdit || (update.isPending && update.variables?.id === extension.id)}
                  onChange={(event) => update.mutate({ id: extension.id, enabled: event.target.checked })}
                />
                <p className="text-xs text-[var(--color-text-muted)]">{t(SLOT_LABELS[extension.slot])}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
