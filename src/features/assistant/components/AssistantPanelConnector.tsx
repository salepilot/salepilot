import React from 'react';
import { useAssistantContext } from '../model/AssistantContext';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { useStoreConfig } from '@/shared/commerce';
import { AssistantChat } from './AssistantChat';

/** Panel del asistente sin lanzador flotante: la entrada vive en la cabecera. */
export const AssistantPanelConnector: React.FC = () => {
  const { isOpen, close } = useAssistantContext();
  const { data: config } = useStoreConfig();

  if (!config?.assistant.enabled) return null;

  return (
    <PanelUI isOpen={isOpen} onClose={close}>
      <AssistantChat />
    </PanelUI>
  );
};
