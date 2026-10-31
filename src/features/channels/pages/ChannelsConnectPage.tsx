import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BackButton, DetailHeader, Card, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { ConnectChannelBody } from '../components/ConnectChannelDialog';
import { ConnectIntegrationBody } from '../components/ConnectIntegrationDialog';
import { CHANNEL_TABS, CHANNEL_TAB_PARAM } from '../channels.constants';
import { CHANNELS_PATH } from './channels.paths';

/** Alta de canal o integración como página propia (Page-level Master-Detail). */
export const ChannelsConnectPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const [searchParams] = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const activeTab = searchParams.get(CHANNEL_TAB_PARAM) === CHANNEL_TABS.integrations
    ? CHANNEL_TABS.integrations
    : CHANNEL_TABS.channels;
  const isIntegrations = activeTab === CHANNEL_TABS.integrations;
  const canManage = can(user?.role, 'channels:write');
  const backPath = isIntegrations ? `${CHANNELS_PATH}?${CHANNEL_TAB_PARAM}=${CHANNEL_TABS.integrations}` : CHANNELS_PATH;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    document.title = `${t(isIntegrations ? 'settings.connect.integrationTitle' : 'settings.connect.title')} · ${t('common.appName')}`;
  }, [isIntegrations, t]);

  if (!canManage) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('settings.noPermission')}
        </h1>
        <BackButton fallback={backPath} label={t('settings.connect.back')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        icon={<Icon name={isIntegrations ? 'Unplug' : 'Cable'} size={24} className="text-[var(--color-primary)]" />}
        title={t(isIntegrations ? 'settings.connect.integrationTitle' : 'settings.connect.title')}
        backFallback={backPath}
        backLabel={t('settings.connect.back')}
        subtitle={t(isIntegrations ? 'settings.connect.integrationSubtitle' : 'settings.connect.subtitle')}
      />

      <Card className="p-5">
        {isIntegrations ? (
          <ConnectIntegrationBody onClose={() => navigate(backPath)} />
        ) : (
          <ConnectChannelBody onClose={() => navigate(backPath)} />
        )}
      </Card>
    </div>
  );
};
