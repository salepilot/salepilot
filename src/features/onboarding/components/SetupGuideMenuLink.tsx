import { ListChecks } from 'lucide-react';
import { SmartLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSetupGuideStatus } from '../api/useSetupGuideStatus';
import { ACTIVATION_GUIDE_PATH } from '../api/onboarding.constants';

interface SetupGuideMenuLinkProps {
  className: string;
  onNavigate: () => void;
}

/** Entrada «Guía de configuración» de los menús; existe hasta que el servidor marque todos los pasos. */
export const SetupGuideMenuLink = ({ className, onNavigate }: SetupGuideMenuLinkProps) => {
  const { t } = useTranslation();
  const { isVisible, done, total } = useSetupGuideStatus();
  if (!isVisible) return null;

  return (
    <SmartLink to={ACTIVATION_GUIDE_PATH} onClick={onNavigate} className={className}>
      <ListChecks size={16} className="shrink-0 text-[var(--color-text-muted)]" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{t('onboarding.setup.menuLink')}</span>
      <span className="shrink-0 text-[11px] font-bold text-[var(--color-primary)]">{done}/{total}</span>
    </SmartLink>
  );
};
