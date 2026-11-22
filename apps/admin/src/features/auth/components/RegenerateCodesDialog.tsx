import { useEffect, type ClipboardEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Input } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { Dialog, ErrorState } from '@/shared/ui';
import type { RegenerateState } from '../hooks/useRecoveryCodesRegenerate';
import { CODE_LENGTH, codeSchema, readPastedText, sanitizeCode, type CodeValues } from '../lib/accessSchemas';

const RegenerateForm = ({ state }: { state: RegenerateState }) => {
  const {
    control,
    handleSubmit,
    setFocus,
    setError,
    reset,
    formState: { errors },
  } = useForm<CodeValues>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } });

  useEffect(() => {
    setFocus('code');
  }, [setFocus]);

  // 422: el código no sirve. Se marca el campo (se anuncia con `role="alert"`), se vacía y vuelve el foco; la sesión sigue.
  useEffect(() => {
    if (!state.isInvalidCode) return;
    reset({ code: '' });
    setError('code', { message: t('security.invalidCode') });
    setFocus('code');
  }, [state.isInvalidCode, reset, setError, setFocus]);

  const onSubmit = handleSubmit(({ code }) => state.submit(code));
  const otherError = state.error !== null && !state.isInvalidCode && !state.isAlreadyIssued;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Controller
        control={control}
        name="code"
        render={({ field }) => (
          <FormField label={t('security.codeLabel')} hint={t('security.codeHint')} error={errors.code?.message} required>
            <Input
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(sanitizeCode(event.target.value))}
              onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
                event.preventDefault();
                field.onChange(sanitizeCode(readPastedText(event)));
              }}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={CODE_LENGTH}
              disabled={state.isPending}
              className="text-center font-mono text-xl tracking-[0.5em]"
            />
          </FormField>
        )}
      />

      {state.isAlreadyIssued ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('security.alreadyIssued')}</span>
        </p>
      ) : null}
      {otherError ? <ErrorState error={state.error} title={t('security.errorTitle')} onRetry={() => void onSubmit()} /> : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={state.close} disabled={state.isPending}>
          <Icon name="X" size="sm" />
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="danger" disabled={state.isPending} isLoading={state.isPending}>
          <Icon name="RefreshCw" size="sm" />
          {state.isPending ? t('security.submitting') : t('security.confirm')}
        </Button>
      </div>
    </form>
  );
};

/**
 * Confirmación de «Generar códigos nuevos»: acción crítica (invalida los anteriores), así que icono + texto + confirmación
 * con el TOTP vigente y `dismissible={false}` (ni Escape ni clic fuera la cierran a medias).
 */
export const RegenerateCodesDialog = ({ state }: { state: RegenerateState }) => (
  <Dialog open={state.isOpen} onClose={state.close} dismissible={false} title={t('security.dialogTitle')} description={t('security.dialogDescription')}>
    {state.isOpen ? <RegenerateForm state={state} /> : null}
  </Dialog>
);
