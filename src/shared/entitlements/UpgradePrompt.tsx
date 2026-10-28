import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, Button } from '@/shared/ui';
import { apiEvents, type PaymentRequiredDetails } from '@/shared/api';
import { Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import { analytics } from '@/shared/analytics';

export const UpgradePrompt: React.FC = () => {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [details, setDetails] = useState<PaymentRequiredDetails | null>(null);

  useEffect(() => {
    const unsubscribe = apiEvents.on('payment_required', (data) => {
      setDetails(data);
      setIsOpen(true);
      analytics.track('upgrade_cta_clicked', {
        reason: data.code || 'payment_required',
        requestId: data.requestId,
      });
    });
    return unsubscribe;
  }, []);

  const handleGoToPlans = () => {
    setIsOpen(false);
    navigate('/subscription');
  };

  const code = details?.code || 'feature_not_in_plan';
  const message = details?.message || 'Para acceder a esta función, actualiza tu plan de suscripción.';

  const title =
    code === 'trial_expired'
      ? 'Tu periodo de prueba ha concluido'
      : code === 'plan_limit_reached'
      ? 'Límite de consumo alcanzado'
      : 'Función no incluida en tu plan actual';

  return (
    <Dialog
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      title={title}
      description={message}
    >
      <div className="space-y-4 py-2">
        <div className="p-4 bg-[var(--color-primary-light)]/20 border border-[var(--color-primary)]/20 rounded-2xl flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="text-xs text-[var(--color-text)] space-y-1">
            <p className="font-bold">Continúa automatizando tus ventas sin interrupciones</p>
            <p className="text-[var(--color-text-muted)]">
              {code === 'trial_expired'
                ? 'Puedes elegir un plan de pago para conservar todas las funciones de IA, o continuar con nuestro plan gratuito con límites básicos.'
                : 'Mejora a un plan superior para aumentar tus capacidades, canales de mensajería y asesores simultáneos.'}
            </p>
          </div>
        </div>

        {details?.requestId && (
          <p className="text-[10px] text-[var(--color-text-subtle)] text-right">
            ID de solicitud: {details.requestId}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={() => setIsOpen(false)}>
            Cerrar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleGoToPlans}
            className="flex items-center gap-1.5 shadow-xs"
          >
            <span>Ver planes disponibles</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
