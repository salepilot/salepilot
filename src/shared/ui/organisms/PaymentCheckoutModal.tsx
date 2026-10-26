import React, { useState } from 'react';
import { Dialog } from './Dialog';
import { Button } from '../atoms/Button';
import { ExternalLink, ShieldCheck, AlertCircle } from 'lucide-react';
import { isAllowedCheckoutUrl } from '@/shared/entitlements/paymentConfig';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetPlan: string;
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  onClose,
  targetPlan,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProceedToHostedCheckout = async () => {
    setIsLoading(true);
    setError(null);
    analytics.track('checkout_started', { targetPlan });

    try {
      const response = await apiClient.POST('/billing/checkout-sessions', {
        body: { planId: `plan_${targetPlan}` },
      });

      if (response.error || !response.data) {
        throw new Error('No se pudo generar la sesión de pago segura.');
      }

      // Check URL from response (field can be url or checkoutUrl)
      const data = response.data as { url?: string; checkoutUrl?: string };
      const redirectUrl = data.url || data.checkoutUrl;

      if (!redirectUrl || !isAllowedCheckoutUrl(redirectUrl)) {
        throw new Error('La pasarela de pago devuelta no está en la lista de dominios seguros permitidos.');
      }

      // Redirect securely to hosted gateway
      window.location.assign(redirectUrl);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al conectar con la pasarela de pagos.';
      setError(message);
      setIsLoading(false);
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Pago Seguro por Pasarela Alojada"
      description="Serás redirigido a la pasarela de pagos autorizada para completar la transacción de forma segura."
    >
      <div className="space-y-4 py-2">
        <div className="p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--color-text-muted)] space-y-1">
            <p className="font-semibold text-[var(--color-text)]">
              Máxima seguridad y protección de tus datos
            </p>
            <p>
              SalePilot nunca almacena ni solicita información de tarjetas de crédito o datos bancarios en este sitio. Todo el procesamiento se realiza directamente en la plataforma certificada de la pasarela de pagos.
            </p>
          </div>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-red-50 text-red-700 text-xs rounded-xl flex items-center gap-2 border border-red-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleProceedToHostedCheckout}
            isLoading={isLoading}
            className="flex items-center gap-1.5"
          >
            <span>Ir a pagar de forma segura</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
