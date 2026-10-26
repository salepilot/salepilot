import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clock, AlertTriangle, ArrowRight, X, CreditCard, RefreshCw, Sparkles, CheckCircle2 } from 'lucide-react';
import { useSubscription, useTrial } from '@/shared/entitlements';
import { analytics } from '@/shared/analytics';

export const TrialBanner: React.FC = () => {
  const { status, daysRemaining, urgency, trialEndsAt, cancelAtPeriodEnd } = useTrial();
  const { plan } = useSubscription();
  const [isDismissed, setIsDismissed] = useState(false);

  // Re-evaluation of dismissal on milestone days (7, 3, 1, 0)
  const isMilestone = daysRemaining === 7 || daysRemaining === 3 || daysRemaining === 1 || daysRemaining === 0;

  useEffect(() => {
    try {
      const dismissedKey = `salepilot_banner_dismissed_${status}_${daysRemaining}`;
      const wasDismissed = sessionStorage.getItem(dismissedKey);
      // Milestones always re-appear
      if (wasDismissed === 'true' && !isMilestone) {
        setIsDismissed(true);
      } else {
        setIsDismissed(false);
      }
    } catch {
      // ignore sessionStorage errors in restricted environments
    }
  }, [status, daysRemaining, isMilestone]);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      const dismissedKey = `salepilot_banner_dismissed_${status}_${daysRemaining}`;
      sessionStorage.setItem(dismissedKey, 'true');
    } catch {
      // ignore
    }
  };

  // 1. Paid active plan
  if (status === 'active') {
    if (cancelAtPeriodEnd) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-600 text-white px-3 sm:px-6 py-2 flex items-center justify-between text-xs font-medium shadow-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-100" aria-hidden="true" />
            <span className="truncate">
              Cancelación programada: Conservarás acceso a todas las funciones hasta el final del periodo.
            </span>
          </div>
          <Link
            to="/subscription"
            onClick={() => analytics.track('upgrade_cta_clicked', { action: 'reactivate' })}
            className="inline-flex items-center gap-1 bg-white text-amber-800 hover:bg-amber-50 font-bold px-2.5 py-1 rounded-lg text-xs transition-colors shrink-0 ml-2"
          >
            <span>Reactivar</span>
            <RefreshCw className="w-3 h-3" />
          </Link>
        </div>
      );
    }
    return null;
  }

  // If user dismissed in this session and not a milestone day
  if (isDismissed && !isMilestone && status !== 'past_due' && status !== 'trial_expired') {
    return null;
  }

  // 2. Past Due (Payment pending)
  if (status === 'past_due') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-rose-700 text-white px-3 sm:px-6 py-2 flex items-center justify-between text-xs font-medium shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CreditCard className="w-4 h-4 shrink-0 text-rose-200" aria-hidden="true" />
          <span className="truncate font-semibold">
            Pago pendiente: Actualiza tu método de pago para evitar la interrupción de tus canales.
          </span>
        </div>
        <Link
          to="/subscription"
          onClick={() => analytics.track('upgrade_cta_clicked', { action: 'update_payment' })}
          className="inline-flex items-center gap-1 bg-white text-rose-800 hover:bg-rose-50 font-bold px-2.5 py-1 rounded-lg text-xs transition-colors shrink-0 ml-2 shadow-xs"
        >
          <span>Actualizar método</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  // 3. Canceled
  if (status === 'canceled') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-neutral-800 text-white px-3 sm:px-6 py-2 flex items-center justify-between text-xs font-medium shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
          <span className="truncate">
            Suscripción cancelada. Tus datos están a salvo y puedes reactivar tu plan cuando lo desees.
          </span>
        </div>
        <Link
          to="/subscription"
          onClick={() => analytics.track('upgrade_cta_clicked', { action: 'reactivate' })}
          className="inline-flex items-center gap-1 bg-white text-neutral-900 hover:bg-neutral-100 font-bold px-2.5 py-1 rounded-lg text-xs transition-colors shrink-0 ml-2"
        >
          <span>Reactivar plan</span>
          <RefreshCw className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  // 4. Trial Expired
  if (status === 'trial_expired') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-amber-600 text-white px-3 sm:px-6 py-2 flex items-center justify-between text-xs font-medium shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-100" aria-hidden="true" />
          <span className="truncate">
            <span className="font-bold">Tu prueba gratuita ha finalizado.</span> Elige un plan para continuar con IA o sigue con el plan gratuito.
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          <Link
            to="/subscription"
            onClick={() => analytics.track('upgrade_cta_clicked', { action: 'choose_plan' })}
            className="inline-flex items-center gap-1 bg-white text-amber-800 hover:bg-amber-50 font-bold px-2.5 py-1 rounded-lg text-xs transition-colors shadow-xs"
          >
            <span>Ver opciones</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    );
  }

  // 5. Free Plan (Discreet)
  if (status === 'free') {
    if (isDismissed) return null;
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-[var(--color-surface)] border-b border-[var(--color-border)] text-[var(--color-text)] px-3 sm:px-6 py-1.5 flex items-center justify-between text-xs shadow-xs"
      >
        <div className="flex items-center gap-2 min-w-0 text-[var(--color-text-muted)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
          <span className="truncate">
            Estás en el <span className="font-bold text-[var(--color-text)]">Plan Gratuito</span> (hasta 100 mensajes/mes). Desbloquea más capacidad cuando lo necesites.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-2">
          <Link
            to="/subscription"
            className="font-bold text-[var(--color-primary)] hover:underline text-xs"
          >
            Mejorar plan
          </Link>
          <button
            onClick={handleDismiss}
            aria-label="Cerrar aviso de plan gratuito"
            className="p-1 hover:bg-[var(--color-surface-hover)] rounded-md text-[var(--color-text-muted)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // 6. Active Trial (status === 'trialing')
  const bannerBackground =
    urgency === 'critical'
      ? 'bg-rose-700 text-white'
      : urgency === 'urgent'
      ? 'bg-amber-600 text-white'
      : urgency === 'notice'
      ? 'bg-indigo-700 text-white'
      : 'bg-primary text-white';

  const trialText =
    daysRemaining <= 0
      ? 'Hoy es el último día de tu prueba gratuita.'
      : daysRemaining === 1
      ? 'Último día de tu prueba gratuita.'
      : `Prueba gratuita: ${daysRemaining} días restantes.`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${bannerBackground} px-3 sm:px-6 py-2 flex items-center justify-between text-xs sm:text-sm font-medium shadow-xs transition-colors`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0">
          <Clock className="w-3.5 h-3.5 text-white" aria-hidden="true" />
        </div>
        <span className="truncate">
          <span className="font-bold">{trialText}</span> Todas las funciones Pro habilitadas sin tarjeta.
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-2">
        <Link
          to="/subscription"
          onClick={() => analytics.track('upgrade_cta_clicked', { source: 'trial_banner', daysRemaining })}
          className="inline-flex items-center gap-1 bg-white text-indigo-900 hover:bg-indigo-50 font-bold px-2.5 py-1 sm:px-3 sm:py-1 rounded-lg text-xs transition-colors shadow-xs active:scale-95"
        >
          <span>Mejorar</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
        {!isMilestone && (
          <button
            onClick={handleDismiss}
            aria-label="Cerrar banner de prueba por esta sesión"
            className="p-1 text-white/80 hover:text-white hover:bg-white/10 rounded-md transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// Export as legacy TrialManagerBanner for backward-compatibility
export const TrialManagerBanner = TrialBanner;
