import React from 'react';
import { AssistantPanel as PanelUI } from '@/shared/ui/commerce/organisms/AssistantPanel';
import { useAssistantContext } from '../model/AssistantContext';

export const AssistantPanel = ({ children }: { children?: React.ReactNode }) => {
  const { isOpen, close } = useAssistantContext();
  return <PanelUI isOpen={isOpen} onClose={close}>{children}</PanelUI>;
};
