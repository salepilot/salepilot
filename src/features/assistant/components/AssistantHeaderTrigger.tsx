import React from 'react';
import { Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useStoreConfig } from '@/shared/commerce';
import { useAssistantContext } from '../model/AssistantContext';

/**
 * Entrada del asistente en la cabecera de la tienda. Sustituye al botón flotante para no
 * tapar tarjetas, botones de compra ni el resumen del checkout.
 */
export const AssistantHeaderTrigger: React.FC = () => {
  const { t } = useTranslation();
  const { isOpen, toggle } = useAssistantContext();
  const { data: config } = useStoreConfig();

  if (!config?.assistant.enabled) return null;

  return (
    <IconButton
      aria-label={isOpen ? t('storefront.assistant.close') : t('storefront.assistant.open')}
      aria-expanded={isOpen}
      aria-haspopup="dialog"
      variant="ghost"
      onClick={toggle}
    >
      <Icon name="MessageSquare" size="md" />
    </IconButton>
  );
};
