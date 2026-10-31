import { Icon, Badge, type IconName } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useState, type ReactNode } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import { DEMO_PRODUCT, PREVIEW_CHANNELS, type PreviewChannelValue } from './demo.constants';
import { LANDING_SECTION_IDS } from './landingSections.constants';
import { LandingSectionIntro } from './LandingSectionIntro';

interface BentoCardProps {
  icon: IconName;
  title: string;
  description: string;
  /** Las tarjetas anchas ocupan dos columnas desde `md` y llevan el título mayor. */
  wide?: boolean;
  /** Distintivo opcional en la fila del icono, alineado a la derecha (p. ej. «Recomendado»). */
  badge?: ReactNode;
  children: ReactNode;
}

/** Tarjeta del mosaico: mismo marco, icono y jerarquía para las cuatro, con la vista previa dentro. */
const BentoCard = ({ icon, title, description, wide = false, badge, children }: BentoCardProps) => (
  <article
    className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-8 shadow-xs transition-all hover:border-[var(--color-primary)]/50 ${
      wide ? 'md:col-span-2' : ''
    }`}
  >
    <div>
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)] shadow-xs">
          <Icon size={24} name={icon} className="h-6 w-6" />
        </span>
        {badge}
      </div>
      <div className={`mt-3 space-y-3 ${wide ? 'max-w-xl' : ''}`}>
        <h3 className={`${wide ? 'text-2xl' : 'text-xl'} font-bold text-[var(--color-text)]`}>{title}</h3>
        <p className="text-sm leading-relaxed text-[var(--color-text-muted)]">{description}</p>
      </div>
    </div>
    {children}
  </article>
);

/**
 * Colores de marca de cada canal (no son tokens semánticos: WhatsApp, Instagram y Messenger tienen
 * su propio color). Se usa la escala 700, la primera que da 4,5:1 con texto blanco en los tres.
 */
const CHANNEL_STYLES: Record<PreviewChannelValue, { selected: string; idle: string }> = {
  wa: { selected: 'bg-emerald-700 text-white shadow-xs', idle: 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]' },
  ig: { selected: 'bg-pink-700 text-white shadow-xs', idle: 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]' },
  ms: { selected: 'bg-blue-700 text-white shadow-xs', idle: 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]' },
};

export const BentoGridFeatures = () => {
  const { t } = useTranslation();
  const [selectedChannel, setSelectedChannel] = useState<PreviewChannelValue>(PREVIEW_CHANNELS[0].value);

  const channel = PREVIEW_CHANNELS.find((item) => item.value === selectedChannel) ?? PREVIEW_CHANNELS[0];
  const recommendedBadge = (
    <Badge variant="primary" size="sm">
      {t('marketing.recommendedBadge')}
    </Badge>
  );

  return (
    <section
      id={LANDING_SECTION_IDS.platform}
      aria-labelledby="platform-title"
      className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface)]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LandingSectionIntro
          id="platform-title"
          eyebrow={t('marketing.platformEyebrow')}
          title={t('marketing.platformTitle')}
          description={t('marketing.platformDescription')}
        />

        {/* Asymmetric Bento Grid Layout */}
        <div className={RESPONSIVE_GRID.plans}>
          <BentoCard
            wide
            icon="MessageSquare"
            title={t('marketing.conversationsTitle')}
            description={t('marketing.conversationsDescription')}
          >
            {/* Interactive Sub-Preview Widget: Multichannel Selector */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden w-full">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--color-border)] pb-3">
                <span className="text-xs font-bold text-[var(--color-text)] flex items-center gap-2 shrink-0">
                  <Icon size={14} name="MessageSquare" className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  {t('marketing.previewInboxTitle')}
                </span>
                <div
                  role="group"
                  aria-label={t('marketing.previewChannelGroup')}
                  className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto scrollbar-hide snap-rail max-w-full"
                >
                  {PREVIEW_CHANNELS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={selectedChannel === item.value}
                      onClick={() => setSelectedChannel(item.value)}
                      className={`inline-flex min-h-6 items-center rounded-lg px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors shrink-0 ${
                        selectedChannel === item.value ? CHANNEL_STYLES[item.value].selected : CHANNEL_STYLES[item.value].idle
                      }`}
                    >
                      {t(item.labelKey)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs bg-[var(--color-surface)] p-3 rounded-xl border border-[var(--color-border)] overflow-hidden">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success-text)] font-bold text-xs">
                    {t(channel.shortKey)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-[var(--color-text)] block truncate">{t(channel.contactKey)}</span>
                    <span className="text-[11px] text-[var(--color-text-muted)] block truncate">{t(channel.questionKey)}</span>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2 py-0.5 rounded-md shrink-0 self-start sm:self-center">
                  {t('marketing.previewResponding')}
                </span>
              </div>
            </div>
          </BentoCard>

          <BentoCard
            icon="Package"
            title={t('marketing.catalogTitle')}
            description={t('marketing.catalogDescription')}
          >
            {/* Mini Product Preview Widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-2 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <span className="font-bold text-[var(--color-text)] truncate">{t('marketing.previewProductName')}</span>
                <span className="font-extrabold font-mono text-[var(--color-primary)] shrink-0">
                  {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--color-text-muted)]">
                <span className="text-[var(--color-success-text)] font-semibold flex items-center gap-1 shrink-0">
                  <Icon size={12} name="CircleCheck" className="h-3 w-3" />
                  {t('marketing.previewStockAvailable', { count: DEMO_PRODUCT.stock })}
                </span>
                <span className="bg-[var(--color-surface)] border border-[var(--color-border)] px-1.5 py-0.5 rounded text-[10px] shrink-0">
                  {t('marketing.previewSku')}
                </span>
              </div>
            </div>
          </BentoCard>

          <BentoCard
            icon="Bot"
            title={t('marketing.assistantTitle')}
            description={t('marketing.assistantDescription')}
            badge={recommendedBadge}
          >
            {/* AI Guardrails Sub-widget */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 space-y-1.5 overflow-hidden">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-text)]">
                <Icon size={16} name="ShieldCheck" className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                <span>{t('marketing.previewRulesTitle')}</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--color-text-muted)]">{t('marketing.previewRulesBody')}</p>
            </div>
          </BentoCard>

          <BentoCard
            wide
            icon="ShoppingBag"
            title={t('marketing.ordersTitle')}
            description={t('marketing.ordersDescription')}
          >
            {/* Order Timeline Preview */}
            <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 sm:p-4 overflow-hidden">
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
          </BentoCard>
        </div>
      </div>
    </section>
  );
};
