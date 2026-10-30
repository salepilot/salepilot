import { Icon, StatCard } from '@/shared/ui';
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

            <div className="grid gap-4 border-t border-[var(--color-border)] pt-6 sm:grid-cols-3">
              <StatCard
                layout="centered"
                surface="subtle"
                tone="warning"
                icon={<Icon name="Clock" size={20} />}
                value={`${hoursSaved} hrs`}
                label={t('marketing.calcHoursSavedLabel') || 'Horas ahorradas al mes'}
              />
              <StatCard
                layout="centered"
                surface="subtle"
                tone="success"
                valueSize="sm"
                icon={<Icon name="DollarSign" size={20} />}
                value={formattedSales}
                label={t('marketing.calcSalesRecoveredLabel') || 'Ventas recuperadas est.'}
              />
              <StatCard
                layout="centered"
                surface="subtle"
                tone="primary"
                icon={<Icon name="Sparkles" size={20} />}
                value="+85%"
                label={t('marketing.calcEfficiencyLabel') || 'Eficiencia operativa'}
              />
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
