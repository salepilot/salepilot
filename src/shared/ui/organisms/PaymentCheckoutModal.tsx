import React, { useState, useEffect } from 'react';
import type { SubscriptionPlan } from '@/shared/api';
import { PLAN_CONFIGS, useSubscription, getTestCardConfig, validateTestCard } from '@/shared/entitlements';
import { Card, Button, Badge } from '../atoms';
import { X, CreditCard, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';

interface PaymentCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetPlan: SubscriptionPlan;
  onSuccess?: () => void;
}

export const PaymentCheckoutModal: React.FC<PaymentCheckoutModalProps> = ({
  isOpen,
  onClose,
  targetPlan,
  onSuccess,
}) => {
  const { upgradePlan } = useSubscription();
  const testCard = getTestCardConfig();
  const planConfig = PLAN_CONFIGS[targetPlan] || PLAN_CONFIGS.pro;

  const [cardHolder, setCardHolder] = useState('Superadmin Tienda');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Resetting error state when modal opens is intentional
      setError(null);
      setIsProcessing(false);
      setIsSuccess(false);
    }
  }, [isOpen, targetPlan]);

  if (!isOpen) return null;

  // Format card number with spaces every 4 digits
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
    const parts = raw.match(/.{1,4}/g);
    setCardNumber(parts ? parts.join(' ') : raw);
  };

  // Format expiry date as MM/YY
  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    if (raw.length >= 3) {
      raw = raw.slice(0, 2) + '/' + raw.slice(2);
    }
    setExpiry(raw);
  };

  // Format CVC up to 4 digits
  const handleCvcChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 4);
    setCvc(raw);
  };

  // Quick 1-click test card filler
  const handleFillTestCard = () => {
    setCardNumber(testCard.number);
    setExpiry(testCard.expiry);
    setCvc(testCard.cvc);
    setCardHolder('Superadmin Prueba');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate inputs using the test card standard
    const validation = validateTestCard(cardNumber, expiry, cvc);
    if (!validation.valid) {
      setError(validation.message || 'Datos de tarjeta inválidos');
      return;
    }

    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);
      setIsSuccess(true);
      upgradePlan(targetPlan);

      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
      }, 1400);
    }, 1100);
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <Card className="w-full max-w-lg p-5 sm:p-7 space-y-5 shadow-2xl relative max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-start border-b border-gray-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">Pasarela de Pago Segura</h2>
              <Badge variant="info" className="text-[10px]">Modo Prueba</Badge>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Activación de Plan {planConfig.name} para tu tienda
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {isSuccess ? (
          /* Payment Success State */
          <div className="py-8 text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-sm">
              <CheckCircle2 size={36} />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-extrabold text-gray-900">¡Pago Aprobado con Éxito!</h3>
              <p className="text-sm text-gray-600 max-w-xs mx-auto">
                Tu cuenta ha sido actualizada al <strong>Plan {planConfig.name}</strong>.
              </p>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl text-xs max-w-sm mx-auto border border-emerald-200">
              ✓ Todas las limitaciones han sido expandidas de acuerdo a tu nuevo plan.
            </div>
          </div>
        ) : (
          /* Checkout Form */
          <>
            {/* Plan Summary Card */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/50 border border-indigo-100 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Plan Seleccionado</span>
                <h3 className="text-lg font-extrabold text-gray-900">{planConfig.name}</h3>
                <p className="text-xs text-gray-500">Facturación mensual recurrente</p>
              </div>
              <div className="text-right">
                <span className="text-2xl font-black text-gray-900">{planConfig.price}</span>
                <span className="text-xs text-gray-400 block font-normal">/mes</span>
              </div>
            </div>

            {/* Test Card Quick Helper Card */}
            <div className="p-3.5 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <CreditCard size={15} />
                  <span>Tarjeta Estándar para Pruebas:</span>
                </div>
                <button
                  type="button"
                  onClick={handleFillTestCard}
                  className="text-[11px] font-bold text-primary bg-white hover:bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                >
                  Autocompletar tarjeta
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-white/80 p-2 rounded-lg border border-amber-200/60 text-gray-800">
                <div>
                  <span className="text-[10px] text-gray-400 block font-sans">Número:</span>
                  <span className="font-semibold text-xs">{testCard.number}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block font-sans">Vence:</span>
                  <span className="font-semibold">{testCard.expiry}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block font-sans">CVC:</span>
                  <span className="font-semibold">{testCard.cvc}</span>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-semibold border border-red-100 animate-in fade-in">
                {error}
              </div>
            )}

            {/* Payment Fields */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Nombre del Titular
                </label>
                <input
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  placeholder="Nombre y Apellido"
                  required
                  className="w-full p-2.5 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                  Número de Tarjeta (Cuatro grupos de unos)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={handleCardNumberChange}
                    placeholder="1111 1111 1111 1111"
                    required
                    maxLength={19}
                    className="w-full p-2.5 pr-10 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm font-mono bg-white"
                  />
                  <CreditCard size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    Vencimiento (MM/AA)
                  </label>
                  <input
                    type="text"
                    value={expiry}
                    onChange={handleExpiryChange}
                    placeholder="08/30"
                    required
                    maxLength={5}
                    className="w-full p-2.5 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm font-mono bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                    CVC (Código de Seguridad)
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      value={cvc}
                      onChange={handleCvcChange}
                      placeholder="432"
                      required
                      maxLength={4}
                      className="w-full p-2.5 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm font-mono bg-white"
                    />
                    <Lock size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  variant="primary"
                  type="submit"
                  fullWidth
                  isLoading={isProcessing}
                  className="!py-3 text-sm font-bold shadow-md"
                >
                  <ShieldCheck size={16} className="mr-1.5" />
                  <span>Pagar {planConfig.price} y Activar Plan</span>
                </Button>
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400 pt-1">
                <Lock size={12} />
                <span>Simulación segura de pago. Sin cargos reales.</span>
              </div>
            </form>
          </>
        )}
      </Card>
    </div>
  );
};
