import React from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../../atoms/IconButton';

interface AssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export const AssistantPanel: React.FC<AssistantPanelProps> = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed bottom-24 right-6 w-80 md:w-96 h-[500px] max-h-[70vh] bg-white rounded-2xl shadow-2xl border z-50 flex flex-col animate-slide-up-fade">
      <div className="p-4 border-b flex items-center justify-between bg-blue-600 text-white rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">🤖</div>
          <div>
            <h3 className="font-bold text-sm">Asistente de Compras</h3>
            <span className="text-xs text-blue-100 flex items-center gap-1">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              En línea
            </span>
          </div>
        </div>
        <IconButton aria-label="Cerrar asistente" variant="ghost" size="sm" onClick={onClose} className="text-white hover:bg-white/10">
          <X className="w-5 h-5" />
        </IconButton>
      </div>
      <div className="flex-1 overflow-y-auto bg-gray-50 flex flex-col">
        {children || (
          <div className="flex-1 p-4 flex flex-col justify-center items-center text-center gap-2">
            <p className="text-gray-500 text-sm">¿En qué puedo ayudarte hoy?</p>
          </div>
        )}
      </div>
    </div>
  );
};
