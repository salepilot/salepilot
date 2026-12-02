import { EmptyState, Icon, PageHeader, RESPONSIVE_GRID } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { HealthPanel } from '../components/HealthPanel';
import { SandboxTenants } from '../components/SandboxTenants';
import { ScenariosForm } from '../components/ScenariosForm';

/**
 * Pruebas (patrón 1F «panel de herramientas»): salud del sistema y escenarios de prueba de la cuenta. Todo exige
 * `sandbox:use`; los escenarios solo afectan al negocio sandbox etiquetado, nunca a datos de producción.
 */
const SandboxPage = () => {
  usePageTitle('routeTitles.sandbox');
  const { can } = useSession();
  const allowed = can('sandbox:use');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.sandbox')} description={t('sandbox.subtitle')} />
      {allowed ? (
        <div className={`${RESPONSIVE_GRID.split} items-start`}>
          <div className="lg:col-span-2">
            <ScenariosForm enabled />
          </div>
          <HealthPanel enabled />
          <div className="lg:col-span-3">
            <SandboxTenants />
          </div>
        </div>
      ) : (
        <EmptyState title={t('sandbox.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      )}
    </div>
  );
};

export default SandboxPage;
