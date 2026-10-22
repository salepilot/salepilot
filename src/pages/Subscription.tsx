import { useState } from 'react';
import { SubscriptionPlan } from '../types/api';
import { Card, Button, Badge } from '../components/ui';
import { Check, Sparkles, CreditCard } from 'lucide-react';
import { useRBAC } from '../hooks/useRBAC';
import { PLAN_CONFIGS } from '../context/SubscriptionContext';
import { PaymentCheckoutModal } from '../components/PaymentCheckoutModal';

export const SubscriptionPage = () => {
  const { subscription, checkPermission } = useRBAC();
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState<SubscriptionPlan | null>(null);

  const canManageBilling = checkPermission('manage_billing').allowed;
  const plans = Object.values(PLAN_CONFIGS);

  const handleOpenCheckout = (planId: SubscriptionPlan) => {
    if (!canManageBilling) {
      alert('Solo el administrador de la cuenta puede gestionar la suscripción.');
      return;
    }
    setSelectedPlanForCheckout(planId);
  };

  return (
    <div className="space-y-6 pb-24 max-w-6xl mx-auto">
      {/* Checkout Modal with standard test card */}
      {selectedPlanForCheckout && (
        <PaymentCheckoutModal
          isOpen={!!selectedPlanForCheckout}
          onClose={() => setSelectedPlanForCheckout(null)}
          targetPlan={selectedPlanForCheckout}
        />
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Planes y Suscripción</h1>
          <p className="text-sm text-gray-500">
            Explora los planes disponibles y actualiza tu suscripción en cualquier momento
          </p>
        </div>

        <div className="flex items-center gap-2">
          {subscription.isTrialActive ? (
            <Badge variant="success" className="text-xs px-3 py-1">
              Prueba Gratuita ({subscription.trialDaysRemaining} de {subscription.trialTotalDays} días)
            </Badge>
          ) : (
            <Badge variant="info" className="text-xs px-3 py-1">
              Plan {subscription.currentPlanConfig.name} Activo
            </Badge>
          )}
        </div>
      </div>

      {/* Trial Status or Active Subscription Overview Card */}
      {subscription.isTrialActive ? (
        <Card className="bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/40 border-indigo-100 p-6 space-y-4 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-emerald-600 text-white rounded-lg">
                  <CreditCard size={16} />
                </span>
                <h3 className="text-lg font-bold text-gray-900">
                  Prueba Gratuita ({subscription.trialTotalDays} Días Totales)
                </h3>
                <Badge variant={subscription.trialDaysRemaining > 0 ? 'success' : 'danger'}>
                  {subscription.trialDaysRemaining} Días Restantes
                </Badge>
              </div>
              <p className="text-xs text-gray-600 max-w-xl">
                Configurado para pruebas. La prueba incluye 1 bot de WhatsApp con hasta 5 leads diarios sin costo. Puedes probar la compra con la tarjeta estándar.
              </p>
            </div>

            {canManageBilling && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSelectedPlanForCheckout('pro')}
                className="w-full sm:w-auto text-xs whitespace-nowrap shadow-sm"
              >
                <Sparkles size={14} className="mr-1" /> Activar Plan Pro con Tarjeta
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <Card className="bg-gradient-to-r from-emerald-50/60 to-indigo-50/40 border-emerald-200 p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-emerald-600 text-white rounded-lg">
                <Check size={16} />
              </span>
              <h3 className="text-base font-bold text-gray-900">
                Plan {subscription.currentPlanConfig.name} Activo
              </h3>
              <Badge variant="success" className="text-xs">Suscripción Pagada</Badge>
            </div>
            <p className="text-xs text-gray-600 mt-1">
              Disfrutas de capacidad ampliada: {subscription.currentPlanConfig.maxBots} bots, {subscription.currentPlanConfig.maxLeadsPerDay} leads/día y {subscription.currentPlanConfig.maxUsers} usuarios.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedPlanForCheckout('business')}
            className="w-full sm:w-auto text-xs"
          >
            Escalar a Plan Negocios
          </Button>
        </Card>
      )}

      {/* Plans Comparison Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        {plans.map((plan) => {
          const isCurrent = subscription.plan === plan.id && !subscription.isTrialActive;
          const isPopular = plan.id === 'pro';

          return (
            <Card 
              key={plan.id} 
              className={`flex flex-col justify-between relative transition-all ${
                isPopular ? 'border-primary ring-2 ring-primary/20 shadow-md' : ''
              } ${isCurrent ? 'bg-indigo-50/20' : ''}`}
            >
              {isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <Badge variant="info" className="flex items-center gap-1 shadow-xs">
                    <Sparkles size={12} /> Más Popular
                  </Badge>
                </div>
              )}

              <div>
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
                  {isCurrent && (
                    <Badge variant="success">Plan Activo</Badge>
                  )}
                </div>

                <p className="text-3xl font-extrabold mt-3 text-primary">
                  {plan.price}<span className="text-sm font-normal text-gray-500">/mes</span>
                </p>

                <ul className="mt-6 space-y-3 text-xs sm:text-sm text-gray-600">
                  {plan.features.map(f => (
                    <li key={f} className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-green-50 text-green-600 flex items-center justify-center flex-shrink-0">
                        <Check size={12} />
                      </div>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 pt-4 border-t border-gray-100">
                {canManageBilling ? (
                  <Button 
                    variant={isCurrent ? 'secondary' : isPopular ? 'primary' : 'outline'}
                    fullWidth
                    disabled={isCurrent}
                    onClick={() => handleOpenCheckout(plan.id)}
                    className="cursor-pointer"
                  >
                    {isCurrent ? 'Plan Actual' : `Elegir ${plan.name} con Tarjeta`}
                  </Button>
                ) : (
                  <Button 
                    variant="secondary" 
                    fullWidth 
                    disabled 
                    className="text-xs"
                  >
                    Solo Administradores
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
