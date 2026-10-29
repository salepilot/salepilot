import React from 'react';
import { MessageSquare } from 'lucide-react';
import { IconButton } from '../../atoms/IconButton';

interface AssistantLauncherProps {
  onClick: () => void;
  isOpen: boolean;
}

export const AssistantLauncher: React.FC<AssistantLauncherProps> = ({ onClick, isOpen }) => {
  return (
    <div className="fixed bottom-6 right-6 z-50 animate-bounce-in">
      <IconButton
        variant="primary"
        size="lg"
        onClick={onClick}
        aria-label={isOpen ? "Cerrar asistente" : "Abrir asistente de compras"}
        className="w-14 h-14 shadow-2xl ring-4 ring-white"
      >
        <MessageSquare className={`w-7 h-7 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
      </IconButton>
    </div>
  );
};
