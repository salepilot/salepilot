import { cpEnvironment, type CpEnvironment } from '@/shared/config';
import { t } from '@/shared/i18n';

/** Colores por entorno con tokens semánticos: nadie debe confundir el sandbox o preproducción con producción. */
const ENVIRONMENT_STYLES: Record<CpEnvironment, string> = {
  production: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] border-[var(--color-danger-text)]/30',
  staging: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] border-[var(--color-warning-text)]/30',
  sandbox: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)] border-[var(--color-info-text)]/30',
  development: 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] border-[var(--color-border)]',
};

/** Banner fijo y discreto con el entorno leído de la configuración (`VITE_CP_ENVIRONMENT`). */
export const EnvironmentBanner = ({ environment = cpEnvironment }: { environment?: CpEnvironment }) => (
  <div
    role="status"
    data-environment={environment}
    className={`flex min-h-6 items-center justify-center gap-1.5 border-b px-3 py-0.5 text-center text-xs font-medium ${ENVIRONMENT_STYLES[environment]}`}
  >
    <span className="uppercase tracking-wide">{t('environment.label')}:</span>
    <span>{t(`environment.${environment}`)}</span>
  </div>
);
