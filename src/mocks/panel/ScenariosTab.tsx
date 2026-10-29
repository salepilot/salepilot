import { updateDevState, type DevState } from '../devState';
import { Badge, Field, PanelButton, Section, Toggle } from './controls';

const CHECKOUT_SCENARIOS: readonly {
  key: keyof DevState['scenarios'];
  label: string;
  description: string;
}[] = [
  { key: 'outOfStockCheckout', label: 'Sin stock al pagar', description: 'El checkout responde 409 al confirmar.' },
  { key: 'priceChangedCheckout', label: 'Cambió el precio', description: 'El total del servidor no coincide con el mostrado.' },
  { key: 'noCoverageAddress', label: 'Dirección sin cobertura', description: 'La dirección no tiene envío disponible.' },
  { key: 'paymentRejected', label: 'Pago rechazado', description: 'La pasarela rechaza el medio de pago.' },
  { key: 'paymentPending', label: 'Pago pendiente', description: 'El pedido queda esperando confirmación.' },
  { key: 'timeoutCheckout', label: 'Tiempo agotado', description: 'La pasarela no responde a tiempo.' },
  { key: 'payOnDelivery', label: 'Pago contra entrega', description: 'Flujo alterno sin cobro en línea.' },
];

const STATUSES: readonly { value: DevState['subscriptionStatus']; label: string }[] = [
  { value: 'trialing', label: 'Prueba' },
  { value: 'trial_expired', label: 'Prueba terminada' },
  { value: 'free', label: 'Gratuito' },
  { value: 'past_due', label: 'Pago pendiente' },
  { value: 'canceled', label: 'Cancelado' },
  { value: 'active', label: 'Activo' },
];

export const ScenariosTab = ({ state }: { state: DevState }) => {
  const activeCheckout = CHECKOUT_SCENARIOS.filter((scenario) => state.scenarios[scenario.key]).length;

  return (
    <div className="space-y-4">
      <Section
        title="Checkout y posventa"
        description="El servidor simulado devuelve estos casos; la UI debe explicarlos y permitir reintentar."
        action={<Badge tone={activeCheckout > 0 ? 'warning' : 'neutral'}>{activeCheckout} activos</Badge>}
      >
        {CHECKOUT_SCENARIOS.map((scenario) => (
          <Toggle
            key={scenario.key}
            label={scenario.label}
            description={scenario.description}
            checked={state.scenarios[scenario.key]}
            onChange={(value) => updateDevState({ scenarios: { ...state.scenarios, [scenario.key]: value } })}
          />
        ))}
      </Section>

      <Section title="Tienda y negocio" description="Cambia lo que ve el panel sin tocar los datos de la tienda.">
        <Toggle
          label="Mostrar la tienda aunque esté en borrador"
          description="Permite abrir la tienda pública mientras los ajustes siguen en borrador."
          checked={state.storeVisibleOverride}
          onChange={(value) => updateDevState({ storeVisibleOverride: value })}
        />
        <Toggle
          label="Persona con dos negocios (selector)"
          description="Activa el segundo negocio de prueba para revisar el selector y el aislamiento."
          checked={state.multiBusiness}
          onChange={(value) => updateDevState({ multiBusiness: value })}
        />
      </Section>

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
};
