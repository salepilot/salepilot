import { updateDevState, type DevState } from '../devState';
import { buildStoreUrl } from './queryFlags';
import { Badge, PanelButton, Section, Toggle } from './controls';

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

      <Section
        title="Tienda pública"
        description="La tienda no tiene panel de desarrollo: recibe estos escenarios por la dirección que arma el botón de abajo."
      >
        <Toggle
          label="Mostrar la tienda aunque esté en borrador"
          description="Permite abrir la tienda pública mientras los ajustes siguen en borrador."
          checked={state.storeVisibleOverride}
          onChange={(value) => updateDevState({ storeVisibleOverride: value })}
        />
        <PanelButton onClick={() => window.open(buildStoreUrl(state), '_blank', 'noopener,noreferrer')} className="w-full">
          Abrir la tienda con estos escenarios
        </PanelButton>
      </Section>
    </div>
  );
};
