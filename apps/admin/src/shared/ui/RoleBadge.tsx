import type { CpRole } from '@salepilot/auth-rbac';
import { Badge } from '@salepilot/ui';
import { t } from '@/shared/i18n';

/** Insignia del rol de la cuenta (siempre visible en el shell: quién es la persona y con qué alcance actúa). */
export const RoleBadge = ({ role, className = '' }: { role: CpRole; className?: string }) => (
  <Badge variant="primary" size="md" className={`max-w-full truncate ${className}`}>
    {t(`roles.${role}`)}
  </Badge>
);
