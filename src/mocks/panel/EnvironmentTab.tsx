import { env, isDevelopmentMode, isMockingEnabled } from '@/shared/config/env';
import {
  setDevEnvironmentPreview,
  useDevEnvironmentPreview,
  useIsDevEnvironmentActive,
} from '@/shared/config/devEnvironment';
import { authPath, panelPath } from '@/shared/navigation';
import { MOCK_TENANT_SLUG } from '../fixtures/jugueteria/constants';
import { getDevStateSnapshot } from '../devState';
import { buildStoreUrl } from './queryFlags';
import { Badge, PanelButton, Section } from './controls';

const FLAGS: readonly { name: string; value: string; description: string }[] = [
  {
    name: 'VITE_API_MOCKING',
    value: env.VITE_API_MOCKING ? 'true' : 'false',
    description: 'Activa MSW. Sin mocks, el panel de escenarios no existe.',
  },
  {
    name: 'VITE_API_BASE_URL',
    value: env.VITE_API_BASE_URL,
    description: 'Prefijo de la API tipada.',
  },
  {
    name: 'VITE_APP_ENV',
    value: env.VITE_APP_ENV,
    description: 'Entorno lógico de la compilación.',
  },
  {
    name: 'VITE_AUTH_GOOGLE_ENABLED',
    value: env.VITE_AUTH_GOOGLE_ENABLED ? 'true' : 'false',
    description: 'Sin valor se enciende en desarrollo y se apaga fuera de él.',
  },
  {
    name: 'VITE_AUTH_PASSKEY_ENABLED',
    value: env.VITE_AUTH_PASSKEY_ENABLED ? 'true' : 'false',
    description: 'Inicio de sesión y administración de passkeys. Sin valor se enciende en desarrollo.',
  },
  {
    name: 'VITE_AUTH_UPCOMING_METHODS_VISIBLE',
    value: env.VITE_AUTH_UPCOMING_METHODS_VISIBLE ? 'true' : 'false',
    description: 'Muestra como «Próximamente» lo que aún no está disponible (passkeys apagadas y 2FA).',
  },
  {
    name: 'VITE_TRIAL_DAYS',
    value: env.VITE_TRIAL_DAYS ?? 'sin valor',
    description: 'Días de prueba que muestra la interfaz; el servidor sigue siendo la fuente.',
  },
  {
    name: 'VITE_PUBLIC_DOMAIN',
    value: env.VITE_PUBLIC_DOMAIN,
    description: 'Dominio público del panel y de las tiendas.',
  },
  {
    name: 'VITE_LEGAL_ADDRESS',
    value: env.VITE_LEGAL_ADDRESS,
    description: 'Dirección del Responsable que publican los términos y la privacidad de la app.',
  },
  {
    name: 'VITE_LEGAL_PHONE',
    value: env.VITE_LEGAL_PHONE,
    description: 'Teléfono del Responsable que publican los términos y la privacidad de la app.',
  },
  {
    name: 'VITE_LOCAL_DOMAIN',
    value: env.VITE_LOCAL_DOMAIN,
    description: 'Dominio de las superficies en local.',
  },
];

const LINKS: readonly { label: string; href: string }[] = [
  { label: 'Inicio del panel', href: panelPath.dashboard() },
  { label: 'Pedidos', href: panelPath.orders() },
  { label: 'Conversaciones', href: panelPath.conversations() },
  { label: 'Mi tienda', href: panelPath.storeSettings() },
  { label: 'Catálogo y banco de pruebas', href: panelPath.designSystem() },
  { label: 'Salud', href: panelPath.health() },
  { label: 'Acceso', href: authPath.login() },
];

export const EnvironmentTab = () => {
  const host = window.location.host;
  const pathname = window.location.pathname;
  const environmentPreview = useDevEnvironmentPreview();
  const isDevEnvironment = useIsDevEnvironmentActive();

  return (
    <div className="space-y-4">
      <Section
        title="Ambiente simulado"
        description="Cambia cómo se ve la app sin recompilar. «Producción» oculta las opciones solo de desarrollo; para volver, abre este panel con Ctrl + Shift + D."
        action={<Badge tone={environmentPreview === 'development' ? 'primary' : 'warning'}>{environmentPreview}</Badge>}
      >
        <div role="group" aria-label="Ambiente simulado" className="grid grid-cols-2 gap-1.5">
          <PanelButton
            aria-pressed={environmentPreview === 'development'}
            variant={environmentPreview === 'development' ? 'primary' : 'secondary'}
            onClick={() => setDevEnvironmentPreview('development')}
          >
            Desarrollo
          </PanelButton>
          <PanelButton
            aria-pressed={environmentPreview === 'production'}
            variant={environmentPreview === 'production' ? 'primary' : 'secondary'}
            onClick={() => setDevEnvironmentPreview('production')}
          >
            Producción
          </PanelButton>
        </div>
        <p role="status" className="text-[11px] leading-snug text-[var(--color-text-subtle)]">
          {environmentPreview === 'production'
            ? 'Las opciones de desarrollo están ocultas. La navegación y las rutas de herramientas vuelven a comportarse como fuera de desarrollo.'
            : 'Se ven todas las opciones, incluidas las de desarrollo y las de fases futuras.'}
        </p>
      </Section>

      <Section
        title="Compilación"
        description="Datos de solo lectura para saber qué código y qué modo estás ejecutando."
        action={<Badge tone={isDevEnvironment ? 'primary' : 'neutral'}>modo {import.meta.env.MODE}</Badge>}
      >
        <dl className="space-y-1.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] px-2.5 py-2 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-subtle)]">Compilación de desarrollo</dt>
            <dd className="font-semibold text-[var(--color-text)]">{isDevelopmentMode ? 'sí' : 'no'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-subtle)]">Opciones de desarrollo</dt>
            <dd className="font-semibold text-[var(--color-text)]">{isDevEnvironment ? 'visibles' : 'ocultas'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-subtle)]">Mocks (MSW)</dt>
            <dd className="font-semibold text-[var(--color-text)]">{isMockingEnabled ? 'activos' : 'apagados'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-subtle)]">Host</dt>
            <dd className="truncate font-mono text-[11px] text-[var(--color-text)]">{host}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-subtle)]">Ruta</dt>
            <dd className="truncate font-mono text-[11px] text-[var(--color-text)]">{pathname}</dd>
          </div>
        </dl>
      </Section>

      <Section title="Banderas resueltas" description="Lo que ve la app después de aplicar los valores por defecto de desarrollo.">
        <ul className="space-y-1.5">
          {FLAGS.map((flag) => (
            <li key={flag.name} className="rounded-lg border border-[var(--color-border-subtle)] px-2.5 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="break-all font-mono text-[11px] font-semibold text-[var(--color-text)]">{flag.name}</span>
                <Badge tone={flag.value === 'false' ? 'neutral' : 'success'}>{flag.value}</Badge>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-text-subtle)]">{flag.description}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Accesos rápidos" description="Abre otra pestaña sin perder este panel.">
        <div className="grid grid-cols-2 gap-1.5">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="flex min-h-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-center text-xs font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              {link.label}
            </a>
          ))}
        </div>
        <PanelButton onClick={() => window.open(buildStoreUrl(getDevStateSnapshot()), '_blank', 'noopener,noreferrer')} className="w-full">
          Abrir la tienda mock ({MOCK_TENANT_SLUG}) con los escenarios activos
        </PanelButton>
      </Section>

      <Section title="Atajos" description="Funcionan en cualquier pantalla de la app.">
        <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
          <li>
            <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl
            </kbd>{' '}
            +{' '}
            <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              Shift
            </kbd>{' '}
            +{' '}
            <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              D
            </kbd>{' '}
            abre o cierra este panel.
          </li>
          <li>
            <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-mono text-[10px]">
              Esc
            </kbd>{' '}
            lo cierra y devuelve el foco a donde estaba.
          </li>
        </ul>
      </Section>
    </div>
  );
};
