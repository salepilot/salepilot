import { RESPONSIVE_GRID } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { AuditEntry } from '../api/auditSchema';
import { AuditAction, AuditActor, AuditDate, AuditDetail, AuditResource } from './AuditEntryParts';

/** Tarjetas (hasta `lg`): rejilla `entity`; textos largos se parten sin desbordar. */
export const AuditCards = ({ entries }: { entries: readonly AuditEntry[] }) => (
  <ul className={RESPONSIVE_GRID.entity} aria-label={t('audit.tableLabel')}>
    {entries.map((entry) => (
      <li key={entry.id} className="min-w-0">
        <article className="flex h-full min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-sm">
          <p className="text-xs text-[var(--color-text-muted)]">
            <AuditDate entry={entry} />
          </p>
          <div className="min-w-0">
            <AuditAction entry={entry} />
          </div>
          <div className="min-w-0">
            <AuditDetail entry={entry} />
          </div>
          <div className="mt-auto grid grid-cols-2 gap-2 border-t border-[var(--color-border-subtle)] pt-2">
            <div className="min-w-0">
              <AuditActor entry={entry} />
            </div>
            <div className="min-w-0">
              <AuditResource entry={entry} />
            </div>
          </div>
        </article>
      </li>
    ))}
  </ul>
);
