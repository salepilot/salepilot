import { useNavigate } from 'react-router-dom';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { CP_PATHS } from '../router/routes.constants';

/** 404 de ruta: distinto de un error de red (ese usa ErrorState). */
export const NotFoundPage = () => {
  const navigate = useNavigate();
  usePageTitle('routeTitles.notFound');
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('notFound.title')} />
      <EmptyState
        title={t('notFound.title')}
        description={t('notFound.body')}
        icon={<Icon name="FileQuestionMark" size="lg" />}
        actionLabel={t('notFound.action')}
        actionIcon={<Icon name="House" size="sm" />}
        onAction={() => navigate(CP_PATHS.home)}
      />
    </div>
  );
};
