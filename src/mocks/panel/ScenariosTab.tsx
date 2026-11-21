import { queryClient } from '@/shared/api';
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
  { key: 'storeTemplates', label: 'Plantillas de página', description: 'Categoría, búsqueda, carrito y 404 de la tienda con plantilla por documento.' },
];

/** Clave raíz de las consultas del onboarding (la feature no se importa desde `mocks/`). */
const ONBOARDING_QUERY_KEY = ['onboarding'] as const;
/** Clave de la consulta del sector del negocio (`shared/sectors`). */
const SECTOR_QUERY_KEY = ['business-sector'] as const;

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
        title="Guía de activación"
        description="El servidor simulado responde la guía como terminada: sirve para ver cómo queda el panel sin la cinta de avance y con la guía completa."
        action={<Badge tone={state.setupGuideCompleted ? "success" : "neutral"}>{state.setupGuideCompleted ? "completa" : "con pendientes"}</Badge>}
      >
        <Toggle
          label="Completar la guía de activación"
          description="Todos los pasos llegan como hechos; la cinta del panel desaparece. Al apagarlo vuelve el avance real del mock."
          checked={state.setupGuideCompleted}
          onChange={(value) => {
            updateDevState({ setupGuideCompleted: value });
            void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
          }}
        />
      </Section>

      <Section
        title="Sector del negocio"
        description="El servidor simulado responde que el negocio eligió un sector: sirve para ver la sugerencia en «Bot → Identidad» y en «Mi tienda → Apariencia»."
        action={<Badge tone={state.sectorChosen ? "success" : "neutral"}>{state.sectorChosen ? "elegido" : "sin elegir"}</Badge>}
      >
        <Toggle
          label="Negocio con sector elegido"
          description="Responde un sector con valores sugeridos. Al apagarlo vuelve lo que se haya guardado en la bienvenida."
          checked={state.sectorChosen}
          onChange={(value) => {
            updateDevState({ sectorChosen: value });
            void queryClient.invalidateQueries({ queryKey: SECTOR_QUERY_KEY });
          }}
        />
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
