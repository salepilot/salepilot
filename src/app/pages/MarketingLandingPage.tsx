import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  MessageSquare,
  Package,
  ShoppingBag,
  Sparkles,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';

interface FeatureCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
}

const panelOrigin = (): string => {
  const hostname = window.location.hostname.toLowerCase();
  const isLoopback = hostname === 'localhost' || hostname === '127.0.0.1';
  const isLocalSubdomain = hostname.endsWith('.localhost');

  if (!isLoopback && !isLocalSubdomain) return 'https://app.salepilot.co';

  const port = window.location.port ? `:${window.location.port}` : '';
  if (isLoopback) return `${window.location.protocol}//${hostname}${port}`;

  return `${window.location.protocol}//app.localhost${port}`;
};

const FeatureCard = ({ icon: Icon, title, description }: FeatureCardProps) => (
  <article className="flex h-full flex-col gap-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-8">
    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
      <Icon aria-hidden="true" className="h-6 w-6" />
    </span>
    <div className="space-y-2">
      <h3 className="text-xl font-bold text-[var(--color-text)]">{title}</h3>
      <p className="leading-relaxed text-[var(--color-text-muted)]">{description}</p>
    </div>
  </article>
);

const PlatformPreview = () => {
  const { t } = useTranslation();

  return (
    <figure className="relative mx-auto w-full max-w-2xl">
      <figcaption className="sr-only">{t('marketing.previewLabel')}</figcaption>
      <div className="absolute -inset-4 rounded-[2rem] bg-[var(--color-primary-light)]/70 blur-2xl sm:-inset-8" />
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:rounded-3xl">
        <div className="flex items-center gap-2 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-border)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-border)]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-border)]" />
          <span className="ml-3 text-xs font-semibold tracking-wide text-[var(--color-text-muted)]">SalePilot</span>
        </div>

        <div className="grid min-h-80 sm:min-h-96 sm:grid-cols-[9rem_1fr]">
          <aside className="hidden border-r border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:block">
            <div className="mb-7 flex items-center gap-2 text-sm font-bold text-[var(--color-text)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)]">
                <Sparkles aria-hidden="true" className="h-4 w-4" />
              </span>
              SalePilot
            </div>
            <div className="space-y-2 text-xs font-medium text-[var(--color-text-muted)]">
              <div className="flex items-center gap-2 rounded-lg bg-[var(--color-primary-light)] px-2.5 py-2 text-[var(--color-primary)]">
                <MessageSquare aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{t('marketing.previewConversations')}</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2">
                <Package aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{t('marketing.previewCatalog')}</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2">
                <ShoppingBag aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{t('marketing.previewOrders')}</span>
              </div>
              <div className="flex items-center gap-2 px-2.5 py-2">
                <Users aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span>{t('marketing.previewTeam')}</span>
              </div>
            </div>
          </aside>

          <div className="flex min-w-0 flex-col gap-5 bg-[var(--color-surface-subtle)] p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[var(--color-text)] sm:text-base">{t('marketing.previewHeading')}</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--color-text-muted)] sm:text-xs">
                <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                {t('marketing.previewConnected')}
              </span>
            </div>

            <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <MessageSquare aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-[var(--color-text)]">{t('marketing.previewMessage')}</span>
                  <span className="block text-xs text-[var(--color-text-muted)]">{t('marketing.previewConversations')}</span>
                </span>
                <Check aria-hidden="true" className="h-5 w-5 text-[var(--color-primary)]" />
              </div>
              <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.previewMessageBody')}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                  <Package aria-hidden="true" className="h-3.5 w-3.5" />
                  {t('marketing.previewCatalog')}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                  <ShoppingBag aria-hidden="true" className="h-3.5 w-3.5" />
                  {t('marketing.previewOrders')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 sm:p-4">
                <MessageSquare aria-hidden="true" className="mb-2 h-4 w-4 text-[var(--color-primary)]" />
                <p className="text-xs font-semibold text-[var(--color-text)]">{t('marketing.previewConversations')}</p>
              </div>
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 sm:p-4">
                <Bot aria-hidden="true" className="mb-2 h-4 w-4 text-[var(--color-primary)]" />
                <p className="text-xs font-semibold text-[var(--color-text)]">{t('marketing.assistantTitle')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
};

export const MarketingLandingPage = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const appUrl = panelOrigin();

  useEffect(() => {
    document.title = `SalePilot | ${t('marketing.heroEyebrow')}`;
    headingRef.current?.focus();
  }, [t]);

  const features: FeatureCardProps[] = [
    {
      icon: MessageSquare,
      title: t('marketing.conversationsTitle'),
      description: t('marketing.conversationsDescription'),
    },
    {
      icon: Package,
      title: t('marketing.catalogTitle'),
      description: t('marketing.catalogDescription'),
    },
    {
      icon: ShoppingBag,
      title: t('marketing.ordersTitle'),
      description: t('marketing.ordersDescription'),
    },
    {
      icon: Bot,
      title: t('marketing.assistantTitle'),
      description: t('marketing.assistantDescription'),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--color-surface)] focus:px-4 focus:py-3 focus:font-semibold focus:text-[var(--color-text)] focus:shadow-lg"
      >
        {t('common.skip_to_content')}
      </a>

      <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-primary-contrast)] sm:text-sm">
        {t('marketing.announcement')}
      </div>

      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#" aria-label="SalePilot" className="flex min-h-11 items-center gap-2 rounded-lg font-extrabold tracking-tight text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary)] text-[var(--color-primary-contrast)]">
              <Sparkles aria-hidden="true" className="h-4 w-4" />
            </span>
            <span className="text-lg">SalePilot</span>
          </a>

          <nav aria-label={t('marketing.navLabel')} className="hidden items-center gap-7 md:flex">
            <a href="#platform" className="rounded-md text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.navPlatform')}
            </a>
            <a href="#how-it-works" className="rounded-md text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.navHowItWorks')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-4">
            <a href={`${appUrl}/login`} className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] sm:inline-flex">
              {t('marketing.logIn')}
            </a>
            <a href={`${appUrl}/signup`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 sm:px-5">
              {t('marketing.createAccount')}
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="overflow-hidden">
        <section className="relative isolate">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,var(--color-primary-light),transparent_58%)] opacity-70" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 lg:px-8 lg:py-24">
            <div className="flex flex-col items-start">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-primary)] sm:text-sm">
                <Sparkles aria-hidden="true" className="h-4 w-4" />
                {t('marketing.heroEyebrow')}
              </p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight text-[var(--color-text)] outline-none sm:text-5xl lg:text-6xl"
              >
                {t('marketing.heroTitle')}
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.heroDescription')}
              </p>
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <a
                  href="#platform"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
                >
                  {t('marketing.heroPrimaryCta')}
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </a>
                <a
                  href={`${appUrl}/login`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3 font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
                >
                  {t('marketing.heroSecondaryCta')}
                </a>
              </div>
            </div>

            <PlatformPreview />
          </div>
        </section>

        <section id="platform" aria-labelledby="platform-title" className="scroll-mt-8 bg-[var(--color-surface-subtle)] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
                {t('marketing.platformEyebrow')}
              </p>
              <h2 id="platform-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
                {t('marketing.platformTitle')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.platformDescription')}
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
              {features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="workflow-title" className="scroll-mt-8 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
                {t('marketing.workflowEyebrow')}
              </p>
              <h2 id="workflow-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
                {t('marketing.workflowTitle')}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
                {t('marketing.workflowDescription')}
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-3">
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <MessageSquare aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepConversations')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepConversationsDescription')}</p>
              </article>
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <Package aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepCatalog')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepCatalogDescription')}</p>
              </article>
              <article className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
                <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                  <ShoppingBag aria-hidden="true" className="h-6 w-6" />
                </span>
                <h3 className="text-lg font-bold text-[var(--color-text)]">{t('marketing.stepOrders')}</h3>
                <p className="mt-2 leading-relaxed text-[var(--color-text-muted)]">{t('marketing.stepOrdersDescription')}</p>
              </article>
            </div>
          </div>
        </section>

        <section className="px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-6 rounded-3xl bg-[var(--color-primary)] p-6 text-[var(--color-primary-contrast)] sm:p-10 md:flex-row md:items-center md:justify-between lg:p-14">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-bold uppercase tracking-[0.15em] opacity-90">
                {t('marketing.finalEyebrow')}
              </p>
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{t('marketing.finalTitle')}</h2>
              <p className="mt-4 leading-relaxed opacity-90">{t('marketing.finalDescription')}</p>
            </div>
            <a
              href={`${appUrl}/signup`}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-surface)] px-6 py-3 font-bold text-[var(--color-text)] transition-colors hover:bg-[var(--color-primary-light)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-contrast)] focus:ring-offset-2 focus:ring-offset-[var(--color-primary)]"
            >
              {t('marketing.finalCta')}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <div>
            <a href="#" className="font-extrabold tracking-tight text-[var(--color-text)]">SalePilot</a>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t('marketing.footerDescription')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <a href={`${appUrl}/terminos`} className="rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.terms')}
            </a>
            <a href={`${appUrl}/privacidad`} className="rounded-md text-[var(--color-text-muted)] hover:text-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]">
              {t('marketing.privacy')}
            </a>
            <span className="text-[var(--color-text-subtle)]">© SalePilot. {t('marketing.copyright')}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
