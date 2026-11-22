import { Button, Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { ErrorState } from './ErrorState';

export interface MutationNoticeProps {
  error: unknown;
  isInvalid: boolean;
  /** Presente solo si el recurso tiene versión (409): título, texto y recarga. */
  conflict?: { active: boolean; title: string; body: string; onReload?: (() => void) | undefined } | undefined;
  onRetry: () => void;
}

/** Resultado fallido de una escritura: conflicto 409 con recarga, o error con reintento y `requestId` (nunca el texto crudo). */
export const MutationNotice = ({ error, isInvalid, conflict, onRetry }: MutationNoticeProps) => {
  if (conflict?.active) {
    return (
      <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
        <p className="font-semibold">{conflict.title}</p>
        <p>{conflict.body}</p>
        {conflict.onReload ? (
          <Button type="button" variant="outline" size="sm" onClick={conflict.onReload} className="self-start">
            <Icon name="RefreshCw" size="sm" />
            {t('reasonDialog.conflictReload')}
          </Button>
        ) : null}
      </div>
    );
  }
  if (error === null) return null;
  return <ErrorState error={error} title={isInvalid ? t('reasonDialog.invalidTitle') : t('reasonDialog.errorTitle')} onRetry={onRetry} />;
};
