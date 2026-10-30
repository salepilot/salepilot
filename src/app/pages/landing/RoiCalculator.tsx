import { Icon, Input, LinkButton, StatCard, TextLink } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useId, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP, formatNumber, toMetricCurrency, toMetricNumber } from '@/shared/i18n/formatters';
import { panelOrigin } from '@/shared/navigation';
import { METRICS_SOURCE_URL } from './metrics.constants';
import { ROI_DEFAULTS, ROI_LIMITS, ROI_REFERENCE_TICKET_COP } from './roi.constants';
import { calculateRoi } from './roi.model';

interface RoiRangeProps {
  label: string;
  value: number;
  valueText: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

const RoiRange = ({ label, value, valueText, min, max, step, onChange }: RoiRangeProps) => {
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <label htmlFor={id} className="text-sm font-bold text-[var(--color-text)]">
          {label}
        </label>
        <span className="w-fit rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary-light)] px-4 py-1.5 font-mono text-xl font-black tabular-nums text-[var(--color-primary)]">
          {valueText}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-3 w-full cursor-pointer appearance-none rounded-lg bg-[var(--color-border)] accent-[var(--color-primary)]"
      />
    </div>
  );
};

export const RoiCalculator = () => {
  const { t } = useTranslation();
  const [chats, setChats] = useState<number>(ROI_DEFAULTS.chats);
  const [ticketCop, setTicketCop] = useState<number>(ROI_DEFAULTS.ticketCop);
  const [closeRatePct, setCloseRatePct] = useState<number>(ROI_DEFAULTS.closeRatePct);
  const [improvementPct, setImprovementPct] = useState<number>(ROI_DEFAULTS.improvementPct);
  const ticketId = useId();
  const ticketHintId = useId();
  const appUrl = panelOrigin();

  const result = calculateRoi({ chats, ticketCop, closeRatePct, improvementPct });
  const percent = (value: number) => t('marketing.calcPercent', { value: formatNumber(value) });

  return (
    <section id="calculator" className="scroll-mt-12 bg-[var(--color-surface)] py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="mb-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <Icon size={14} name="Calculator" className="h-3.5 w-3.5" />
            {t('marketing.calcEyebrow')}
          </p>
          <h2 className="text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
            {t('marketing.calcTitle')}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
            {t('marketing.calcSubtitle')}
          </p>
        </div>

        <div className="mx-auto max-w-4xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 shadow-lg sm:p-10">
          <div className="space-y-6">
            <RoiRange
              label={t('marketing.calcChatsLabel')}
              value={chats}
              valueText={`${formatNumber(chats)} ${t('marketing.calcChatsUnit')}`}
              {...ROI_LIMITS.chats}
              onChange={setChats}
            />
            <RoiRange
              label={t('marketing.calcCloseRateLabel')}
              value={closeRatePct}
              valueText={percent(closeRatePct)}
              {...ROI_LIMITS.closeRatePct}
              onChange={setCloseRatePct}
            />
            <RoiRange
              label={t('marketing.calcImprovementLabel')}
              value={improvementPct}
              valueText={`+${percent(improvementPct)}`}
              {...ROI_LIMITS.improvementPct}
              onChange={setImprovementPct}
            />

            <div className="space-y-2">
              <label htmlFor={ticketId} className="text-sm font-bold text-[var(--color-text)]">
                {t('marketing.calcTicketLabel')}
              </label>
              <Input
                id={ticketId}
                type="number"
                inputMode="numeric"
                min={0}
                step={ROI_LIMITS.ticketStepCop}
                value={ticketCop}
                aria-describedby={ticketHintId}
                onChange={(event) => setTicketCop(Number(event.target.value))}
              />
              <p id={ticketHintId} className="text-xs text-[var(--color-text-muted)]">
                {t('marketing.calcTicketHint', { ticket: formatCurrencyCOP(ROI_REFERENCE_TICKET_COP) })}
              </p>
            </div>

            <div className={`${RESPONSIVE_GRID.plans} border-t border-[var(--color-border)] pt-6`} aria-live="polite">
              <StatCard
                layout="centered"
                surface="subtle"
                tone="primary"
                icon={<Icon name="ShoppingBag" size={20} />}
                metric={toMetricNumber(Math.round(result.currentOrders))}
                label={t('marketing.calcCurrentOrdersLabel')}
              />
              <StatCard
                layout="centered"
                surface="subtle"
                tone="warning"
                icon={<Icon name="TrendingUp" size={20} />}
                metric={toMetricNumber(Math.round(result.extraOrders))}
                label={t('marketing.calcExtraOrdersLabel')}
              />
              <StatCard
                layout="centered"
                surface="subtle"
                tone="success"
                icon={<Icon name="DollarSign" size={20} />}
                metric={toMetricCurrency(Math.round(result.extraSalesCop))}
                label={t('marketing.calcExtraSalesLabel')}
              />
            </div>

            <p className="flex items-start justify-center gap-1.5 pt-2 text-center text-xs font-medium leading-relaxed text-[var(--color-text-muted)]">
              <Icon size={14} name="Info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
              <span>
                {t('marketing.calcScenarioNote')} {t('marketing.metricsSourcePrefix')}{' '}
                <TextLink href={METRICS_SOURCE_URL} external underline="always">
                  {t('marketing.metricsSourceLinkLabel')}
                </TextLink>
              </span>
            </p>

            <div className="pt-2 text-center">
              <LinkButton to={`${appUrl}/signup`} size="lg">
                {t('marketing.calcCta')}
                <Icon size={16} name="ArrowRight" />
              </LinkButton>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
