import { useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatDateTime } from '@/shared/i18n/formatters';
import { Button, Icon, NoticeBar } from '@/shared/ui';
import { useAuth } from '../model/AuthContext';
import { useImpersonation } from '../model/impersonationSession';

/** Cada cuánto se revisa si la suplantación venció (el servidor la corta de todos modos con 401). */
const TICK_MS = 15_000;

/**
 * Banner persistente de la suplantación: no se puede cerrar ni ocultar mientras dure. Dice el modo, hasta cuándo y ofrece
 * salir. Al vencer, la sesión termina aquí también (el servidor ya devuelve 401). Solo existe en una sesión suplantada.
 */
export const ImpersonationBanner = () => {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const info = useImpersonation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!info) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [info]);

  useEffect(() => {
    if (info && Date.parse(info.expiresAt) <= now) void logout();
  }, [info, now, logout]);

  if (!info) return null;
  return (
    <NoticeBar
      tone="warning"
      role="status"
      icon={<Icon name="Eye" size="sm" />}
      message={t(info.mode === 'read_only' ? 'auth.impersonation.bannerReadOnly' : 'auth.impersonation.bannerReadWrite', {
        until: formatDateTime(info.expiresAt, { dateStyle: undefined }),
      })}
      action={
        <Button type="button" variant="outline" size="sm" onClick={() => void logout()}>
          <Icon name="LogOut" size="sm" />
          {t('auth.impersonation.exit')}
        </Button>
      }
    />
  );
};
