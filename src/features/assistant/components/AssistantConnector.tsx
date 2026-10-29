import React from 'react';
import { useAssistantContext } from '../model/AssistantContext';
import { AssistantLauncher as LauncherUI } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { AssistantChat } from './AssistantChat';
import { useEntitlements } from '@/shared/entitlements/hooks';

export const AssistantConnector = () => {
  const { isOpen, toggle, close } = useAssistantContext();
  const { features } = useEntitlements();
  
  if (!features?.['store.assistant']) return null;
  
  return (
    <>
      <LauncherUI isOpen={isOpen} onClick={toggle} />
      <PanelUI isOpen={isOpen} onClose={close}>
        <AssistantChat />
      </PanelUI>
    </>
  );
};
