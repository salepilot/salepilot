import React, { useState } from 'react';
import { ConnectForm, type ConnectOption } from './ConnectForm';
import { CustomWebhookForm } from './CustomWebhookForm';
import { IntegrationProviderIcon } from './IntegrationProviderIcon';
import { Dialog } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useConnectIntegration, useCreateCustomWebhook, type IntegrationProviderValue } from '../api/useChannels';
import { INTEGRATION_OPTIONS, INTEGRATION_PROVIDERS, redirectToProvider } from '../channels.constants';

interface ConnectIntegrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Cómo se sale hacia el proveedor; por defecto redirige la ventana. Se inyecta en pruebas. */
  navigateTo?: (url: string) => void;
}

export const ConnectIntegrationBody: React.FC<Pick<ConnectIntegrationDialogProps, 'onClose' | 'navigateTo'>> = ({ onClose, navigateTo = redirectToProvider }) => {
  const { t } = useTranslation();
  const connect = useConnectIntegration();
  const createWebhook = useCreateCustomWebhook();
  /** Nombre elegido en el primer paso; si existe, se pide la dirección y el secreto del webhook propio. */
  const [webhookName, setWebhookName] = useState<string | null>(null);
  const options: ConnectOption<IntegrationProviderValue>[] = INTEGRATION_OPTIONS.map((option) => ({
    ...option,
    icon: <IntegrationProviderIcon provider={option.id} size={18} />,
  }));

  if (webhookName !== null) {
    return (
      <CustomWebhookForm
        submitLabel={t('settings.webhook.create')}
        backLabel={t('settings.webhook.back')}
        onBack={() => setWebhookName(null)}
        isPending={createWebhook.isPending}
        error={createWebhook.error}
        onSubmit={async (values) => {
          await createWebhook.mutateAsync({ name: webhookName, ...values });
          onClose();
        }}
      />
    );
  }

  return (
    <ConnectForm
      legend={t('settings.connect.chooseIntegration')}
      nameLabel={t('settings.connect.integrationName')}
      options={options}
      planLimitTitle={t('settings.connect.integrationPlanLimit')}
      onSubmit={async (provider, name) => {
        // El webhook propio no usa OAuth: pasa a un segundo paso con la dirección y el secreto.
        if (provider === INTEGRATION_PROVIDERS.customWebhook) {
          setWebhookName(name);
          return;
        }
        navigateTo(await connect.mutateAsync({ provider, name }));
      }}
      onClose={onClose}
      isPending={connect.isPending}
      error={connect.error}
    />
  );
};

export const ConnectIntegrationDialog: React.FC<ConnectIntegrationDialogProps> = ({ isOpen, onClose, navigateTo }) => {
  const { t } = useTranslation();
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('settings.connect.integrationTitle')} description={t('settings.connect.integrationSubtitle')}>
      <ConnectIntegrationBody onClose={onClose} {...(navigateTo ? { navigateTo } : {})} />
    </Dialog>
  );
};
