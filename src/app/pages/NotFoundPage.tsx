/* eslint-disable i18next/no-literal-string */
import { useEffect, useRef } from 'react';
import { panelPath } from '@/shared/navigation';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

export const NotFoundPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    h1Ref.current?.focus();
  }, []);

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <Icon name="FileQuestion" size="xl" aria-hidden="true" className="mx-auto text-[var(--color-primary)]" />
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--color-primary)]">{t('errorPages.notFound.badge')}</p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t('errorPages.notFound.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{t('errorPages.notFound.body')}</p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" fullWidth onClick={() => navigate(-1)}>
            <Icon name="ArrowLeft" size="sm" aria-hidden="true" className="mr-1.5" />
            <span>{t('errorPages.notFound.back')}</span>
          </Button>
          <Link to={panelPath.root()} className="w-full">
            <Button variant="primary" fullWidth>
              <Icon name="Home" size="sm" aria-hidden="true" className="mr-1.5" />
              <span>{t('errorPages.notFound.home')}</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
