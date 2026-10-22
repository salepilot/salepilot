import { Link } from 'react-router-dom';
import { Rocket, CheckCircle2, ArrowRight } from 'lucide-react';
import { Button, Card, PageShell } from '@/shared/ui';

export const OnboardingPage = () => {
  const steps = [
    { title: 'Conectar Canal', desc: 'Vincia tu cuenta de WhatsApp, Instagram o Facebook', done: false },
    { title: 'Sincronizar Catálogo', desc: 'Sube tus productos o conecta tu sistema ERP Odoo', done: false },
    { title: 'Configurar Bot', desc: 'Personaliza los mensajes iniciales e intenciones', done: false },
  ];

  return (
    <PageShell
      title="Bienvenido a SalePilot"
      description="Configura tu asistente de ventas en pocos pasos"
    >
      <div className="max-w-xl mx-auto space-y-6 pb-12">
        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-2xl shrink-0">
              <Rocket size={32} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
                Guía de Onboarding Inicial
              </h1>
              <p className="text-xs text-[var(--color-text-muted)]">
                Completa estas tareas sencillas para empezar a vender de forma automatizada.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {steps.map((step, idx) => (
              <div
                key={idx}
                className="p-4 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-start gap-3"
              >
                <div className="p-1 rounded-full bg-[var(--color-surface)] border border-[var(--color-border)] mt-0.5">
                  <CheckCircle2 size={16} className="text-[var(--color-text-muted)]" />
                </div>
                <div className="flex-1">
                  <h2 className="text-sm font-bold text-[var(--color-text)]">{idx + 1}. {step.title}</h2>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link to="/">
              <Button variant="primary" fullWidth>
                <span>Ir al Panel Principal</span>
                <ArrowRight size={16} className="ml-2" />
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </PageShell>
  );
};
