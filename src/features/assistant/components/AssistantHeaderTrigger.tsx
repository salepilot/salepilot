import React from 'react';
import { Button, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useStoreConfig } from '@/shared/commerce';
import { analytics } from '@/shared/analytics';
import { ASSISTANT_ANALYTICS_SOURCE, STORE_EVENTS } from '@/shared/analytics/events.constants';
import { useAssistantContext } from '../model/AssistantContext';

/**
 * Entrada del asesor en la cabecera de la tienda. En móvil y tablet es un icono (no tapa nada);
 * desde `xl` suma una etiqueta visible para que la función se descubra sin competir con la compra.
 */
export const AssistantHeaderTrigger: React.FC = () => {
  const { t } = useTranslation();
  const { isOpen, toggle } = useAssistantContext();
  const { data: config } = useStoreConfig();

  if (!config?.assistant.enabled) return null;

  const handleToggle = () => {
    if (!isOpen) analytics.track(STORE_EVENTS.assistantOpen, { source: ASSISTANT_ANALYTICS_SOURCE.header });
    toggle();
  };

  return (
    <>
      <IconButton
        aria-label={isOpen ? t('storefront.assistant.close') : t('storefront.assistant.open')}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        variant="ghost"
        className="xl:hidden"
        onClick={handleToggle}
      >
        <Icon name="MessageSquare" size="md" />
      </IconButton>
      <Button
        variant="ghost"
        size="sm"
        className="hidden xl:inline-flex"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={handleToggle}
      >
        <Icon name="MessageSquare" size={16} />
        <span>{t('storefront.assistant.openShort')}</span>
      </Button>
    </>
  );
};
