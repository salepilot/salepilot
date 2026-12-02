import { RESPONSIVE_GRID } from '@salepilot/ui';
import { formatDateTime, t, type TranslationKey } from '@/shared/i18n';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import { AUDIT_ACTIONS, type AuditAction } from '../lib/auditParams';
import type { AuditEntry } from '../api/auditApi';

const isKnownAction = (action: string): action is AuditAction => AUDIT_ACTIONS.some((known) => known === action);

const ACTION_KEYS: Record<AuditAction, TranslationKey> = {
  'auth.login': 'audit.actions.authLogin',
  'auth.logout': 'audit.actions.authLogout',
  'auth.refresh_reuse': 'audit.actions.authRefreshReuse',
  'cp_account.role_set': 'audit.actions.accountRoleSet',
  'tenant.suspend': 'audit.actions.tenantSuspend',
  'tenant.activate': 'audit.actions.tenantActivate',
  'user.role_change': 'audit.actions.userRoleChange',
  'user.invite': 'audit.actions.userInvite',
  'user.reset_access': 'audit.actions.userResetAccess',
  'impersonation.start': 'audit.actions.impersonationStart',
  'impersonation.end': 'audit.actions.impersonationEnd',
  'flag.set': 'audit.actions.flagSet',
  'sandbox.scenarios_set': 'audit.actions.sandboxScenariosSet',
  'design.publish': 'audit.actions.designPublish',
  'design.rollback': 'audit.actions.designRollback',
  'impersonation.handoff': 'audit.actions.impersonationHandoff',
  'impersonation.open': 'audit.actions.impersonationOpen',
  'pricing.set': 'audit.actions.pricingSet',
  'promotion.create': 'audit.actions.promotionCreate',
  'promotion.update': 'audit.actions.promotionUpdate',
  'promotion.deactivate': 'audit.actions.promotionDeactivate',
  'banner.create': 'audit.actions.bannerCreate',
  'banner.update': 'audit.actions.bannerUpdate',
  'banner.deactivate': 'audit.actions.bannerDeactivate',
  'billing.trial_extend': 'audit.actions.billingTrialExtend',
  'billing.plan_set': 'audit.actions.billingPlanSet',
  'billing.quota_grant': 'audit.actions.billingQuotaGrant',
  'billing.quota_revoke': 'audit.actions.billingQuotaRevoke',
};

/** Texto de una acción registrada; una que la interfaz no conoce se muestra tal cual en vez de inventar un nombre. */
export const actionLabel = (action: string): string => (isKnownAction(action) ? t(ACTION_KEYS[action]) : action);

/** Huella corta: los 12 primeros caracteres del hash encadenado. Basta para citar un registro; el completo va en `title`. */
const shortHash = (hash: string): string => hash.slice(0, 12);

const resourceLabel = (entry: AuditEntry): string => `${entry.resource.type} · ${entry.resource.id}`;

export const AuditTable = ({ entries }: { entries: readonly AuditEntry[] }) => (
  <Table aria-label={t('audit.tableLabel')}>
    <TableHeader>
      <TableRow>
        <TableHead className="w-[12%]">{t('audit.columns.at')}</TableHead>
        <TableHead className="w-[16%]">{t('audit.columns.action')}</TableHead>
        <TableHead className="w-[12%]">{t('audit.columns.actor')}</TableHead>
        <TableHead className="w-[18%]">{t('audit.columns.resource')}</TableHead>
        <TableHead>{t('audit.columns.summary')}</TableHead>
        <TableHead className="w-[10%]">{t('audit.columns.hash')}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {entries.map((entry) => (
        <TableRow key={entry.id}>
          <TableRowHeader className="whitespace-normal break-words text-xs font-normal text-[var(--color-text-muted)]">{formatDateTime(entry.at)}</TableRowHeader>
          <TableCell className="break-words font-medium">{actionLabel(entry.action)}</TableCell>
          <TableCell className="break-words">{t(`roles.${entry.actor.role}`)}</TableCell>
          <TableCell className="break-all text-xs text-[var(--color-text-muted)]">{resourceLabel(entry)}</TableCell>
          <TableCell className="break-words">
            <p>{entry.summary}</p>
            {entry.reason ? <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('audit.reasonPrefix', { reason: entry.reason })}</p> : null}
          </TableCell>
          <TableCell className="break-all font-mono text-xs text-[var(--color-text-subtle)]" title={entry.hash}>
            {shortHash(entry.hash)}
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export const AuditCards = ({ entries }: { entries: readonly AuditEntry[] }) => (
  <ul className={RESPONSIVE_GRID.entity}>
    {entries.map((entry) => (
      <li key={entry.id} className="min-w-0 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
        <p className="text-xs text-[var(--color-text-muted)]">{formatDateTime(entry.at)}</p>
        <h3 className="mt-1 break-words text-sm font-semibold text-[var(--color-text)]">{actionLabel(entry.action)}</h3>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{t(`roles.${entry.actor.role}`)}</p>
        <p className="mt-2 break-words text-sm text-[var(--color-text)]">{entry.summary}</p>
        {entry.reason ? <p className="mt-1 break-words text-xs text-[var(--color-text-muted)]">{t('audit.reasonPrefix', { reason: entry.reason })}</p> : null}
        <p className="mt-2 break-all text-xs text-[var(--color-text-subtle)]">{resourceLabel(entry)}</p>
        <p className="mt-1 break-all font-mono text-xs text-[var(--color-text-subtle)]" title={entry.hash}>
          {t('audit.columns.hash')}: {shortHash(entry.hash)}
        </p>
      </li>
    ))}
  </ul>
);
