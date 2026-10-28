import React from 'react';
import { useAssistantContext } from '../model/AssistantContext';
import { AssistantLauncher as LauncherUI } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { useStoreConfig } from '@/shared/commerce';
import { AssistantChat } from './AssistantChat';

/** El asistente solo aparece si la tienda lo tiene habilitado en su configuración pública. */
export const AssistantConnector = () => {
  const { isOpen, toggle, close } = useAssistantContext();
  const { data: config } = useStoreConfig();

  if (!config?.assistant.enabled) return null;

  return (
    <>
      <LauncherUI isOpen={isOpen} onClick={toggle} />
      <PanelUI isOpen={isOpen} onClose={close}>
        <AssistantChat />
      </PanelUI>
    </>
  );
};
