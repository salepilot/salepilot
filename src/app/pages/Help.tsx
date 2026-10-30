import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import {
  AlertBanner,
  Badge,
  CardButton,
  EmptyState,
  Icon,
  IconButton,
  IconTile,
  Input,
  PageShell,
  SectionHeader,
} from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { HelpArticleCard } from './help/HelpArticleCard';
import { HelpArticleDialog } from './help/HelpArticleDialog';
import { HelpFaqList } from './help/HelpFaqList';
import { HelpQuickStart } from './help/HelpQuickStart';
import { HelpSupport } from './help/HelpSupport';
import {
  HELP_ARTICLES,
  HELP_ARTICLE_QUERY_PARAM,
  HELP_CATEGORIES,
  HELP_CATEGORY_QUERY_PARAM,
  HELP_FAQ,
  helpCategoryTitleKey,
  normalizedHelpText,
  parseHelpCategory,
  type HelpArticle,
  type HelpCategoryId,
} from './help/helpCatalog.constants';

export const HelpPage = () => {
  const { t } = useTranslation();
  const { user } = useSession();
  const role = user?.role ?? null;

  const [query, setQuery] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const articleParam = searchParams.get(HELP_ARTICLE_QUERY_PARAM);
  const selectedCategory = parseHelpCategory(searchParams.get(HELP_CATEGORY_QUERY_PARAM));
  const guidesRef = useRef<HTMLElement | null>(null);

  const selectedArticle = useMemo(
    () => (articleParam ? (HELP_ARTICLES.find((article) => article.id === articleParam) ?? null) : null),
    [articleParam],
  );
  const articleNotFound = Boolean(articleParam) && !selectedArticle;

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

  const selectedCategoryData = HELP_CATEGORIES.find((category) => category.id === selectedCategory);
  const visibleArticles = useMemo(
    () =>
      selectedCategory === 'all'
        ? HELP_ARTICLES
        : HELP_ARTICLES.filter((article) => article.categoryId === selectedCategory),
    [selectedCategory],
  );

  const guidesTitle = selectedCategoryData
    ? t('help.guides.title', { category: t(selectedCategoryData.titleKey) })
    : t('help.guides.allTitle');
  const guidesDescription = selectedCategoryData
    ? t(selectedCategoryData.descriptionKey)
    : t('help.guides.allDescription');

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

  const setCategory = (categoryId: HelpCategoryId | 'all') => {
    const next = new URLSearchParams(searchParams);
    if (categoryId === 'all') next.delete(HELP_CATEGORY_QUERY_PARAM);
    else next.set(HELP_CATEGORY_QUERY_PARAM, categoryId);
    setSearchParams(next, { replace: true });
  };

  // Pulsar el tema activo lo desactiva: vuelve a todas las guías.
  const handleSelectCategory = (categoryId: HelpCategoryId) => {
    const isActive = selectedCategory === categoryId;
    setCategory(isActive ? 'all' : categoryId);
    const node = guidesRef.current;
    if (!isActive && node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <PageShell title={t('help.title')} description={t('help.description')}>
      <div className="space-y-8 pb-12 sm:space-y-10">
        {articleNotFound && (
          <AlertBanner
            variant="warning"
            title={t('help.guides.notFoundTitle')}
            description={t('help.guides.notFoundDescription')}
            onDismiss={closeArticle}
          />
        )}

        <section className="space-y-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5 shadow-sm sm:p-8">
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
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  id="help-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('help.hero.searchPlaceholder')}
                  startIcon={<Icon name="Search" size={16} />}
                  autoComplete="off"
                />
              </div>
              {isSearching && (
                <IconButton variant="ghost" aria-label={t('help.hero.clear')} onClick={clearSearch}>
                  <Icon name="X" size={18} />
                </IconButton>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-subtle)]">
              {t('help.hero.searchHint')}
            </p>
          </div>

          <p
            role="status"
            aria-live="polite"
            className={isSearching ? 'text-sm font-medium text-[var(--color-text)]' : 'sr-only'}
          >
            {isSearching ? resultLabel : ''}
          </p>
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
                icon={<Icon name="SearchX" size={24} />}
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
                    <div className={RESPONSIVE_GRID.entity}>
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
            <HelpQuickStart role={role} onOpen={openArticle} />

            <section aria-labelledby="help-categories-heading" className="space-y-4">
              <SectionHeader
                id="help-categories-heading"
                title={t('help.categories.title')}
                description={t('help.categories.description')}
              />

              <div className={RESPONSIVE_GRID.entity}>
                {HELP_CATEGORIES.map((category) => {
                  const count = HELP_ARTICLES.filter((article) => article.categoryId === category.id).length;

                  return (
                    <CardButton
                      key={category.id}
                      pressed={selectedCategory === category.id}
                      onClick={() => handleSelectCategory(category.id)}
                      className="flex h-full flex-col gap-3"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <IconTile name={category.icon} />
                        <Badge variant="neutral" size="sm">
                          {t('help.guides.count', { count })}
                        </Badge>
                      </span>
                      <span className="block space-y-1">
                        <span className="block text-sm font-semibold text-[var(--color-text)]">
                          {t(category.titleKey)}
                        </span>
                        <span className="block text-xs leading-relaxed text-[var(--color-text-muted)]">
                          {t(category.descriptionKey)}
                        </span>
                      </span>
                    </CardButton>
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
              <SectionHeader
                id="help-guides-heading"
                title={guidesTitle}
                description={guidesDescription}
                actions={
                  <>
                    <Badge variant="info" size="sm">
                      {t('help.guides.count', { count: visibleArticles.length })}
                    </Badge>
                    {selectedCategory !== 'all' && (
                      <IconButton
                        variant="ghost"
                        aria-label={t('help.guides.showAll')}
                        onClick={() => setCategory('all')}
                      >
                        <Icon name="FunnelX" size={18} />
                      </IconButton>
                    )}
                  </>
                }
              />

              {visibleArticles.length === 0 ? (
                <EmptyState
                  title={t('help.guides.emptyTitle')}
                  description={t('help.guides.emptyDescription')}
                  icon={<Icon name="SearchX" size={24} />}
                />
              ) : (
                <div className={RESPONSIVE_GRID.entity}>
                  {visibleArticles.map((article) => (
                    <HelpArticleCard key={article.id} article={article} onOpen={openArticle} />
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="help-faq-heading" className="space-y-4">
              <SectionHeader
                id="help-faq-heading"
                title={t('help.faq.title')}
                description={t('help.faq.description')}
              />
              <HelpFaqList items={HELP_FAQ} />
            </section>

            <HelpSupport role={role} />
          </>
        )}
      </div>

      <HelpArticleDialog article={selectedArticle} role={role} onClose={closeArticle} />
    </PageShell>
  );
};
