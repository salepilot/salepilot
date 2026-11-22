import { Icon, IconButton } from '@salepilot/ui';
import { formatDateTime, t } from '@/shared/i18n';
import type { Flag } from '../api/flagSchema';

export interface FlagCardProps {
  flag: Flag;
  canEdit: boolean;
  onEdit: (flag: Flag) => void;
}

/**
 * Tarjeta de una bandera: clave (nombre técnico), descripción, valor global con icono + texto y cantidad de
 * excepciones. La acción de editar es solo icono (44×44) y solo existe con `flags:write`.
 */
export const FlagCard = ({ flag, canEdit, onEdit }: FlagCardProps) => (
  <article className="flex h-full min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-sm">
    <div className="flex min-w-0 items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="break-all font-mono text-sm font-semibold text-[var(--color-text)]">{flag.key}</h2>
        <p className="mt-1 break-words text-sm text-[var(--color-text-muted)]">{flag.description}</p>
      </div>
      {canEdit ? (
        <IconButton
          aria-label={t('flags.edit', { key: flag.key })}
          variant="ghost"
          className="-mr-2 -mt-2 shrink-0"
          icon={<Icon name="Pencil" size="sm" />}
          onClick={() => onEdit(flag)}
        />
      ) : null}
    </div>
    <div>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          flag.enabled ? 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' : 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
        }`}
      >
        <Icon name={flag.enabled ? 'CircleCheck' : 'Ban'} size="xs" />
        <span className="sr-only">{t('flags.state.label')}: </span>
        {flag.enabled ? t('flags.state.on') : t('flags.state.off')}
      </span>
    </div>
    <dl className="mt-auto grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[var(--color-text-muted)]">
      <div className="min-w-0">
        <dt className="sr-only">{t('flags.overridesCount', { count: flag.overrides.length })}</dt>
        <dd>{t('flags.overridesCount', { count: flag.overrides.length })}</dd>
      </div>
      <div className="min-w-0 text-right">
        <dt className="sr-only">{t('flags.version', { version: flag.version })}</dt>
        <dd>{t('flags.version', { version: flag.version })}</dd>
      </div>
      <div className="col-span-2 min-w-0">
        <dd>{flag.updatedAt ? t('flags.updatedAt', { date: formatDateTime(flag.updatedAt) }) : t('flags.neverChanged')}</dd>
      </div>
    </dl>
  </article>
);
