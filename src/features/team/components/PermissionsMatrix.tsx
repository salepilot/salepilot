import React from 'react';
import { Check, X } from 'lucide-react';
import { Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { can, type PermissionAction } from '@/features/auth/model/permissions';
import { ROLE_LABEL, type MemberRole } from '../api/team.constants';

const ROLES: readonly MemberRole[] = ['owner', 'admin', 'agent', 'viewer'];

interface ModuleRow {
  label: TranslationKey;
  read: PermissionAction;
  write: PermissionAction;
}

/** Filas derivadas de la tabla de permisos real: no hay una copia manual que se desactualice. */
const MODULES: readonly ModuleRow[] = [
  { label: 'team.permissions.modules.team', read: 'team:read', write: 'team:manage' },
  { label: 'team.permissions.modules.billing', read: 'billing:read', write: 'billing:manage' },
  { label: 'team.permissions.modules.channels', read: 'channels:read', write: 'channels:write' },
  { label: 'team.permissions.modules.bot', read: 'bot:read', write: 'bot:write' },
  { label: 'team.permissions.modules.conversations', read: 'conversations:read', write: 'conversations:write' },
  { label: 'team.permissions.modules.orders', read: 'orders:read', write: 'orders:write' },
  { label: 'team.permissions.modules.contacts', read: 'contacts:read', write: 'contacts:write' },
];

export const PermissionsMatrix: React.FC = () => {
  const { t } = useTranslation();

  const cell = (role: MemberRole, action: PermissionAction, actionLabel: string) => {
    const allowed = can(role, action);
    return (
      <span className="inline-flex items-center gap-1 text-xs">
        {allowed ? (
          <Check size={14} aria-hidden="true" className="text-[var(--color-success-text)]" />
        ) : (
          <X size={14} aria-hidden="true" className="text-[var(--color-text-muted)]" />
        )}
        <span>{actionLabel}</span>
        <span className="sr-only">{allowed ? t('team.permissions.yes') : t('team.permissions.no')}</span>
      </span>
    );
  };

  return (
    <Card className="p-4 sm:p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('team.permissions.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('team.permissions.subtitle')}</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-hover)] text-[var(--color-text)]">
              <th scope="col" className="py-3 px-3">{t('team.permissions.colModule')}</th>
              {ROLES.map((role) => (
                <th key={role} scope="col" className="py-3 px-3">{t(ROLE_LABEL[role])}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {MODULES.map((row) => (
              <tr key={row.label}>
                <th scope="row" className="py-3 px-3 font-medium text-[var(--color-text)]">{t(row.label)}</th>
                {ROLES.map((role) => (
                  <td key={role} className="py-3 px-3">
                    <div className="flex flex-col gap-1">
                      {cell(role, row.read, t('team.permissions.read'))}
                      {cell(role, row.write, t('team.permissions.write'))}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
};
