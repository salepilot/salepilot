import { Link } from 'react-router-dom';
import { EmptyState, Icon, PageHeader, RESPONSIVE_GRID } from '@salepilot/ui';
import { RecoveryCodesNotice, useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { DevOnlyBadge } from '@/shared/ui';
import { useVisibleSections } from '../layouts/useVisibleSections';

/** Inicio del Control Plane: saludo y atajos según los permisos del rol. Sin cifras inventadas (los KPIs llegan en la fase 4). */
const HomePage = () => {
  const { account } = useSession();
  const { sections } = useVisibleSections();
  usePageTitle('routeTitles.home');
  const name = account?.fullName.trim() || t('common.unnamedAccount');

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('nav.items.home')} description={t('home.greeting', { name })} />
      <RecoveryCodesNotice />
      <p className="text-sm text-[var(--color-text-muted)]">{t('home.subtitle')}</p>

      {sections.length === 0 ? (
        <EmptyState
          title={t('home.noShortcutsTitle')}
          description={t('home.noShortcutsBody')}
          icon={<Icon name="Lock" size="lg" />}
        />
      ) : (
        <section aria-labelledby="atajos">
          <h2 id="atajos" className="mb-3 text-base font-semibold text-[var(--color-text)]">
            {t('home.shortcutsTitle')}
          </h2>
          <ul className={RESPONSIVE_GRID.entity}>
            {sections.map((section) => (
              <li key={section.id} className="min-w-0">
                {section.phase === 'future' ? (
                  <span
                    role="link"
                    aria-disabled="true"
                    className="flex min-h-14 cursor-not-allowed items-center gap-3 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 text-[var(--color-text-subtle)]"
                  >
                    <Icon name={section.icon} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{t(section.navKey)}</span>
                    <DevOnlyBadge />
                  </span>
                ) : (
                  <Link
                    to={section.path}
                    aria-label={t('home.open', { section: t(section.navKey) })}
                    className="flex min-h-14 items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                  >
                    <Icon name={section.icon} variant="primary" />
                    <span className="min-w-0 truncate text-sm font-medium text-[var(--color-text)]">{t(section.navKey)}</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default HomePage;
