import { updateDevState, type DevState } from '../devState';
import { Badge, Field, PanelButton, Section } from './controls';

const STATUSES: readonly { value: DevState['subscriptionStatus']; label: string }[] = [
  { value: 'trialing', label: 'Prueba' },
  { value: 'trial_expired', label: 'Prueba terminada' },
  { value: 'free', label: 'Gratuito' },
  { value: 'past_due', label: 'Pago pendiente' },
  { value: 'canceled', label: 'Cancelado' },
  { value: 'active', label: 'Activo' },
];

export const PlanTab = ({ state }: { state: DevState }) => (
  <div className="space-y-4">
    <Section
      title="Plan y uso (reflejo del servidor)"
      description="El mock cambia lo que entrega el servidor; el front solo refleja el estado."
      action={<Badge tone={state.subscriptionStatus === 'active' ? 'success' : 'warning'}>{state.subscriptionStatus}</Badge>}
    >
      <div role="group" aria-label="Estado de la suscripción" className="flex flex-wrap gap-1.5">
        {STATUSES.map((status) => (
          <button
            key={status.value}
            type="button"
            aria-pressed={state.subscriptionStatus === status.value}
            onClick={() => updateDevState({ subscriptionStatus: status.value })}
            className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
              state.subscriptionStatus === status.value
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
            }`}
          >
            {status.label}
          </button>
        ))}
      </div>

      {state.subscriptionStatus === 'canceled' ? (
        <Field label={`Días restantes del periodo: ${state.canceledDaysLeft}`}>
          <input
            aria-label="Días restantes del periodo"
            type="range"
            min={0}
            max={30}
            value={state.canceledDaysLeft}
            onChange={(event) => updateDevState({ canceledDaysLeft: Number(event.target.value) })}
            className="w-full accent-[var(--color-primary)]"
          />
        </Field>
      ) : null}

      <Field label={`Uso del plan: ${state.usagePercentage}%`} hint="Se reparte entre mensajes, canales, asientos y tokens del mock.">
        <input
          aria-label="Uso del plan"
          type="range"
          min={0}
          max={100}
          step={5}
          value={state.usagePercentage}
          onChange={(event) => updateDevState({ usagePercentage: Number(event.target.value) })}
          className="w-full accent-[var(--color-primary)]"
        />
      </Field>

      <PanelButton onClick={() => updateDevState({ subscriptionStatus: 'trialing', usagePercentage: 25, canceledDaysLeft: 5 })}>
        Volver al estado inicial del plan
      </PanelButton>
    </Section>
  </div>
);
