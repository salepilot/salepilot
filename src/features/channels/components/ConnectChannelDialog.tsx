import React, { useState } from 'react';
import { Globe, MessageSquare, ShieldCheck } from 'lucide-react';
import { InstagramIcon, FacebookIcon } from './channelIcons';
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

const defaultNameFor = (selected: ChannelTypeValue): string => {
  const option = CHANNEL_OPTIONS.find((candidate) => candidate.id === selected);
  return option ? t(option.label) : '';
};

const ICONS: Record<ChannelTypeValue, React.ElementType> = {
  whatsapp: MessageSquare,
  instagram: InstagramIcon,
  messenger: FacebookIcon,
  webchat: Globe,
};

/**
 * Conexión de un canal: la persona elige el canal y su nombre, y el servidor devuelve la dirección
 * de autorización del proveedor. El navegador no recibe ni guarda tokens ni secretos.
 */
const ConnectChannelForm: React.FC<Pick<ConnectChannelDialogProps, 'onClose' | 'navigateTo'>> = ({ onClose, navigateTo = redirectToProvider }) => {
  const { t } = useTranslation();
  const connect = useConnectChannel();
  const [type, setType] = useState<ChannelTypeValue>(CHANNEL_TYPES.whatsapp);
  const [name, setName] = useState(() => defaultNameFor(CHANNEL_TYPES.whatsapp));
  const [nameError, setNameError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError(t('settings.connect.errName'));
      return;
    }
    setNameError(null);
    try {
      const authorizationUrl = await connect.mutateAsync({ type, name: name.trim() });
      navigateTo(authorizationUrl);
    } catch {
      // El error se muestra abajo desde connect.error
    }
  };

  const isPlanLimit = connect.error instanceof ApiError && connect.error.code === PLAN_LIMIT_CODE;
  const errorKey: TranslationKey = isPlanLimit ? 'settings.connect.planLimit' : 'settings.connect.error';

  return (
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold text-[var(--color-text)] mb-2">{t('settings.connect.chooseChannel')}</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CHANNEL_OPTIONS.map((option) => {
              const ChannelIconComponent = ICONS[option.id];
              return (
                <label
                  key={option.id}
                  className="flex items-center gap-3 p-3 min-h-[56px] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer has-[:checked]:border-[var(--color-primary)] has-[:checked]:ring-2 has-[:checked]:ring-[var(--color-primary)]"
                >
                  <input
                    type="radio"
                    name="channelType"
                    value={option.id}
                    checked={type === option.id}
                    onChange={() => {
                      setType(option.id);
                      setName(defaultNameFor(option.id));
                    }}
                    className="h-4 w-4 accent-[var(--color-primary)]"
                  />
                  <span className={`p-2 rounded-lg ${option.color}`}>
                    <Icon icon={ChannelIconComponent} size="md" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-[var(--color-text)]">{t(option.label)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <FormField label={t('settings.connect.channelName')} error={nameError ?? undefined} required>
          <Input id="channelName" value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" />
        </FormField>

        <p className="flex items-start gap-2 text-xs text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] p-3 rounded-xl">
          <Icon icon={ShieldCheck} size="sm" variant="success" aria-hidden="true" className="shrink-0" />
          <span>{t('settings.connect.secureNotice')}</span>
        </p>

        {connect.error && <ErrorState title={t(errorKey)} message={t('settings.connect.errorMessage')} error={connect.error} />}

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('settings.connect.cancel')}
          </Button>
          <Button type="submit" variant="primary" isLoading={connect.isPending}>
            {t('settings.connect.continue')}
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
