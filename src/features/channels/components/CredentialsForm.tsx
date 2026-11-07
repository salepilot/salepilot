import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, FormField, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import type { TranslationKey } from '@/shared/i18n/types';
import { CREDENTIAL_FIELDS, INVALID_CREDENTIALS_CODE, type CredentialProvider } from '../channels.constants';
import { credentialsFormSchema, emptyCredentialsValues, type CredentialsFormValues } from '../model/credentialsForm';

interface CredentialsFormProps {
  /** Proveedor: decide qué campos se piden y cómo se validan. */
  provider: CredentialProvider;
  /** Texto del botón principal: conectar o guardar. */
  submitLabel: string;
  onSubmit: (values: CredentialsFormValues) => Promise<void>;
  /** Acción de retorno: volver al paso anterior (alta) o cerrar (edición). */
  onBack: () => void;
  backLabel: string;
  isPending: boolean;
  error: Error | null;
  /** Cambio de credenciales ya guardadas: el aviso no manda a buscar este mismo diálogo. */
  isEditing?: boolean;
}

const errorMessageKey = (error: Error | null): TranslationKey =>
  error instanceof ApiError && error.code === INVALID_CREDENTIALS_CODE
    ? 'settings.credentials.errRejected'
    : 'settings.credentials.errorMessage';

/** Credenciales de la cuenta del negocio con el proveedor. Son de solo escritura: nunca se muestran de nuevo. */
export const CredentialsForm: React.FC<CredentialsFormProps> = ({ provider, submitLabel, onSubmit, onBack, backLabel, isPending, error, isEditing = false }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const fields = CREDENTIAL_FIELDS[provider];
  const { register, handleSubmit, formState } = useForm<CredentialsFormValues>({
    resolver: zodResolver(credentialsFormSchema(provider)),
    defaultValues: emptyCredentialsValues(provider),
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch {
      // El error se muestra abajo desde `error`.
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      {fields.map((field) => (
        <FormField
          key={field.name}
          label={t(field.label)}
          {...(field.hint ? { hint: t(field.hint) } : {})}
          error={formState.errors[field.name]?.message}
          required={field.required}
        >
          <Input type={field.input} maxLength={field.max} autoComplete="off" spellCheck={false} autoCapitalize="none" {...register(field.name)} />
        </FormField>
      ))}

      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
        <Icon name="ShieldCheck" size={16} className="shrink-0 text-[var(--color-success)]" />
        <span>{t(isEditing ? 'settings.credentials.secureNoticeEdit' : 'settings.credentials.secureNotice')}</span>
      </p>

      {!isOnline && (
        <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-warning-text)]">
          <Icon name="WifiOff" size={14} className="shrink-0" />
          <span>{t('common.offline')}</span>
        </p>
      )}

      {error && <ErrorState title={t('settings.credentials.error')} message={t(errorMessageKey(error))} error={error} />}

      <div className="flex flex-col-reverse gap-2 pt-2 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onBack}>
          <Icon name="ArrowLeft" size={14} />
          <span>{backLabel}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={isPending} disabled={!isOnline}>
          <Icon name="KeyRound" size={14} />
          <span>{submitLabel}</span>
        </Button>
      </div>
    </form>
  );
};
