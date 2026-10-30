import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Check, Cog, Copy, CreditCard, Database, FlaskConical, Info, KeyRound, RefreshCw, RotateCcw, Wifi, X } from 'lucide-react';
import { env, isMockingEnabled } from '@/shared/config/env';
import { DEV_PANEL_TOGGLE_EVENT, isDevPanelTriggerHidden, subscribeDevPanelTrigger } from '@/shared/config/devPanel';
import { queryClient } from '@/shared/api';
import { db } from '../db';
import {
  BROWSER_LATENCY_MS,
  getDevStateSnapshot,
  resetDevState,
  subscribeDevState,
  updateDevState,
  type DevState,
} from '../devState';
import { clearStoredScenarios } from './persistence';
import { clearRequestLog, getRequestLogSnapshot, subscribeRequestLog } from './requestLog';
import { Badge, PanelButton } from './controls';
import { DataTab } from './DataTab';
import { EnvironmentTab } from './EnvironmentTab';
import { NetworkTab } from './NetworkTab';
import { PlanTab } from './PlanTab';
import { RequestLogTab } from './RequestLogTab';
import { ScenariosTab } from './ScenariosTab';
import { SessionTab } from './SessionTab';

// Orden por intención: quién soy (sesión, rol, negocios) → qué contrato tengo (plan) → qué falla
// (escenarios, red) → qué hay por debajo (datos, registro, entorno).
const TABS = [
  { id: 'sesion', label: 'Sesión', icon: KeyRound },
  { id: 'plan', label: 'Plan', icon: CreditCard },
  { id: 'escenarios', label: 'Escenarios', icon: FlaskConical },
  { id: 'red', label: 'Red', icon: Wifi },
  { id: 'datos', label: 'Datos', icon: Database },
  { id: 'registro', label: 'Registro', icon: Activity },
  { id: 'entorno', label: 'Entorno', icon: Info },
] as const;

type TabId = (typeof TABS)[number]['id'];

const SUBSCRIPTION_LABELS: Record<DevState['subscriptionStatus'], string> = {
  trialing: 'Prueba',
  trial_expired: 'Prueba terminada',
  free: 'Gratuito',
  past_due: 'Pago pendiente',
  canceled: 'Cancelado',
  active: 'Activo',
};

const FOCUSABLE_SELECTOR =
  'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';

const activeSignals = (state: DevState): string[] => {
  const signals: string[] = [];
  if (state.offline) signals.push('Sin conexión');
  if (state.forbidden) signals.push('403 global');
  if (state.simulateError500) signals.push('500 global');
  if (state.simulateError429) signals.push('429 global');
  if (state.latencyMs !== BROWSER_LATENCY_MS) signals.push(`${state.latencyMs} ms`);
  if (state.overrides.length > 0) signals.push(`${state.overrides.length} override${state.overrides.length === 1 ? '' : 's'}`);
  const checkout = Object.values(state.scenarios).filter(Boolean).length;
  if (checkout > 0) signals.push(`${checkout} escenario${checkout === 1 ? '' : 's'}`);
  if (state.subscriptionStatus !== 'trialing') signals.push(`Plan: ${SUBSCRIPTION_LABELS[state.subscriptionStatus]}`);
  if (state.roleOverride) signals.push(`Rol: ${state.roleOverride}`);
  if (state.multiBusiness) signals.push('Dos negocios');
  if (state.storeVisibleOverride) signals.push('Tienda en borrador visible');
  return signals;
};

const buildDiagnostics = (): string => {
  const state = getDevStateSnapshot();
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      mode: import.meta.env.MODE,
      mocking: isMockingEnabled,
      route: window.location.pathname,
      // Sin `storeSettings`: el diagnóstico no incluye datos del negocio aunque sean de ejemplo.
      devState: {
        subscriptionStatus: state.subscriptionStatus,
        trialDay: state.trialDay,
        canceledDaysLeft: state.canceledDaysLeft,
        usagePercentage: state.usagePercentage,
        serverTimeOffsetMs: state.serverTimeOffsetMs,
        storeVisibleOverride: state.storeVisibleOverride,
        scenarios: state.scenarios,
        simulateError500: state.simulateError500,
        simulateError429: state.simulateError429,
        offline: state.offline,
        multiBusiness: state.multiBusiness,
        roleOverride: state.roleOverride,
        forbidden: state.forbidden,
        overrides: state.overrides,
        latencyMs: state.latencyMs,
      },
      counts: {
        products: db.products.length,
        orders: db.orders.length,
        contacts: db.contacts.length,
        conversations: db.conversations.length,
        team: db.team.length,
      },
      flags: {
        apiBaseUrl: env.VITE_API_BASE_URL,
        appEnv: env.VITE_APP_ENV,
        googleAuth: env.VITE_AUTH_GOOGLE_ENABLED,
        upcomingMethods: env.VITE_AUTH_UPCOMING_METHODS_VISIBLE,
        trialDays: env.VITE_TRIAL_DAYS,
      },
      recentRequests: getRequestLogSnapshot().slice(0, 25),
    },
    null,
    2,
  );
};

export const DevPanel = () => {
  const state = useSyncExternalStore(subscribeDevState, getDevStateSnapshot);
  const logEntries = useSyncExternalStore(subscribeRequestLog, getRequestLogSnapshot, getRequestLogSnapshot);
  const isTriggerHidden = useSyncExternalStore(subscribeDevPanelTrigger, isDevPanelTriggerHidden, () => false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabId>('sesion');
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'error'>('idle');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const panelId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  // Atajo global: Ctrl/Cmd + Shift + D abre o cierra el panel.
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    // Los menús del panel (barra lateral, menú de usuario, «Más») piden abrirlo con este evento.
    const onToggleRequest = () => setOpen((value) => !value);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(DEV_PANEL_TOGGLE_EVENT, onToggleRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(DEV_PANEL_TOGGLE_EVENT, onToggleRequest);
    };
  }, []);

  // Al abrir, el foco entra al panel; al cerrar, vuelve al disparador.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      previous?.focus();
    };
  }, [open]);

  // Trampa de foco y cierre con Escape mientras el panel está abierto.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const errorsInLog = logEntries.filter(
    (entry) => entry.outcome === 'error' || (entry.status !== null && entry.status >= 400),
  ).length;
  const signals = activeSignals(state);
  const collapsed = state.triggerCollapsed;

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? TABS.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    setTab(next.id);
    tabRefs.current[next.id]?.focus();
  };

  const copyDiagnostics = async () => {
    try {
      if (!navigator.clipboard) throw new Error('sin portapapeles');
      await navigator.clipboard.writeText(buildDiagnostics());
      setCopyState('ok');
    } catch {
      setCopyState('error');
    }
    window.setTimeout(() => setCopyState('idle'), 2500);
  };

  const resetEverything = () => {
    if (!confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    resetDevState();
    db.reset();
    clearRequestLog();
    clearStoredScenarios();
    queryClient.clear();
    updateDevState({ latencyMs: BROWSER_LATENCY_MS });
    setConfirmingReset(false);
    window.location.reload();
  };

  const triggerBadge =
    signals.length > 0 ? (
      <span
        aria-hidden="true"
        className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-950 px-1.5 py-0.5 text-[10px] font-bold text-amber-50"
      >
        {signals.length}
      </span>
    ) : null;

  // Un solo botón: el engranaje lo contrae a su versión mínima y la vuelve a expandir.
  const trigger = (
    <div className="inline-flex items-center rounded-full border border-amber-600 bg-amber-300 text-amber-950 shadow-md">
      <button
        type="button"
        onClick={() => updateDevState({ triggerCollapsed: !collapsed })}
        aria-label={collapsed ? 'Expandir el botón de desarrollo' : 'Contraer el botón de desarrollo'}
        title={collapsed ? 'Expandir el botón de desarrollo' : 'Contraer el botón de desarrollo'}
        className="relative inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-inset"
      >
        <Cog size={16} aria-hidden="true" />
        {collapsed && signals.length > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-950 px-1 text-[9px] font-bold leading-none text-amber-50 ring-2 ring-amber-300"
          >
            {signals.length > 9 ? '9+' : signals.length}
          </span>
        ) : null}
      </button>
      {!collapsed ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-haspopup="dialog"
          onClick={() => setOpen((value) => !value)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full py-1.5 pl-1 pr-3 text-xs font-bold transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-inset"
        >
          Modo Testing
          {triggerBadge}
        </button>
      ) : null}
    </div>
  );

  const draw = () => {
    if (tab === 'sesion') return <SessionTab state={state} />;
    if (tab === 'plan') return <PlanTab state={state} />;
    if (tab === 'escenarios') return <ScenariosTab state={state} />;
    if (tab === 'red') return <NetworkTab state={state} />;
    if (tab === 'datos') return <DataTab />;
    if (tab === 'registro') return <RequestLogTab />;
    return <EnvironmentTab />;
  };

  return (
    <>
      {/* Misma posición en toda la app: flotante abajo a la izquierda, como en las páginas públicas. */}
      {/* Donde hay menú (el panel) la entrada está en el menú y no se muestra el flotante. */}
      {isTriggerHidden ? null : (
        <div className="fixed bottom-20 left-2 z-[2147483000] lg:bottom-4 lg:left-[calc(var(--app-sidebar-width,0rem)+0.5rem)]">
          {trigger}
        </div>
      )}
      {open
        ? createPortal(
            <div className="fixed inset-0 z-[2147483000] flex items-stretch justify-center sm:items-center sm:p-6">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Cerrar panel de desarrollo"
                onClick={() => setOpen(false)}
                className="absolute inset-0 h-full w-full cursor-default bg-black/50"
              />
              <div
                ref={dialogRef}
                id={panelId}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${panelId}-title`}
                className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--color-surface)] text-[var(--color-text)] shadow-2xl sm:h-auto sm:max-h-[calc(100dvh-3rem)] sm:w-[46rem] sm:max-w-full sm:rounded-2xl sm:border sm:border-[var(--color-border)]"
              >
                <header className="shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 pb-2 pt-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-text-subtle)]">
                        SalePilot · herramienta
                      </p>
                      <h2 id={`${panelId}-title`} className="text-base font-extrabold leading-tight text-[var(--color-text)]">
                        Panel de desarrollo
                      </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge tone="warning">solo dev</Badge>
                      <button
                        type="button"
                        data-autofocus
                        aria-label="Cerrar panel de desarrollo"
                        onClick={() => setOpen(false)}
                        className="flex size-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                      >
                        <X size={16} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {signals.length > 0 ? (
                    <ul aria-label="Escenarios activos" className="mt-2 flex flex-wrap gap-1">
                      {signals.slice(0, 4).map((signal) => (
                        <li key={signal}>
                          <Badge tone="warning">{signal}</Badge>
                        </li>
                      ))}
                      {signals.length > 4 ? <li><Badge tone="neutral">+{signals.length - 4}</Badge></li> : null}
                    </ul>
                  ) : null}
                </header>

                <div
                  role="tablist"
                  aria-label="Secciones del panel de desarrollo"
                  className="grid shrink-0 grid-cols-4 gap-1 border-b border-[var(--color-border)] px-2 py-1.5 sm:grid-cols-7"
                >
                  {TABS.map((item, index) => {
                    const Icon = item.icon;
                    const selected = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        ref={(node) => {
                          tabRefs.current[item.id] = node;
                        }}
                        type="button"
                        role="tab"
                        id={`${panelId}-tab-${item.id}`}
                        aria-selected={selected}
                        aria-controls={`${panelId}-panel-${item.id}`}
                        tabIndex={selected ? 0 : -1}
                        onClick={() => setTab(item.id)}
                        onKeyDown={(event) => onTabKeyDown(event, index)}
                        className={`flex min-h-8 items-center justify-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                          selected
                            ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        <Icon size={13} aria-hidden="true" />
                        {item.label}
                        {item.id === 'registro' && errorsInLog > 0 ? (
                          <span className="rounded-full bg-[var(--color-danger)] px-1 text-[9px] font-bold text-white">
                            {errorsInLog}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <div
                  role="tabpanel"
                  id={`${panelId}-panel-${tab}`}
                  aria-labelledby={`${panelId}-tab-${tab}`}
                  className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-4"
                >
                  {draw()}
                </div>

                <footer className="shrink-0 space-y-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void copyDiagnostics()}
                      className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                    >
                      {copyState === 'ok' ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      {copyState === 'ok' ? 'Copiado' : copyState === 'error' ? 'No se pudo copiar' : 'Copiar diagnóstico'}
                    </button>
                    <div className="flex gap-1.5">
                      <PanelButton onClick={() => window.location.reload()} aria-label="Recargar la aplicación">
                        <RefreshCw size={13} aria-hidden="true" />
                        Recargar
                      </PanelButton>
                      <PanelButton
                        variant={confirmingReset ? 'danger' : 'ghost'}
                        onClick={resetEverything}
                        aria-label={confirmingReset ? 'Confirmar restablecimiento total' : 'Restablecer todo'}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        {confirmingReset ? '¿Confirmar?' : 'Restablecer todo'}
                      </PanelButton>
                    </div>
                  </div>
                  <p role="status" className="text-[10px] leading-snug text-[var(--color-text-subtle)]">
                    {confirmingReset
                      ? 'Vuelve a pulsar «¿Confirmar?» para borrar datos del mock y recargar.'
                      : 'Los cambios aplican a las próximas peticiones. Recargar conserva los escenarios de esta pestaña; la sesión simulada vuelve al acceso.'}
                  </p>
                </footer>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
