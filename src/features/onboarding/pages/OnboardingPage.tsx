import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button } from '@/shared/ui';
import { Sparkles, ArrowRight } from 'lucide-react';
import { OnboardingChecklist } from '../components/OnboardingChecklist';
import { useAuth } from '@/features/auth';

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="min-h-[100dvh] bg-[var(--color-surface-subtle)] py-8 px-4 sm:px-6 lg:px-8 safe-padding-bottom">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Welcome Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Paso a paso de bienvenida</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)] tracking-tight">
            ¡Hola, {user?.fullName || 'bienvenido'}! Vamos a activar tu negocio
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-text-muted)] max-w-lg mx-auto">
            Configura los canales y la información de tus productos para que tu bot comience a atender clientes y registrar ventas automáticamente.
          </p>
        </div>

        {/* The Checklist Card */}
        <OnboardingChecklist defaultExpanded={true} />

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[var(--color-text-muted)] text-center sm:text-left">
            Puedes retomar esta guía en cualquier momento desde tu panel de inicio.
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/')}
            className="w-full sm:w-auto shadow-sm"
          >
            <span>Ir al panel principal</span>
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        </div>
      </div>
    </div>
  );
};
