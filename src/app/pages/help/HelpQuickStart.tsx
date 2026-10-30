import { useTranslation } from '@/shared/i18n';
import type { UserRole } from '@/shared/entitlements';
import { Badge, Card, Icon, IconButton, IconTile, SectionHeader, TextLink } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import {
  HELP_QUICK_START,
  canAccessHelpLink,
  restrictionKeyFor,
  type HelpArticle,
} from './helpCatalog.constants';

interface HelpQuickStartProps {
  role: UserRole | null;
  onOpen: (article: HelpArticle) => void;
}

export const HelpQuickStart = ({ role, onOpen }: HelpQuickStartProps) => {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="help-quickstart-heading" className="space-y-4">
      <SectionHeader
        id="help-quickstart-heading"
        title={t('help.quickStart.title')}
        description={t('help.quickStart.description')}
      />

      <ol className={RESPONSIVE_GRID.form}>
        {HELP_QUICK_START.map((article, index) => {
          const canOpen = article.link ? canAccessHelpLink(article.link.audience, role) : false;

          return (
            <li key={article.id}>
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral" size="sm">
                    {t('help.quickStart.step', { number: index + 1 })}
                  </Badge>
                  <IconTile name={article.icon} size="sm" />
                </div>
                <h3 className="text-sm font-semibold leading-snug text-[var(--color-text)]">
                  {t(article.titleKey)}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                  {t(article.summaryKey)}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                  {article.link && canOpen ? (
                    <TextLink to={article.link.to} trailingIcon="ArrowRight" standalone className="text-xs">
                      {t('help.action.openSection')}
                    </TextLink>
                  ) : (
                    <Badge variant="warning" size="sm">
                      {t(restrictionKeyFor(article.link))}
                    </Badge>
                  )}
                  <IconButton
                    variant="ghost"
                    size="sm"
                    aria-label={t('help.quickStart.openGuide', { title: t(article.titleKey) })}
                    onClick={() => onOpen(article)}
                  >
                    <Icon name="BookOpen" size={16} />
                  </IconButton>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
