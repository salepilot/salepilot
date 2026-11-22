import { useCallback } from 'react';
import { EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { ErrorState, LoadingRegion } from '@/shared/ui';
import type { SandboxScenarios } from '../api/sandboxSchema';
import { HealthCard } from '../components/HealthCard';
import { ScenariosForm } from '../components/ScenariosForm';
import { useSandboxHealth, useScenarios, useScenariosSave } from '../hooks/useSandbox';

/**
 * Pruebas (Sandbox; patrón 1F «página de configuración con secciones»): salud del sistema + escenarios de la cuenta.
 * Cada sección carga por separado (esqueleto con alto final en la primera carga; recarga con datos visibles = atenuado).
 * Los escenarios nunca tocan datos de producción (lo garantiza el servidor).
 */
const SandboxPage = () => {
  usePageTitle('routeTitles.sandbox');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canUse = can('sandbox:use');
  const health = useSandboxHealth(canUse);
  const scenarios = useScenarios(canUse);
  const { setData } = scenarios;
  const onSaved = useCallback((saved: SandboxScenarios): void => setData(saved), [setData]);
  const save = useScenariosSave(onSaved);

  const forbidden = !canUse || [health.error, scenarios.error].some((error) => error !== null && classifyError(error, online) === 'forbidden');

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.sandbox')} description={t('sandbox.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('sandbox.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <p role="status" aria-live="polite" className="sr-only">
            {health.isRefreshing || scenarios.isRefreshing ? t('sandbox.updating') : ''}
          </p>

          {health.isLoading ? (
            <LoadingRegion>
              <Skeleton className="h-[11rem] rounded-2xl" />
            </LoadingRegion>
          ) : null}
          {health.error !== null && !health.isLoading && !health.isRefreshing ? <ErrorState error={health.error} title={t('sandbox.loadErrorTitle')} onRetry={health.refresh} /> : null}
          {health.data ? <HealthCard health={health.data} isRefreshing={health.isRefreshing} onRefresh={health.refresh} /> : null}

          {scenarios.isLoading ? (
            <LoadingRegion>
              <Skeleton className="h-[26rem] rounded-2xl" />
            </LoadingRegion>
          ) : null}
          {scenarios.error !== null && !scenarios.isLoading && !scenarios.isRefreshing ? (
            <ErrorState error={scenarios.error} title={t('sandbox.loadErrorTitle')} onRetry={scenarios.refresh} />
          ) : null}
          {scenarios.data ? <ScenariosForm key={JSON.stringify(scenarios.data)} scenarios={scenarios.data} state={save} /> : null}
        </>
      )}
    </div>
  );
};

export default SandboxPage;
