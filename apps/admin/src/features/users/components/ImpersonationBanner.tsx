import { useCallback, useEffect, useState } from 'react';
import { Button, Icon } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { useResource } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { endImpersonation, fetchCurrentImpersonation } from '../api/usersApi';
import { notifyImpersonationChanged, onImpersonationChanged } from '../lib/impersonationEvents';

/**
 * Banner persistente de la suplantación en curso. Lee el estado DEL SERVIDOR (nunca del navegador) al entrar, al volver a
 * la pestaña y cuando se inicia o termina una. «Salir» la termina de inmediato en el servidor. No hace nada si la cuenta
 * no tiene permiso para suplantar: ahí no puede haber una suplantación propia.
 */
export const ImpersonationBanner = () => {
  const { can } = useSession();
  const enabled = can('impersonation:start');
  const { data, error, refresh } = useResource(RESOURCE.impersonation, (signal) => fetchCurrentImpersonation(signal), enabled);
  const [ending, setEnding] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const stopEvents = onImpersonationChanged(refresh);
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopEvents();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, refresh]);

  const end = useCallback((): void => {
    setEnding(true);
    setFailed(false);
    endImpersonation()
      .then(() => notifyImpersonationChanged())
      .catch(() => setFailed(true))
      .finally(() => setEnding(false));
  }, []);

  if (!enabled || error !== null || data === null || data === undefined) return null;
  return (
    <div role="status" className="border-b border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] px-4 py-2 text-sm text-[var(--color-warning-text)]">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-start gap-2">
          <Icon name="Eye" size="sm" className="mt-0.5 shrink-0" />
          <span className="break-words">
            {t('impersonation.banner', { mode: t(`impersonation.mode.${data.mode}`), until: formatDateTime(data.expiresAt, { dateStyle: undefined }) })}
          </span>
        </p>
        <div className="flex items-center gap-2">
          {failed ? <span className="text-xs">{t('impersonation.endFailed')}</span> : null}
          <Button type="button" size="sm" variant="outline" onClick={end} isLoading={ending} disabled={ending}>
            <Icon name="LogOut" size="sm" />
            {t('impersonation.end')}
          </Button>
        </div>
      </div>
    </div>
  );
};
