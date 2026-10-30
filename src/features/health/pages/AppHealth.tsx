import React from 'react';
import { RefreshCw, Wifi, WifiOff, Radio, Gauge } from 'lucide-react';
import { Badge, Button, Card, PageShell, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';
import { useRealtime } from '@/shared/realtime';
import { useHealthChecks, type HealthState } from '../api/useHealthChecks';
import { HEALTH_CHECKS, SLOW_THRESHOLD_MS, type HealthCheckKey } from '../api/health.constants';

const SERVICE_LABELS: Record<HealthCheckKey, TranslationKey> = {
  conversations: 'health.serviceConversations',
  channels: 'health.serviceChannels',
  billing: 'health.serviceBilling',
  bot: 'health.serviceBot',
};

const REALTIME_LABELS = {
  connected: 'health.realtimeConnected',
  connecting: 'health.realtimeConnecting',
  reconnecting: 'health.realtimeReconnecting',
  disconnected: 'health.realtimeDisconnected',
} as const satisfies Record<string, TranslationKey>;

const NAVIGATION_ENTRY = 'navigation';
const VARIANT = { neutral: 'neutral', danger: 'danger', warning: 'warning', success: 'success' } as const;

/** Tiempo que tardó en cargar esta pestaña, según el navegador (no es una estimación). */
const pageLoadMs = (): number | null => {
  const [navigation] = performance.getEntriesByType(NAVIGATION_ENTRY);
  return navigation ? Math.round(navigation.duration) : null;
};

export const AppHealth: React.FC = () => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { status: realtimeStatus } = useRealtime();
  const { results, isRunning, rerun } = useHealthChecks();
  const loadMs = pageLoadMs();

  const describe = (state: HealthState) => {
    if (state.status === 'checking') return { label: t('health.checking'), variant: VARIANT.neutral };
    if (state.status === 'error') return { label: t('health.unavailable'), variant: VARIANT.danger };
    return state.latencyMs > SLOW_THRESHOLD_MS
      ? { label: t('health.slow'), variant: VARIANT.warning }
      : { label: t('health.operational'), variant: VARIANT.success };
  };

  return (
    <PageShell title={t('health.title')} description={t('health.description')}>
      <div className="space-y-6 pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Icon icon={isOnline ? Wifi : WifiOff} size="md" variant={isOnline ? 'success' : 'danger'} aria-hidden="true" />
              <div>
                <h2 className="text-xs font-semibold text-[var(--color-text-muted)]">{t('health.connection')}</h2>
                <p className="font-bold text-[var(--color-text)]">{isOnline ? t('health.online') : t('health.offline')}</p>
              </div>
            </div>
            <Badge variant={isOnline ? 'success' : 'danger'}>{isOnline ? t('health.operational') : t('health.unavailable')}</Badge>
          </Card>

          <Card className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Icon icon={Radio} size="md" variant={realtimeStatus === 'connected' ? 'success' : 'warning'} aria-hidden="true" />
              <div>
                <h2 className="text-xs font-semibold text-[var(--color-text-muted)]">{t('health.realtime')}</h2>
                <p className="font-bold text-[var(--color-text)]">{t(REALTIME_LABELS[realtimeStatus])}</p>
              </div>
            </div>
            <Badge variant={realtimeStatus === 'connected' ? 'success' : 'warning'}>
              {realtimeStatus === 'connected' ? t('health.operational') : t('health.degraded')}
            </Badge>
          </Card>

          <Card className="flex items-center gap-3">
            <Icon icon={Gauge} size="md" variant="muted" aria-hidden="true" />
            <div>
              <h2 className="text-xs font-semibold text-[var(--color-text-muted)]">{t('health.pageLoad')}</h2>
              <p className="font-bold text-[var(--color-text)]">{loadMs === null ? t('health.noData') : `${loadMs} ms`}</p>
            </div>
          </Card>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t('health.servicesTitle')}</h2>
            <Button variant="outline" size="sm" onClick={() => void rerun()} isLoading={isRunning}>
              <Icon icon={RefreshCw} size="xs" aria-hidden="true" /> <span>{t('health.recheck')}</span>
            </Button>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">{t('health.servicesNote')}</p>

          <div className="overflow-x-auto" aria-live="polite">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('health.colService')}</TableHead>
                  <TableHead>{t('health.colStatus')}</TableHead>
                  <TableHead>{t('health.colLatency')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {HEALTH_CHECKS.map((key) => {
                  const state = results[key];
                  const info = describe(state);
                  return (
                    <TableRow key={key}>
                      <TableCell className="font-semibold text-[var(--color-text)]">{t(SERVICE_LABELS[key])}</TableCell>
                      <TableCell>
                        <Badge variant={info.variant}>{info.label}</Badge>
                        {state.status === 'error' && state.requestId && (
                          <span className="block mt-1 font-mono text-[10px] text-[var(--color-text-muted)]">
                            {t('errors.requestId')}: {state.requestId}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {state.status === 'checking' ? t('health.noData') : `${state.latencyMs} ms`}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </PageShell>
  );
};
