import { useNavigate } from 'react-router-dom';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { CP_PATHS } from '../router/routes.constants';

/** Sin permiso: estado de 1F. Mismo texto para la guarda de la UI y para un 403 del servidor. */
export const ForbiddenPage = () => {
  const navigate = useNavigate();
  usePageTitle('routeTitles.forbidden');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('forbidden.title')} />
      <EmptyState
        title={t('forbidden.emptyTitle')}
        description={t('forbidden.body')}
        icon={<Icon name="Lock" size="lg" />}
        actionLabel={t('forbidden.action')}
        actionIcon={<Icon name="House" size="sm" />}
        onAction={() => navigate(CP_PATHS.home)}
      />
    </div>
  );
};
