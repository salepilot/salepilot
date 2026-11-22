import { formatDateTime, t } from '@/shared/i18n';
import type { AuditEntry } from '../api/auditSchema';

/** Quién: rol con nombre legible y el identificador de la cuenta (nunca un correo). */
export const AuditActor = ({ entry }: { entry: AuditEntry }) => (
  <>
    <span className="block truncate font-medium">{t(`roles.${entry.actor.role}`)}</span>
    <span className="block truncate font-mono text-xs text-[var(--color-text-muted)]" title={entry.actor.accountId}>
      {entry.actor.accountId}
    </span>
  </>
);

export const AuditAction = ({ entry }: { entry: AuditEntry }) => (
  <>
    <span className="block break-all font-mono text-xs font-semibold">{entry.action}</span>
    {entry.impersonationId ? <span className="mt-1 block text-xs text-[var(--color-warning-text)]">{t('audit.impersonated')}</span> : null}
  </>
);

export const AuditResource = ({ entry }: { entry: AuditEntry }) => (
  <>
    <span className="block truncate text-sm">{entry.resource.type}</span>
    <span className="block truncate font-mono text-xs text-[var(--color-text-muted)]" title={entry.resource.id}>
      {entry.resource.id}
    </span>
  </>
);

export const AuditDetail = ({ entry }: { entry: AuditEntry }) => (
  <>
    <span className="block break-words text-sm">{entry.summary}</span>
    <span className="mt-1 block break-words text-xs text-[var(--color-text-muted)]">
      {entry.reason ? `${t('audit.reasonLabel')}: ${entry.reason}` : t('audit.noReason')}
    </span>
  </>
);

export const AuditDate = ({ entry }: { entry: AuditEntry }) => <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>;
