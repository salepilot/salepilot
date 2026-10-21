import React from 'react';
import { useSubscription } from '../context/SubscriptionContext';
import { Link } from 'react-router-dom';
import { Clock, ArrowRight, AlertCircle, Sparkles } from 'lucide-react';

export const TrialManagerBanner: React.FC = () => {
  const { isTrialActive, trialDaysRemaining, trialTotalDays, plan } = useSubscription();

  // If user upgraded to a paid plan (Pro or Business)
  if (!isTrialActive && plan !== 'starter') {
    return (
      <div className="bg-emerald-700 text-white px-3.5 py-1.5 sm:px-6 sm:py-2 flex items-center justify-between text-xs font-medium shadow-xs select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <Sparkles size={11} className="text-white" />
          </div>
          <span className="truncate">
            <span className="font-bold">Plan {plan === 'pro' ? 'Pro' : 'Negocios'} Activo:</span> Todos los canales y capacidad ampliada habilitados.
          </span>
        </div>
        <Link
          to="/subscription"
          className="inline-flex items-center gap-1 bg-white text-emerald-800 hover:bg-emerald-50 font-bold px-2.5 py-1 rounded-md text-[11px] transition-colors flex-shrink-0 ml-2"
        >
          <span>Ver consumo</span>
          <ArrowRight size={11} />
        </Link>
      </div>
    );
  }

  // If the trial has expired and user hasn't upgraded
  if (!isTrialActive && trialDaysRemaining <= 0) {
    return (
      <div className="bg-amber-600 text-white px-3.5 py-2 sm:px-6 sm:py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium shadow-xs select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <AlertCircle size={13} className="text-white" />
          </div>
          <span className="truncate">
            <span className="font-bold">Tu prueba ha finalizado.</span> Selecciona un plan para seguir vendiendo.
          </span>
        </div>
        <Link
          to="/subscription"
          className="inline-flex items-center gap-1 bg-white text-amber-700 hover:bg-amber-50 font-bold px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg text-xs transition-colors flex-shrink-0 ml-2 shadow-xs"
        >
          <span>Elegir plan</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    );
  }

  // Active Free Trial: Ultra-clean, mobile-first standard banner with exact days from env
  return (
    <div className="bg-primary text-white px-3.5 py-2 sm:px-6 sm:py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium shadow-xs select-none">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
          <Clock size={12} className="text-white" />
        </div>
        <span className="truncate">
          <span className="font-bold">Prueba gratuita:</span> {trialDaysRemaining} de {trialTotalDays} días restantes
        </span>
      </div>

      <Link
        to="/subscription"
        className="inline-flex items-center gap-1 bg-white text-primary hover:bg-indigo-50 font-bold px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-lg text-xs transition-colors flex-shrink-0 ml-2 shadow-xs active:scale-95"
      >
        <span>Mejorar</span>
        <ArrowRight size={13} />
      </Link>
    </div>
  );
};
