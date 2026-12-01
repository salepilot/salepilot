import { useCallback, useState } from 'react';
import { Button, FormField, Icon } from '@salepilot/ui';
import { ApiError } from '@/shared/api';
import { useMutation } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { VERSION_CONFLICT_CODE } from '@/shared/lib';
import { Dialog, ErrorState } from '@/shared/ui';
import { publishDraft, type DesignVersion } from '../api/designApi';
import { NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from '../lib/design.constants';

const TEXTAREA_CLASSES =
  'w-full min-h-[6rem] resize-y rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-base text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50';

export interface PublishDialogProps {
  open: boolean;
  /** Versión del borrador guardado que se publica (`If-Match`). */
  draftVersion: number;
  onClose: () => void;
  onPublished: (version: DesignVersion) => void;
  onConflict: () => void;
}

const PublishForm = ({ draftVersion, onClose, onPublished, onConflict }: Omit<PublishDialogProps, 'open'>) => {
  const [note, setNote] = useState('');
  const clean = note.trim();
  const run = useCallback((input: string, key: string) => publishDraft(input, draftVersion, key), [draftVersion]);
  const mutation = useMutation(run, onPublished);
  const tooShort = note !== '' && clean.length < NOTE_MIN_LENGTH;
  const valid = clean.length >= NOTE_MIN_LENGTH && clean.length <= NOTE_MAX_LENGTH;
  const conflict = mutation.error instanceof ApiError && mutation.error.status === 409 && mutation.error.code === VERSION_CONFLICT_CODE;

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) mutation.submit(clean);
      }}
    >
      <FormField label={t('design.publish.note')} hint={t('design.publish.noteHint', { min: NOTE_MIN_LENGTH, max: NOTE_MAX_LENGTH })} error={tooShort ? t('design.publish.noteTooShort', { min: NOTE_MIN_LENGTH }) : undefined} required>
        <textarea value={note} rows={3} maxLength={NOTE_MAX_LENGTH} disabled={mutation.isPending} onChange={(event) => setNote(event.target.value)} className={TEXTAREA_CLASSES} />
      </FormField>
      {conflict ? (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <p className="font-semibold">{t('design.conflict.title')}</p>
          <p>{t('design.conflict.body')}</p>
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={onConflict}>
            <Icon name="RefreshCw" size="sm" />
            {t('design.conflict.reload')}
          </Button>
        </div>
      ) : mutation.error !== null ? (
        <ErrorState error={mutation.error} title={t('design.publish.errorTitle')} onRetry={() => valid && mutation.submit(clean)} />
      ) : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={!valid || mutation.isPending || conflict} isLoading={mutation.isPending}>
          <Icon name="Rocket" size="sm" />
          {mutation.isPending ? t('reason.submitting') : t('design.publish.confirm')}
        </Button>
      </div>
    </form>
  );
};

/** Publicar es crítico: crea una versión inmutable y la activa. No se cierra por Escape ni por clic fuera. */
export const PublishDialog = ({ open, ...form }: PublishDialogProps) => (
  <Dialog open={open} onClose={form.onClose} dismissible={false} title={t('design.publish.title')} description={t('design.publish.description')}>
    {open ? <PublishForm {...form} /> : null}
  </Dialog>
);
