import { Link } from 'react-router-dom';
import { Card, PageShell } from '@/shared/ui';
import { MessageSquare, ShoppingBag, Bot, CreditCard, ArrowRight, type LucideIcon } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { PANEL_PATHS } from '@/app/router/paths';

interface HelpStep {
  icon: LucideIcon;
  title: TranslationKey;
  body: TranslationKey;
  section: TranslationKey;
  to: string;
}

const STEPS: readonly HelpStep[] = [
  { icon: MessageSquare, title: 'help.channels.title', body: 'help.channels.body', section: 'help.channels.section', to: `/${PANEL_PATHS.channels}` },
  { icon: ShoppingBag, title: 'help.catalog.title', body: 'help.catalog.body', section: 'help.catalog.section', to: `/${PANEL_PATHS.catalog}` },
  { icon: Bot, title: 'help.bot.title', body: 'help.bot.body', section: 'help.bot.section', to: `/${PANEL_PATHS.bot}` },
  { icon: CreditCard, title: 'help.plan.title', body: 'help.plan.body', section: 'help.plan.section', to: `/${PANEL_PATHS.billing}` },
];

export const HelpPage = () => {
  const { t } = useTranslation();

  return (
    <PageShell title={t('help.title')} description={t('help.description')}>
      <ol className="space-y-4 max-w-2xl mx-auto pb-12">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <Card className="flex items-start gap-4">
              <div aria-hidden="true" className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
                <step.icon className="w-5 h-5" />
              </div>
              <div className="space-y-2">
                <h2 className="font-bold text-base text-[var(--color-text)]">
                  {index + 1}. {t(step.title)}
                </h2>
                <p className="text-[var(--color-text-muted)] text-sm leading-relaxed">{t(step.body)}</p>
                <Link to={step.to} className="inline-flex items-center gap-1 min-h-11 text-sm font-medium text-[var(--color-primary)] underline">
                  {t('help.goTo', { section: t(step.section) })}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          </li>
        ))}
      </ol>
    </PageShell>
  );
};
