import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { Button, Card, Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { PANEL_PATHS } from '@/app/router/paths';

interface ForbiddenPageProps {
  requiredRoles?: readonly string[];
  userRole?: string | undefined;
  /** Id de solicitud del servidor; si no hay, no se muestra ninguno. */
  requestId?: string | undefined;
}

const ROLE_LABEL: Record<string, TranslationKey> = {
  owner: 'errorPages.roles.owner',
  admin: 'errorPages.roles.admin',
  agent: 'errorPages.roles.agent',
  manager: 'errorPages.roles.manager',
  viewer: 'errorPages.roles.viewer',
};

export const ForbiddenPage = ({ requiredRoles = [], userRole, requestId }: ForbiddenPageProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, []);

  const roleName = (role: string): string => {
    const key = ROLE_LABEL[role];
    return key ? t(key) : role;
  };
  const required = requiredRoles.map(roleName).join(t('errorPages.forbidden.or'));

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-6 sm:p-8 text-center space-y-6">
        <ShieldAlert size={40} aria-hidden="true" className="mx-auto text-[var(--color-warning-text)]" />
        <div className="space-y-2" role="alert">
          <Badge variant="warning">{t('errorPages.forbidden.badge')}</Badge>
          <h1 ref={h1Ref} tabIndex={-1} className="text-xl sm:text-2xl font-bold text-[var(--color-text)] outline-none">
            {t('errorPages.forbidden.title')}
          </h1>
          {required && <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{t('errorPages.forbidden.required', { roles: required })}</p>}
          <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl text-left text-xs space-y-1 border border-[var(--color-border)]">
            <p>
              <span className="font-semibold text-[var(--color-text-muted)]">{t('errorPages.forbidden.currentRole')}</span>{' '}
              <strong className="text-[var(--color-text)]">{userRole ? roleName(userRole) : t('errorPages.forbidden.noRole')}</strong>
            </p>
            {requestId && <p className="text-[var(--color-text-muted)]">{t('errorPages.forbidden.requestId', { id: requestId })}</p>}
          </div>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" fullWidth onClick={() => navigate(-1)}>
            <ArrowLeft size={16} aria-hidden="true" className="mr-1.5" />
            <span>{t('errorPages.forbidden.back')}</span>
          </Button>
          <Link to={PANEL_PATHS.root} className="w-full">
            <Button variant="primary" fullWidth>
              <Home size={16} aria-hidden="true" className="mr-1.5" />
              <span>{t('errorPages.forbidden.home')}</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
