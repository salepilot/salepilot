import { useState } from 'react';
import { Button, Checkbox, Icon, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

const FILE_NAME = 'salepilot-codigos-de-recuperacion.txt';
const FILE_TYPE = 'text/plain;charset=utf-8';

const downloadText = (content: string): void => {
  const url = URL.createObjectURL(new Blob([content], { type: FILE_TYPE }));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
};

/** Códigos de recuperación: se ven una sola vez y no se puede terminar sin confirmar que se guardaron. */
export const RecoveryCodesPanel = ({ codes, onDone }: { codes: string[]; onDone: () => void }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const [isSaved, setIsSaved] = useState(false);
  const content = codes.join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      showSuccess(t('auth.twoFactor.copied'));
    } catch {
      showError(t('auth.twoFactor.copyFailed'));
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--color-text-muted)]">{t('auth.twoFactor.codesHint')}</p>
      <ul aria-label={t('auth.twoFactor.codesTitle')} className={`${RESPONSIVE_GRID.form} rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4`}>
        {codes.map((code) => (
          <li key={code} className="text-center font-mono text-sm font-semibold tracking-wider text-[var(--color-text)]">{code}</li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={() => void copy()}>
          <Icon name="Copy" size={16} />
          <span>{t('auth.twoFactor.copyCodes')}</span>
        </Button>
        <Button type="button" variant="outline" onClick={() => downloadText(content)}>
          <Icon name="Download" size={16} />
          <span>{t('auth.twoFactor.downloadCodes')}</span>
        </Button>
      </div>
      <Checkbox checked={isSaved} onChange={(event) => setIsSaved(event.target.checked)} label={t('auth.twoFactor.savedConfirm')} />
      <Button type="button" variant="primary" disabled={!isSaved} onClick={onDone}>
        <Icon name="Check" size={16} />
        <span>{t('auth.twoFactor.finish')}</span>
      </Button>
    </div>
  );
};
