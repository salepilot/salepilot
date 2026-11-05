import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, FormField, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import { WEBHOOK_ERROR_MESSAGES, WEBHOOK_SIGNATURE_HEADER, WEBHOOK_URL_MAX } from '../channels.constants';
import type { TranslationKey } from '@/shared/i18n/types';
import { webhookFormSchema, type WebhookFormValues } from '../model/webhookForm';

interface CustomWebhookFormProps {
  initialUrl?: string;
  /** Texto del botón principal: crear o guardar. */
  submitLabel: string;
  onSubmit: (values: WebhookFormValues) => Promise<void>;
  /** Acción de retorno: volver al paso anterior (alta) o cerrar (edición). */
  onBack: () => void;
  backLabel: string;
  isPending: boolean;
  error: Error | null;
}

const errorMessageKey = (error: Error | null): TranslationKey => {
  if (!(error instanceof ApiError)) return WEBHOOK_ERROR_MESSAGES.default;
  const known: Partial<Record<string, TranslationKey>> = WEBHOOK_ERROR_MESSAGES;
  return known[error.code] ?? WEBHOOK_ERROR_MESSAGES.default;
};

/** Dirección y secreto de firma del webhook propio. El secreto es de solo escritura: nunca se muestra de nuevo. */
export const CustomWebhookForm: React.FC<CustomWebhookFormProps> = ({
  initialUrl = '',
  submitLabel,
  onSubmit,
  onBack,
  backLabel,
  isPending,
  error,
}) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { register, handleSubmit, formState } = useForm<WebhookFormValues>({
    resolver: zodResolver(webhookFormSchema()),
    defaultValues: { url: initialUrl, signingSecret: '' },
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
      <FormField label={t('settings.webhook.url')} hint={t('settings.webhook.urlHint')} error={formState.errors.url?.message} required>
        <Input
          type="url"
          inputMode="url"
          maxLength={WEBHOOK_URL_MAX}
          autoComplete="off"
          spellCheck={false}
          placeholder={t('settings.webhook.urlPlaceholder')}
          {...register('url')}
        />
      </FormField>

      <FormField
        label={t('settings.webhook.secret')}
        hint={t('settings.webhook.secretHint', { header: WEBHOOK_SIGNATURE_HEADER })}
        error={formState.errors.signingSecret?.message}
        required
      >
        <Input type="password" autoComplete="off" spellCheck={false} autoCapitalize="none" {...register('signingSecret')} />
      </FormField>

      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
        <Icon name="ShieldCheck" size={16} className="shrink-0 text-[var(--color-success)]" />
        <span>{t('settings.webhook.secureNotice')}</span>
      </p>

      {!isOnline && (
        <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-warning-text)]">
          <Icon name="WifiOff" size={14} className="shrink-0" />
          <span>{t('common.offline')}</span>
        </p>
      )}

      {error && <ErrorState title={t('settings.webhook.error')} message={t(errorMessageKey(error))} error={error} />}

      <div className="flex flex-col-reverse gap-2 pt-2 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onBack}>
          <Icon name="ArrowLeft" size={14} />
          <span>{backLabel}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={isPending} disabled={!isOnline}>
          <Icon name="Webhook" size={14} />
          <span>{submitLabel}</span>
        </Button>
      </div>
    </form>
  );
};
