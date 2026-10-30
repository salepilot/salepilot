import { Icon } from '@/shared/ui';
/* eslint-disable i18next/no-literal-string */
import { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { panelOrigin } from '@/shared/navigation';

export const RoiCalculator = () => {
  const { t } = useTranslation();
  const [chats, setChats] = useState(800);
  const appUrl = panelOrigin();

  // Calculations
  const hoursSaved = Math.round((chats * 4.5) / 60);
  const recoveredSalesCop = Math.round(chats * 0.12 * 110000);
  const formattedSales = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(recoveredSalesCop);

  return (
    <section id="calculator" className="scroll-mt-12 py-16 sm:py-24 bg-[var(--color-surface)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <Icon size={14} name="Calculator" className="h-3.5 w-3.5" />
            {t('marketing.calcEyebrow') || 'Simulador de ahorro'}
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.calcTitle') || 'Calcula cuánto tiempo y dinero ahorras con SalePilot'}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.calcSubtitle') || 'Selecciona el volumen estimado de chats que atiende tu equipo cada mes.'}
          </p>
        </div>

        <div className="mx-auto max-w-4xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-10 shadow-lg">
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label htmlFor="chat-slider" className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
                <span>{t('marketing.calcChatsLabel') || 'Mensajes / chats al mes:'}</span>
              </label>
              <span className="text-2xl font-black font-mono tabular-nums text-[var(--color-primary)] bg-[var(--color-primary-light)] px-4 py-1.5 rounded-xl border border-[var(--color-primary)]/20">
                {chats.toLocaleString()} chats
              </span>
            </div>

            <input
              id="chat-slider"
              type="range"
              min="100"
              max="5000"
              step="100"
              value={chats}
              onChange={(e) => setChats(Number(e.target.value))}
              className="w-full h-3 bg-[var(--color-surface-subtle)] rounded-lg appearance-none cursor-pointer accent-[var(--color-primary)]"
            />

            <div className="flex justify-between text-xs font-medium text-[var(--color-text-muted)] font-mono">
              <span>100 chats</span>
              <span>2.500 chats</span>
              <span>5.000 chats</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 pt-6 border-t border-[var(--color-border)]">
              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-5 text-center">
                <span className="flex h-10 w-10 mx-auto items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 mb-2">
                  <Icon size={20} name="Clock" className="h-5 w-5" />
                </span>
                <span className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[var(--color-text)]">
                  {hoursSaved} hrs
                </span>
                <span className="block mt-1 text-xs font-semibold text-[var(--color-text-muted)]">
                  {t('marketing.calcHoursSavedLabel') || 'Horas ahorradas al mes'}
                </span>
              </div>

              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-5 text-center">
                <span className="flex h-10 w-10 mx-auto items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 mb-2">
                  <Icon size={20} name="DollarSign" className="h-5 w-5" />
                </span>
                <span className="text-xl sm:text-2xl font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formattedSales}
                </span>
                <span className="block mt-1 text-xs font-semibold text-[var(--color-text-muted)]">
                  {t('marketing.calcSalesRecoveredLabel') || 'Ventas recuperadas est.'}
                </span>
              </div>

              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-5 text-center">
                <span className="flex h-10 w-10 mx-auto items-center justify-center rounded-xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 mb-2">
                  <Icon size={20} name="Sparkles" className="h-5 w-5" />
                </span>
                <span className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-[var(--color-primary)]">
                  +85%
                </span>
                <span className="block mt-1 text-xs font-semibold text-[var(--color-text-muted)]">
                  {t('marketing.calcEfficiencyLabel') || 'Eficiencia operativa'}
                </span>
              </div>
            </div>

            {/* Source Citation Footnote */}
            <p className="pt-2 text-center text-[11px] leading-relaxed text-[var(--color-text-muted)] flex items-center justify-center gap-1.5 font-medium">
              <Icon size={14} name="Info" className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
              <span>{t('marketing.calcSource')}</span>
            </p>

            <div className="pt-2 text-center">
              <a
                href={`${appUrl}/signup`}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-[var(--color-primary-contrast)] transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                {t('marketing.calcCta') || 'Impulsar mi negocio ahora'}
                <Icon size={16} name="ArrowRight" className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
