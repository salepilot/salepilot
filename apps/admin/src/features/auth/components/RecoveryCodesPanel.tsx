import { useId, useState } from 'react';
import { Button, Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { copyText, downloadText } from '../lib/localFile';
import { RECOVERY_CODES_FILE_NAME, RECOVERY_CODES_FILE_TYPE } from '../session/session.constants';

export interface RecoveryCodesPanelProps {
  /** Códigos recién emitidos. Solo viven en el estado local de quien los muestra: nunca en storage, URL ni estado global. */
  codes: readonly string[];
  /** Correo de la cuenta para el encabezado del archivo descargado. */
  email: string;
  /** Texto del botón final («Continuar» en el acceso, «Listo» en la seguridad de la cuenta). */
  doneLabel: string;
  onDone: () => void;
}

type Feedback = 'copied' | 'copyFailed' | 'downloaded' | 'downloadFailed' | null;

const FEEDBACK_TEXT = {
  copied: 'access.codes.copied',
  copyFailed: 'access.enroll.copyFailed',
  downloaded: 'access.codes.downloaded',
  downloadFailed: 'access.codes.downloadFailed',
} as const;

const NEWLINE = '\n';

/**
 * Muestra los códigos de recuperación UNA vez (alta del segundo factor y regeneración). «Copiar todos» y «Descargar
 * .txt» trabajan en el navegador (portapapeles y Blob local); la casilla «Guardé los códigos» es obligatoria antes de
 * seguir, porque no se vuelven a mostrar.
 */
export const RecoveryCodesPanel = ({ codes, email, doneLabel, onDone }: RecoveryCodesPanelProps) => {
  const [saved, setSaved] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const listId = useId();
  const checkboxId = useId();
  const plain = codes.join(NEWLINE);

  const copyAll = async (): Promise<void> => {
    setFeedback((await copyText(plain)) ? 'copied' : 'copyFailed');
  };

  const download = (): void => {
    const content = [t('access.codes.fileHeader', { email }), t('access.codes.fileNote'), '', plain, ''].join(NEWLINE);
    setFeedback(downloadText(RECOVERY_CODES_FILE_NAME, content, RECOVERY_CODES_FILE_TYPE) ? 'downloaded' : 'downloadFailed');
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-[var(--color-text-muted)]">{t('access.codes.intro')}</p>
      <p className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] px-3 py-2 text-sm font-medium text-[var(--color-warning-text)]">
        <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
        <span>{t('access.codes.onceWarning')}</span>
      </p>

      <ul
        id={listId}
        aria-label={t('access.codes.listLabel')}
        className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3"
      >
        {codes.map((code) => (
          <li key={code} className="select-all text-center font-mono text-sm tracking-wider text-[var(--color-text)] tabular-nums">
            {code}
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button variant="outline" aria-controls={listId} onClick={() => void copyAll()}>
          <Icon name="Copy" size="sm" />
          {t('access.codes.copyAll')}
        </Button>
        <Button variant="outline" onClick={download}>
          <Icon name="Download" size="sm" />
          {t('access.codes.download')}
        </Button>
      </div>
      <p role="status" aria-live="polite" className={feedback ? 'text-sm text-[var(--color-text-muted)]' : 'sr-only'}>
        {feedback ? t(FEEDBACK_TEXT[feedback]) : ''}
      </p>

      <label
        htmlFor={checkboxId}
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--color-primary)]"
      >
        <input
          id={checkboxId}
          type="checkbox"
          checked={saved}
          onChange={(event) => setSaved(event.target.checked)}
          className="h-5 w-5 shrink-0 accent-[var(--color-primary)]"
        />
        {t('access.codes.confirmSaved')}
      </label>

      <Button size="lg" fullWidth disabled={!saved} onClick={onDone}>
        <Icon name="ArrowRight" size="sm" />
        {doneLabel}
      </Button>
    </div>
  );
};
