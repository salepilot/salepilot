import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  clearRequestLog,
  getRequestLogSnapshot,
  isRequestLogPaused,
  setRequestLogPaused,
  subscribeRequestLog,
  type RequestLogEntry,
} from './requestLog';
import { Badge, FIELD_CLASS, EmptyNote, PanelButton, Section, Stat } from './controls';

const timeOf = (timestamp: number): string =>
  new Date(timestamp).toLocaleTimeString('es-CO', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });

const outcomeLabel = (entry: RequestLogEntry): string => {
  if (entry.outcome === 'pending') return 'en curso';
  if (entry.outcome === 'error') return 'error de red';
  if (entry.outcome === 'unhandled') return 'sin handler';
  if (entry.outcome === 'bypass') return 'sin mock';
  return 'ok';
};

const statusTone = (entry: RequestLogEntry): 'neutral' | 'danger' | 'warning' | 'success' => {
  if (entry.outcome === 'pending' || entry.status === null) return 'neutral';
  if (entry.status >= 500 || entry.outcome === 'error') return 'danger';
  if (entry.status >= 400) return 'warning';
  return 'success';
};

const isError = (entry: RequestLogEntry): boolean =>
  entry.outcome === 'error' || entry.outcome === 'unhandled' || (entry.status !== null && entry.status >= 400);

const matches = (entry: RequestLogEntry, query: string): boolean => {
  if (query.length === 0) return true;
  const needle = query.toLowerCase();
  return (
    entry.path.toLowerCase().includes(needle) ||
    entry.method.toLowerCase().includes(needle) ||
    (entry.scenario ?? '').toLowerCase().includes(needle) ||
    (entry.apiRequestId ?? '').toLowerCase().includes(needle)
  );
};

export const RequestLogTab = () => {
  const entries = useSyncExternalStore(subscribeRequestLog, getRequestLogSnapshot, getRequestLogSnapshot);
  const paused = useSyncExternalStore(subscribeRequestLog, isRequestLogPaused, isRequestLogPaused);
  const [query, setQuery] = useState('');
  const [onlyErrors, setOnlyErrors] = useState(false);

  const filtered = useMemo(
    () => entries.filter((entry) => (!onlyErrors || isError(entry)) && matches(entry, query.trim())),
    [entries, onlyErrors, query],
  );

  const errors = entries.filter(isError).length;
  const pending = entries.filter((entry) => entry.outcome === 'pending').length;
  const durations = entries
    .map((entry) => entry.durationMs)
    .filter((duration): duration is number => duration !== null);
  const average =
    durations.length > 0 ? Math.round(durations.reduce((total, duration) => total + duration, 0) / durations.length) : 0;

  return (
    <div className="space-y-4">
      <Section
        title="Red en vivo"
        description="Peticiones que pasan por MSW. No se guarda el cuerpo, solo método, ruta y resultado."
        action={<Badge tone={paused ? 'warning' : 'success'}>{paused ? 'en pausa' : 'grabando'}</Badge>}
      >
        <div className="grid grid-cols-4 gap-1.5">
          <Stat label="Total" value={entries.length} />
          <Stat label="Errores" value={errors} tone={errors > 0 ? 'danger' : undefined} />
          <Stat label="En curso" value={pending} />
          <Stat label="Media" value={`${average} ms`} />
        </div>

        <div className="flex gap-2">
          <input
            aria-label="Filtrar peticiones"
            placeholder="Filtrar por ruta, escenario o requestId"
            className={FIELD_CLASS}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={onlyErrors}
              onChange={(event) => setOnlyErrors(event.target.checked)}
              className="size-4 accent-[var(--color-primary)]"
            />
            Solo errores
          </label>
          <div className="flex gap-1.5">
            <PanelButton onClick={() => setRequestLogPaused(!paused)}>{paused ? 'Reanudar' : 'Pausar'}</PanelButton>
            <PanelButton variant="ghost" onClick={clearRequestLog}>
              Vaciar registro
            </PanelButton>
          </div>
        </div>
      </Section>

      {filtered.length === 0 ? (
        <EmptyNote>
          {entries.length === 0
            ? 'Aún no hay peticiones registradas. Navega por el panel para verlas aquí.'
            : 'Ninguna petición coincide con el filtro.'}
        </EmptyNote>
      ) : (
        <ol className="space-y-1.5">
          {filtered.map((entry) => (
            <li
              key={entry.id}
              className="rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] p-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-baseline gap-1.5">
                    <span className="rounded bg-[var(--color-surface)] px-1 py-0.5 font-mono text-[10px] font-bold text-[var(--color-primary)]">
                      {entry.method}
                    </span>
                    <span className="break-all font-mono text-[11px] text-[var(--color-text)]">{entry.path}</span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--color-text-subtle)]">
                    <span>{timeOf(entry.startedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.durationMs === null ? '…' : `${entry.durationMs} ms`}</span>
                    <span aria-hidden="true">·</span>
                    <span>{outcomeLabel(entry)}</span>
                  </p>
                  {entry.scenario ? (
                    <p className="mt-1 break-all text-[11px] text-[var(--color-warning-text)]">{entry.scenario}</p>
                  ) : null}
                  {entry.detail ? <p className="mt-0.5 break-all text-[11px] text-[var(--color-danger-text)]">{entry.detail}</p> : null}
                  {entry.apiRequestId ? (
                    <p className="mt-0.5 break-all font-mono text-[10px] text-[var(--color-text-muted)]">
                      requestId: {entry.apiRequestId}
                    </p>
                  ) : null}
                </div>
                <Badge tone={statusTone(entry)}>{entry.status ?? '—'}</Badge>
              </div>
            </li>
          ))}
        </ol>
      )}

      <p className="text-[11px] leading-snug text-[var(--color-text-subtle)]">
        Se conservan las últimas 100 peticiones de esta pestaña. El registro no se guarda ni se envía a ningún sitio.
      </p>
    </div>
  );
};
