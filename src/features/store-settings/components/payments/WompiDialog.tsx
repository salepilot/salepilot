import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Dialog, ErrorState, FormField, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import type { TranslationKey } from '@/shared/i18n/types';
import { useSaveWompiCredentials } from '../../api/useStorePayments';
import { WOMPI_EMPTY_VALUES, wompiFormSchema, type WompiFormValues } from '../../model/paymentForms';

const FIELDS: readonly { name: keyof WompiFormValues; label: TranslationKey; hint: TranslationKey }[] = [
  { name: 'publicKey', label: 'storeSettings.payments.wompi.publicKey', hint: 'storeSettings.payments.wompi.publicKeyHint' },
  { name: 'privateKey', label: 'storeSettings.payments.wompi.privateKey', hint: 'storeSettings.payments.wompi.privateKeyHint' },
  { name: 'eventsSecret', label: 'storeSettings.payments.wompi.eventsSecret', hint: 'storeSettings.payments.wompi.eventsSecretHint' },
  { name: 'integritySecret', label: 'storeSettings.payments.wompi.integritySecret', hint: 'storeSettings.payments.wompi.integritySecretHint' },
];

interface WompiFormProps {
  onClose: () => void;
}

/** Las llaves viven solo en este formulario: se envían una vez y se descartan al cerrarlo. */
const WompiForm: React.FC<WompiFormProps> = ({ onClose }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const save = useSaveWompiCredentials();
  const { register, handleSubmit, formState } = useForm<WompiFormValues>({
    resolver: zodResolver(wompiFormSchema()),
    defaultValues: WOMPI_EMPTY_VALUES,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values);
      onClose();
    } catch {
      // El error queda en save.error y se muestra abajo.
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      {FIELDS.map((field) => (
        <FormField key={field.name} label={t(field.label)} hint={t(field.hint)} error={formState.errors[field.name]?.message} required>
          <Input
            type="password"
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            {...register(field.name)}
          />
        </FormField>
      ))}

      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
        <Icon name="ShieldCheck" size={16} className="shrink-0 text-[var(--color-success)]" />
        <span>{t('storeSettings.payments.wompi.secureNotice')}</span>
      </p>

      {!isOnline && (
        <p role="status" className="flex items-center gap-2 text-xs text-[var(--color-warning-text)]">
          <Icon name="WifiOff" size={14} className="shrink-0" />
          <span>{t('common.offline')}</span>
        </p>
      )}

      {save.error && (
        <ErrorState
          title={t('storeSettings.payments.wompi.saveError')}
          message={t('storeSettings.payments.wompi.saveErrorMessage')}
          error={save.error}
        />
      )}

      <div className="flex flex-col-reverse gap-2 pt-2 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          <Icon name="X" size={14} />
          <span>{t('storeSettings.cancel')}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={save.isPending} disabled={!isOnline}>
          <Icon name="PlugZap" size={14} />
          <span>{t('storeSettings.payments.wompi.submit')}</span>
        </Button>
      </div>
    </form>
  );
};

interface WompiDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WompiDialog: React.FC<WompiDialogProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('storeSettings.payments.wompi.dialogTitle')}
      description={t('storeSettings.payments.wompi.dialogDescription')}
      dismissible={false}
    >
      {/* Se monta solo abierto: al cerrar se descartan los valores escritos. */}
      {isOpen && <WompiForm onClose={onClose} />}
    </Dialog>
  );
};
