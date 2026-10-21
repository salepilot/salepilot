import React from 'react';
import { useSubscription } from '../context/SubscriptionContext';
import { Card, Button, Badge } from './ui';
import { MessageSquare, Check, Clock, X, Zap } from 'lucide-react';

export const TrialPopup = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { setTrialActive, setTrialDays, isTrialActive, trialDaysRemaining } = useSubscription();

  if (!isOpen) return null;

  const handleStartTrial = () => {
    setTrialActive(true);
    setTrialDays(7);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <Card className="w-full max-w-sm p-6 relative shadow-2xl border-indigo-100">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100"
        >
          <X size={18} />
        </button>

        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-green-50 text-green-600 mx-auto flex items-center justify-center shadow-inner">
            <MessageSquare size={24} />
          </div>

          <div>
            <Badge variant="success" className="mb-2">Prueba Gratuita 7 Días</Badge>
            <h2 className="text-xl font-extrabold text-gray-900">
              {isTrialActive ? 'Tu Prueba de WhatsApp Está Activa' : 'Prueba SalePilot Gratis'}
            </h2>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Disfruta de 7 días sin costo adicional para automatizar tus ventas por WhatsApp.
            </p>
          </div>

          <div className="p-3.5 bg-gray-50 rounded-2xl border border-gray-100 text-left space-y-2 text-xs text-gray-700">
            <div className="flex items-center gap-2">
              <Check size={14} className="text-green-600 flex-shrink-0" />
              <span>Canal habilitado: <strong>1 Bot de WhatsApp</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-green-600 flex-shrink-0" />
              <span>Hasta <strong>5 leads de clientes por día</strong></span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-green-600 flex-shrink-0" />
              <span>1 Usuario administrador principal</span>
            </div>
            <div className="flex items-center gap-2">
              <Check size={14} className="text-green-600 flex-shrink-0" />
              <span>Sin tarjeta de crédito ni cobros automáticos</span>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <Button
              variant="primary"
              fullWidth
              onClick={handleStartTrial}
            >
              <Zap size={16} /> <span>{isTrialActive ? `Continuar (${trialDaysRemaining} días restantes)` : 'Comenzar Prueba Gratuita'}</span>
            </Button>
            <Button
              variant="ghost"
              fullWidth
              onClick={onClose}
              className="text-xs !py-1.5"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
