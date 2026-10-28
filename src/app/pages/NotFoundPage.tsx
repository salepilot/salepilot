import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home, FileQuestion } from 'lucide-react';
import { Button, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PANEL_PATHS } from '@/app/router/paths';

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
        <FileQuestion size={40} aria-hidden="true" className="mx-auto text-[var(--color-primary)]" />
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--color-primary)]">{t('errorPages.notFound.badge')}</p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t('errorPages.notFound.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{t('errorPages.notFound.body')}</p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" fullWidth onClick={() => navigate(-1)}>
            <ArrowLeft size={16} aria-hidden="true" className="mr-1.5" />
            <span>{t('errorPages.notFound.back')}</span>
          </Button>
          <Link to={PANEL_PATHS.root} className="w-full">
            <Button variant="primary" fullWidth>
              <Home size={16} aria-hidden="true" className="mr-1.5" />
              <span>{t('errorPages.notFound.home')}</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
