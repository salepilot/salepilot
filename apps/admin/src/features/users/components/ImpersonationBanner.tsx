import { useCallback, useEffect, useState } from 'react';
import { Button, Icon } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { useResource } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { PANEL_ORIGIN } from '@/shared/config';
import { endImpersonation, fetchCurrentImpersonation, requestHandoffCode } from '../api/usersApi';
import { BLANK_URL, NEW_TAB, PANEL_HANDOFF_PATH } from '../lib/impersonation.constants';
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
  const [opening, setOpening] = useState(false);
  const [openFailed, setOpenFailed] = useState(false);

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

  /**
   * Abre el panel suplantado. La ventana se abre en el clic (sin esperar a la red, para no chocar con el bloqueo de ventanas)
   * y SIN referencia a esta pestaña; el código de un solo uso viaja en el fragmento de la dirección y nunca se guarda aquí.
   */
  const openPanel = useCallback((): void => {
    if (PANEL_ORIGIN === null) return;
    const target = window.open(BLANK_URL, NEW_TAB);
    if (target === null) {
      setOpenFailed(true);
      return;
    }
    target.opener = null;
    setOpening(true);
    setOpenFailed(false);
    requestHandoffCode()
      .then((code) => {
        target.location.href = `${PANEL_ORIGIN}${PANEL_HANDOFF_PATH}#code=${encodeURIComponent(code)}`;
      })
      .catch(() => {
        target.close();
        setOpenFailed(true);
      })
      .finally(() => setOpening(false));
  }, []);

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
          {openFailed ? <span className="text-xs">{t('impersonation.openFailed')}</span> : null}
          {PANEL_ORIGIN !== null ? (
            <Button type="button" size="sm" onClick={openPanel} isLoading={opening} disabled={opening}>
              <Icon name="ExternalLink" size="sm" />
              {t('impersonation.openPanel')}
            </Button>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={end} isLoading={ending} disabled={ending}>
            <Icon name="LogOut" size="sm" />
            {t('impersonation.end')}
          </Button>
        </div>
      </div>
    </div>
  );
};
