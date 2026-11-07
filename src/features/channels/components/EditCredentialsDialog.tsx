import React from 'react';
import { Dialog } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { IntegrationViewModel } from '../api/mappers';
import { useUpdateCredentialsIntegration } from '../api/useChannels';
import { isCredentialProvider } from '../channels.constants';
import { CredentialsForm } from './CredentialsForm';
import { toCredentials } from './credentialsPayload';

interface EditCredentialsDialogProps {
  /** Integración cuyas credenciales se reemplazan; `null` mantiene el diálogo cerrado. */
  integration: IntegrationViewModel | null;
  onClose: () => void;
}

const EditCredentialsBody: React.FC<{ integration: IntegrationViewModel; onClose: () => void }> = ({ integration, onClose }) => {
  const { t } = useTranslation();
  const update = useUpdateCredentialsIntegration();
  const { provider } = integration;
  if (!isCredentialProvider(provider)) return null;
  return (
    <CredentialsForm
      provider={provider}
      isEditing
      submitLabel={t('settings.credentials.save')}
      backLabel={t('settings.connect.cancel')}
      onBack={onClose}
      isPending={update.isPending}
      error={update.error}
      onSubmit={async (values) => {
        await update.mutateAsync({ id: integration.id, body: { credentials: toCredentials(provider, values) } });
        onClose();
      }}
    />
  );
};

/** Reemplaza las credenciales. Se monta solo abierto: al cerrar se descarta lo escrito. */
export const EditCredentialsDialog: React.FC<EditCredentialsDialogProps> = ({ integration, onClose }) => {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen={integration !== null}
      onClose={onClose}
      title={t('settings.credentials.editTitle')}
      description={t('settings.credentials.editSubtitle')}
      dismissible={false}
    >
      {integration && <EditCredentialsBody integration={integration} onClose={onClose} />}
    </Dialog>
  );
};
