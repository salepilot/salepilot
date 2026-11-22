import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DetailHeader, DetailStateView, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useSession } from '@/shared/session';
import { usePageTitle } from '@/shared/navigation';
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

  usePageTitle(`${t(isIntegrations ? 'settings.connect.integrationTitle' : 'settings.connect.title')} · ${t('common.appName')}`);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  if (!canManage) {
    return (
      <DetailStateView
        state="forbidden"
        title={t(isIntegrations ? 'settings.connect.integrationTitle' : 'settings.connect.title')}
        message={t('settings.noPermission')}
        backFallback={backPath}
        backLabel={t('settings.connect.back')}
        headingRef={headingRef}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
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
