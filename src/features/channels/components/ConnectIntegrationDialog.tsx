import React, { useState } from 'react';
import { ConnectForm, type ConnectOption } from './ConnectForm';
import { CredentialsForm } from './CredentialsForm';
import { CustomWebhookForm } from './CustomWebhookForm';
import { IntegrationProviderIcon } from './IntegrationProviderIcon';
import { toCredentials } from './credentialsPayload';
import { IntegrationCategoryPicker } from './IntegrationCategoryPicker';
import { Button, Dialog, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import {
  useConnectIntegration,
  useCreateCredentialsIntegration,
  useCreateCustomWebhook,
  type IntegrationProviderAny,
} from '../api/useChannels';
import {
  INTEGRATION_GROUP_LABELS,
  INTEGRATION_OPTIONS,
  INTEGRATION_PROVIDERS,
  type IntegrationGroup,
  isCredentialProvider,
  redirectToProvider,
  type CredentialProvider,
} from '../channels.constants';

interface ConnectIntegrationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Cómo se sale hacia el proveedor; por defecto redirige la ventana. Se inyecta en pruebas. */
  navigateTo?: (url: string) => void;
}

/** Segundo paso del alta cuando el proveedor no usa OAuth: el nombre ya elegido y, si aplica, el proveedor. */
type ExtraStep = { kind: 'webhook'; name: string } | { kind: 'credentials'; name: string; provider: CredentialProvider } | null;

export const ConnectIntegrationBody: React.FC<Pick<ConnectIntegrationDialogProps, 'onClose' | 'navigateTo'>> = ({ onClose, navigateTo = redirectToProvider }) => {
  const { t } = useTranslation();
  const connect = useConnectIntegration();
  const createWebhook = useCreateCustomWebhook();
  const createCredentials = useCreateCredentialsIntegration();
  const [extraStep, setExtraStep] = useState<ExtraStep>(null);
  /** Tipo elegido en el primer paso; hasta entonces solo se muestran los tipos. */
  const [category, setCategory] = useState<IntegrationGroup | null>(null);
  const options: ConnectOption<IntegrationProviderAny>[] = INTEGRATION_OPTIONS.filter((option) => option.group === category).map((option) => ({
    ...option,
    nextStep: option.id === INTEGRATION_PROVIDERS.customWebhook || isCredentialProvider(option.id),
    icon: <IntegrationProviderIcon provider={option.id} size={18} />,
  }));

  if (extraStep?.kind === 'webhook') {
    return (
      <CustomWebhookForm
        submitLabel={t('settings.webhook.create')}
        backLabel={t('settings.webhook.back')}
        onBack={() => setExtraStep(null)}
        isPending={createWebhook.isPending}
        error={createWebhook.error}
        onSubmit={async (values) => {
          await createWebhook.mutateAsync({ name: extraStep.name, ...values });
          onClose();
        }}
      />
    );
  }

  if (extraStep?.kind === 'credentials') {
    const { provider, name } = extraStep;
    return (
      <CredentialsForm
        provider={provider}
        submitLabel={t('settings.credentials.connect')}
        backLabel={t('settings.webhook.back')}
        onBack={() => setExtraStep(null)}
        isPending={createCredentials.isPending}
        error={createCredentials.error}
        onSubmit={async (values) => {
          await createCredentials.mutateAsync({ provider, name, credentials: toCredentials(provider, values) });
          onClose();
        }}
      />
    );
  }

  if (category === null) return <IntegrationCategoryPicker onSelect={setCategory} />;

  return (
    <div className="space-y-4">
      <Button type="button" variant="ghost" size="sm" onClick={() => setCategory(null)}>
        <Icon name="ArrowLeft" size={14} />
        <span>{t('settings.changeCategory')}</span>
      </Button>
      <ConnectForm
        legend={t('settings.categoryOptions', { category: t(INTEGRATION_GROUP_LABELS[category]) })}
        nameLabel={t('settings.connect.integrationName')}
        options={options}
        planLimitTitle={t('settings.connect.integrationPlanLimit')}
        onSubmit={async (provider, name) => {
          // El webhook propio y las cuentas con credenciales no usan OAuth: pasan a un segundo paso.
          if (provider === INTEGRATION_PROVIDERS.customWebhook) {
            setExtraStep({ kind: 'webhook', name });
            return;
          }
          if (isCredentialProvider(provider)) {
            setExtraStep({ kind: 'credentials', name, provider });
            return;
          }
          navigateTo(await connect.mutateAsync({ provider, name }));
        }}
        onClose={onClose}
        isPending={connect.isPending}
        error={connect.error}
      />
    </div>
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
