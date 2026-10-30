import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ListChecks, X } from 'lucide-react';
import { Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSetupGuideStatus } from '../api/useSetupGuideStatus';
import { ACTIVATION_GUIDE_PATH } from '../api/onboarding.constants';

/**
 * Cinta del panel mientras falten pasos de configuración. Nunca bloquea nada: solo recuerda el avance
 * (el que dice el servidor) y lleva de vuelta a la guía. Desaparece cuando el servidor da todo por completo.
 */
export const SetupProgressBanner = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const { isVisible, done, total } = useSetupGuideStatus();
  const [dismissed, setDismissed] = useState(false);

  // En la propia guía la cinta sobra. El cierre vale solo para esta sesión de la pestaña: no se guarda en el navegador.
  if (dismissed || !isVisible || location.pathname === ACTIVATION_GUIDE_PATH) return null;

  const progress = t('onboarding.setup.bannerProgress', { done, total });

  return (
    <aside
      aria-label={t('onboarding.setup.bannerLabel')}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--color-border)] bg-[var(--color-primary-light)] px-4 py-2 sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-3">
        <Icon icon={ListChecks} size="xs" variant="primary" aria-hidden="true" />
        <p className="min-w-0 text-xs font-semibold text-[var(--color-text)]">
          {t('onboarding.setup.bannerTitleWithProgress', { title: t('onboarding.setup.bannerTitle'), progress })}
        </p>
        <progress value={done} max={total} aria-label={progress} className="hidden h-1.5 w-24 sm:block" />
      </div>
      <div className="flex items-center gap-2">
        <Link
          to={ACTIVATION_GUIDE_PATH}
          className="inline-flex min-h-[44px] items-center gap-1 text-xs font-bold text-[var(--color-primary)] hover:underline sm:min-h-0"
        >
          <span>{t('onboarding.setup.continue')}</span>
          <Icon icon={ArrowRight} size="xs" aria-hidden="true" />
        </Link>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('onboarding.setup.bannerDismiss')}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] sm:min-h-8 sm:min-w-8"
        >
          <Icon icon={X} size="xs" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
