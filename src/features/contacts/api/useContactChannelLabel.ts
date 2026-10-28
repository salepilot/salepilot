import { useTranslation } from '@/shared/i18n';
import { CONTACT_CHANNEL_LABEL } from './contacts.constants';

/** Devuelve la etiqueta traducida del canal; si el servidor trae un canal nuevo, lo muestra tal cual. */
export const useContactChannelLabel = (): ((channel: string) => string) => {
  const { t } = useTranslation();
  return (channel) => {
    const key = CONTACT_CHANNEL_LABEL[channel];
    return key ? t(key) : channel;
  };
};
