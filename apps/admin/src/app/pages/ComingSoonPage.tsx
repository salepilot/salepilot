import { useNavigate } from 'react-router-dom';
import { EmptyState, Icon, PageHeader } from '@salepilot/ui';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { DevOnlyBadge } from '@/shared/ui';
import { CP_PATHS, type CpSection } from '../router/routes.constants';

/** Sección aún sin construir: estado vacío con acción. No inventa datos ni cifras. */
const ComingSoonPage = ({ section }: { section: CpSection }) => {
  const navigate = useNavigate();
  usePageTitle(section.titleKey);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t(section.titleKey)} />
      <div>
        <DevOnlyBadge />
      </div>
      <EmptyState
        title={t('comingSoon.title')}
        description={t('comingSoon.body')}
        icon={<Icon name={section.icon} size="lg" />}
        actionLabel={t('comingSoon.action')}
        actionIcon={<Icon name="House" size="sm" />}
        onAction={() => navigate(CP_PATHS.home)}
      />
    </div>
  );
};

export default ComingSoonPage;
