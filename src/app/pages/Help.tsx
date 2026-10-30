import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  FileText,
  KeyRound,
  LifeBuoy,
  Search,
  SearchX,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTranslation } from '@/shared/i18n';
import { authPath, panelPath } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { Badge, Button, Card, EmptyState, Input, PageShell } from '@/shared/ui';
import { HelpArticleCard } from './help/HelpArticleCard';
import { HelpArticleDialog } from './help/HelpArticleDialog';
import { HelpFaqList } from './help/HelpFaqList';
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  HELP_FAQ,
  HELP_ARTICLE_QUERY_PARAM,
  HELP_QUICK_START,
  canAccessHelpLink,
  helpCategoryTitleKey,
  normalizedHelpText,
  type HelpArticle,
  type HelpCategoryId,
  type HelpLink,
} from './help/helpCatalog.constants';

const SUPPORT_STEP_KEYS: readonly TranslationKey[] = [
  'help.support.step1',
  'help.support.step2',
  'help.support.step3',
];

interface SupportLinkProps {
  to: string;
  icon: LucideIcon;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  linkKey: TranslationKey;
}

const SupportLink = ({ to, icon: Icon, titleKey, descriptionKey, linkKey }: SupportLinkProps) => {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
    >
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]"
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 space-y-1">
        <span className="block text-sm font-semibold text-[var(--color-text)]">{t(titleKey)}</span>
        <span className="block text-xs leading-relaxed text-[var(--color-text-muted)]">
          {t(descriptionKey)}
        </span>
        <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[var(--color-primary)]">
          {t(linkKey)}
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </span>
      </span>
    </Link>
  );
};

const restrictionKeyFor = (link: HelpLink | undefined): TranslationKey =>
  link?.audience === 'store' ? 'help.guides.requiresStore' : 'help.guides.requiresAdmin';

export const HelpPage = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const role = user?.role ?? null;

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<HelpCategoryId | 'all'>('start');
  const [searchParams, setSearchParams] = useSearchParams();
  const articleParam = searchParams.get(HELP_ARTICLE_QUERY_PARAM);
  const guidesRef = useRef<HTMLElement | null>(null);

  const selectedArticle = useMemo(() => {
    if (!articleParam) return null;
    return HELP_ARTICLES.find((article) => article.id === articleParam) ?? null;
  }, [articleParam]);

  const normalizedQuery = normalizedHelpText(query.trim());
  const isSearching = normalizedQuery.length > 0;

  const searchArticles = useMemo(() => {
    if (!normalizedQuery) return [];
    return HELP_ARTICLES.filter((article) => {
      const haystack = [
        t(article.titleKey),
        t(article.summaryKey),
        t(helpCategoryTitleKey(article.categoryId)),
        ...article.stepKeys.map((stepKey) => t(stepKey)),
      ].join(' ');
      return normalizedHelpText(haystack).includes(normalizedQuery);
    });
  }, [normalizedQuery, t]);

  const searchFaqs = useMemo(() => {
    if (!normalizedQuery) return [];
    return HELP_FAQ.filter((faq) =>
      normalizedHelpText(`${t(faq.questionKey)} ${t(faq.answerKey)}`).includes(normalizedQuery),
    );
  }, [normalizedQuery, t]);

  const resultCount = searchArticles.length + searchFaqs.length;
  const resultLabel =
    resultCount === 1
      ? t('help.hero.resultsOne', { query: query.trim() })
      : t('help.hero.resultsMany', { count: resultCount, query: query.trim() });

  const selectedCategoryData = HELP_CATEGORIES.find((category) => category.id === selectedCategory) ?? HELP_CATEGORIES[0];
  const visibleArticles = useMemo(
    () =>
      selectedCategory === 'all'
        ? HELP_ARTICLES
        : HELP_ARTICLES.filter((article) => article.categoryId === selectedCategory),
    [selectedCategory],
  );

  const guidesTitle =
    selectedCategory === 'all'
      ? t('help.guides.allTitle')
      : t('help.guides.title', { category: t(selectedCategoryData.titleKey) });
  const guidesDescription =
    selectedCategory === 'all'
      ? t('help.guides.allDescription')
      : t(selectedCategoryData.descriptionKey);

  const clearSearch = () => setQuery('');

  const openArticle = (article: HelpArticle) => {
    const next = new URLSearchParams(searchParams);
    next.set(HELP_ARTICLE_QUERY_PARAM, article.id);
    setSearchParams(next);
  };

  const closeArticle = () => {
    const next = new URLSearchParams(searchParams);
    next.delete(HELP_ARTICLE_QUERY_PARAM);
    setSearchParams(next, { replace: true });
  };

  const handleSelectCategory = (categoryId: HelpCategoryId) => {
    setSelectedCategory(categoryId);
    const node = guidesRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <PageShell title={t('help.title')} description={t('help.description')}>
      <div className="space-y-8 pb-12 sm:space-y-10">
        <section className="space-y-5 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" size="sm">
              {t('help.badge')}
            </Badge>
            <span className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-subtle)]">
              {t('help.hero.eyebrow')}
            </span>
          </div>

          <div className="max-w-3xl space-y-2">
            <h2 className="text-xl font-bold text-[var(--color-text)] sm:text-2xl">
              {t('help.hero.title')}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--color-text-muted)] sm:text-base">
              {t('help.hero.description')}
            </p>
          </div>

          <div className="max-w-2xl">
            <label htmlFor="help-search" className="sr-only">
              {t('help.hero.searchLabel')}
            </label>
            <Input
              id="help-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('help.hero.searchPlaceholder')}
              startIcon={<Search aria-hidden="true" className="h-4 w-4" />}
              autoComplete="off"
            />
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-subtle)]">
              {t('help.hero.searchHint')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <p
              role="status"
              aria-live="polite"
              className={
                isSearching
                  ? 'text-sm font-medium text-[var(--color-text)]'
                  : 'sr-only'
              }
            >
              {isSearching ? resultLabel : ''}
            </p>
            {isSearching && (
              <Button variant="ghost" size="sm" onClick={clearSearch}>
                {t('help.hero.clear')}
              </Button>
            )}
          </div>
        </section>

        {isSearching ? (
          <section aria-labelledby="help-search-results" className="space-y-6">
            <h2 id="help-search-results" className="sr-only">
              {t('help.search.resultsTitle')}
            </h2>

            {resultCount === 0 ? (
              <EmptyState
                title={t('help.hero.noResultsTitle')}
                description={t('help.hero.noResultsDescription')}
                icon={<SearchX aria-hidden="true" className="h-6 w-6" />}
                actionLabel={t('help.hero.clear')}
                onAction={clearSearch}
              />
            ) : (
              <>
                {searchArticles.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--color-text)]">
                        {t('help.search.articlesTitle')}
                      </h3>
                      <Badge variant="info" size="sm">
                        {t('help.guides.count', { count: searchArticles.length })}
                      </Badge>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {searchArticles.map((article) => (
                        <HelpArticleCard key={article.id} article={article} onOpen={openArticle} />
                      ))}
                    </div>
                  </div>
                )}

                {searchFaqs.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-[var(--color-text)]">
                        {t('help.search.faqTitle')}
                      </h3>
                      <Badge variant="info" size="sm">
                        {t('help.guides.count', { count: searchFaqs.length })}
                      </Badge>
                    </div>
                    <HelpFaqList items={searchFaqs} />
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <>
            <section aria-labelledby="help-quickstart-heading" className="space-y-4">
              <div className="max-w-3xl space-y-1">
                <h2 id="help-quickstart-heading" className="text-lg font-bold text-[var(--color-text)] sm:text-xl">
                  {t('help.quickStart.title')}
                </h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('help.quickStart.description')}</p>
              </div>

              <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {HELP_QUICK_START.map((article, index) => {
                  const Icon = article.icon;
                  const canOpen = article.link ? canAccessHelpLink(article.link.audience, role) : false;

                  return (
                    <li key={article.id}>
                      <Card className="flex h-full flex-col gap-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-surface-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                            {t('help.quickStart.step', { number: index + 1 })}
                          </span>
                          <span
                            aria-hidden="true"
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                        </div>
                        <h3 className="text-sm font-semibold leading-snug text-[var(--color-text)]">
                          {t(article.titleKey)}
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                          {t(article.summaryKey)}
                        </p>
                        <div className="mt-auto pt-2">
                          {article.link && canOpen && (
                            <Link
                              to={article.link.to}
                              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-[var(--color-primary)] underline"
                            >
                              {t('help.action.openSection')}
                              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                            </Link>
                          )}
                          {article.link && !canOpen && (
                            <Badge variant="warning" size="sm">
                              {t(restrictionKeyFor(article.link))}
                            </Badge>
                          )}
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>

            <section aria-labelledby="help-categories-heading" className="space-y-4">
              <div className="max-w-3xl space-y-1">
                <h2 id="help-categories-heading" className="text-lg font-bold text-[var(--color-text)] sm:text-xl">
                  {t('help.categories.title')}
                </h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('help.categories.description')}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {HELP_CATEGORIES.map((category) => {
                  const Icon = category.icon;
                  const count = HELP_ARTICLES.filter((article) => article.categoryId === category.id).length;
                  const isActive = selectedCategory === category.id;

                  return (
                    <Card
                      key={category.id}
                      interactive
                      onClick={() => handleSelectCategory(category.id)}
                      aria-pressed={isActive}
                      className={`flex h-full flex-col gap-3 ${
                        isActive
                          ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                          : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]"
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <Badge variant="neutral" size="sm">
                          {t('help.guides.count', { count })}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[var(--color-text)]">
                          {t(category.titleKey)}
                        </h3>
                        <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">
                          {t(category.descriptionKey)}
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>

            <section
              ref={guidesRef}
              id="help-guides"
              aria-labelledby="help-guides-heading"
              className="scroll-mt-24 space-y-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-3xl space-y-1">
                  <h2 id="help-guides-heading" className="text-lg font-bold text-[var(--color-text)] sm:text-xl">
                    {guidesTitle}
                  </h2>
                  <p className="text-sm text-[var(--color-text-muted)]">{guidesDescription}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info" size="sm">
                    {t('help.guides.count', { count: visibleArticles.length })}
                  </Badge>
                  {selectedCategory !== 'all' && (
                    <Button variant="ghost" size="sm" onClick={() => setSelectedCategory('all')}>
                      {t('help.guides.showAll')}
                    </Button>
                  )}
                </div>
              </div>

              {visibleArticles.length === 0 ? (
                <EmptyState
                  title={t('help.guides.emptyTitle')}
                  description={t('help.guides.emptyDescription')}
                  icon={<SearchX aria-hidden="true" className="h-6 w-6" />}
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {visibleArticles.map((article) => (
                    <HelpArticleCard key={article.id} article={article} onOpen={openArticle} />
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="help-faq-heading" className="space-y-4">
              <div className="max-w-3xl space-y-1">
                <h2 id="help-faq-heading" className="text-lg font-bold text-[var(--color-text)] sm:text-xl">
                  {t('help.faq.title')}
                </h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('help.faq.description')}</p>
              </div>
              <HelpFaqList items={HELP_FAQ} />
            </section>

            <section aria-labelledby="help-support-heading" className="space-y-4">
              <div className="max-w-3xl space-y-1">
                <h2 id="help-support-heading" className="text-lg font-bold text-[var(--color-text)] sm:text-xl">
                  {t('help.support.title')}
                </h2>
                <p className="text-sm text-[var(--color-text-muted)]">{t('help.support.description')}</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card className="space-y-4">
                  <div className="flex items-center gap-2">
                    <LifeBuoy aria-hidden="true" className="h-5 w-5 text-[var(--color-primary)]" />
                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      {t('help.support.stepsTitle')}
                    </h3>
                  </div>
                  <ol className="space-y-3">
                    {SUPPORT_STEP_KEYS.map((stepKey, index) => (
                      <li key={`support-step-${index}-${stepKey}`} className="flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-subtle)] text-xs font-bold text-[var(--color-text-muted)]"
                        >
                          {index + 1}
                        </span>
                        <p className="pt-0.5 text-sm leading-relaxed text-[var(--color-text-muted)]">
                          {t(stepKey)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </Card>

                <Card className="space-y-3">
                  <div className="flex items-center gap-2">
                    <FileText aria-hidden="true" className="h-5 w-5 text-[var(--color-primary)]" />
                    <h3 className="text-base font-semibold text-[var(--color-text)]">
                      {t('help.support.resourcesTitle')}
                    </h3>
                  </div>

                  {canAccessHelpLink('admin', role) && (
                    <SupportLink
                      to={panelPath.health()}
                      icon={Activity}
                      titleKey="help.support.statusTitle"
                      descriptionKey="help.support.statusDescription"
                      linkKey="help.support.statusLink"
                    />
                  )}
                  <SupportLink
                    to={panelPath.accessMethods()}
                    icon={KeyRound}
                    titleKey="help.support.accessTitle"
                    descriptionKey="help.support.accessDescription"
                    linkKey="help.support.accessLink"
                  />
                  <SupportLink
                    to={authPath.terms()}
                    icon={FileText}
                    titleKey="help.support.legalTitle"
                    descriptionKey="help.support.legalDescription"
                    linkKey="help.support.termsLink"
                  />
                  <SupportLink
                    to={authPath.privacy()}
                    icon={ShieldCheck}
                    titleKey="help.support.privacyTitle"
                    descriptionKey="help.support.privacyDescription"
                    linkKey="help.support.privacyLink"
                  />

                  <p className="pt-1 text-xs leading-relaxed text-[var(--color-text-subtle)]">
                    {t('help.support.roleDescription')}
                  </p>
                </Card>
              </div>
            </section>
          </>
        )}
      </div>

      <HelpArticleDialog
        article={selectedArticle}
        role={role}
        onClose={closeArticle}
      />
    </PageShell>
  );
};
