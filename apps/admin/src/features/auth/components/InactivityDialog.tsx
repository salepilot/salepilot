import { useEffect, useId, useRef } from 'react';
import { Button, Icon } from '@salepilot/ui';
import { formatCountdown, t } from '@/shared/i18n';
import { useSession } from '../session/SessionContext';

/**
 * Aviso de cierre por inactividad (últimos 2 min). Diálogo modal nativo con `aria-labelledby`: Escape o «Seguir en la
 * sesión» la mantienen; si no hay actividad, se cierra sola. La cuenta atrás se anuncia con `role="timer"` sin interrumpir.
 */
export const InactivityDialog = () => {
  const { inactivityRemaining, keepAlive } = useSession();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const visible = inactivityRemaining !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (visible && !dialog.open) dialog.showModal();
    if (!visible && dialog.open) dialog.close();
  }, [visible]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        keepAlive();
      }}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-[var(--color-text)] shadow-xl"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Icon name="Hourglass" size="lg" variant="primary" />
          <h2 id={titleId} className="text-lg font-semibold">
            {t('session.inactivityWarningTitle')}
          </h2>
        </div>
        <p role="timer" className="text-sm text-[var(--color-text-muted)]">
          {t('session.inactivityWarningBody', { time: formatCountdown(inactivityRemaining ?? 0) })}
        </p>
        <Button onClick={keepAlive} fullWidth>
          <Icon name="Check" size="sm" />
          {t('session.inactivityStay')}
        </Button>
      </div>
    </dialog>
  );
};
