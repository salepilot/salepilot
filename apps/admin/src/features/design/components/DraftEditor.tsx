import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Icon } from '@salepilot/ui';
import { formatDateTime, t } from '@/shared/i18n';
import { MutationNotice } from '@/shared/ui';
import type { DesignDraft } from '../api/designSchema';
import type { DraftSaveState } from '../hooks/useDesign';
import { meetsAa } from '../lib/contrast';
import { PALETTE_KEYS } from '../lib/design.constants';
import { formFromTokens, tokensFormSchema, tokensFromForm, type TokensFormValues } from '../lib/designForm';
import { DesignPreview } from './DesignPreview';
import { TokensFields } from './TokensFields';

export interface DraftEditorProps {
  draft: DesignDraft;
  /** `design:edit_draft`. */
  canEdit: boolean;
  /** `design:publish`. */
  canPublish: boolean;
  /** El borrador se editó sobre una versión que ya no es la activa. */
  isStale: boolean;
  baseLabel: string;
  state: DraftSaveState;
  onPublish: (draft: DesignDraft) => void;
  onReload: () => void;
}

/**
 * Editor del borrador (RHF + Zod): campos curados a la izquierda y vista previa a la derecha desde `xl`. Guardar no
 * publica nada; publicar exige el borrador guardado (si hay cambios sin guardar el botón queda desactivado y lo explica).
 */
export const DraftEditor = ({ draft, canEdit, canPublish, isStale, baseLabel, state, onPublish, onReload }: DraftEditorProps) => {
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isDirty, isValid },
  } = useForm<TokensFormValues>({ resolver: zodResolver(tokensFormSchema), mode: 'onChange', defaultValues: formFromTokens(draft.tokens) });
  const values = useWatch({ control });
  const previewTokens = useMemo(() => {
    const saved = formFromTokens(draft.tokens);
    const palette = { ...saved.palette };
    for (const key of PALETTE_KEYS) {
      const candidate = values.palette?.[key];
      if (candidate !== undefined && meetsAa(candidate.toLowerCase())) palette[key] = candidate;
    }
    return tokensFromForm({
      palette,
      fontPair: values.fontPair ?? saved.fontPair,
      spacing: values.spacing ?? saved.spacing,
      radius: values.radius ?? saved.radius,
      shadow: values.shadow ?? saved.shadow,
      density: values.density ?? saved.density,
      components: {
        button: { ...saved.components.button, ...values.components?.button },
        input: { ...saved.components.input, ...values.components?.input },
        table: { ...saved.components.table, ...values.components?.table },
        card: { ...saved.components.card, ...values.components?.card },
      },
    });
  }, [draft.tokens, values]);

  const onSubmit = handleSubmit((form) => state.save(tokensFromForm(form), draft.version));
  const disabled = !canEdit || state.isSaving;

  return (
    <section aria-labelledby="design-draft-title" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="design-draft-title" className="text-base font-semibold">
            {t('design.draft.title')}
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('design.draft.meta', { version: draft.version, base: baseLabel, date: formatDateTime(draft.updatedAt) })}
          </p>
        </div>
      </div>
      {isStale ? (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <Icon name="TriangleAlert" size="sm" className="mt-0.5" />
          {t('design.draft.baseStale')}
        </p>
      ) : null}
      {!canEdit ? <p className="text-sm text-[var(--color-text-muted)]">{t('design.draft.readOnly')}</p> : null}

      <form onSubmit={onSubmit} noValidate className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <TokensFields control={control} register={register} setValue={setValue} errors={errors} disabled={disabled} />
        <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
          <DesignPreview tokens={previewTokens} />
        </div>

        <div className="flex min-w-0 flex-col gap-3 xl:col-span-2">
          <MutationNotice
            error={state.error}
            isInvalid={state.isInvalid}
            conflict={{ active: state.isConflict, title: t('design.draft.conflictTitle'), body: t('design.draft.conflictBody'), onReload }}
            onRetry={() => void onSubmit()}
          />
          <p role="status" aria-live="polite" className={state.saved && !isDirty ? 'flex items-center gap-2 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
            {state.saved && !isDirty ? (
              <>
                <Icon name="CircleCheck" size="sm" />
                {t('design.draft.saved')}
              </>
            ) : null}
          </p>
          {isDirty ? <p className="text-sm text-[var(--color-text-muted)]">{t('design.draft.unsaved')}</p> : null}
          {canEdit && canPublish && isDirty ? <p className="text-xs text-[var(--color-text-muted)]">{t('design.draft.publishNeedsSave')}</p> : null}
          {canEdit && !canPublish ? <p className="text-xs text-[var(--color-text-muted)]">{t('design.draft.noPublish')}</p> : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={!isDirty || disabled}
              onClick={() => {
                reset(formFromTokens(draft.tokens));
                state.dismiss();
              }}
            >
              <Icon name="X" size="sm" />
              {t('design.draft.discard')}
            </Button>
            <Button type="submit" variant="secondary" disabled={!canEdit || !isDirty || !isValid || state.isSaving || state.isConflict} isLoading={state.isSaving}>
              <Icon name="Save" size="sm" />
              {state.isSaving ? t('design.draft.saving') : t('design.draft.save')}
            </Button>
            {canPublish ? (
              <Button type="button" variant="primary" disabled={isDirty || state.isSaving || state.isConflict} onClick={() => onPublish(draft)}>
                <Icon name="Upload" size="sm" />
                {t('design.draft.publish')}
              </Button>
            ) : null}
          </div>
        </div>
      </form>
    </section>
  );
};
