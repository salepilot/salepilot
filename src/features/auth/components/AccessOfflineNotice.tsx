import { FormAlert } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';

/** Aviso de «sin conexión» de las pantallas de acceso y de Métodos de acceso: el mismo texto y la misma forma en todas. */
export const AccessOfflineNotice = () => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return <FormAlert variant="warning" message={t('errors.offline')} />;
};
