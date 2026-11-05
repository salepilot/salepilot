import React from 'react';
import { Dialog } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { IntegrationViewModel } from '../api/mappers';
import { useUpdateCustomWebhook } from '../api/useChannels';
import { CustomWebhookForm } from './CustomWebhookForm';

interface EditWebhookDialogProps {
  /** Webhook que se edita; `null` mantiene el diálogo cerrado. */
  integration: IntegrationViewModel | null;
  onClose: () => void;
}

interface EditWebhookBodyProps {
  integration: IntegrationViewModel;
  onClose: () => void;
}

const EditWebhookBody: React.FC<EditWebhookBodyProps> = ({ integration, onClose }) => {
  const { t } = useTranslation();
  const update = useUpdateCustomWebhook();
  return (
    <CustomWebhookForm
      initialUrl={integration.endpointUrl ?? ''}
      submitLabel={t('settings.webhook.save')}
      backLabel={t('settings.connect.cancel')}
      onBack={onClose}
      isPending={update.isPending}
      error={update.error}
      onSubmit={async (values) => {
        await update.mutateAsync({ id: integration.id, body: values });
        onClose();
      }}
    />
  );
};

/** Cambia la dirección o rota el secreto. Se monta solo abierto: al cerrar se descarta lo escrito. */
export const EditWebhookDialog: React.FC<EditWebhookDialogProps> = ({ integration, onClose }) => {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen={integration !== null}
      onClose={onClose}
      title={t('settings.webhook.editTitle')}
      description={t('settings.webhook.editSubtitle')}
      dismissible={false}
    >
      {integration && <EditWebhookBody integration={integration} onClose={onClose} />}
    </Dialog>
  );
};
