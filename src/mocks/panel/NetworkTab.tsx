import { useMemo, useState } from 'react';
import { z } from 'zod';
import {
  BROWSER_LATENCY_MS,
  updateDevState,
  type DevState,
  type EndpointOverride,
} from '../devState';
import { Badge, EmptyNote, FIELD_CLASS, Field, PanelButton, Section, Toggle } from './controls';

const METHODS: readonly EndpointOverride['method'][] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*'];
const LATENCIES: readonly number[] = [0, 300, 1000, 3000];

const methodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*']);
const kindSchema = z.enum(['offline', 'forbidden', 'unauthorized', 'server_error', 'rate_limited', 'empty', 'slow']);

const KINDS: readonly { value: EndpointOverride['kind']; label: string; hint: string }[] = [
  { value: 'empty', label: 'Vacío (lista sin datos)', hint: 'Responde una lista vacía; el resto de endpoints sigue normal.' },
  { value: 'server_error', label: 'Error 500', hint: 'Puedes elegir el código HTTP (400–599).' },
  { value: 'rate_limited', label: 'Error 429', hint: 'Incluye la cabecera Retry-After: 30.' },
  { value: 'forbidden', label: 'Sin permiso (403)', hint: 'Simula que el rol no puede ver ese recurso.' },
  { value: 'unauthorized', label: 'Sesión vencida (401)', hint: 'Responde 401: la app debe llevar a iniciar sesión sin perder el contexto.' },
  { value: 'offline', label: 'Sin conexión', hint: 'Falla como un error de red, sin respuesta.' },
  { value: 'slow', label: 'Lento', hint: 'Retrasa solo ese endpoint antes de responder.' },
];

const overrideSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', '*']),
  path: z
    .string()
    .min(1, 'Escribe una ruta.')
    .max(200, 'La ruta es demasiado larga.')
    .regex(/^\//, 'La ruta debe empezar por «/».')
    .refine((value) => !/\s/.test(value), 'La ruta no puede tener espacios.'),
  kind: kindSchema,
  status: z.number().int().min(400, 'El código debe estar entre 400 y 599.').max(599, 'El código debe estar entre 400 y 599.').exactOptional(),
  delayMs: z.number().int().min(0, 'La demora debe ser positiva.').max(30000, 'El máximo es 30 000 ms.').exactOptional(),
});

const PRESETS: readonly { id: string; label: string; apply: () => void }[] = [
  {
    id: 'normal',
    label: 'Normal',
    apply: () =>
      updateDevState({
        offline: false,
        forbidden: false,
        simulateError500: false,
        simulateError429: false,
        latencyMs: BROWSER_LATENCY_MS,
        overrides: [],
      }),
  },
  {
    id: 'offline',
    label: 'Cortar la red',
    apply: () => updateDevState({ offline: true, forbidden: false, simulateError500: false, simulateError429: false }),
  },
  {
    id: 'server-error',
    label: 'Servidor caído',
    apply: () => updateDevState({ offline: false, forbidden: false, simulateError500: true, simulateError429: false }),
  },
  {
    id: 'slow',
    label: 'Todo lento',
    apply: () => updateDevState({ offline: false, forbidden: false, simulateError500: false, simulateError429: false, latencyMs: 3000 }),
  },
  {
    id: 'session-expired',
    label: 'Sesión vencida',
    apply: () =>
      updateDevState({
        offline: false,
        forbidden: false,
        simulateError500: false,
        simulateError429: false,
        overrides: [{ method: '*', path: '/*', kind: 'unauthorized' }],
      }),
  },
  {
    id: 'forbidden',
    label: 'Sin permiso',
    apply: () => updateDevState({ offline: false, forbidden: true, simulateError500: false, simulateError429: false }),
  },
];

const kindLabel = (kind: EndpointOverride['kind']): string =>
  KINDS.find((candidate) => candidate.value === kind)?.label ?? kind;

export const NetworkTab = ({ state }: { state: DevState }) => {
  const [method, setMethod] = useState<EndpointOverride['method']>('GET');
  const [path, setPath] = useState('');
  const [kind, setKind] = useState<EndpointOverride['kind']>('empty');
  const [status, setStatus] = useState('500');
  const [delayMs, setDelayMs] = useState('3000');
  const [error, setError] = useState<string | null>(null);

  const latencyOptions = useMemo(() => {
    const options = new Set<number>(LATENCIES);
    options.add(state.latencyMs);
    return [...options].sort((left, right) => left - right);
  }, [state.latencyMs]);

  const addOverride = () => {
    if (kind === 'server_error' && !/^\d{3}$/.test(status.trim())) {
      setError('El código HTTP debe tener 3 dígitos (400–599).');
      return;
    }
    if (kind === 'slow' && !/^\d{1,5}$/.test(delayMs.trim())) {
      setError('La demora debe ser un número de milisegundos.');
      return;
    }

    const candidate: EndpointOverride = { method, path: path.trim(), kind };
    if (kind === 'server_error') candidate.status = Number.parseInt(status, 10);
    if (kind === 'slow') candidate.delayMs = Number.parseInt(delayMs, 10);

    const parsed = overrideSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del escenario.');
      return;
    }
    updateDevState({ overrides: [...state.overrides, parsed.data] });
    setPath('');
    setError(null);
  };

  const current = KINDS.find((candidate) => candidate.value === kind);

  return (
    <div className="space-y-4">
      <Section
        title="Presets de red"
        description="Un clic deja el mock en un caso reconocible para revisar estados de la interfaz."
        action={
          <Badge tone={state.offline || state.forbidden || state.simulateError500 || state.simulateError429 ? 'warning' : 'success'}>
            {state.offline || state.forbidden || state.simulateError500 || state.simulateError429 ? 'Con fallas' : 'Sano'}
          </Badge>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <PanelButton key={preset.id} onClick={preset.apply} aria-label={`Aplicar preset ${preset.label}`}>
              {preset.label}
            </PanelButton>
          ))}
        </div>
      </Section>

      <Section title="Comportamiento global" description="Afecta a todas las rutas de /api/v1 mientras esté activo.">
        <Toggle
          label="Sin conexión"
          description="Toda petición falla como si no hubiera red."
          checked={state.offline}
          onChange={(value) => updateDevState({ offline: value })}
        />
        <Toggle
          label="Sin permiso (403 global)"
          description="Todas las rutas responden 403 para revisar el estado «sin permiso»."
          checked={state.forbidden}
          onChange={(value) => updateDevState({ forbidden: value })}
        />
        <Toggle
          label="Error 500 global"
          description="Fuerza un error interno en todas las peticiones."
          checked={state.simulateError500}
          onChange={(value) => updateDevState({ simulateError500: value })}
        />
        <Toggle
          label="Error 429 global"
          description="Simula el límite de solicitudes con Retry-After."
          checked={state.simulateError429}
          onChange={(value) => updateDevState({ simulateError429: value })}
        />
        <Field label="Latencia base" hint="Retrasa cada petición para ver skeletons y estados de carga.">
          <select
            aria-label="Latencia base"
            className={FIELD_CLASS}
            value={state.latencyMs}
            onChange={(event) => updateDevState({ latencyMs: Number(event.target.value) })}
          >
            {latencyOptions.map((ms) => (
              <option key={ms} value={ms}>
                {ms} ms
              </option>
            ))}
          </select>
        </Field>
      </Section>

      <Section
        title="Por endpoint"
        description="La ruta es relativa a /api/v1. Admite :param y * (ej. /orders/:id)."
        action={
          state.overrides.length > 0 ? (
            <PanelButton variant="ghost" onClick={() => updateDevState({ overrides: [] })}>
              Quitar todos
            </PanelButton>
          ) : null
        }
      >
        <form
          className="space-y-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            addOverride();
          }}
        >
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
            <Field label="Método">
              <select
                aria-label="Método"
                className={FIELD_CLASS}
                value={method}
                onChange={(event) => setMethod(methodSchema.catch('GET').parse(event.target.value))}
              >
                {METHODS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Ruta (ej. /orders/:id)">
              <input
                aria-label="Ruta (ej. /orders/:id)"
                placeholder="/orders"
                className={FIELD_CLASS}
                value={path}
                onChange={(event) => setPath(event.target.value)}
              />
            </Field>
          </div>
          <Field label="Escenario" hint={current?.hint}>
            <select
              aria-label="Escenario"
              className={FIELD_CLASS}
              value={kind}
              onChange={(event) => setKind(kindSchema.catch('empty').parse(event.target.value))}
            >
              {KINDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>

          {kind === 'server_error' ? (
            <Field label="Código HTTP">
              <input
                aria-label="Código HTTP"
                type="number"
                min={400}
                max={599}
                className={FIELD_CLASS}
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              />
            </Field>
          ) : null}
          {kind === 'slow' ? (
            <Field label="Demora (ms)">
              <input
                aria-label="Demora (ms)"
                type="number"
                min={0}
                max={30000}
                step={100}
                className={FIELD_CLASS}
                value={delayMs}
                onChange={(event) => setDelayMs(event.target.value)}
              />
            </Field>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs font-semibold text-[var(--color-danger-text)]">
              {error}
            </p>
          ) : null}

          <PanelButton type="submit" variant="primary" className="w-full">
            Añadir
          </PanelButton>
        </form>

        {state.overrides.length === 0 ? (
          <EmptyNote>Sin overrides. Todas las rutas usan el comportamiento global.</EmptyNote>
        ) : (
          <ul className="space-y-1.5">
            {state.overrides.map((item, index) => (
              <li
                key={`${item.method}-${item.path}-${item.kind}-${index}`}
                className="flex items-start justify-between gap-2 rounded-lg border border-[var(--color-border-subtle)] p-2"
              >
                <div className="min-w-0">
                  <p className="break-all text-xs font-bold text-[var(--color-text)]">
                    <span className="mr-1 text-[var(--color-primary)]">{item.method}</span>
                    {item.path}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                    {kindLabel(item.kind)}
                    {item.status ? ` · HTTP ${item.status}` : ''}
                    {item.delayMs !== undefined ? ` · ${item.delayMs} ms` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Quitar ${item.method} ${item.path}`}
                  onClick={() => updateDevState({ overrides: state.overrides.filter((_, position) => position !== index) })}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] text-sm text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
};
