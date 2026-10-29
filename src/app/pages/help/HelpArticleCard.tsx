import { ArrowRight } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { Badge, Button, Card } from '@/shared/ui';
import { helpCategoryTitleKey, type HelpArticle } from './helpCatalog.constants';

interface HelpArticleCardProps {
  article: HelpArticle;
  onOpen: (article: HelpArticle) => void;
}

export const HelpArticleCard = ({ article, onOpen }: HelpArticleCardProps) => {
  const { t } = useTranslation();
  const Icon = article.icon;

  return (
    <Card className="flex h-full flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]"
        >
          <Icon className="h-5 w-5" />
        </span>
        <Badge variant="neutral" size="sm">
          {t(helpCategoryTitleKey(article.categoryId))}
        </Badge>
      </div>

      <div className="space-y-2">
        <h3 className="text-base font-semibold leading-snug text-[var(--color-text)]">
          {t(article.titleKey)}
        </h3>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
          {t(article.summaryKey)}
        </p>
      </div>

      <div className="mt-auto pt-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onOpen(article)}
          aria-label={t('help.guides.openArticle', { title: t(article.titleKey) })}
        >
          {t('help.guides.open')}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </Card>
  );
};
