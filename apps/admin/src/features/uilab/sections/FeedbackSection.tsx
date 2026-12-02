import { EmptyState, Icon, Skeleton } from '@salepilot/ui';
import { ApiError } from '@/shared/api';
import { t } from '@/shared/i18n';
import { EnvironmentBanner, ErrorState, LoadingRegion, Pill, RoleBadge } from '@/shared/ui';
import { LabBlock } from '../components/LabBlock';
import { LAB_ENVIRONMENTS, LAB_REQUEST_ID, LAB_SAMPLE_ROLES } from '../uilab.constants';

/** Error de servidor de muestra: lleva requestId para ver cómo se muestra (nunca el mensaje crudo). */
const SAMPLE_SERVER_ERROR = new ApiError(500, 'internal_error', 'sample', LAB_REQUEST_ID);

/** Estados y avisos: insignias, rol, entorno, carga, vacío y error con reintento. */
export const FeedbackSection = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="uilab-pills" title={t('uiLab.status.pillsTitle')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.status.pillsHint')}</p>
      <div className="flex flex-wrap gap-2">
        <Pill tone="success" icon="CircleCheck">{t('uiLab.status.toneSuccess')}</Pill>
        <Pill tone="info" icon="Info">{t('uiLab.status.toneInfo')}</Pill>
        <Pill tone="warning" icon="Clock">{t('uiLab.status.toneWarning')}</Pill>
        <Pill tone="danger" icon="Ban">{t('uiLab.status.toneDanger')}</Pill>
        <Pill tone="neutral" icon="Info">{t('uiLab.status.toneNeutral')}</Pill>
      </div>
    </LabBlock>

    <LabBlock id="uilab-roles" title={t('uiLab.status.rolesTitle')}>
      <div className="flex flex-wrap gap-2">
        {LAB_SAMPLE_ROLES.map((role) => (
          <RoleBadge key={role} role={role} />
        ))}
      </div>
    </LabBlock>

    <LabBlock id="uilab-environment" title={t('uiLab.status.environmentTitle')}>
      <div className="flex flex-col gap-2 overflow-hidden rounded-xl border border-[var(--color-border)]">
        {LAB_ENVIRONMENTS.map((environment) => (
          <EnvironmentBanner key={environment} environment={environment} />
        ))}
      </div>
    </LabBlock>

    <LabBlock id="uilab-loading" title={t('uiLab.status.loadingTitle')}>
      <LoadingRegion className="space-y-2">
        <Skeleton className="h-10 rounded-xl" />
        <Skeleton className="h-10 w-2/3 rounded-xl" />
      </LoadingRegion>
    </LabBlock>

    <LabBlock id="uilab-empty" title={t('uiLab.status.emptyTitle')}>
      <EmptyState title={t('uiLab.status.emptyTitle')} description={t('uiLab.status.emptyBody')} icon={<Icon name="Inbox" size="lg" />} />
    </LabBlock>

    <LabBlock id="uilab-error" title={t('uiLab.status.errorTitle')}>
      <ErrorState error={SAMPLE_SERVER_ERROR} title={t('uiLab.status.errorRetry')} onRetry={() => undefined} />
    </LabBlock>
  </div>
);
