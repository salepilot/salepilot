import { useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { z } from 'zod';
import { db } from '../db';
import {
  BROWSER_LATENCY_MS,
  getDevStateSnapshot,
  resetDevState,
  subscribeDevState,
  updateDevState,
  type DevState,
  type EndpointOverride,
} from '../devState';
import { persistedScenariosSchema, clearStoredScenarios } from './persistence';

const LATENCIES = [0, 300, 1000, 3000] as const;
const STATUSES: readonly DevState['subscriptionStatus'][] = ['trialing', 'trial_expired', 'free', 'past_due', 'canceled', 'active'];
const METHODS: readonly EndpointOverride['method'][] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*'];
const KINDS: readonly { value: EndpointOverride['kind']; label: string }[] = [
  { value: 'empty', label: 'Vacío (lista sin datos)' },
  { value: 'server_error', label: 'Error 500' },
  { value: 'rate_limited', label: 'Error 429' },
  { value: 'forbidden', label: 'Sin permiso (403)' },
  { value: 'offline', label: 'Sin conexión' },
  { value: 'slow', label: 'Lento (3 s)' },
];
const SCENARIOS: readonly (readonly [keyof DevState['scenarios'], string])[] = [
  ['outOfStockCheckout', 'Sin stock al pagar'],
  ['priceChangedCheckout', 'Cambió el precio'],
  ['noCoverageAddress', 'Dirección sin cobertura'],
  ['paymentRejected', 'Pago rechazado'],
  ['paymentPending', 'Pago pendiente'],
  ['timeoutCheckout', 'Tiempo agotado'],
  ['payOnDelivery', 'Pago contra entrega'],
];

const subscriptionSchema = persistedScenariosSchema.shape.subscriptionStatus;
const overrideKindSchema = z.enum(['offline', 'forbidden', 'server_error', 'rate_limited', 'empty', 'slow']);
const overrideMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*']);

const fieldClass = 'rounded border border-slate-400 bg-white px-2 py-1 text-sm text-slate-900';

const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) => (
  <label className="flex items-center gap-2 py-1 text-sm">
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4" />
    {label}
  </label>
);

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-slate-300 pt-2">
    <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-700">{title}</h3>
    {children}
  </section>
);

export const DevPanel = () => {
  const state = useSyncExternalStore(subscribeDevState, getDevStateSnapshot);
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<EndpointOverride['method']>('GET');
  const [path, setPath] = useState('');
  const [kind, setKind] = useState<EndpointOverride['kind']>('empty');
  const panelId = useId();

  const addOverride = () => {
    const trimmed = path.trim();
    if (!trimmed.startsWith('/')) return;
    const override: EndpointOverride = { method, path: trimmed, kind };
    updateDevState({ overrides: [...state.overrides, override] });
    setPath('');
  };

  const resetAll = () => {
    resetDevState();
    db.reset();
    clearStoredScenarios();
    updateDevState({ latencyMs: BROWSER_LATENCY_MS });
  };

  return (
    <div className="fixed bottom-20 left-2 z-[2147483000] text-slate-900 lg:bottom-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border-2 border-amber-700 bg-amber-300 px-3 py-2 text-xs font-bold shadow"
      >
        Mock · Solo desarrollo
      </button>
      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="Control de escenarios del mock (solo desarrollo)"
          className="mt-2 max-h-[70vh] w-[min(22rem,calc(100vw-1rem))] space-y-2 overflow-y-auto rounded-lg border-2 border-amber-700 bg-amber-50 p-3 shadow-xl"
        >
          <Section title="Red">
            <Toggle label="Sin conexión" checked={state.offline} onChange={(value) => updateDevState({ offline: value })} />
            <Toggle label="Sin permiso (403 global)" checked={state.forbidden} onChange={(value) => updateDevState({ forbidden: value })} />
            <Toggle label="Error 500 global" checked={state.simulateError500} onChange={(value) => updateDevState({ simulateError500: value })} />
            <Toggle label="Error 429 global" checked={state.simulateError429} onChange={(value) => updateDevState({ simulateError429: value })} />
            <label className="mt-1 flex items-center gap-2 text-sm">
              Latencia
              <select
                className={fieldClass}
                value={state.latencyMs}
                onChange={(event) => updateDevState({ latencyMs: Number(event.target.value) })}
              >
                {LATENCIES.map((ms) => (
                  <option key={ms} value={ms}>
                    {ms} ms
                  </option>
                ))}
              </select>
            </label>
          </Section>

          <Section title="Por endpoint">
            <div className="flex flex-wrap items-center gap-1">
              <select
                aria-label="Método"
                className={fieldClass}
                value={method}
                onChange={(event) => setMethod(overrideMethodSchema.catch('GET').parse(event.target.value))}
              >
                {METHODS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <input
                aria-label="Ruta (ej. /orders/:id)"
                placeholder="/orders"
                className={`${fieldClass} min-w-0 flex-1`}
                value={path}
                onChange={(event) => setPath(event.target.value)}
              />
              <select
                aria-label="Escenario"
                className={fieldClass}
                value={kind}
                onChange={(event) => setKind(overrideKindSchema.catch('empty').parse(event.target.value))}
              >
                {KINDS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button type="button" onClick={addOverride} className="rounded bg-slate-800 px-2 py-1 text-sm font-semibold text-white">
                Añadir
              </button>
            </div>
            <ul className="mt-1 space-y-1">
              {state.overrides.map((item, index) => (
                <li key={`${item.method}${item.path}${item.kind}`} className="flex items-center justify-between gap-2 text-sm">
                  <span className="break-all">
                    {item.method} {item.path} → {item.kind}
                  </span>
                  <button
                    type="button"
                    aria-label={`Quitar ${item.method} ${item.path}`}
                    onClick={() => updateDevState({ overrides: state.overrides.filter((_, position) => position !== index) })}
                    className="rounded border border-slate-500 px-2 text-sm"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Tienda">
            <Toggle
              label="Mostrar la tienda aunque esté en borrador"
              checked={state.storeVisibleOverride}
              onChange={(value) => updateDevState({ storeVisibleOverride: value })}
            />
          </Section>

          <Section title="Negocio">
            <Toggle label="Persona con dos negocios (selector)" checked={state.multiBusiness} onChange={(value) => updateDevState({ multiBusiness: value })} />
          </Section>

          <Section title="Compra">
            {SCENARIOS.map(([key, label]) => (
              <Toggle
                key={key}
                label={label}
                checked={state.scenarios[key]}
                onChange={(value) => updateDevState({ scenarios: { ...state.scenarios, [key]: value } })}
              />
            ))}
          </Section>

          <Section title="Plan (reflejo del servidor)">
            <label className="flex items-center gap-2 text-sm">
              Estado
              <select
                className={fieldClass}
                value={state.subscriptionStatus}
                onChange={(event) => updateDevState({ subscriptionStatus: subscriptionSchema.catch('trialing').parse(event.target.value) })}
              >
                {STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label className="mt-1 flex items-center gap-2 text-sm">
              Uso {state.usagePercentage}%
              <input
                type="range"
                min={0}
                max={100}
                value={state.usagePercentage}
                onChange={(event) => updateDevState({ usagePercentage: Number(event.target.value) })}
              />
            </label>
          </Section>

          <div className="flex gap-2 border-t border-slate-300 pt-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded bg-slate-800 px-2 py-1 text-sm font-semibold text-white">
              Recargar
            </button>
            <button type="button" onClick={resetAll} className="rounded border border-slate-700 px-2 py-1 text-sm font-semibold">
              Restablecer todo
            </button>
          </div>
          <p className="text-xs text-slate-700">Los cambios aplican a las próximas peticiones. «Recargar» conserva los escenarios (esta pestaña).</p>
        </div>
      )}
    </div>
  );
};
