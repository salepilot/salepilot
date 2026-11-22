import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Textarea } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { ReasonActionState } from '@/shared/hooks';
import { Dialog, MutationNotice, ReasonField, reasonSchema } from '@/shared/ui';
import { z } from 'zod';
import type { DesignDraft, DesignVersion } from '../api/designSchema';
import { NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from '../lib/design.constants';
import { publishNoteSchema, type PublishNoteValues } from '../lib/designForm';

interface PublishProps {
  state: ReasonActionState<DesignDraft, null>;
  onReload: () => void;
}

const PublishForm = ({ state, onReload }: PublishProps) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<PublishNoteValues>({ resolver: zodResolver(publishNoteSchema), mode: 'onChange', defaultValues: { note: '' } });
  const length = useWatch({ control, name: 'note' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.note, null));
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormField label={t('design.publishDialog.noteLabel')} hint={t('design.publishDialog.noteHint', { min: NOTE_MIN_LENGTH, max: NOTE_MAX_LENGTH })} error={errors.note?.message} required>
        <Textarea {...register('note')} rows={3} disabled={state.isPending} error={Boolean(errors.note)} className="min-h-[5rem]" />
      </FormField>
      <p className="-mt-2 text-right text-xs text-[var(--color-text-muted)]" aria-hidden="true">
        {t('reasonDialog.reasonCounter', { count: length, max: NOTE_MAX_LENGTH })}
      </p>
      <MutationNotice
        error={state.error}
        isInvalid={state.isInvalid}
        conflict={{ active: state.isConflict, title: t('design.publishDialog.conflictTitle'), body: t('design.publishDialog.conflictBody'), onReload }}
        onRetry={() => void onSubmit()}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={!isValid || state.isPending || state.isConflict} isLoading={state.isPending}>
          <Icon name="Upload" size="sm" />
          {state.isPending ? t('design.publishDialog.submitting') : t('design.publishDialog.submit')}
        </Button>
      </div>
    </form>
  );
};

/** Publicar cambia el diseño de toda la plataforma: no se cierra por Escape ni clic fuera. */
export const PublishDialog = ({ state, onReload }: PublishProps) => (
  <Dialog open={state.target !== null} onClose={state.close} dismissible={false} title={t('design.publishDialog.title')} description={t('design.publishDialog.description')}>
    {state.target !== null ? <PublishForm key={state.target.version} state={state} onReload={onReload} /> : null}
  </Dialog>
);

const rollbackSchema = z.object({ reason: reasonSchema });
type RollbackValues = z.infer<typeof rollbackSchema>;

interface RollbackProps {
  state: ReasonActionState<DesignVersion, null>;
  onReload: () => void;
}

const RollbackForm = ({ state, onReload }: RollbackProps) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isValid },
  } = useForm<RollbackValues>({ resolver: zodResolver(rollbackSchema), mode: 'onChange', defaultValues: { reason: '' } });
  const length = useWatch({ control, name: 'reason' }).length;
  const onSubmit = handleSubmit((values) => state.submit(values.reason, null));
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <ReasonField registration={register('reason')} error={errors.reason?.message} length={length} disabled={state.isPending} />
      <MutationNotice
        error={state.error}
        isInvalid={state.isInvalid}
        conflict={{ active: state.isConflict, title: t('design.rollbackDialog.conflictTitle'), body: t('design.rollbackDialog.conflictBody'), onReload }}
        onRetry={() => void onSubmit()}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={!isValid || state.isPending || state.isConflict} isLoading={state.isPending}>
          <Icon name="Undo2" size="sm" />
          {state.isPending ? t('design.rollbackDialog.submitting') : t('design.rollbackDialog.submit')}
        </Button>
      </div>
    </form>
  );
};

/** Acción crítica (cambia el diseño activo de toda la plataforma): icono + texto + confirmación con motivo, sin descartar por roce. */
export const RollbackDialog = ({ state, onReload }: RollbackProps) => (
  <Dialog open={state.target !== null} onClose={state.close} dismissible={false} title={t('design.rollbackDialog.title')} description={t('design.rollbackDialog.description')}>
    {state.target !== null ? <RollbackForm key={state.target.id} state={state} onReload={onReload} /> : null}
  </Dialog>
);
