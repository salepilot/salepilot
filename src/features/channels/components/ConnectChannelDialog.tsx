import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChannelTypeIcon } from './channelIcons';
import { ApiError } from '@/shared/api';
import { Button, Dialog, ErrorState, FormField, Icon, Input } from '@/shared/ui';
import { t, useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { useConnectChannel, type ChannelTypeValue } from '../api/useChannels';
import { CHANNEL_OPTIONS, CHANNEL_TYPES, PLAN_LIMIT_CODE, redirectToProvider } from '../channels.constants';

interface ConnectChannelDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Cómo se sale hacia el proveedor; por defecto redirige la ventana. Se inyecta en pruebas. */
  navigateTo?: (url: string) => void;
}

/** Nombre máximo del canal que admite el contrato (api/openapi.yaml: POST /channels/connect-sessions). */
const CHANNEL_NAME_MAX = 80;

const defaultNameFor = (selected: ChannelTypeValue): string => {
  const option = CHANNEL_OPTIONS.find((candidate) => candidate.id === selected);
  return option ? t(option.label) : '';
};

const connectSchema = () =>
  z.object({
    type: z.enum([CHANNEL_TYPES.whatsapp, CHANNEL_TYPES.instagram, CHANNEL_TYPES.messenger, CHANNEL_TYPES.webchat]),
    name: z
      .string()
      .trim()
      .min(2, t('settings.connect.errName'))
      .max(CHANNEL_NAME_MAX, t('settings.connect.errNameLong', { max: CHANNEL_NAME_MAX })),
  });

type ConnectFormValues = z.infer<ReturnType<typeof connectSchema>>;

/**
 * Conexión de un canal: la persona elige el canal y su nombre, y el servidor devuelve la dirección
 * de autorización del proveedor. El navegador no recibe ni guarda tokens ni secretos.
 */
const ConnectChannelForm: React.FC<Pick<ConnectChannelDialogProps, 'onClose' | 'navigateTo'>> = ({ onClose, navigateTo = redirectToProvider }) => {
  const { t: translate } = useTranslation();
  const connect = useConnectChannel();
  const { register, handleSubmit, getValues, setValue, formState } = useForm<ConnectFormValues>({
    resolver: zodResolver(connectSchema()),
    defaultValues: { type: CHANNEL_TYPES.whatsapp, name: defaultNameFor(CHANNEL_TYPES.whatsapp) },
  });

  const submit = handleSubmit(async (values) => {
    try {
      const authorizationUrl = await connect.mutateAsync({ type: values.type, name: values.name.trim() });
      navigateTo(authorizationUrl);
    } catch {
      // El error se muestra abajo desde connect.error
    }
  });

  /** Al cambiar de canal se sugiere su nombre, sin pisar un nombre ya personalizado. */
  const handleTypeChange = (nextType: ChannelTypeValue) => {
    const current = getValues('name').trim();
    const defaults = CHANNEL_OPTIONS.map((option) => t(option.label));
    if (!current || defaults.includes(current)) {
      setValue('name', defaultNameFor(nextType));
    }
  };

  const isPlanLimit = connect.error instanceof ApiError && connect.error.code === PLAN_LIMIT_CODE;
  const errorKey: TranslationKey = isPlanLimit ? 'settings.connect.planLimit' : 'settings.connect.error';

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold text-[var(--color-text)] mb-2">{translate('settings.connect.chooseChannel')}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CHANNEL_OPTIONS.map((option) => (
            <label
              key={option.id}
              className="flex items-center gap-3 p-3 min-h-[56px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)]"
            >
              <input
                type="radio"
                value={option.id}
                className="h-4 w-4 accent-[var(--color-primary)]"
                {...register('type', { onChange: () => handleTypeChange(option.id) })}
              />
              <span className={`p-2 rounded-lg ${option.color}`}>
                <ChannelTypeIcon type={option.id} size={18} />
              </span>
              <span className="text-sm font-semibold text-[var(--color-text)]">{translate(option.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <FormField label={translate('settings.connect.channelName')} error={formState.errors.name?.message} required>
        <Input maxLength={CHANNEL_NAME_MAX} autoComplete="off" {...register('name')} />
      </FormField>

      <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
        <Icon name="ShieldCheck" size={16} className="shrink-0 text-[var(--color-success)]" />
        <span>{translate('settings.connect.secureNotice')}</span>
      </p>

      {connect.error && (
        <ErrorState title={translate(errorKey)} message={translate('settings.connect.errorMessage')} error={connect.error} />
      )}

      <div className="flex flex-col-reverse gap-2 pt-2 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          <Icon name="X" size={14} />
          <span>{translate('settings.connect.cancel')}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={connect.isPending}>
          <Icon name="ArrowRight" size={14} />
          <span>{translate('settings.connect.continue')}</span>
        </Button>
      </div>
    </form>
  );
};

export const ConnectChannelDialog: React.FC<ConnectChannelDialogProps> = ({ isOpen, onClose, navigateTo }) => {
  const { t: translate } = useTranslation();
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={translate('settings.connect.title')} description={translate('settings.connect.subtitle')}>
      <ConnectChannelForm onClose={onClose} {...(navigateTo ? { navigateTo } : {})} />
    </Dialog>
  );
};
