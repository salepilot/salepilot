import { Icon, Skeleton } from '@salepilot/ui';
import { useResource } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { LIMIT_LABEL_KEYS } from '@/shared/lib/planLabels';
import { ErrorState, LoadingRegion, Pill, type PillTone } from '@/shared/ui';
import { fetchTenantOverview, type TenantOverview } from '../api/overviewApi';

const CHANNEL_TONE: Record<TenantOverview['channels'][number]['status'], { tone: PillTone; icon: 'CircleCheck' | 'TriangleAlert' | 'Ban' }> = {
  connected: { tone: 'success', icon: 'CircleCheck' },
  needs_attention: { tone: 'warning', icon: 'TriangleAlert' },
  disconnected: { tone: 'neutral', icon: 'Ban' },
};

const INTEGRATION_TONE: Record<TenantOverview['integrations'][number]['status'], { tone: PillTone; icon: 'CircleCheck' | 'RefreshCw' | 'CircleAlert' | 'Ban' }> = {
  connected: { tone: 'success', icon: 'CircleCheck' },
  syncing: { tone: 'info', icon: 'RefreshCw' },
  sync_error: { tone: 'danger', icon: 'CircleAlert' },
  disconnected: { tone: 'neutral', icon: 'Ban' },
};

const STORE_TONE: Record<TenantOverview['store']['status'], PillTone> = { none: 'neutral', draft: 'info', published: 'success', suspended: 'danger' };

const Section = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
  <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
    <h3 id={id} className="text-sm font-semibold text-[var(--color-text-muted)]">
      {title}
    </h3>
    {children}
  </section>
);

const Overview = ({ data }: { data: TenantOverview }) => {
  const usage = Object.keys(data.usage.limits);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Section id="tov-channels" title={t('tenantOverview.channelsTitle')}>
        {data.channels.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('tenantOverview.channelsEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.channels.map((channel) => {
              const style = CHANNEL_TONE[channel.status];
              return (
                <li key={`${channel.type}:${channel.connectedAt}`} className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--color-border)] p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold">{t(`tenantOverview.channelTypes.${channel.type}`)}</span>
                    <Pill tone={style.tone} icon={style.icon}>
                      {t(`tenantOverview.channelStatus.${channel.status}`)}
                    </Pill>
                    {channel.statusReason ? (
                      <Pill tone="warning" icon="Clock">
                        {t(`tenantOverview.channelReason.${channel.statusReason}`)}
                      </Pill>
                    ) : null}
                  </div>
                  {channel.lastSyncAt ? <p className="text-xs text-[var(--color-text-muted)]">{t('tenantOverview.lastSync', { at: formatDateTime(channel.lastSyncAt) })}</p> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section id="tov-store" title={t('tenantOverview.storeTitle')}>
        <div>
          <Pill tone={STORE_TONE[data.store.status]} icon="Store">
            {t(`tenantOverview.storeStatus.${data.store.status}`)}
          </Pill>
        </div>
      </Section>
      <Section id="tov-integrations" title={t('tenantOverview.integrationsTitle')}>
        {data.integrations.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">{t('tenantOverview.integrationsEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.integrations.map((integration) => {
              const style = INTEGRATION_TONE[integration.status];
              return (
                <li key={`${integration.provider}:${integration.status}`} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-[var(--color-border)] p-3">
                  <span className="break-all text-sm font-semibold">{integration.provider}</span>
                  <Pill tone={style.tone} icon={style.icon}>
                    {t(`tenantOverview.integrationStatus.${integration.status}`)}
                  </Pill>
                  {integration.lastErrorCode ? <span className="break-all font-mono text-xs text-[var(--color-danger-text)]">{integration.lastErrorCode}</span> : null}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section id="tov-usage" title={t('tenantOverview.usageTitle')}>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {usage.map((key) => {
            const label = LIMIT_LABEL_KEYS[key];
            return (
              <div key={key} className="min-w-0 rounded-xl border border-[var(--color-border)] p-3">
                <dt className="text-xs text-[var(--color-text-muted)]">{label ? t(label) : key}</dt>
                <dd className="text-sm font-semibold">{t('tenantOverview.usageOf', { used: formatNumber(data.usage.used[key] ?? 0), limit: formatNumber(data.usage.limits[key] ?? 0) })}</dd>
              </div>
            );
          })}
        </dl>
      </Section>
      <div className="lg:col-span-2">
        <Section id="tov-audit" title={t('tenantOverview.auditTitle')}>
          {data.recentAudit.length === 0 ? (
            <p className="text-sm text-[var(--color-text-muted)]">{t('tenantOverview.auditEmpty')}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {data.recentAudit.map((entry) => (
                <li key={entry.id} className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-[var(--color-border)] p-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-all font-mono text-xs font-semibold">{entry.action}</span>
                    <span className="break-words">{entry.summary}</span>
                  </span>
                  <span className="shrink-0 text-xs text-[var(--color-text-muted)]">{formatDateTime(entry.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  );
};

/**
 * Operación del negocio dentro de su ficha: canales y su estado, tienda, integraciones, uso frente al cupo y los últimos
 * eventos de auditoría. Solo estados y conteos: nunca datos de clientes finales ni credenciales.
 */
export const TenantOverviewPanel = ({ tenantId }: { tenantId: string }) => {
  const { data, error, isLoading, refresh } = useResource(`${RESOURCE.tenantOverview}:${tenantId}`, (signal) => fetchTenantOverview(tenantId, signal));
  return (
    <section aria-labelledby="tenant-overview-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
      <h2 id="tenant-overview-title" className="flex items-center gap-2 text-base font-semibold">
        <Icon name="Activity" size="sm" />
        {t('tenantOverview.title')}
      </h2>
      {isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-48 rounded-xl" />
        </LoadingRegion>
      ) : null}
      {error !== null && !isLoading ? <ErrorState error={error} title={t('tenantOverview.loadErrorTitle')} onRetry={refresh} /> : null}
      {data ? <Overview data={data} /> : null}
    </section>
  );
};
