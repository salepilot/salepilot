import { Badge, Button, Icon } from '@salepilot/ui';
import { formatDateTime, t } from '@/shared/i18n';
import type { DesignVersion } from '../api/designSchema';
import { PALETTE_KEYS } from '../lib/design.constants';

export const versionLabel = (version: DesignVersion): string => (version.isDefault ? t('design.versions.default') : version.id);

const Swatches = ({ version }: { version: DesignVersion }) => (
  <div role="img" aria-label={t('design.versions.colors', { label: versionLabel(version) })} className="flex gap-1">
    {PALETTE_KEYS.map((key) => (
      <span key={key} className="size-5 rounded-full border border-[var(--color-border)]" style={{ backgroundColor: version.tokens.palette[key] }} />
    ))}
  </div>
);

export interface VersionsListProps {
  items: readonly DesignVersion[];
  /** `design:publish`: sin él no hay botón de volver. */
  canRollback: boolean;
  isRefreshing: boolean;
  onRollback: (version: DesignVersion) => void;
}

/** Historial: una fila por versión con su nota, quién y cuándo, y «Volver a esta versión» (icono + texto) en las que no son la activa. */
export const VersionsList = ({ items, canRollback, isRefreshing, onRollback }: VersionsListProps) => (
  <ul aria-busy={isRefreshing} className={`flex flex-col gap-3 ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
    {items.map((version) => (
      <li key={version.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-all font-mono text-sm font-semibold">{versionLabel(version)}</h3>
            {version.active ? (
              <Badge variant="success" size="sm">
                <Icon name="CircleCheck" size="xs" />
                {t('design.versions.active')}
              </Badge>
            ) : null}
          </div>
          <p className="break-words text-sm text-[var(--color-text)]">{version.note}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {version.isDefault ? null : (
              <>
                {t('design.versions.publishedAt', { date: formatDateTime(version.publishedAt) })}
                {version.publishedBy ? ` · ${t('design.versions.publishedBy', { who: version.publishedBy })}` : null}
              </>
            )}
          </p>
          <Swatches version={version} />
        </div>
        {canRollback && !version.active ? (
          <Button type="button" variant="outline" size="sm" className="self-start sm:self-center" aria-label={t('design.versions.rollbackLabel', { label: versionLabel(version) })} onClick={() => onRollback(version)}>
            <Icon name="Undo2" size="sm" />
            {t('design.versions.rollback')}
          </Button>
        ) : null}
      </li>
    ))}
  </ul>
);
