import { Icon } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { LANDING_ICONS } from './landingIcons.constants';
import { useTranslation } from '@/shared/i18n';

export const WorkflowSection = () => {
  const { t } = useTranslation();

  const steps = [
    {
      number: '01',
      icon: LANDING_ICONS.chat,
      title: t('marketing.stepConversations'),
      description: t('marketing.stepConversationsDescription'),
    },
    {
      number: '02',
      icon: LANDING_ICONS.catalog,
      title: t('marketing.stepCatalog'),
      description: t('marketing.stepCatalogDescription'),
    },
    {
      number: '03',
      icon: LANDING_ICONS.orders,
      title: t('marketing.stepOrders'),
      description: t('marketing.stepOrdersDescription'),
    },
  ];

  return (
    <section id="how-it-works" aria-labelledby="workflow-title" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface-subtle)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
            {t('marketing.workflowEyebrow')}
          </p>
          <h2 id="workflow-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.workflowTitle')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.workflowDescription')}
          </p>
        </div>

        <div className={`mt-12 ${RESPONSIVE_GRID.plans}`}>
          {steps.map((st) => {
            return (
              <article
                key={st.number}
                className="group relative flex flex-col justify-between rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] font-bold">
                      <Icon name={st.icon} size={24} />
                    </span>
                    <span className="text-3xl font-black font-mono text-[var(--color-text-subtle)]/40 group-hover:text-[var(--color-primary)]/60 transition-colors">
                      {st.number}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-[var(--color-text)]">
                    {st.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)]">
                    {st.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
