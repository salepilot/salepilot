import { useEffect, useRef } from 'react';
import { panelPath, useBackNavigation } from '@/shared/navigation';
import { Button, Card, Icon, LinkButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';

export const NotFoundPage = () => {
  const { t } = useTranslation();
  const { goBack } = useBackNavigation();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  useRouteFocusAndTitle(t('errorPages.notFound.title'), h1Ref);

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <Icon name="FileQuestionMark" size={40} className="mx-auto text-[var(--color-primary)]" />
        <div className="space-y-2">
          <p className="text-xs font-bold text-[var(--color-primary)]">{t('errorPages.notFound.badge')}</p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t('errorPages.notFound.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">{t('errorPages.notFound.body')}</p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" fullWidth onClick={() => goBack(panelPath.root())}>
            <Icon name="ArrowLeft" size={16} className="mr-1.5" />
            <span>{t('errorPages.notFound.back')}</span>
          </Button>
          <LinkButton to={panelPath.root()} variant="primary" fullWidth>
            <Icon name="House" size={16} />
            <span>{t('errorPages.notFound.home')}</span>
          </LinkButton>
        </div>
      </Card>
    </div>
  );
};
