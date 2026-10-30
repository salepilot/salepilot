import { useNavigate } from 'react-router-dom';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTranslation } from '@/shared/i18n';
import type { UserRole } from '@/shared/entitlements';
import { Button, Dialog, Icon } from '@/shared/ui';
import { canAccessHelpLink, helpCategoryTitleKey, type HelpArticle } from './helpCatalog.constants';

interface HelpArticleDialogProps {
  article: HelpArticle | null;
  role: UserRole | null | undefined;
  onClose: () => void;
}

export const HelpArticleDialog = ({ article, role, onClose }: HelpArticleDialogProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (!article) return null;

  const link = article.link;
  const canOpen = canAccessHelpLink(link?.audience, role);
  const restrictionKey: TranslationKey =
    link?.audience === 'store' ? 'help.guides.requiresStore' : 'help.guides.requiresAdmin';

  const handleNavigate = () => {
    if (!link) return;
    onClose();
    navigate(link.to);
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={t(article.titleKey)}
      description={t(helpCategoryTitleKey(article.categoryId))}
      maxWidth="lg"
    >
      <div className="space-y-6">
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
          {t(article.summaryKey)}
        </p>

        <section aria-labelledby="help-article-steps">
          <h3
            id="help-article-steps"
            className="text-sm font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]"
          >
            {t('help.guides.steps')}
          </h3>
          <ol className="mt-3 space-y-4">
            {article.stepKeys.map((stepKey, index) => (
              <li key={`article-step-${article.id}-${index}-${stepKey}`} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)]"
                >
                  {index + 1}
                </span>
                <p className="pt-1 text-sm leading-relaxed text-[var(--color-text)]">
                  {t(stepKey)}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {link && (
          <div className="border-t border-[var(--color-border)] pt-5">
            {canOpen ? (
              <Button onClick={handleNavigate} fullWidth>
                {t('help.action.openSection')}
                <Icon name="ArrowRight" size="xs" aria-hidden="true" />
              </Button>
            ) : (
              <div className="flex items-start gap-3 rounded-xl bg-[var(--color-surface-subtle)] p-4">
                <Icon name="Lock" size="sm" aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--color-text-muted)]" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--color-text)]">{t(restrictionKey)}</p>
                  <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {t('help.support.roleDescription')}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
};
