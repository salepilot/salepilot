import { t } from '@/shared/i18n';

/** Error del acceso con `role="alert"` (se anuncia al aparecer) y el id de solicitud cuando el servidor lo dio. */
export const AccessAlert = ({ message, requestId }: { message: string; requestId?: string | undefined }) => (
  <div role="alert" className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger-text)]">
    <p>{message}</p>
    {requestId ? <p className="mt-1 break-all font-mono text-xs">{t('access.requestId', { id: requestId })}</p> : null}
  </div>
);
