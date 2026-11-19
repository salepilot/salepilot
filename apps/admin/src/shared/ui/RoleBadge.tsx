import type { CpRole } from '@salepilot/auth-rbac';
import { BADGE_VARIANTS } from '@salepilot/ui/atoms/atoms.styles';
import { t } from '@/shared/i18n';

/** Insignia del rol de la cuenta (siempre visible en el shell: quién es la persona y con qué alcance actúa). */
export const RoleBadge = ({ role, className = '' }: { role: CpRole; className?: string }) => (
  <span
    className={`inline-flex max-w-full items-center truncate rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_VARIANTS.primary} ${className}`}
  >
    {t(`roles.${role}`)}
  </span>
);
