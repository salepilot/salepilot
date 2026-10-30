import React from 'react';
import { ChannelTypeIcon } from './channelIcons';
import { ConnectForm, type ConnectOption } from './ConnectForm';
import { Dialog } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useEntitlements } from '@/shared/entitlements';
import { useConnectChannel, type ChannelTypeValue } from '../api/useChannels';
import { CHANNEL_OPTIONS, CHANNEL_TYPES, INSTAGRAM_FEATURE_KEY, redirectToProvider } from '../channels.constants';

interface ConnectChannelDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Cómo se sale hacia el proveedor; por defecto redirige la ventana. Se inyecta en pruebas. */
  navigateTo?: (url: string) => void;
}

export const ConnectChannelBody: React.FC<Pick<ConnectChannelDialogProps, 'onClose' | 'navigateTo'>> = ({ onClose, navigateTo = redirectToProvider }) => {
  const { t } = useTranslation();
  const connect = useConnectChannel();
  const { features } = useEntitlements();

  // Solo guía: si el plan aún no se conoce no se bloquea nada y el servidor decide (402).
  const instagramLocked = features !== undefined && !features[INSTAGRAM_FEATURE_KEY];
  const options: ConnectOption<ChannelTypeValue>[] = CHANNEL_OPTIONS.map((option) => ({
    ...option,
    icon: <ChannelTypeIcon type={option.id} size={18} />,
    locked: option.id === CHANNEL_TYPES.instagram && instagramLocked,
  }));

  return (
    <ConnectForm
      legend={t('settings.connect.chooseChannel')}
      nameLabel={t('settings.connect.channelName')}
      options={options}
      planLimitTitle={t('settings.connect.planLimit')}
      onSubmit={async (type, name) => navigateTo(await connect.mutateAsync({ type, name }))}
      onClose={onClose}
      isPending={connect.isPending}
      error={connect.error}
    />
  );
};

export const ConnectChannelDialog: React.FC<ConnectChannelDialogProps> = ({ isOpen, onClose, navigateTo }) => {
  const { t } = useTranslation();
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('settings.connect.title')} description={t('settings.connect.subtitle')}>
      <ConnectChannelBody onClose={onClose} {...(navigateTo ? { navigateTo } : {})} />
    </Dialog>
  );
};
