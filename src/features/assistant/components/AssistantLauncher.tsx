import React from 'react';
import { AssistantLauncher as LauncherUI } from '@/shared/ui/commerce/organisms/AssistantLauncher';
import { useAssistantContext } from '../model/AssistantContext';

export const AssistantLauncher = () => {
  const { isOpen, toggle } = useAssistantContext();
  return <LauncherUI isOpen={isOpen} onClick={toggle} />;
};
