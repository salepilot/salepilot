import { Icon } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';

export const BentoGridFeatures = () => {
  const { t } = useTranslation();
  const [selectedChannel, setSelectedChannel] = useState<'wa' | 'ig' | 'ms'>('wa');

  return (
    <section id="platform" aria-labelledby="platform-title" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.15em] text-[var(--color-primary)]">
            {t('marketing.platformEyebrow')}
          </p>
          <h2 id="platform-title" className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.platformTitle')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.platformDescription')}
          </p>
        </div>

        {/* Asymmetric Bento Grid Layout */}
        <div className={RESPONSIVE_GRID.plans}>
          {/* Bento Card 1: Multichannel Inbox (Span 2) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs md:col-span-2 transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3 max-w-xl">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="MessageSquare" className="h-6 w-6" />
              </span>
              <h3 className="text-2xl font-bold text-[var(--color-text)]">
                {t('marketing.conversationsTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.conversationsDescription')}
              </p>
            </div>

            {/* Interactive Sub-Preview Widget: Multichannel Selector */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden w-full">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-3">
                <span className="text-xs font-bold text-[var(--color-text)] flex items-center gap-2 shrink-0">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  {t('marketing.previewInboxLive')}
                </span>
                <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-hide snap-rail max-w-full" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'wa'}
                    onClick={() => setSelectedChannel('wa')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'wa' ? 'bg-emerald-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    {t('marketing.previewChannelWhatsApp')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'ig'}
                    onClick={() => setSelectedChannel('ig')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'ig' ? 'bg-pink-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    {t('marketing.previewChannelInstagram')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedChannel === 'ms'}
                    onClick={() => setSelectedChannel('ms')}
                    className={`px-2.5 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-colors shrink-0 ${
                      selectedChannel === 'ms' ? 'bg-blue-600 text-white shadow-xs' : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]'
                    }`}
                  >
                    {t('marketing.previewChannelMessenger')}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-[var(--color-surface)] p-3 rounded-xl border border-[var(--color-border)] overflow-hidden">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
                    {selectedChannel === 'wa'
                      ? t('marketing.previewChannelWaShort')
                      : selectedChannel === 'ig'
                        ? t('marketing.previewChannelIgShort')
                        : t('marketing.previewChannelMsShort')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-[var(--color-text)] block truncate">
                      {selectedChannel === 'wa'
                        ? t('marketing.previewContactWa')
                        : selectedChannel === 'ig'
                          ? t('marketing.previewContactIg')
                          : t('marketing.previewContactMs')}
                    </span>
                    <span className="text-[11px] text-[var(--color-text-muted)] block truncate">
                      {selectedChannel === 'wa'
                        ? t('marketing.previewQuestionWa')
                        : selectedChannel === 'ig'
                          ? t('marketing.previewQuestionIg')
                          : t('marketing.previewQuestionMs')}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2 py-0.5 rounded-md shrink-0 self-start sm:self-center">
                  {t('marketing.previewResponding')}
                </span>
              </div>
            </div>
          </article>

          {/* Bento Card 2: Integrated Catalog (Span 1) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="Package" className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-bold text-[var(--color-text)]">
                {t('marketing.catalogTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.catalogDescription')}
              </p>
            </div>

            {/* Mini Product Preview Widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-2 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="font-bold text-[var(--color-text)] truncate">{t('marketing.previewProductName')}</span>
                <span className="font-extrabold font-mono text-[var(--color-primary)] shrink-0">
                  {formatCurrencyCOP(180000)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 shrink-0">
                  <Icon size={12} name="CircleCheck" className="h-3 w-3" />
                  {t('marketing.previewStockAvailable', { count: 24 })}
                </span>
                <span className="bg-[var(--color-surface)] border border-[var(--color-border)] px-1.5 py-0.5 rounded text-[10px] shrink-0">
                  {t('marketing.previewSku')}
                </span>
              </div>
            </div>
          </article>

          {/* Bento Card 3: AI Copilot (Span 1) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="Bot" className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-bold text-[var(--color-text)]">
                {t('marketing.assistantTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.assistantDescription')}
              </p>
            </div>

            {/* AI Guardrails Sub-widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-1.5 overflow-hidden">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Icon size={16} name="ShieldCheck" className="h-4 w-4 shrink-0" />
                <span>{t('marketing.previewRulesTitle')}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.previewRulesBody')}
              </p>
            </div>
          </article>

          {/* Bento Card 4: Order Management (Span 2) */}
          <article className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs md:col-span-2 transition-all hover:border-[var(--color-primary)]/50">
            <div className="space-y-3 max-w-xl">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
                <Icon size={24} name="ShoppingBag" className="h-6 w-6" />
              </span>
              <h3 className="text-2xl font-bold text-[var(--color-text)]">
                {t('marketing.ordersTitle')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">
                {t('marketing.ordersDescription')}
              </p>
            </div>

            {/* Order Timeline Preview */}
            <div className="mt-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[var(--color-text)] pb-3 border-b border-[var(--color-border)]">
                <span>{t('marketing.previewOrderTitle')}</span>
                <span className="text-[var(--color-success-text)] bg-[var(--color-success-bg)] border border-[var(--color-success)]/30 px-2 py-0.5 rounded-md text-[10px] shrink-0">
                  {t('marketing.previewOrderStatus')}
                </span>
              </div>
              <div className="mt-3 flex gap-1.5 text-center text-xs sm:gap-2">
                <div className="flex-1 min-w-0 bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)]">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">
                    {t('marketing.previewOrderCreated')}
                  </span>
                  <span className="font-bold text-[var(--color-success-text)] text-[10px] sm:text-xs truncate block">
                    {t('marketing.previewOrderCreatedStatus')}
                  </span>
                </div>
                <div className="flex-1 min-w-0 bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)]">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">
                    {t('marketing.previewOrderPaid')}
                  </span>
                  <span className="font-bold text-[var(--color-success-text)] text-[10px] sm:text-xs truncate block">
                    {t('marketing.previewOrderPaidStatus')}
                  </span>
                </div>
                <div className="flex-1 min-w-0 bg-[var(--color-surface)] p-2 rounded-xl border border-[var(--color-border)]">
                  <span className="block text-[9px] sm:text-[10px] text-[var(--color-text-muted)] truncate">
                    {t('marketing.previewOrderGuide')}
                  </span>
                  <span className="font-bold text-[var(--color-primary)] text-[10px] sm:text-xs flex items-center justify-center gap-0.5 sm:gap-1 truncate">
                    <Icon size={12} name="Sparkles" className="h-3 w-3 shrink-0" />
                    {t('marketing.previewOrderGuideStatus')}
                  </span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
